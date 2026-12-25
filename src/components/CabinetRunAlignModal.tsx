import { useMemo, useState } from "react";
import {
  AlignHorizontalJustifyStart,
  ArrowLeftRight,
  ArrowUpDown,
  LayoutGrid,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { Cabinet, CabinetGridCell, CabinetRun, GridColumnAlign, ProjectInfo, Settings } from "../types";
import { uid } from "../lib/defaults";
import { collectRunCabinetIds, resetRunShelfAlignment, type DatumAnchorSource } from "../lib/shelfAlignment";
import {
  applyGridAndAlignShelves,
  applyGridLayoutToCabinets,
  computeGridRunShelfAlignment,
  getRowGapMm,
  normalizeRunGridCells,
  placeOrSwapCabinetInGrid,
  removeCabinetFromRunCells,
  syncRunCabinetIdsFromCells,
} from "../lib/cabinetGrid";
import { emitToast } from "../lib/toast";
import { Btn } from "./ui";

const SOURCE_LABEL: Record<DatumAnchorSource, string> = {
  "drawer-top": "Drawer top",
  "rail-shelf": "Rail clearance",
  "row-divider": "Row divider",
  "free-shelf": "Shelf",
};

interface CabinetRunAlignModalProps {
  open: boolean;
  onClose: () => void;
  cabinets: Cabinet[];
  settings: Settings;
  project: ProjectInfo;
  setProject: React.Dispatch<React.SetStateAction<ProjectInfo>>;
  setCabinets: (fn: (c: Cabinet[]) => Cabinet[]) => void;
  initialRunId?: string | null;
  activeCabinetId?: string | null;
}

export function CabinetRunAlignModal({
  open,
  onClose,
  cabinets,
  settings,
  project,
  setProject,
  setCabinets,
  initialRunId,
  activeCabinetId,
}: CabinetRunAlignModalProps) {
  const runs = project.cabinetRuns ?? [];
  const [selectedRunId, setSelectedRunId] = useState<string | null>(
    () => initialRunId ?? runs[0]?.id ?? null,
  );
  const effectiveRunId = runs.some((r) => r.id === selectedRunId)
    ? selectedRunId
    : runs[0]?.id ?? null;
  const activeRun = runs.find((r) => r.id === effectiveRunId) ?? null;

  const [extraRows, setExtraRows] = useState(0);
  const [extraCols, setExtraCols] = useState(0);
  const [armedCabId, setArmedCabId] = useState<string | null>(null);
  const [dragCabId, setDragCabId] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<{ row: number; col: number } | null>(null);

  const cabById = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);

  const updateRun = (runId: string, updater: (r: CabinetRun) => CabinetRun) => {
    setProject((prev) => ({
      ...prev,
      cabinetRuns: (prev.cabinetRuns ?? []).map((r) => (r.id === runId ? updater(r) : r)),
    }));
  };

  const commitCells = (run: CabinetRun, nextCells: CabinetGridCell[]) => {
    updateRun(run.id, (r) => ({
      ...r,
      gridCells: nextCells,
      cabinetIds: syncRunCabinetIdsFromCells(nextCells),
    }));
  };

  const handleCreateRun = () => {
    const nextIdx = runs.length + 1;
    const starter = activeCabinetId && cabById.has(activeCabinetId) ? activeCabinetId : null;
    const created: CabinetRun = {
      id: uid(),
      name: `Run ${nextIdx}`,
      cabinetIds: starter ? [starter] : [],
      gridCells: starter ? [{ cabinetId: starter, row: 0, col: 0 }] : [],
      colGapMm: 0,
      defaultRowGapMm: 0,
      columnAlign: "left",
      toleranceMm: 40,
      lockAnchors: true,
    };
    setProject((prev) => ({
      ...prev,
      cabinetRuns: [...(prev.cabinetRuns ?? []), created],
    }));
    setSelectedRunId(created.id);
    setExtraRows(1);
    setExtraCols(2);
    setArmedCabId(null);
  };

  const handleDeleteRun = (runId: string) => {
    const deleted = runs.find((r) => r.id === runId);
    const affectedIds = collectRunCabinetIds(deleted);
    const remaining = runs.filter((r) => r.id !== runId);
    setProject((prev) => ({ ...prev, cabinetRuns: remaining }));
    if (affectedIds.length > 0) {
      setCabinets((curr) => resetRunShelfAlignment(curr, affectedIds));
    }
    setSelectedRunId(remaining[0]?.id ?? null);
    setArmedCabId(null);
    emitToast(
      affectedIds.length > 0
        ? `Deleted ${deleted?.name ?? "run"} and reset shelves to Auto on ${affectedIds.length} cabinet${affectedIds.length === 1 ? "" : "s"}.`
        : `Deleted ${deleted?.name ?? "run"}.`,
      "ok",
    );
  };

  const solved = useMemo(() => {
    if (!activeRun) return null;
    return computeGridRunShelfAlignment(activeRun, cabinets, settings);
  }, [activeRun, cabinets, settings]);

  const normalizedCells = useMemo(() => {
    if (!activeRun) return [];
    return normalizeRunGridCells(activeRun, cabinets);
  }, [activeRun, cabinets]);

  const cellBySlot = useMemo(() => {
    const m = new Map<string, CabinetGridCell>();
    for (const c of normalizedCells) m.set(`${c.row}:${c.col}`, c);
    return m;
  }, [normalizedCells]);

  const placedIds = useMemo(
    () => new Set(normalizedCells.map((c) => c.cabinetId)),
    [normalizedCells],
  );

  const unplacedCabinets = useMemo(
    () => cabinets.filter((c) => !placedIds.has(c.id)),
    [cabinets, placedIds],
  );

  // Visible grid dimensions (always offer at least 2 rows x 3 cols for instant stacking & side-by-side placement)
  const displayRows = Math.max(2, (solved?.rowCount ?? 0) + extraRows);
  const displayCols = Math.max(3, (solved?.colCount ?? 0) + extraCols);
  const rowIndicesTopDown = Array.from({ length: displayRows }, (_, i) => displayRows - 1 - i);
  const colIndices = Array.from({ length: displayCols }, (_, i) => i);

  if (!open) return null;

  const handlePlaceAt = (cabId: string, row: number, col: number) => {
    if (!activeRun) return;
    const nextCells = placeOrSwapCabinetInGrid(normalizedCells, cabId, row, col);
    commitCells(activeRun, nextCells);
    setArmedCabId(null);
    setDragCabId(null);
    setHoverSlot(null);
  };

  const handleRemoveCab = (cabId: string) => {
    if (!activeRun) return;
    commitCells(activeRun, removeCabinetFromRunCells(normalizedCells, cabId));
    if (armedCabId === cabId) setArmedCabId(null);
  };

  const handleRowGapChange = (row: number, value: number) => {
    if (!activeRun || row <= 0) return;
    const clean = Math.max(0, Math.min(2000, Math.round(value)));
    updateRun(activeRun.id, (r) => ({
      ...r,
      rowGapsMm: { ...(r.rowGapsMm ?? {}), [row]: clean },
    }));
  };

  const handleApplyLayoutOnly = () => {
    if (!solved || solved.placements.length === 0 || !activeRun) return;
    setCabinets((curr) => applyGridLayoutToCabinets(curr, solved.placements));
    emitToast(
      `Positioned ${solved.placements.length} cabinet${solved.placements.length === 1 ? "" : "s"} in 2D Elevation from ${activeRun.name}.`,
      "ok",
    );
    onClose();
  };

  const handleApplyGridAndAlign = () => {
    if (!solved || solved.placements.length === 0 || !activeRun) return;
    setCabinets((curr) => applyGridAndAlignShelves(curr, solved));
    emitToast(
      `Updated ${solved.placements.length} cabinet${solved.placements.length === 1 ? "" : "s"} & aligned ${solved.summary.alignedShelves} shelf${solved.summary.alignedShelves === 1 ? "" : "s"} across ${activeRun.name}.`,
      "ok",
    );
    onClose();
  };

  const handleReset = () => {
    if (!activeRun || normalizedCells.length === 0) return;
    setCabinets((curr) => resetRunShelfAlignment(curr, normalizedCells.map((c) => c.cabinetId)));
    emitToast(`Reset shelves to Auto for ${activeRun.name}.`, "ok");
  };

  // To-scale live SVG elevation schematic driven directly by solved { x, y }
  const schematic = (() => {
    if (!solved || solved.placements.length === 0) return null;
    const minX = Math.min(...solved.placements.map((p) => p.x));
    const maxX = Math.max(...solved.placements.map((p) => p.x + p.width));
    const spanW = Math.max(300, maxX - minX);
    const maxH = Math.max(
      900,
      ...solved.placements.map((p) => p.y + p.height),
      ...solved.rowPlans.flatMap((rp) => rp.plan.datums.map((d) => d.floorY + 120)),
    );
    const padLeft = 78;
    const padRight = 56;
    const padTop = 34;
    const padBottom = 38;
    const drawW = 780;
    const drawH = 260;
    const scale = Math.min(drawW / spanW, drawH / maxH);
    const svgW = padLeft + spanW * scale + padRight;
    const svgH = padTop + maxH * scale + padBottom;
    const floorPx = padTop + maxH * scale;
    return { svgW, svgH, floorPx, scale, minX, spanW, padLeft };
  })();

  const activeMoveCabId = dragCabId ?? armedCabId;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cabinet Layout Grid and Shelf Alignment"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-[1140px] flex-col overflow-hidden rounded-[6px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0d1420] text-ink-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <LayoutGrid size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold leading-tight text-ink-100">
                Cabinet Layout Grid &amp; Shelf Alignment
              </h2>
              <p className="text-[11px] text-ink-400 truncate">
                Place right to link side-by-side · Place above to stack &amp; snap edges · Applying updates 2D Elevation and aligns each row
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-[4px] p-1 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Run & Grid Controls Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#09101b] p-2.5">
            {runs.length > 0 ? (
              <>
                <select
                  aria-label="Select run group"
                  className="inp !w-auto min-w-[148px] !py-1 text-[12px]"
                  value={activeRun?.id ?? ""}
                  onChange={(e) => {
                    setSelectedRunId(e.target.value);
                    setArmedCabId(null);
                  }}
                >
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.cabinetIds.length})
                    </option>
                  ))}
                </select>
                {activeRun && (
                  <input
                    type="text"
                    aria-label="Run name"
                    className="inp !w-[140px] !py-1 text-[12px]"
                    value={activeRun.name}
                    onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, name: e.target.value }))}
                  />
                )}
              </>
            ) : (
              <span className="text-[12px] text-ink-400 px-1">
                Create a run to start placing cabinets on the grid.
              </span>
            )}
            <Btn size="sm" variant="primary" onClick={handleCreateRun}>
              <Plus size={13} /> New Run
            </Btn>
            {activeRun && (
              <Btn size="sm" variant="danger" onClick={() => handleDeleteRun(activeRun.id)}>
                <Trash2 size={12} /> Delete
              </Btn>
            )}

            {activeRun && (
              <div className="ml-auto flex flex-wrap items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1.5 text-ink-300" title="Horizontal edge snap when stacking cabinets of different widths in the same column">
                  <span>Edge snap</span>
                  <select
                    aria-label="Column edge alignment"
                    className="inp !w-[76px] !py-0.5 !px-1.5 text-[11px]"
                    value={activeRun.columnAlign ?? "left"}
                    onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, columnAlign: e.target.value as GridColumnAlign }))}
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label className="flex items-center gap-1 text-ink-300" title="Horizontal gap between adjacent grid columns (mm)">
                  <span>Col gap</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step={10}
                    className="inp !w-[56px] !py-0.5 !px-1.5 font-mono tabular-nums text-[11px]"
                    value={activeRun.colGapMm ?? 0}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateRun(activeRun.id, (r) => ({ ...r, colGapMm: Math.max(0, Math.min(500, Math.round(v))) }));
                    }}
                  />
                  <span className="text-ink-400">mm</span>
                </label>
                <label className="flex items-center gap-1 text-ink-300" title="Merge shelf datum candidates within this vertical tolerance (mm)">
                  <span>Tolerance</span>
                  <input
                    type="number"
                    min={5}
                    max={250}
                    step={5}
                    className="inp !w-[56px] !py-0.5 !px-1.5 font-mono tabular-nums text-[11px]"
                    value={activeRun.toleranceMm ?? 40}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateRun(activeRun.id, (r) => ({ ...r, toleranceMm: Math.max(5, Math.min(250, Math.round(v))) }));
                    }}
                  />
                  <span className="text-ink-400">mm</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-ink-300">
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5"
                    checked={activeRun.lockAnchors !== false}
                    onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, lockAnchors: e.target.checked }))}
                  />
                  <span>Lock drawer &amp; rail</span>
                </label>
              </div>
            )}
          </div>

          {!activeRun ? (
            <div className="flex flex-col items-center justify-center rounded-[5px] border border-dashed border-slate-300 dark:border-white/[0.12] py-12 text-center">
              <LayoutGrid size={28} className="text-ink-400 mb-2" />
              <p className="text-[13px] font-medium text-ink-200">Arrange your wall on a simple grid</p>
              <p className="mt-1 max-w-md text-[11.5px] text-ink-400">
                Drop cabinets next to each other to align shelves horizontally across the row, and drop cabinets above others to stack and snap their edges automatically.
              </p>
              <Btn size="sm" variant="primary" className="mt-4" onClick={handleCreateRun}>
                <Plus size={13} /> New Run
              </Btn>
            </div>
          ) : (
            <div className="grid gap-3.5 lg:grid-cols-[248px_1fr]">
              {/* Left: Unplaced Cabinets Tray */}
              <div className="flex flex-col rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#09101b]">
                <div className="border-b border-slate-200 dark:border-white/[0.07] px-3 py-2 flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
                    Unplaced ({unplacedCabinets.length})
                  </span>
                  {armedCabId && (
                    <button
                      type="button"
                      onClick={() => setArmedCabId(null)}
                      className="text-[10px] text-sky-700 dark:text-sky-300 hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div className="p-2 text-[10.5px] text-ink-400 border-b border-slate-200/60 dark:border-white/[0.05]">
                  {armedCabId
                    ? `Click any grid slot to place ${cabById.get(armedCabId)?.name ?? "cabinet"}`
                    : "Drag onto a grid cell — or click to select, then click a slot."}
                </div>
                <div className="max-h-[290px] overflow-y-auto p-2 space-y-1.5">
                  {unplacedCabinets.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-ink-400">
                      All project cabinets are placed on the grid.
                    </div>
                  ) : (
                    unplacedCabinets.map((cab) => {
                      const isArmed = armedCabId === cab.id;
                      return (
                        <button
                          key={cab.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            setDragCabId(cab.id);
                            setArmedCabId(cab.id);
                            e.dataTransfer.setData("text/plain", cab.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDragCabId(null);
                            setHoverSlot(null);
                          }}
                          onClick={() => setArmedCabId((prev) => (prev === cab.id ? null : cab.id))}
                          className={`w-full cursor-grab active:cursor-grabbing rounded-[4px] border px-2.5 py-1.5 text-left transition-colors ${
                            isArmed
                              ? "border-sky-500 bg-sky-500/10 dark:border-sky-400 dark:bg-sky-400/15"
                              : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0d1420] hover:border-sky-400/70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11.5px] font-medium text-ink-100">{cab.name}</span>
                            <span className="font-mono tabular-nums text-[10px] text-ink-400 shrink-0">
                              {Math.round(cab.width)}W
                            </span>
                          </div>
                          <div className="font-mono tabular-nums text-[10px] text-ink-400">
                            {Math.round(cab.height)}H × {Math.round(cab.depth)}D mm
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Compact KPI summary */}
                {solved && (
                  <div className="mt-auto grid grid-cols-2 gap-1.5 border-t border-slate-200 dark:border-white/[0.07] p-2">
                    <div className="rounded-[3px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0d1420] px-2 py-1">
                      <div className="text-[9.5px] uppercase tracking-wider text-ink-400">Horizontal</div>
                      <div className="font-mono tabular-nums text-[12px] font-semibold text-sky-700 dark:text-sky-300">
                        {solved.summary.horizontalLinks} link{solved.summary.horizontalLinks === 1 ? "" : "s"}
                      </div>
                    </div>
                    <div className="rounded-[3px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0d1420] px-2 py-1">
                      <div className="text-[9.5px] uppercase tracking-wider text-ink-400">Vertical</div>
                      <div className="font-mono tabular-nums text-[12px] font-semibold text-amber-700 dark:text-amber-300">
                        {solved.summary.verticalLinks} stack{solved.summary.verticalLinks === 1 ? "" : "s"}
                      </div>
                    </div>
                    <div className="rounded-[3px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0d1420] px-2 py-1">
                      <div className="text-[9.5px] uppercase tracking-wider text-ink-400">Aligned</div>
                      <div className="font-mono tabular-nums text-[12px] font-semibold text-ink-100">
                        {solved.summary.alignedShelves}/{solved.summary.totalShelves}
                      </div>
                    </div>
                    <div className="rounded-[3px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0d1420] px-2 py-1">
                      <div className="text-[9.5px] uppercase tracking-wider text-ink-400">Datums</div>
                      <div className="font-mono tabular-nums text-[12px] font-semibold text-ink-100">
                        {solved.summary.sharedDatumCount}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Interactive 2D Wall Grid + Live Elevation Preview */}
              <div className="space-y-3 min-w-0">
                {/* Grid Header Actions */}
                <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#080e18] p-2.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-[11px] text-ink-400">
                      <span className="font-semibold text-ink-200">Wall Grid</span>
                      <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                        <ArrowLeftRight size={11} /> Left↔Right align shelves
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                        <ArrowUpDown size={11} /> Above↕Below stack
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Btn size="sm" onClick={() => setExtraRows((n) => n + 1)} title="Add an upper row tier">
                        <Plus size={12} /> Row above
                      </Btn>
                      <Btn size="sm" onClick={() => setExtraCols((n) => n + 1)} title="Add a column to the right">
                        <Plus size={12} /> Col right
                      </Btn>
                    </div>
                  </div>

                  {/* Interactive Grid Matrix */}
                  <div className="overflow-x-auto pb-1">
                    <div className="inline-block min-w-full space-y-1.5">
                      {rowIndicesTopDown.map((rowIdx) => {
                        const rowGap = getRowGapMm(activeRun, rowIdx);
                        const hasUpperRowGap = rowIdx > 0;
                        return (
                          <div key={`row-${rowIdx}`} className="space-y-1">
                            <div className="flex items-stretch gap-2">
                              {/* Row Header & Upper Gap Control */}
                              <div className="flex w-[104px] shrink-0 flex-col justify-center rounded-[4px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0d1420] px-2 py-1.5 text-[10px]">
                                <div className="font-semibold text-ink-200">
                                  {rowIdx === 0 ? "Floor Row" : `Row ${rowIdx + 1}`}
                                </div>
                                {hasUpperRowGap ? (
                                  <div className="mt-1 space-y-1">
                                    <label className="flex items-center gap-1 text-ink-400">
                                      <span>Gap</span>
                                      <input
                                        type="number"
                                        min={0}
                                        max={2000}
                                        step={10}
                                        aria-label={`Row ${rowIdx + 1} vertical gap in mm`}
                                        className="inp !w-[48px] !py-0 !px-1 font-mono tabular-nums text-[10px]"
                                        value={rowGap}
                                        onChange={(e) => {
                                          const v = Number(e.target.value);
                                          if (Number.isFinite(v)) handleRowGapChange(rowIdx, v);
                                        }}
                                      />
                                    </label>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleRowGapChange(rowIdx, 0)}
                                        className={`rounded px-1 py-0 text-[9px] font-mono border ${
                                          rowGap === 0
                                            ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                            : "border-slate-200 dark:border-white/10 text-ink-400 hover:text-ink-100"
                                        }`}
                                      >
                                        0
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRowGapChange(rowIdx, 500)}
                                        className={`rounded px-1 py-0 text-[9px] font-mono border ${
                                          rowGap === 500
                                            ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                            : "border-slate-200 dark:border-white/10 text-ink-400 hover:text-ink-100"
                                        }`}
                                      >
                                        500
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="font-mono tabular-nums text-[9.5px] text-ink-400">
                                    0 mm base
                                  </div>
                                )}
                              </div>

                              {/* Row Cells with Horizontal Link Connectors */}
                              <div className="flex flex-1 items-stretch gap-0">
                                {colIndices.map((colIdx) => {
                                  const cell = cellBySlot.get(`${rowIdx}:${colIdx}`);
                                  const cab = cell ? cabById.get(cell.cabinetId) : undefined;
                                  const placement = cab ? solved?.placementById.get(cab.id) : undefined;
                                  const rightCell = cellBySlot.get(`${rowIdx}:${colIdx + 1}`);
                                  const isLinkedRight = !!(cell && rightCell);
                                  const isHovered = hoverSlot?.row === rowIdx && hoverSlot?.col === colIdx;
                                  const isArmedSource = !!(cab && armedCabId === cab.id);

                                  const previewNeighbors: string[] = [];
                                  if (isHovered && activeMoveCabId && activeMoveCabId !== cab?.id) {
                                    if (cellBySlot.has(`${rowIdx}:${colIdx - 1}`)) previewNeighbors.push("L");
                                    if (cellBySlot.has(`${rowIdx}:${colIdx + 1}`)) previewNeighbors.push("R");
                                    if (cellBySlot.has(`${rowIdx - 1}:${colIdx}`)) previewNeighbors.push("Below");
                                    if (cellBySlot.has(`${rowIdx + 1}:${colIdx}`)) previewNeighbors.push("Above");
                                  }

                                  return (
                                    <div key={`slot-${rowIdx}-${colIdx}`} className="flex items-stretch">
                                      <div
                                        onDragOver={(e) => {
                                          e.preventDefault();
                                          e.dataTransfer.dropEffect = "move";
                                          if (hoverSlot?.row !== rowIdx || hoverSlot?.col !== colIdx) {
                                            setHoverSlot({ row: rowIdx, col: colIdx });
                                          }
                                        }}
                                        onDragLeave={() => {
                                          setHoverSlot((h) => (h?.row === rowIdx && h?.col === colIdx ? null : h));
                                        }}
                                        onDrop={(e) => {
                                          e.preventDefault();
                                          const droppedId = e.dataTransfer.getData("text/plain") || dragCabId || armedCabId;
                                          if (droppedId && cabById.has(droppedId)) {
                                            handlePlaceAt(droppedId, rowIdx, colIdx);
                                          }
                                        }}
                                        onClick={() => {
                                          if (armedCabId) {
                                            if (armedCabId === cab?.id) {
                                              setArmedCabId(null);
                                            } else {
                                              handlePlaceAt(armedCabId, rowIdx, colIdx);
                                            }
                                          } else if (cab) {
                                            setArmedCabId(cab.id);
                                          }
                                        }}
                                        className={`relative flex min-h-[70px] w-[144px] flex-col justify-between rounded-[4px] border p-2 transition-colors ${
                                          cab
                                            ? isArmedSource
                                              ? "cursor-pointer border-sky-500 bg-sky-500/10 dark:border-sky-400 dark:bg-sky-400/15"
                                              : isHovered
                                                ? "cursor-pointer border-sky-500 border-dashed bg-sky-500/10"
                                                : "cursor-grab active:cursor-grabbing border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#101929]"
                                            : isHovered || armedCabId
                                              ? "cursor-pointer border-dashed border-sky-500/75 bg-sky-500/[0.06] hover:bg-sky-500/[0.11]"
                                              : "cursor-default border-dashed border-slate-300/80 dark:border-white/[0.09] bg-transparent"
                                        }`}
                                        draggable={!!cab}
                                        onDragStart={(e) => {
                                          if (!cab) return;
                                          setDragCabId(cab.id);
                                          setArmedCabId(cab.id);
                                          e.dataTransfer.setData("text/plain", cab.id);
                                          e.dataTransfer.effectAllowed = "move";
                                        }}
                                        onDragEnd={() => {
                                          setDragCabId(null);
                                          setHoverSlot(null);
                                        }}
                                      >
                                        {cab ? (
                                          <>
                                            <div className="flex items-start justify-between gap-1">
                                              <span className="truncate text-[11.5px] font-semibold text-ink-100 leading-tight">
                                                {cab.name}
                                              </span>
                                              <button
                                                type="button"
                                                aria-label={`Remove ${cab.name} from grid`}
                                                title="Return to unplaced tray"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleRemoveCab(cab.id);
                                                }}
                                                className="rounded p-0.5 text-ink-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-300 shrink-0"
                                              >
                                                <X size={11} />
                                              </button>
                                            </div>
                                            <div className="mt-1 space-y-0.5 font-mono tabular-nums text-[10px]">
                                              <div className="text-ink-300">
                                                {Math.round(cab.width)}W × {Math.round(cab.height)}H
                                              </div>
                                              {placement && (
                                                <div className="text-sky-700 dark:text-sky-300/90">
                                                  X{placement.x} · Y{placement.y}
                                                </div>
                                              )}
                                            </div>
                                          </>
                                        ) : (
                                          <div className="flex h-full flex-col items-center justify-center text-center text-[10px] text-ink-400">
                                            <span>{armedCabId ? "Click to place" : `R${rowIdx + 1}·C${colIdx + 1}`}</span>
                                            {previewNeighbors.length > 0 && (
                                              <span className="mt-0.5 font-mono text-[9.5px] text-sky-700 dark:text-sky-300">
                                                Links: {previewNeighbors.join(" · ")}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {/* Horizontal Link Indicator */}
                                      {colIdx < displayCols - 1 && (
                                        <div className="flex w-[22px] shrink-0 items-center justify-center">
                                          {isLinkedRight ? (
                                            <span
                                              title="Linked side-by-side: shelves align horizontally across this row"
                                              className="flex h-5 w-5 items-center justify-center rounded-full border border-sky-500/50 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                                            >
                                              <ArrowLeftRight size={10} />
                                            </span>
                                          ) : (
                                            <span className="h-[1px] w-2 bg-slate-200 dark:bg-white/[0.06]" />
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Vertical Stack Link Row between Row r and Row r-1 */}
                            {rowIdx > 0 && (
                              <div className="flex items-center gap-2 h-[16px]">
                                <div className="w-[104px] shrink-0 text-right pr-2 font-mono text-[9px] text-ink-400">
                                  {rowGap > 0 ? `+${rowGap}mm` : "flush"}
                                </div>
                                <div className="flex flex-1 items-center gap-0">
                                  {colIndices.map((colIdx) => {
                                    const hasTop = cellBySlot.has(`${rowIdx}:${colIdx}`);
                                    const hasBottom = cellBySlot.has(`${rowIdx - 1}:${colIdx}`);
                                    const isStacked = hasTop && hasBottom;
                                    return (
                                      <div key={`vlink-${rowIdx}-${colIdx}`} className="flex items-center">
                                        <div className="flex w-[144px] items-center justify-center">
                                          {isStacked ? (
                                            <span
                                              title="Stacked vertical link: snaps left/right edges onto cabinet below"
                                              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0 border border-amber-500/45 bg-amber-500/12 text-[9px] font-mono text-amber-800 dark:text-amber-300"
                                            >
                                              <ArrowUpDown size={9} /> linked
                                            </span>
                                          ) : null}
                                        </div>
                                        {colIdx < displayCols - 1 && <div className="w-[22px] shrink-0" />}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live To-Scale Floor-Datum Elevation Preview */}
                {solved && schematic ? (
                  <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#060b14] p-2.5 overflow-x-auto">
                    <div className="mb-1 flex items-center justify-between text-[10.5px] text-ink-400 px-1">
                      <span className="font-semibold text-ink-200">
                        Live 2D Elevation &amp; Per-Row Shelf Datums
                      </span>
                      <span className="font-mono tabular-nums">
                        {solved.summary.alignedRows} linked row{solved.summary.alignedRows === 1 ? "" : "s"} · edge snap: {activeRun.columnAlign ?? "left"}
                      </span>
                    </div>
                    <svg
                      viewBox={`0 0 ${schematic.svgW} ${schematic.svgH}`}
                      className="w-full max-h-[250px] select-none"
                      role="img"
                      aria-label="Live elevation preview of cabinet grid and shared row datum lines"
                    >
                      {/* 0 mm finished floor */}
                      <line
                        x1={schematic.padLeft - 24}
                        y1={schematic.floorPx}
                        x2={schematic.padLeft + schematic.spanW * schematic.scale + 28}
                        y2={schematic.floorPx}
                        stroke="#64748b"
                        strokeWidth="1.5"
                      />
                      <text
                        x={schematic.padLeft - 28}
                        y={schematic.floorPx + 3}
                        textAnchor="end"
                        fontSize="9"
                        fontFamily="monospace"
                        fill="#64748b"
                      >
                        0 mm
                      </text>

                      {/* Cabinets at exact solved x, y */}
                      {solved.placements.map((p) => {
                        const cab = cabById.get(p.cabinetId);
                        if (!cab) return null;
                        const x = schematic.padLeft + (p.x - schematic.minX) * schematic.scale;
                        const w = p.width * schematic.scale;
                        const cabFloorPx = schematic.floorPx - p.y * schematic.scale;
                        const cabTopPx = cabFloorPx - p.height * schematic.scale;
                        const h = p.height * schematic.scale;
                        return (
                          <g key={p.cabinetId}>
                            <rect
                              x={x}
                              y={cabTopPx}
                              width={w}
                              height={h}
                              fill="rgba(148,163,184,0.1)"
                              stroke="#64748b"
                              strokeWidth="1.2"
                            />
                            <text
                              x={x + w / 2}
                              y={cabTopPx + 13}
                              textAnchor="middle"
                              fontSize="9"
                              fontWeight="600"
                              fill="currentColor"
                              className="text-slate-700 dark:text-slate-200"
                            >
                              {cab.name}
                            </text>
                            <text
                              x={x + w / 2}
                              y={cabFloorPx - 4}
                              textAnchor="middle"
                              fontSize="7.5"
                              fontFamily="monospace"
                              fill="#64748b"
                            >
                              R{p.row + 1}·C{p.col + 1}
                            </text>
                          </g>
                        );
                      })}

                      {/* Protected bands & shelf lines per row */}
                      {solved.rowPlans.map((rp) => {
                        const rowPlacements = rp.cabinetIds
                          .map((id) => solved.placementById.get(id))
                          .filter((p): p is NonNullable<typeof p> => !!p);
                        if (rowPlacements.length === 0) return null;
                        const x1Mm = Math.min(...rowPlacements.map((p) => p.x));
                        const x2Mm = Math.max(...rowPlacements.map((p) => p.x + p.width));
                        const lx1 = schematic.padLeft + (x1Mm - schematic.minX) * schematic.scale - 10;
                        const lx2 = schematic.padLeft + (x2Mm - schematic.minX) * schematic.scale + 10;

                        return (
                          <g key={`rp-${rp.row}`}>
                            {/* Protected zones */}
                            {rp.plan.cabinets.map((cl) => {
                              const p = solved.placementById.get(cl.cabId);
                              if (!p) return null;
                              const px = schematic.padLeft + (p.x - schematic.minX) * schematic.scale;
                              const pw = p.width * schematic.scale;
                              return cl.protectedBands.map((band, bi) => {
                                const yTop = schematic.floorPx - band.topFloorY * schematic.scale;
                                const yBot = schematic.floorPx - band.bottomFloorY * schematic.scale;
                                return (
                                  <rect
                                    key={`${cl.cabId}-b-${bi}`}
                                    x={px + 2}
                                    y={yTop}
                                    width={Math.max(4, pw - 4)}
                                    height={Math.max(3, yBot - yTop)}
                                    fill={band.kind === "drawers" ? "rgba(245,158,11,0.18)" : "rgba(217,119,6,0.1)"}
                                    stroke="#d97706"
                                    strokeWidth="0.8"
                                    strokeDasharray={band.kind === "drawers" ? undefined : "3 2"}
                                  />
                                );
                              });
                            })}

                            {/* Shared horizontal datum lines for this row only */}
                            {rp.cabinetIds.length >= 2 &&
                              rp.plan.datums.map((d, di) => {
                                const yPx = schematic.floorPx - d.floorY * schematic.scale;
                                const stroke = rp.row === 0 ? "#0284c7" : "#0891b2";
                                return (
                                  <g key={`d-${rp.row}-${di}`}>
                                    <line
                                      x1={lx1}
                                      y1={yPx}
                                      x2={lx2}
                                      y2={yPx}
                                      stroke={stroke}
                                      strokeWidth="1.15"
                                      strokeDasharray="5 3"
                                      opacity="0.85"
                                    />
                                    <text
                                      x={lx1 - 4}
                                      y={yPx + 3}
                                      textAnchor="end"
                                      fontSize="8"
                                      fontFamily="monospace"
                                      fontWeight="700"
                                      fill={stroke}
                                    >
                                      R{rp.row + 1} Y{Math.round(d.floorY)}
                                    </text>
                                  </g>
                                );
                              })}

                            {/* Shelves: previous dashed vs aligned solid */}
                            {rp.plan.assignments.map((a) => {
                              const p = solved.placementById.get(a.zone.cabId);
                              if (!p) return null;
                              const px = schematic.padLeft + (p.x - schematic.minX) * schematic.scale;
                              const pw = p.width * schematic.scale;
                              return (
                                <g key={a.zone.zoneId}>
                                  {a.zone.existingFloorYs.map((fy, i) => (
                                    <line
                                      key={`old-${i}`}
                                      x1={px + 4}
                                      y1={schematic.floorPx - fy * schematic.scale}
                                      x2={px + pw - 4}
                                      y2={schematic.floorPx - fy * schematic.scale}
                                      stroke="#94a3b8"
                                      strokeWidth="0.9"
                                      strokeDasharray="2 2"
                                      opacity="0.65"
                                    />
                                  ))}
                                  {rp.cabinetIds.length >= 2 &&
                                    a.floorYs.map((fy, i) => (
                                      <line
                                        key={`new-${i}`}
                                        x1={px + 2}
                                        y1={schematic.floorPx - fy * schematic.scale}
                                        x2={px + pw - 2}
                                        y2={schematic.floorPx - fy * schematic.scale}
                                        stroke="#0284c7"
                                        strokeWidth="2"
                                      />
                                    ))}
                                </g>
                              );
                            })}
                          </g>
                        );
                      })}
                    </svg>
                    <div className="mt-1 flex flex-wrap items-center gap-4 px-1 text-[10px] text-ink-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-[2px] w-4 bg-sky-600" /> Aligned shelf
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-0 w-4 border-t border-dashed border-slate-400" /> Previous
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-3.5 border border-amber-600/80 bg-amber-500/20" /> Protected drawer / rail
                      </span>
                      {solved.rowPlans.some((rp) => rp.plan.datums.length > 0) && (
                        <span className="ml-auto font-mono tabular-nums text-[10px]">
                          Sources: {Array.from(new Set(solved.rowPlans.flatMap((rp) => rp.plan.datums.map((d) => SOURCE_LABEL[d.source])))).join(" · ")}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[120px] items-center justify-center rounded-[5px] border border-dashed border-slate-300 dark:border-white/[0.12] px-6 text-center text-[12px] text-ink-400">
                    Place at least one cabinet on the grid above to preview its wall position and neighbor links.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101b] px-4 py-2.5">
          <div>
            {activeRun && normalizedCells.length > 0 && (
              <Btn size="sm" onClick={handleReset} title="Reset manual shelf positions on this grid back to Auto">
                <RotateCcw size={12} /> Reset Run to Auto
              </Btn>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Btn size="sm" onClick={onClose}>Cancel</Btn>
            <Btn
              size="sm"
              disabled={!solved || solved.placements.length === 0}
              onClick={handleApplyLayoutOnly}
              title="Move cabinets in 2D Elevation to match the grid without changing shelf positions"
            >
              Apply Layout Only
            </Btn>
            <Btn
              size="sm"
              variant="primary"
              disabled={!solved || solved.placements.length === 0}
              onClick={handleApplyGridAndAlign}
              title="Update 2D Elevation positions AND align shelves horizontally across each grid row"
            >
              <AlignHorizontalJustifyStart size={13} /> Apply Grid &amp; Align Shelves
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
