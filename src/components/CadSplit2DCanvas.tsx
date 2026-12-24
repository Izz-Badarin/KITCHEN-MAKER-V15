import { useEffect, useMemo, useRef, useState } from "react";
import { Columns3, ArrowDownUp, Rows3, Layers, ScanEye, PanelTop, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import type { Cabinet, ColumnSpec, RowSpec, Settings } from "../types";
import { backThkOf, boxHeight, carcassDepth, columnLayout, doorDims, drawerBank, effectiveCarcassDepth, effectiveHasBack, frontThk, isCorner, isNarrowEmptyCabinet, kickH, railShelfYs, resolveHiddenDrawerBox, resolvedBottomRailDepth, resolvedTopRailDepth, stackOn } from "../lib/model";
import { resolveCabinetMethod, resolveCabinetShelfSettings, solveCarcassJoints } from "../lib/polyboard";
import { mkColumn, mkDrawer, slideDepthForCabinet, uid } from "../lib/defaults";
import { manualShelfPositions, splitColumnIntoRows } from "../lib/editCabinet";
import { useUiTheme } from "../lib/theme";
import {
  computeSectionClearGaps,
  computeZoomedViewBox,
  DEFAULT_SVG_ZOOM,
  getMeetMapping,
  zoomSvgAtClientPoint,
  type SvgZoomState,
} from "../lib/svgZoom";

function shelfYsInZone(col: ColumnSpec, rowH: number, S: Settings): number[] {
  if (col.rail && col.rail !== "off") {
    return col.railShelf ? railShelfYs(col, S, rowH) : [];
  }
  const count = col.shelves > 0 ? col.shelves : col.splitter ? col.splitterShelves ?? 0 : 0;
  if (count <= 0) return [];
  const hasDr = col.drawers.length > 0;
  const bank = hasDr ? drawerBank(col, rowH, S) : { y: 0, h: 0 };
  const above = col.drawerAlign !== "top";
  const zoneY = above ? bank.y + bank.h : 0;
  const zoneH = Math.max(0, above ? rowH - zoneY : bank.y);
  if (zoneH <= 20) return [];
  if (col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0) {
    return manualShelfPositions(zoneH, count, col.shelfPositions ?? []).map((y) => zoneY + y);
  }
  return Array.from({ length: count }, (_, si) => zoneY + (zoneH * (si + 1)) / (count + 1));
}

function resolveRailHeight(col: ColumnSpec, S: Settings): number | null {
  const rail = col.rail ?? "off";
  if (rail === "off") return null;
  return col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
}

type DragState =
  | { kind: "row"; rowIdx: number; startY: number; origH1: number; origH2: number; deltaMm: number }
  | { kind: "col"; rowId: string; colIdx: number; startX: number; origW1: number; origW2: number; availW: number; deltaMm: number };

const HUMAN_PANEL_LABEL = (key: string): string => {
  if (key === "side-L") return "Left Side";
  if (key === "side-R") return "Right Side";
  if (key === "top") return "Top Panel";
  if (key === "bottom") return "Bottom Panel";
  if (key === "back") return "Back Panel";
  if (key.startsWith("row:")) return "Fixed Division Shelf";
  if (key.startsWith("upright:")) return "Vertical Upright";
  if (key.startsWith("shelf:")) return "Adjustable Shelf";
  if (key.startsWith("door:")) return "Door Leaf";
  return key;
};

export function CadSplit2DCanvas({
  cabinet,
  settings,
  selectedRowId,
  selectedColId,
  selectedPanelKey,
  onSelectZone,
  onSelectPanel,
  onUpdateCabinet,
}: {
  cabinet: Cabinet;
  settings: Settings;
  selectedRowId?: string;
  selectedColId?: string;
  selectedPanelKey?: string | null;
  onSelectZone?: (zone: { cabinetId: string; boxIdx?: number; rowId?: string; colId?: string }) => void;
  onSelectPanel?: (panelKey: string | null, zone?: { boxIdx?: number; rowId?: string; colId?: string }) => void;
  onUpdateCabinet?: (mutator: (c: Cabinet) => Cabinet) => void;
}) {
  const isDark = useUiTheme() === "dark";
  const [viewMode, setViewMode] = useState<"front" | "section">("front");
  const [drag, setDrag] = useState<DragState | null>(null);
  const [viewXform, setViewXform] = useState<SvgZoomState>(DEFAULT_SVG_ZOOM);
  const [spacePan, setSpacePan] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ x0: number; y0: number; panX0: number; panY0: number; unitsPerPx: number; moved: boolean } | null>(null);
  const baseVbRef = useRef<{ w: number; h: number }>({ w: 800, h: 800 });

  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const svg = svgRef.current;
    const rect = svg ? svg.getBoundingClientRect() : viewportRef.current?.getBoundingClientRect() ?? null;
    const { w: baseW, h: baseH } = baseVbRef.current;
    setViewXform((prev) => zoomSvgAtClientPoint(prev, factor, baseW, baseH, rect, clientX, clientY));
  };
  const resetZoom = () => setViewXform(DEFAULT_SVG_ZOOM);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [viewMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.code === "Space" && !e.repeat) setSpacePan(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePan(false);
    };
    const onBlur = () => setSpacePan(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const method = useMemo(() => resolveCabinetMethod(cabinet, settings), [cabinet, settings]);
  const kh = kickH(cabinet, settings);
  const BH = boxHeight(cabinet, settings);
  const T = settings.bodyThk;
  const fThk = frontThk(cabinet, settings);
  const bThk = backThkOf(cabinet, settings);
  const joints = useMemo(() => solveCarcassJoints(cabinet, settings, method, BH, fThk, bThk), [cabinet, settings, method, BH, fThk, bThk]);
  const W = Math.max(40, cabinet.width);
  const H = Math.max(40, cabinet.height);
  const D = Math.max(40, cabinet.depth);
  const carcD = Math.round(effectiveCarcassDepth(cabinet, settings));
  const rawCarcD = Math.round(carcassDepth(cabinet, settings));
  const isSinkBox = cabinet.boxType === "sink";
  const topRailsMode = !isSinkBox && cabinet.topPanelMode === "rails";
  const botRailsMode = cabinet.bottomPanelMode === "rails";
  const topRailD = Math.min(carcD, resolvedTopRailDepth(cabinet));
  const botRailD = Math.min(carcD, resolvedBottomRailDepth(cabinet));
  const narrowEmpty = isNarrowEmptyCabinet(cabinet);
  const isPolyCorner = isCorner(cabinet.type) && cabinet.cornerSpec?.style !== "blindBase";
  const isCornerH33 = isPolyCorner && cabinet.cornerSpec?.constructionMethod === "h-minus-33";
  const d2T = Math.round(T * 2 * 10) / 10;
  const cornerLabel = isPolyCorner ? (isCornerH33 ? `H−${d2T}` : `W−${d2T}`) : "";

  // Clean Light CAD drafting schematic palette
  const palette = useMemo(
    () => ({
      panelFill: isDark ? "#172d4d" : "#e2e8f0",
      panelStroke: isDark ? "#38bdf8" : "#334155",
      doorFill: isDark ? "rgba(56, 189, 248, 0.14)" : "rgba(2, 132, 199, 0.08)",
      doorStroke: isDark ? "#7dd3fc" : "#0284c7",
      drawerFill: isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.05)",
      drawerStroke: isDark ? "#94a3b8" : "#475569",
      zoneActiveFill: isDark ? "rgba(56, 189, 248, 0.18)" : "rgba(2, 132, 199, 0.12)",
      zoneActiveStroke: isDark ? "#38bdf8" : "#0284c7",
      panelSelFill: isDark ? "rgba(251, 146, 60, 0.34)" : "rgba(234, 88, 12, 0.22)",
      panelSelStroke: isDark ? "#fb923c" : "#c2410c",
      dimStroke: isDark ? "#7dd3fc" : "#0369a1",
      dimText: isDark ? "#f1f5f9" : "#0f172a",
      pillBg: isDark ? "#0d1729" : "#ffffff",
      pillBorder: isDark ? "#334155" : "#94a3b8",
      gapStroke: isDark ? "#fbbf24" : "#b45309",
      gapText: isDark ? "#fde68a" : "#92400e",
      accentText: isDark ? "#7dd3fc" : "#0369a1",
      mutedFill: isDark ? "#132036" : "#e2e8f0",
      backFill: isDark ? "#243652" : "#cbd5e1",
    }),
    [isDark],
  );

  // Crisp CAD pill-backed dimension helper (always readable over panels/grids)
  const renderDimPill = (cx: number, cy: number, text: string, color: string, fontSize = 18, rotateDeg = 0) => {
    const estW = Math.max(36, text.length * fontSize * 0.64 + 14);
    const estH = fontSize + 10;
    return (
      <g
        transform={rotateDeg ? `rotate(${rotateDeg} ${cx} ${cy})` : undefined}
        style={{ pointerEvents: "none" }}
      >
        <rect
          x={cx - estW / 2}
          y={cy - estH / 2}
          width={estW}
          height={estH}
          rx={5}
          fill={palette.pillBg}
          stroke={color}
          strokeWidth={1.3}
        />
        <text
          x={cx}
          y={cy + fontSize * 0.34}
          textAnchor="middle"
          fontSize={fontSize}
          fontFamily="monospace"
          fontWeight={700}
          fill={color}
        >
          {text}
        </text>
      </g>
    );
  };

  const renderDimH = (x1: number, x2: number, y: number, text: string, color: string, fontSize = 18, tickExt = 10) => {
    if (x2 - x1 < 4) return null;
    const mx = (x1 + x2) / 2;
    const aw = Math.min(8, (x2 - x1) / 4);
    return (
      <g style={{ pointerEvents: "none" }}>
        <line x1={x1} y1={y - tickExt} x2={x1} y2={y + tickExt} stroke={color} strokeWidth={1.5} opacity={0.85} />
        <line x1={x2} y1={y - tickExt} x2={x2} y2={y + tickExt} stroke={color} strokeWidth={1.5} opacity={0.85} />
        <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={1.6} />
        <polygon points={`${x1},${y} ${x1 + aw},${y - aw * 0.5} ${x1 + aw},${y + aw * 0.5}`} fill={color} />
        <polygon points={`${x2},${y} ${x2 - aw},${y - aw * 0.5} ${x2 - aw},${y + aw * 0.5}`} fill={color} />
        {renderDimPill(mx, y, text, color, fontSize)}
      </g>
    );
  };

  const renderDimV = (x: number, y1: number, y2: number, text: string, color: string, fontSize = 17, tickExt = 10) => {
    const top = Math.min(y1, y2);
    const bot = Math.max(y1, y2);
    if (bot - top < 8) return null;
    const my = (top + bot) / 2;
    const aw = Math.min(8, (bot - top) / 4);
    return (
      <g style={{ pointerEvents: "none" }}>
        <line x1={x - tickExt} y1={top} x2={x + tickExt} y2={top} stroke={color} strokeWidth={1.5} opacity={0.85} />
        <line x1={x - tickExt} y1={bot} x2={x + tickExt} y2={bot} stroke={color} strokeWidth={1.5} opacity={0.85} />
        <line x1={x} y1={top} x2={x} y2={bot} stroke={color} strokeWidth={1.6} />
        <polygon points={`${x},${top} ${x - aw * 0.5},${top + aw} ${x + aw * 0.5},${top + aw}`} fill={color} />
        <polygon points={`${x},${bot} ${x - aw * 0.5},${bot - aw} ${x + aw * 0.5},${bot - aw}`} fill={color} />
        {renderDimPill(x, my, text, color, fontSize, -90)}
      </g>
    );
  };

  // Build effective rows with live drag preview (if dragging a horizontal row seam)
  const effectiveRows: RowSpec[] = useMemo(() => {
    if (!drag || drag.kind !== "row") return cabinet.rows;
    return cabinet.rows.map((r, idx) => {
      if (idx === drag.rowIdx) return { ...r, h: drag.origH1 + drag.deltaMm };
      if (idx === drag.rowIdx + 1) return { ...r, h: drag.origH2 - drag.deltaMm };
      return r;
    });
  }, [cabinet.rows, drag]);

  // Helper to get column pixel-widths after optional live column drag preview
  const getColsForRow = (row: RowSpec): ColumnSpec[] => {
    if (!drag || drag.kind !== "col" || drag.rowId !== row.id) return row.columns;
    return row.columns.map((c, idx) => {
      if (idx === drag.colIdx) return { ...c, width: drag.origW1 + drag.deltaMm };
      if (idx === drag.colIdx + 1) return { ...c, width: drag.origW2 - drag.deltaMm };
      return c;
    });
  };

  // Padding around drawing inside viewBox (in mm) — room for crisp multi-tier dims
  const padL = 96;
  const padR = 88;
  const padT = 76;
  const padB = 64;
  const geomW = viewMode === "front" ? W : D;
  const vbW = Math.max(360, geomW + padL + padR);
  const vbH = Math.max(300, H + padT + padB);
  baseVbRef.current = { w: vbW, h: vbH };
  const activeVb = computeZoomedViewBox(vbW, vbH, viewXform);

  const clientDeltaToMm = (dxPx: number, dyPx: number) => {
    const svg = svgRef.current;
    if (!svg) return { dxMm: 0, dyMm: 0 };
    const { unitsPerPx } = getMeetMapping(svg.getBoundingClientRect(), activeVb);
    return { dxMm: dxPx * unitsPerPx, dyMm: dyPx * unitsPerPx };
  };

  const snapMm = (val: number, shift: boolean) => {
    const step = shift ? 5 : 1;
    return Math.round(val / step) * step;
  };

  const startRowDrag = (rowIdx: number, e: React.PointerEvent) => {
    if (!onUpdateCabinet || stackOn(cabinet)) return;
    const r1 = cabinet.rows[rowIdx];
    const r2 = cabinet.rows[rowIdx + 1];
    if (!r1 || !r2) return;
    e.preventDefault();
    e.stopPropagation();
    const sy = e.clientY;
    const origH1 = r1.h;
    const origH2 = r2.h;
    let latestDelta = 0;
    const minRow = 60;
    const clampDelta = (raw: number) => Math.max(-(origH1 - minRow), Math.min(origH2 - minRow, raw));
    setDrag({ kind: "row", rowIdx, startY: sy, origH1, origH2, deltaMm: 0 });

    const onMove = (ev: PointerEvent) => {
      const { dyMm } = clientDeltaToMm(0, ev.clientY - sy);
      // Note: moving pointer DOWN decreases lower row height? Rows draw from bottom-to-top in cabinet coordinates (y0 rises upward, SVG Y goes downward)
      // Wait: SVG draws top-to-bottom, row 0 at bottom (max Y), so moving pointer UP (dyMm < 0) INCREASES bottom row (r1)!
      latestDelta = clampDelta(snapMm(-dyMm, ev.shiftKey));
      setDrag({ kind: "row", rowIdx, startY: sy, origH1, origH2, deltaMm: latestDelta });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (latestDelta !== 0) {
        onUpdateCabinet((c) => ({
          ...c,
          rows: c.rows.map((r, i) =>
            i === rowIdx
              ? { ...r, h: origH1 + latestDelta }
              : i === rowIdx + 1
                ? { ...r, h: origH2 - latestDelta }
                : r,
          ),
        }));
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const startColDrag = (row: RowSpec, colIdx: number, lays: ReturnType<typeof columnLayout>, e: React.PointerEvent) => {
    if (!onUpdateCabinet) return;
    const l1 = lays[colIdx];
    const l2 = lays[colIdx + 1];
    if (!l1 || !l2) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const origW1 = Math.round(l1.w);
    const origW2 = Math.round(l2.w);
    const availW = origW1 + origW2;
    let latestDelta = 0;
    const minCol = 80;
    const clampDelta = (raw: number) => Math.max(-(origW1 - minCol), Math.min(origW2 - minCol, raw));
    setDrag({ kind: "col", rowId: row.id, colIdx, startX: sx, origW1, origW2, availW, deltaMm: 0 });

    const onMove = (ev: PointerEvent) => {
      const { dxMm } = clientDeltaToMm(ev.clientX - sx, 0);
      latestDelta = clampDelta(snapMm(dxMm, ev.shiftKey));
      setDrag({ kind: "col", rowId: row.id, colIdx, startX: sx, origW1, origW2, availW, deltaMm: latestDelta });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (latestDelta !== 0) {
        onUpdateCabinet((c) => ({
          ...c,
          rows: c.rows.map((r) =>
            r.id === row.id
              ? {
                  ...r,
                  columns: r.columns.map((col, idx) =>
                    idx === colIdx
                      ? { ...col, width: origW1 + latestDelta }
                      : idx === colIdx + 1
                        ? { ...col, width: origW2 - latestDelta }
                        : col,
                  ),
                }
              : r,
          ),
        }));
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // SVG Y helper: cabinet y (from floor=0 upward to H) -> SVG y
  const sy = (cabY: number) => padT + (H - cabY);
  const isPanelSel = (key: string) => selectedPanelKey === key;

  const activeRowObj = effectiveRows.find((r) => r.id === selectedRowId) ?? effectiveRows[0];
  const activeColObj = activeRowObj?.columns.find((c) => c.id === selectedColId) ?? activeRowObj?.columns[0];

  const handleQuickSplitH = () => {
    if (!onUpdateCabinet || !activeRowObj) return;
    if (activeColObj) {
      onUpdateCabinet((c) => ({
        ...c,
        rows: c.rows.map((r) =>
          r.id === activeRowObj.id
            ? {
                ...r,
                columns: r.columns.map((col) =>
                  col.id === activeColObj.id
                    ? { ...col, ...splitColumnIntoRows(col, uid) }
                    : col,
                ),
              }
            : r,
        ),
      }));
    } else if (activeRowObj.h >= 120) {
      const h1 = Math.floor(activeRowObj.h / 2);
      const h2 = activeRowObj.h - h1;
      onUpdateCabinet((c) => {
        const idx = c.rows.findIndex((r) => r.id === activeRowObj.id);
        if (idx < 0) return c;
        const r1 = { ...c.rows[idx], h: h1 };
        const r2 = { id: uid(), h: h2, box: c.rows[idx].box, columns: [mkColumn({ shelves: 1 })] };
        return { ...c, rows: [...c.rows.slice(0, idx), r1, r2, ...c.rows.slice(idx + 1)] };
      });
    }
  };

  const handleQuickSplitV = () => {
    if (!onUpdateCabinet || !activeRowObj) return;
    onUpdateCabinet((c) => ({
      ...c,
      rows: c.rows.map((r) => {
        if (r.id !== activeRowObj.id) return r;
        const idx = selectedColId ? r.columns.findIndex((col) => col.id === selectedColId) : 0;
        const targetIdx = idx >= 0 ? idx : 0;
        const nextCols = [...r.columns];
        const autoSlide = slideDepthForCabinet(rawCarcD, c.isKitchen);
        const cloneCol = nextCols[targetIdx]?.drawers.length
          ? mkColumn({ drawers: [mkDrawer(Math.round(r.h / 2), { slideDepthCm: autoSlide })] })
          : mkColumn({ shelves: nextCols[targetIdx]?.shelves ?? 1 });
        nextCols.splice(targetIdx + 1, 0, cloneCol);
        return { ...r, columns: nextCols.map((col) => ({ ...col, width: 0 })) };
      }),
    }));
  };

  const handleEqualizeRows = () => {
    if (!onUpdateCabinet || cabinet.rows.length < 2) return;
    onUpdateCabinet((c) => {
      const n = c.rows.length;
      const base = Math.floor(BH / n);
      return {
        ...c,
        rows: c.rows.map((r, i) => ({ ...r, h: i === n - 1 ? BH - base * (n - 1) : base })),
      };
    });
  };

  // Compute row bottom elevations (cabinet coordinates from floor 0)
  let runY = kh;
  const rowGeoms = effectiveRows.map((row, ri) => {
    const yBottom = runY;
    const yTop = runY + row.h;
    runY = yTop;
    const colsForRow = getColsForRow(row);
    const rowWithPreview = colsForRow === row.columns ? row : { ...row, columns: colsForRow };
    const lays = columnLayout(cabinet, rowWithPreview, settings);
    return { row, ri, yBottom, yTop, lays };
  });

  // Top & Bottom exact rectangles based on Polyboard joint priorities (or corner W−33 / H−33 construction)
  const topY = H - T;
  const botY = kh;
  const topOverpassesLeft = isPolyCorner ? isCornerH33 : method.structure.topPriority === "overpass";
  const topOverpassesRight = isPolyCorner ? isCornerH33 : method.structure.topPriority === "overpass";
  const botOverpassesLeft = isPolyCorner ? isCornerH33 : method.structure.bottomPriority === "overpass";
  const botOverpassesRight = isPolyCorner ? isCornerH33 : method.structure.bottomPriority === "overpass";

  const leftSideH = isPolyCorner ? (isCornerH33 ? Math.max(40, BH - 2 * T) : BH) : joints.sideH;
  const leftSideBottomY = isPolyCorner ? (isCornerH33 ? kh + T : kh) : kh + joints.sideYOffset;
  const rightSideH = leftSideH;

  const topX0 = topOverpassesLeft ? 0 : T;
  const topW = W - (topOverpassesLeft ? 0 : T) - (topOverpassesRight ? 0 : T);
  const botX0 = botOverpassesLeft ? 0 : T;
  const botW = W - (botOverpassesLeft ? 0 : T) - (botOverpassesRight ? 0 : T);

  const cornerCapFill = isDark ? "rgba(14, 165, 233, 0.34)" : "rgba(14, 165, 233, 0.28)";
  const cornerCapStroke = isDark ? "#38bdf8" : "#0284c7";
  const cornerWallFill = isCornerH33
    ? (isDark ? "rgba(245, 158, 11, 0.28)" : "rgba(245, 158, 11, 0.26)")
    : (isDark ? "rgba(16, 185, 129, 0.28)" : "rgba(16, 185, 129, 0.24)");
  const cornerWallStroke = isCornerH33
    ? (isDark ? "#fbbf24" : "#d97706")
    : (isDark ? "#34d399" : "#059669");

  const selectedLabel = selectedPanelKey
    ? `Panel: ${HUMAN_PANEL_LABEL(selectedPanelKey)}`
    : activeColObj
      ? `Zone: R${effectiveRows.findIndex((r) => r.id === activeRowObj?.id) + 1} · C${(activeRowObj?.columns.findIndex((c) => c.id === activeColObj.id) ?? 0) + 1}`
      : "Cabinet Box";

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900 dark:bg-[#08101c] blueprint-grid select-none">
      {/* Top 2D Drafting Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/80 dark:border-white/[0.08] bg-[#e2eaf4] dark:bg-[#0d1526] px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-md border border-slate-300 dark:border-white/[0.1] bg-ink-900 dark:bg-ink-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode("front")}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                viewMode === "front"
                  ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold"
                  : "text-ink-300 hover:text-ink-100"
              }`}
            >
              <PanelTop size={11} /> Front
            </button>
            <button
              type="button"
              onClick={() => setViewMode("section")}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                viewMode === "section"
                  ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold"
                  : "text-ink-300 hover:text-ink-100"
              }`}
            >
              <ScanEye size={11} /> Section
            </button>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-300 dark:border-white/[0.08] bg-ink-850 dark:bg-ink-900/70 px-2 py-0.5 text-[10.5px] font-medium text-sky-700 dark:text-sky-300">
            <Layers size={11} /> {method.name}
          </span>
          {isPolyCorner && (
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                isCornerH33
                  ? "border-sky-500/45 bg-sky-500/15 text-sky-800 dark:text-sky-200"
                  : "border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
              }`}
              title={isCornerH33 ? "Top & Bottom cap full polygon; sides shortened by 2×T" : "Sides run full box height; Top & Bottom inset"}
            >
              {cornerLabel} · {isCornerH33 ? `Sides ${Math.round(leftSideH * 10) / 10}` : `Sides ${Math.round(BH)}`}
            </span>
          )}
          <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-300 dark:border-white/[0.1] bg-ink-900 text-[10.5px]">
            <button
              type="button"
              onClick={() => zoomAt(1 / 1.25)}
              title="Zoom out"
              className="px-1.5 py-0.5 text-ink-200 hover:bg-ink-800"
            >
              <ZoomOut size={12} />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom to Fit (100%)"
              className="min-w-[40px] px-1.5 py-0.5 font-mono font-semibold text-ink-100 hover:bg-ink-800"
            >
              {Math.round(viewXform.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomAt(1.25)}
              title="Zoom in"
              className="px-1.5 py-0.5 text-ink-200 hover:bg-ink-800"
            >
              <ZoomIn size={12} />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              title="Fit view"
              className="inline-flex items-center gap-0.5 border-l border-slate-300 dark:border-white/[0.1] px-1.5 py-0.5 text-ink-200 hover:bg-ink-800"
            >
              <Maximize2 size={11} /> Fit
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${
              selectedPanelKey
                ? "border-orange-500/40 bg-orange-500/12 text-orange-800 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-200"
                : "border-sky-500/35 bg-sky-500/12 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-200"
            }`}
          >
            {selectedLabel}
          </span>

          {onUpdateCabinet && viewMode === "front" && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleQuickSplitH}
                title="Split selected section into stacked rows"
                className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-white/[0.1] bg-ink-850 dark:bg-ink-900 px-2 py-0.5 text-[10.5px] font-medium text-ink-200 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300"
              >
                <Rows3 size={11} className="text-sky-600 dark:text-sky-400" /> Split H
              </button>
              <button
                type="button"
                onClick={handleQuickSplitV}
                title="Split selected row into side-by-side columns"
                className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-white/[0.1] bg-ink-850 dark:bg-ink-900 px-2 py-0.5 text-[10.5px] font-medium text-ink-200 hover:border-teal-500/50 hover:text-teal-700 dark:hover:text-teal-300"
              >
                <Columns3 size={11} className="text-teal-600 dark:text-teal-400" /> Split V
              </button>
              {cabinet.rows.length > 1 && (
                <button
                  type="button"
                  onClick={handleEqualizeRows}
                  title="Equalize row heights"
                  className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-white/[0.1] bg-ink-850 dark:bg-ink-900 px-2 py-0.5 text-[10.5px] font-medium text-ink-200 hover:border-amber-500/50 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  <ArrowDownUp size={11} className="text-amber-600 dark:text-amber-400" /> Equal
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Drafting SVG */}
      <div
        ref={viewportRef}
        className={`relative flex-1 min-h-0 overflow-hidden p-2 ${spacePan ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          const target = e.target as Element | null;
          const onBackground = target === e.currentTarget || target === svgRef.current;
          if (e.button === 1 || (e.button === 0 && (spacePan || onBackground))) {
            if (e.button === 1) e.preventDefault();
            const svg = svgRef.current;
            const rect = svg ? svg.getBoundingClientRect() : e.currentTarget.getBoundingClientRect();
            const { unitsPerPx } = getMeetMapping(rect, activeVb);
            panRef.current = { x0: e.clientX, y0: e.clientY, panX0: viewXform.panX, panY0: viewXform.panY, unitsPerPx, moved: false };
            try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
          }
        }}
        onPointerMove={(e) => {
          const p = panRef.current;
          if (!p) return;
          const dx = e.clientX - p.x0;
          const dy = e.clientY - p.y0;
          if (!p.moved && Math.hypot(dx, dy) >= 3) p.moved = true;
          if (p.moved) {
            setViewXform((prev) => ({
              ...prev,
              panX: p.panX0 - dx * p.unitsPerPx,
              panY: p.panY0 - dy * p.unitsPerPx,
            }));
          }
        }}
        onPointerUp={() => {
          panRef.current = null;
        }}
        onPointerCancel={() => {
          panRef.current = null;
        }}
        onAuxClick={(e) => { if (e.button === 1) e.preventDefault(); }}
      >
        <svg
          ref={svgRef}
          viewBox={`${activeVb.x} ${activeVb.y} ${activeVb.w} ${activeVb.h}`}
          className="h-full w-full block"
          preserveAspectRatio="xMidYMid meet"
          onClick={() => {
            onSelectPanel?.(null);
            onSelectZone?.({ cabinetId: cabinet.id });
          }}
        >
          {viewMode === "front" ? (
            <g>
              {/* Plinth / Toe Kick / Legs */}
              {kh > 0 && (
                method.structure.plinthMode === "legs" ? (
                  <g>
                    {[48, W - 48].map((lx, idx) => (
                      <g key={idx}>
                        <rect
                          x={padL + lx - 18}
                          y={sy(kh)}
                          width={36}
                          height={kh}
                          fill={palette.mutedFill}
                          stroke={palette.dimStroke}
                          strokeWidth={1.5}
                        />
                        <rect
                          x={padL + lx - 24}
                          y={sy(12)}
                          width={48}
                          height={12}
                          fill={palette.dimStroke}
                        />
                      </g>
                    ))}
                  </g>
                ) : (
                  <g>
                    <rect
                      x={padL + 5}
                      y={sy(kh)}
                      width={Math.max(20, W - 10)}
                      height={kh}
                      fill={palette.mutedFill}
                      stroke={palette.dimStroke}
                      strokeWidth={1.3}
                      strokeDasharray={method.structure.plinthMode === "separate-box" ? "6 4" : undefined}
                    />
                    <text
                      x={padL + W / 2}
                      y={sy(kh / 2) + 5}
                      textAnchor="middle"
                      fontSize={18}
                      fontFamily="monospace"
                      fill={palette.dimStroke}
                    >
                      {method.structure.plinthMode === "integrated-sides" ? `Integrated Kick ${kh}mm` : `Plinth ${kh}mm`}
                    </text>
                  </g>
                )
              )}

              {/* Back Panel fill hint inside carcass */}
              {effectiveHasBack(cabinet) && (
                <rect
                  x={padL + T}
                  y={sy(H - T)}
                  width={Math.max(10, W - 2 * T)}
                  height={Math.max(10, H - kh - 2 * T)}
                  fill={isPanelSel("back") ? palette.panelSelFill : (isDark ? "rgba(15, 23, 42, 0.45)" : "rgba(226, 232, 240, 0.45)")}
                  stroke={isPanelSel("back") ? palette.panelSelStroke : "transparent"}
                  strokeWidth={isPanelSel("back") ? 3 : 0}
                  style={{ cursor: "pointer" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPanel?.("back");
                  }}
                />
              )}

              {/* Carcass Zones, Shelves, Drawers & Doors */}
              {rowGeoms.map(({ row, ri, yBottom, lays }) => (
                <g key={row.id}>
                  {lays.map((lay) => {
                    const col = lay.col;
                    const cellX = padL + T + lay.x;
                    const cellW = lay.w;
                    const cellTopY = sy(yBottom + row.h);
                    const cellH = row.h;
                    const isZoneActive = selectedRowId === row.id && (!selectedColId || selectedColId === col.id) && !selectedPanelKey;

                    const narrowEmpty = isNarrowEmptyCabinet(cabinet);
                    const cabS = resolveCabinetShelfSettings(cabinet, settings);
                    const bank = narrowEmpty ? { y: 0, h: 0 } : drawerBank(col, row.h, settings);
                    const shelvesYs = !narrowEmpty ? shelfYsInZone(col, row.h, cabS) : [];
                    const railY = !narrowEmpty && col.rail && col.rail !== "off" ? resolveRailHeight(col, settings) : null;
                    const doorInfo = col.door ? doorDims(cellW, col.door.full ? BH : row.h, col.door, settings) : null;

                    return (
                      <g
                        key={col.id}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPanel?.(null, { boxIdx: row.box ?? 0, rowId: row.id, colId: col.id });
                          onSelectZone?.({ cabinetId: cabinet.id, boxIdx: row.box ?? 0, rowId: row.id, colId: col.id });
                        }}
                      >
                        {/* Clickable internal zone backdrop */}
                        <rect
                          x={cellX}
                          y={cellTopY}
                          width={Math.max(4, cellW)}
                          height={Math.max(4, cellH)}
                          fill={isZoneActive ? palette.zoneActiveFill : "transparent"}
                          stroke={isZoneActive ? palette.zoneActiveStroke : (isDark ? "rgba(148,163,184,0.16)" : "rgba(100,116,139,0.20)")}
                          strokeWidth={isZoneActive ? 2.5 : 1}
                          strokeDasharray={isZoneActive ? "8 4" : undefined}
                        />

                        {/* Shelves (clickable panelKey: shelf:${col.id}:${si}) + shelf-pin holes + vertical gap callouts */}
                        {shelvesYs.map((shY, si) => {
                          const pKey = `shelf:${col.id}:${si}`;
                          const sel = isPanelSel(pKey);
                          const nPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
                          const pinR = Math.max(2.2, Math.min(4.2, cabS.holeDiameter * 0.65));
                          return (
                            <g key={pKey}>
                              <rect
                                x={cellX + 2}
                                y={sy(yBottom + shY + T / 2)}
                                width={Math.max(4, cellW - 4)}
                                height={T}
                                fill={sel ? palette.panelSelFill : palette.panelFill}
                                stroke={sel ? palette.panelSelStroke : palette.panelStroke}
                                strokeWidth={sel ? 3 : 1.5}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectPanel?.(pKey, { boxIdx: row.box ?? 0, rowId: row.id, colId: col.id });
                                }}
                              />
                              {Array.from({ length: nPins }, (_, j) => {
                                const py = sy(yBottom + shY + (j - (nPins - 1) / 2) * cabS.shelfHoleSpacing);
                                return (
                                  <g key={`pin-${j}`} style={{ pointerEvents: "none" }}>
                                    <circle cx={cellX + 5} cy={py} r={pinR} fill={palette.dimStroke} opacity={0.9} />
                                    <circle cx={cellX + cellW - 5} cy={py} r={pinR} fill={palette.dimStroke} opacity={0.9} />
                                  </g>
                                );
                              })}
                            </g>
                          );
                        })}
                        {!narrowEmpty && cellW >= 64 && (() => {
                          const botDeduct = ri === 0 ? T : T / 2;
                          const topDeduct = ri === effectiveRows.length - 1 ? T : T / 2;
                          const hasDr = col.drawers.length > 0;
                          const aboveBank = col.drawerAlign !== "top";
                          const zoneH = hasDr ? Math.max(0, aboveBank ? row.h - bank.y - bank.h : bank.y) : row.h;
                          const localCenters = hasDr
                            ? shelvesYs.map((y) => y - (aboveBank ? bank.y + bank.h : 0))
                            : shelvesYs;
                          const { segments } = computeSectionClearGaps(zoneH, hasDr && aboveBank ? 0 : botDeduct, hasDr && !aboveBank ? 0 : topDeduct, localCenters.length, T, localCenters);
                          const visibleSegs = segments.filter((sg) => sg.gapMm >= 25);
                          if (visibleSegs.length === 0) return null;
                          const yBaseSeg = hasDr && aboveBank ? yBottom + bank.y + bank.h : yBottom;
                          const gx = cellX + cellW - Math.min(26, cellW * 0.2);
                          return (
                            <g style={{ pointerEvents: "none" }}>
                              {visibleSegs.map((sg, sgi) => (
                                <g key={`sgap-${col.id}-${sgi}`}>
                                  {renderDimV(
                                    gx,
                                    sy(yBaseSeg + sg.toMm),
                                    sy(yBaseSeg + sg.fromMm),
                                    `${sg.gapMm}`,
                                    palette.gapStroke,
                                    13,
                                    5,
                                  )}
                                </g>
                              ))}
                            </g>
                          );
                        })()}

                        {/* Hanging Rail */}
                        {railY !== null && (
                          <g>
                            <line
                              x1={cellX + 8}
                              y1={sy(yBottom + railY)}
                              x2={cellX + cellW - 8}
                              y2={sy(yBottom + railY)}
                              stroke={palette.dimStroke}
                              strokeWidth={5}
                              strokeLinecap="round"
                            />
                          </g>
                        )}

                        {/* Drawers (manual or auto-generated hidden drawer inner box) */}
                        {(() => {
                          const hBox = resolveHiddenDrawerBox(col, cabinet, settings, row.h);
                          const drawersToDraw = narrowEmpty ? [] : col.drawers.length > 0 ? col.drawers : hBox.effectiveDrawers;
                          if (drawersToDraw.length === 0) return null;
                          const insetPx = hBox.enabled ? Math.min(cellW * 0.25, hBox.sideInset) : 0;
                          const innerX = cellX + insetPx;
                          const innerW = Math.max(8, cellW - insetPx * 2);
                          let dy = col.drawers.length > 0 ? bank.y : 0;
                          return (
                            <g>
                              {hBox.enabled && (
                                <g>
                                  <line x1={innerX} y1={sy(yBottom + hBox.boxH)} x2={innerX} y2={sy(yBottom)} stroke="#0284c7" strokeWidth={3} strokeDasharray="6 3" />
                                  <line x1={innerX + innerW} y1={sy(yBottom + hBox.boxH)} x2={innerX + innerW} y2={sy(yBottom)} stroke="#0284c7" strokeWidth={3} strokeDasharray="6 3" />
                                </g>
                              )}
                              {drawersToDraw.map((dr) => {
                                const fTop = sy(yBottom + dy + dr.frontHeight - 2);
                                const fH = Math.max(12, dr.frontHeight - 4);
                                dy += dr.frontHeight;
                                return (
                                  <g key={dr.id}>
                                    <rect
                                      x={innerX + 3}
                                      y={fTop}
                                      width={Math.max(8, innerW - 6)}
                                      height={fH}
                                      fill={palette.drawerFill}
                                      stroke={dr.hidden ? "#0284c7" : palette.drawerStroke}
                                      strokeWidth={1.6}
                                      strokeDasharray={dr.hidden ? "5 3" : undefined}
                                    />
                                    {dr.frontMdf && (
                                      <line
                                        x1={innerX + innerW / 2 - Math.min(40, innerW * 0.2)}
                                        y1={fTop + 26}
                                        x2={innerX + innerW / 2 + Math.min(40, innerW * 0.2)}
                                        y2={fTop + 26}
                                        stroke={palette.dimStroke}
                                        strokeWidth={3}
                                        strokeLinecap="round"
                                      />
                                    )}
                                    {fH >= 38 && innerW >= 70 && renderDimPill(
                                      innerX + innerW / 2,
                                      fTop + fH / 2,
                                      dr.hidden ? `H ${Math.round(dr.frontHeight)}` : `${Math.round(dr.frontHeight)}mm`,
                                      dr.hidden ? "#0284c7" : palette.dimText,
                                      Math.min(15, Math.max(11, fH * 0.22)),
                                    )}
                                  </g>
                                );
                              })}
                            </g>
                          );
                        })()}

                        {/* Door Leaf Schematic Overlay (diagonal swing lines + clickable) */}
                        {col.door && doorInfo && !col.door.full && (
                          <g>
                            {Array.from({ length: doorInfo.count }).map((_, dj) => {
                              const leafW = cellW / doorInfo.count;
                              const lx = cellX + dj * leafW;
                              const pKey = `door:${col.id}:${dj}`;
                              const sel = isPanelSel(pKey);
                              const hingeLeft = doorInfo.count === 1 ? col.door!.swing === "left" : dj === 0;
                              const hx = hingeLeft ? lx : lx + leafW;
                              const mx = hingeLeft ? lx + leafW : lx;
                              return (
                                <g
                                  key={pKey}
                                  style={{ cursor: "pointer" }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectPanel?.(pKey, { boxIdx: row.box ?? 0, rowId: row.id, colId: col.id });
                                  }}
                                >
                                  <rect
                                    x={lx + 2}
                                    y={cellTopY + 2}
                                    width={Math.max(6, leafW - 4)}
                                    height={Math.max(6, cellH - 4)}
                                    fill={sel ? palette.panelSelFill : palette.doorFill}
                                    stroke={sel ? palette.panelSelStroke : palette.doorStroke}
                                    strokeWidth={sel ? 3 : 1.5}
                                  />
                                  {col.door!.type !== "sliding" && (
                                    <path
                                      d={`M${hx},${cellTopY + 2} L${mx},${cellTopY + cellH / 2} L${hx},${cellTopY + cellH - 2}`}
                                      fill="none"
                                      stroke={sel ? palette.panelSelStroke : palette.doorStroke}
                                      strokeWidth={1.3}
                                      strokeDasharray="6 4"
                                      opacity={0.75}
                                    />
                                  )}
                                </g>
                              );
                            })}
                          </g>
                        )}

                        {/* Internal Clear Dimension Label inside Cell (hidden when drawers show their own pills) */}
                        {(() => {
                          const hasDrawers = !narrowEmpty && col.drawers.length > 0;
                          if (hasDrawers || cellW < 44 || cellH < 30) return null;
                          return renderDimPill(
                            cellX + cellW / 2,
                            cellTopY + cellH / 2,
                            `${Math.round(cellW)}×${Math.round(row.h)}`,
                            isZoneActive ? palette.zoneActiveStroke : palette.dimText,
                            Math.min(18, Math.max(11, Math.min(cellW, cellH) * 0.13)),
                          );
                        })()}
                      </g>
                    );
                  })}

                  {/* Vertical Column Uprights (clickable + draggable!) */}
                  {lays.slice(1).map((lay, ui) => {
                    const ux = padL + T + lay.x - T;
                    const pKey = `upright:${row.id}:${lay.col.id}`;
                    const sel = isPanelSel(pKey);
                    return (
                      <g key={pKey}>
                        <rect
                          x={ux}
                          y={sy(yBottom + row.h)}
                          width={T}
                          height={row.h}
                          fill={sel ? palette.panelSelFill : palette.panelFill}
                          stroke={sel ? palette.panelSelStroke : palette.panelStroke}
                          strokeWidth={sel ? 3 : 1.5}
                          style={{ cursor: onUpdateCabinet ? "ew-resize" : "pointer" }}
                          onPointerDown={(e) => startColDrag(row, ui, lays, e)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPanel?.(pKey, { boxIdx: row.box ?? 0, rowId: row.id });
                          }}
                        />
                        {onUpdateCabinet && (
                          <circle
                            cx={ux + T / 2}
                            cy={sy(yBottom + row.h / 2)}
                            r={6}
                            fill={palette.panelStroke}
                            style={{ pointerEvents: "none" }}
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Horizontal Row Divider Shelf above this row (except top-most row) */}
                  {ri < effectiveRows.length - 1 && (() => {
                    const nextRow = effectiveRows[ri + 1]!;
                    const pKey = `row:${nextRow.id}`;
                    const sel = isPanelSel(pKey);
                    const ry = sy(yBottom + row.h + T / 2);
                    return (
                      <g key={pKey}>
                        <rect
                          x={padL + T}
                          y={ry}
                          width={Math.max(10, W - 2 * T)}
                          height={T}
                          fill={sel ? palette.panelSelFill : palette.panelFill}
                          stroke={sel ? palette.panelSelStroke : palette.panelStroke}
                          strokeWidth={sel ? 3 : 1.5}
                          style={{ cursor: onUpdateCabinet && !stackOn(cabinet) ? "ns-resize" : "pointer" }}
                          onPointerDown={(e) => startRowDrag(ri, e)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPanel?.(pKey, { boxIdx: nextRow.box ?? 0, rowId: nextRow.id });
                          }}
                        />
                        {onUpdateCabinet && !stackOn(cabinet) && (
                          <rect
                            x={padL + W / 2 - 14}
                            y={ry + T / 2 - 4}
                            width={28}
                            height={8}
                            rx={3}
                            fill={palette.panelStroke}
                            style={{ pointerEvents: "none" }}
                          />
                        )}
                      </g>
                    );
                  })()}
                </g>
              ))}

              {/* Structural Outer Carcass Panels (Overpass vs Underpass accurate) */}
              {/* Left Side */}
              <rect
                x={padL}
                y={sy(leftSideBottomY + leftSideH)}
                width={T}
                height={leftSideH}
                fill={isPanelSel("side-L") ? palette.panelSelFill : isPolyCorner ? cornerWallFill : palette.panelFill}
                stroke={isPanelSel("side-L") ? palette.panelSelStroke : isPolyCorner ? cornerWallStroke : palette.panelStroke}
                strokeWidth={isPanelSel("side-L") ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanel?.("side-L");
                }}
              />
              {/* Right Side */}
              <rect
                x={padL + W - T}
                y={sy(leftSideBottomY + rightSideH)}
                width={T}
                height={rightSideH}
                fill={isPanelSel("side-R") ? palette.panelSelFill : isPolyCorner ? cornerWallFill : palette.panelFill}
                stroke={isPanelSel("side-R") ? palette.panelSelStroke : isPolyCorner ? cornerWallStroke : palette.panelStroke}
                strokeWidth={isPanelSel("side-R") ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanel?.("side-R");
                }}
              />
              {/* Top Panel */}
              <rect
                x={padL + topX0}
                y={sy(topY + T)}
                width={Math.max(10, topW)}
                height={T}
                fill={isPanelSel("top") ? palette.panelSelFill : isPolyCorner ? cornerCapFill : palette.panelFill}
                stroke={isPanelSel("top") ? palette.panelSelStroke : isPolyCorner ? cornerCapStroke : palette.panelStroke}
                strokeWidth={isPanelSel("top") ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanel?.("top");
                }}
              />
              {/* Bottom Panel */}
              <rect
                x={padL + botX0}
                y={sy(botY + T)}
                width={Math.max(10, botW)}
                height={T}
                fill={isPanelSel("bottom") ? palette.panelSelFill : isPolyCorner ? cornerCapFill : palette.panelFill}
                stroke={isPanelSel("bottom") ? palette.panelSelStroke : isPolyCorner ? cornerCapStroke : palette.panelStroke}
                strokeWidth={isPanelSel("bottom") ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPanel?.("bottom");
                }}
              />
              {isPolyCorner && (
                <g style={{ pointerEvents: "none" }}>
                  {renderDimPill(
                    padL + W / 2,
                    sy(H - T - 32),
                    isCornerH33
                      ? `${cornerLabel} · FULL T/B · SIDES ${Math.round(leftSideH * 10) / 10}`
                      : `${cornerLabel} · INSET T/B · SIDES ${Math.round(BH)}`,
                    isCornerH33 ? cornerCapStroke : cornerWallStroke,
                    14,
                  )}
                </g>
              )}

              {/* Kitchen Sink Front Vertical Apron Hint */}
              {isSinkBox && (
                <rect
                  x={padL + topX0}
                  y={sy(H - T)}
                  width={Math.max(10, topW)}
                  height={Math.min(BH - 2 * T, topRailD)}
                  fill={isPanelSel("top") ? palette.panelSelFill : (isDark ? "rgba(56, 189, 248, 0.12)" : "rgba(2, 132, 199, 0.10)")}
                  stroke={palette.accentText}
                  strokeWidth={1.4}
                  strokeDasharray="6 4"
                  style={{ pointerEvents: "none" }}
                />
              )}

              {/* Overall & Multi-Tier Technical Dimension Lines */}
              {/* Top Overall Width */}
              {renderDimH(padL, padL + W, padT - 44, `${Math.round(W)} mm`, palette.dimText, 19, 10)}

              {/* Column Clear Widths + Divider Thickness Chain */}
              {(() => {
                const topRow = rowGeoms[rowGeoms.length - 1];
                if (!topRow) return null;
                return (
                  <g style={{ pointerEvents: "none" }}>
                    {topRow.lays.map((lay, li) => (
                      <g key={li}>
                        {renderDimH(
                          padL + T + lay.x,
                          padL + T + lay.x + lay.w,
                          padT - 16,
                          `${Math.round(lay.w)}`,
                          palette.accentText,
                          14,
                          6,
                        )}
                        {!lay.last && lay.w >= 40 && (
                          <text
                            x={padL + T + lay.x + lay.w + T / 2}
                            y={padT - 26}
                            textAnchor="middle"
                            fontSize={10}
                            fontFamily="monospace"
                            fontWeight={700}
                            fill={palette.gapText}
                          >
                            {T}
                          </text>
                        )}
                      </g>
                    ))}
                  </g>
                );
              })()}

              {/* Left Overall Height Dimension */}
              {renderDimV(padL - 42, padT, padT + H, `${Math.round(H)} mm`, palette.dimText, 19, 10)}

              {/* Right Row Heights & Kick Chain Dimension */}
              <g style={{ pointerEvents: "none" }}>
                {rowGeoms.map(({ row, yBottom, yTop }) => (
                  <g key={`rdim-${row.id}`}>
                    {renderDimV(
                      padL + W + 34,
                      sy(yTop),
                      sy(yBottom),
                      `${Math.round(row.h)}`,
                      palette.accentText,
                      15,
                      8,
                    )}
                  </g>
                ))}
                {kh > 0 &&
                  renderDimV(
                    padL + W + 34,
                    sy(kh),
                    sy(0),
                    `K${Math.round(kh)}`,
                    palette.gapText,
                    13,
                    6,
                  )}
              </g>

              {/* Box Type / Joint / Rail Mode Footer */}
              <text x={padL + W / 2} y={padT + H + 34} textAnchor="middle" fontSize={15} fontFamily="monospace" fontWeight={600} fill={palette.accentText}>
                {isPolyCorner
                  ? `Corner ${cornerLabel} · ${isCornerH33 ? `Top/Bot FULL · Sides BH−${d2T} (${Math.round(leftSideH * 10) / 10})` : `Sides FULL (${Math.round(BH)}) · Top/Bot INSET`}`
                  : isSinkBox
                    ? `Kitchen Sink · Bot ${Math.round(joints.bottomW)} · Top 3× ${Math.round(joints.topW)}×${Math.round(topRailD)}`
                    : `Top: ${topRailsMode ? `2×${Math.round(topRailD)}` : method.structure.topPriority.toUpperCase()} · Bot: ${botRailsMode ? `2×${Math.round(botRailD)}` : method.structure.bottomPriority.toUpperCase()}`}
                {` · Back: ${effectiveHasBack(cabinet) ? method.structure.backMode.toUpperCase() : "NONE"}`}
              </text>
            </g>
          ) : (
            /* SIDE CROSS-SECTION VIEW (Rear Z=0 -> Front Z=D) */
            <g>
              {(() => {
                const backThk = !effectiveHasBack(cabinet) ? 0 : cabinet.backMaterial === "plywood" ? T : settings.backThk;
                const backInset = joints.backInsetFromRear;
                const doorThk = cabinet.hasFronts !== false ? settings.mdfThk : 0;
                const xRear = padL;
                const xCarcFront = padL + carcD;
                const xFrontDoor = padL + D;

                return (
                  <g>
                    {/* Top Panel Section (Full / 2-Rail Stretchers / 3-Part Kitchen Sink) */}
                    {(() => {
                      const backOff = method.structure.backMode === "applied" && effectiveHasBack(cabinet) ? backThk : 0;
                      const selTop = isPanelSel("top");
                      const onTopClick = (e: React.MouseEvent) => {
                        e.stopPropagation();
                        onSelectPanel?.("top");
                      };
                      const fill = selTop ? palette.panelSelFill : palette.panelFill;
                      const stroke = selTop ? palette.panelSelStroke : palette.panelStroke;
                      if (isSinkBox) {
                        const rd = Math.min(carcD, topRailD);
                        return (
                          <g style={{ cursor: "pointer" }} onClick={onTopClick}>
                            {/* Rear flat rail */}
                            <rect x={xRear + backOff} y={sy(H)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selTop ? 3.5 : 1.8} />
                            {/* Front flat rail */}
                            <rect x={xRear + Math.max(0, carcD - rd)} y={sy(H)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selTop ? 3.5 : 1.8} />
                            {/* Front vertical apron */}
                            <rect x={xRear + Math.max(0, carcD - T)} y={sy(H - T)} width={T} height={Math.max(10, rd)} fill={fill} stroke={stroke} strokeWidth={selTop ? 3.5 : 1.8} />
                          </g>
                        );
                      }
                      if (topRailsMode) {
                        const rd = Math.min(carcD, topRailD);
                        return (
                          <g style={{ cursor: "pointer" }} onClick={onTopClick}>
                            <rect x={xRear + backOff} y={sy(H)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selTop ? 3.5 : 1.8} />
                            <rect x={xRear + Math.max(0, carcD - rd)} y={sy(H)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selTop ? 3.5 : 1.8} />
                          </g>
                        );
                      }
                      return (
                        <rect
                          x={xRear + backOff + (isPolyCorner && !isCornerH33 ? T : 0)}
                          y={sy(H)}
                          width={Math.max(20, carcD - backOff - (isPolyCorner && !isCornerH33 ? 2 * T : 0))}
                          height={T}
                          fill={selTop ? palette.panelSelFill : isPolyCorner ? cornerCapFill : fill}
                          stroke={selTop ? palette.panelSelStroke : isPolyCorner ? cornerCapStroke : stroke}
                          strokeWidth={selTop ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                          style={{ cursor: "pointer" }}
                          onClick={onTopClick}
                        />
                      );
                    })()}

                    {/* Bottom Panel Section (Full / 2-Rail Stretchers) */}
                    {(() => {
                      const backOff = method.structure.backMode === "applied" && effectiveHasBack(cabinet) ? backThk : 0;
                      const selBot = isPanelSel("bottom");
                      const onBotClick = (e: React.MouseEvent) => {
                        e.stopPropagation();
                        onSelectPanel?.("bottom");
                      };
                      const fill = selBot ? palette.panelSelFill : palette.panelFill;
                      const stroke = selBot ? palette.panelSelStroke : palette.panelStroke;
                      if (botRailsMode) {
                        const rd = Math.min(carcD, botRailD);
                        return (
                          <g style={{ cursor: "pointer" }} onClick={onBotClick}>
                            <rect x={xRear + backOff} y={sy(kh + T)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selBot ? 3.5 : 1.8} />
                            <rect x={xRear + Math.max(0, carcD - rd)} y={sy(kh + T)} width={Math.max(10, rd)} height={T} fill={fill} stroke={stroke} strokeWidth={selBot ? 3.5 : 1.8} />
                          </g>
                        );
                      }
                      return (
                        <rect
                          x={xRear + backOff + (isPolyCorner && !isCornerH33 ? T : 0)}
                          y={sy(kh + T)}
                          width={Math.max(20, carcD - backOff - (isPolyCorner && !isCornerH33 ? 2 * T : 0))}
                          height={T}
                          fill={selBot ? palette.panelSelFill : isPolyCorner ? cornerCapFill : fill}
                          stroke={selBot ? palette.panelSelStroke : isPolyCorner ? cornerCapStroke : stroke}
                          strokeWidth={selBot ? 3.5 : isPolyCorner ? 2.4 : 1.8}
                          style={{ cursor: "pointer" }}
                          onClick={onBotClick}
                        />
                      );
                    })()}

                    {/* Side Panel Ghost Profile */}
                    <rect
                      x={xRear}
                      y={sy(leftSideBottomY + leftSideH)}
                      width={carcD}
                      height={leftSideH}
                      fill={isPanelSel("side-L") ? palette.panelSelFill : "transparent"}
                      stroke={isPanelSel("side-L") ? palette.panelSelStroke : isPolyCorner ? cornerWallStroke : palette.panelStroke}
                      strokeWidth={isPanelSel("side-L") ? 3.5 : isPolyCorner ? 2.4 : 1.5}
                      strokeDasharray={isPanelSel("side-L") || isPolyCorner ? undefined : "6 4"}
                      style={{ cursor: "pointer" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPanel?.("side-L");
                      }}
                    />
                    {isPolyCorner && (
                      <g style={{ pointerEvents: "none" }}>
                        {renderDimPill(
                          xRear + carcD / 2,
                          sy(leftSideBottomY + leftSideH / 2),
                          isCornerH33 ? `${cornerLabel} · WALL ${Math.round(leftSideH * 10) / 10}` : `${cornerLabel} · WALL ${Math.round(BH)}`,
                          cornerWallStroke,
                          14,
                        )}
                      </g>
                    )}

                    {/* Back Panel & Dado Groove Zone */}
                    {effectiveHasBack(cabinet) && backThk > 0 && (
                      <rect
                        x={xRear + backInset}
                        y={sy(H - (method.structure.backMode === "grooved" ? T - method.structure.backGrooveDepthMm : 0))}
                        width={Math.max(4, backThk)}
                        height={Math.max(20, H - kh - (method.structure.backMode === "grooved" ? 2 * (T - method.structure.backGrooveDepthMm) : 0))}
                        fill={isPanelSel("back") ? palette.panelSelFill : palette.backFill}
                        stroke={isPanelSel("back") ? palette.panelSelStroke : palette.panelStroke}
                        strokeWidth={isPanelSel("back") ? 3.5 : 1.8}
                        style={{ cursor: "pointer" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPanel?.("back");
                        }}
                      />
                    )}

                    {/* Toe Kick Section (side panel (D - 75 - T) + front plank 75mm behind outer front D) */}
                    {kh > 0 && (() => {
                      const kickSideW = Math.max(20, D - 75 - T);
                      return (
                        <g>
                          <rect
                            x={xRear}
                            y={sy(kh)}
                            width={kickSideW}
                            height={kh}
                            fill={palette.mutedFill}
                            stroke={palette.dimStroke}
                            strokeWidth={1.2}
                            strokeDasharray="4 3"
                          />
                          <rect
                            x={xRear + kickSideW}
                            y={sy(kh)}
                            width={T}
                            height={kh}
                            fill={palette.mutedFill}
                            stroke={palette.dimStroke}
                            strokeWidth={1.6}
                          />
                        </g>
                      );
                    })()}

                    {/* Internal Shelves & Row Dividers in Cross-Section */}
                    {!narrowEmpty && rowGeoms.map(({ row, ri, yBottom }) => (
                      <g key={row.id}>
                        {ri < rowGeoms.length - 1 && (
                          <rect
                            x={xRear + backInset + backThk + 2}
                            y={sy(yBottom + row.h + T / 2)}
                            width={Math.max(20, carcD - backInset - backThk - 4)}
                            height={T}
                            fill={palette.panelFill}
                            stroke={palette.panelStroke}
                            strokeWidth={1.5}
                          />
                        )}
                        {row.columns[0] && (() => {
                          const cabSSide = resolveCabinetShelfSettings(cabinet, settings);
                          const sideYs = shelfYsInZone(row.columns[0]!, row.h, cabSSide);
                          const nSidePins = Math.max(1, Math.round(cabSSide.shelfHolesPerSide));
                          const sidePinR = Math.max(2.2, Math.min(4.2, cabSSide.holeDiameter * 0.65));
                          const xPinRear = xRear + backInset + backThk + cabSSide.shelfHoleCenter;
                          const xPinFront = Math.max(xPinRear + 16, xFrontDoor - cabSSide.shelfHoleCenter);
                          return sideYs.map((shY, si) => (
                            <g key={si}>
                              <rect
                                x={xRear + backInset + backThk + 4}
                                y={sy(yBottom + shY + T / 2)}
                                width={Math.max(20, carcD - backInset - backThk - 14)}
                                height={T}
                                fill={palette.panelFill}
                                stroke={palette.panelStroke}
                                strokeWidth={1.4}
                              />
                              {Array.from({ length: nSidePins }, (_, j) => {
                                const py = sy(yBottom + shY + (j - (nSidePins - 1) / 2) * cabSSide.shelfHoleSpacing);
                                return (
                                  <g key={`spin-${j}`} style={{ pointerEvents: "none" }}>
                                    <circle cx={xPinRear} cy={py} r={sidePinR} fill={palette.dimStroke} opacity={0.9} />
                                    <circle cx={xPinFront} cy={py} r={sidePinR} fill={palette.dimStroke} opacity={0.9} />
                                  </g>
                                );
                              })}
                            </g>
                          ));
                        })()}
                      </g>
                    ))}

                    {/* Front Door / Drawer Overlay */}
                    {doorThk > 0 && (
                      <rect
                        x={xFrontDoor - doorThk}
                        y={sy(H - 2)}
                        width={doorThk}
                        height={Math.max(20, H - kh - 4)}
                        fill={palette.doorFill}
                        stroke={palette.doorStroke}
                        strokeWidth={1.8}
                      />
                    )}

                    {/* Pill-backed Depth & Height Dimensions */}
                    {renderDimH(xRear, xFrontDoor, padT - 44, `D ${Math.round(D)} mm`, palette.dimText, 18, 10)}
                    {renderDimH(xRear, xCarcFront, padT - 16, `Carcass ${carcD}`, palette.accentText, 14, 6)}
                    {renderDimV(padL - 42, padT, padT + H, `${Math.round(H)} mm`, palette.dimText, 18, 10)}
                    {BH > T * 2 + 20 &&
                      renderDimV(
                        xRear + backInset + backThk + 34,
                        sy(H - T),
                        sy(kh + T),
                        `Clear ${Math.round(BH - 2 * T)}`,
                        palette.gapText,
                        13,
                        6,
                      )}
                    {renderDimV(xFrontDoor + 34, sy(H), sy(kh), `Box ${Math.round(BH)}`, palette.accentText, 14, 7)}
                    {kh > 0 && renderDimV(xFrontDoor + 34, sy(kh), sy(0), `K${Math.round(kh)}`, palette.gapText, 13, 6)}

                    {/* Rear / Front labels */}
                    <text x={xRear + 4} y={padT + H + 30} fontSize={14} fontFamily="monospace" fontWeight={600} fill={palette.dimStroke}>
                      {`REAR (Back: ${effectiveHasBack(cabinet) ? method.structure.backMode : "NONE"})`}
                    </text>
                    <text x={xCarcFront} y={padT + H + 30} textAnchor="end" fontSize={14} fontFamily="monospace" fontWeight={600} fill={palette.accentText}>
                      {isPolyCorner
                        ? `${cornerLabel} (${isCornerH33 ? "FULL T/B" : "FULL SIDES"}) · FRONT →`
                        : isSinkBox
                          ? `SINK 3×${Math.round(topRailD)} · FRONT →`
                          : topRailsMode
                            ? `TOP 2×${Math.round(topRailD)} · FRONT →`
                            : "FRONT →"}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}
        </svg>
        {viewXform.zoom !== 1 && (
          <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white tabular-nums">
            {Math.round(viewXform.zoom * 100)}% · Vector Zoom · Drag background to pan
          </div>
        )}

        {/* Live Dragging Readout Chip */}
        {drag && (
          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-md border border-sky-500/50 bg-ink-850 dark:bg-[#0d1526] px-3 py-1 font-mono text-[11.5px] font-semibold text-sky-700 dark:text-sky-300 shadow-lg">
            {drag.kind === "row"
              ? `R${drag.rowIdx + 1}: ${Math.round(drag.origH1 + drag.deltaMm)}mm · R${drag.rowIdx + 2}: ${Math.round(drag.origH2 - drag.deltaMm)}mm`
              : `C${drag.colIdx + 1}: ${Math.round(drag.origW1 + drag.deltaMm)}mm · C${drag.colIdx + 2}: ${Math.round(drag.origW2 - drag.deltaMm)}mm`}
          </div>
        )}
      </div>
    </div>
  );
}
