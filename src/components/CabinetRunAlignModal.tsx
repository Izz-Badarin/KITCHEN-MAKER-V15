import { useMemo, useState } from "react";
import {
  AlignHorizontalJustifyStart,
  ArrowLeft,
  ArrowRight,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { Cabinet, CabinetRun, ProjectInfo, Settings } from "../types";
import { uid } from "../lib/defaults";
import {
  applyRunShelfAlignment,
  computeRunShelfAlignment,
  resetRunShelfAlignment,
  type DatumAnchorSource,
} from "../lib/shelfAlignment";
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

  const updateRun = (runId: string, updater: (r: CabinetRun) => CabinetRun) => {
    setProject((prev) => ({
      ...prev,
      cabinetRuns: (prev.cabinetRuns ?? []).map((r) => (r.id === runId ? updater(r) : r)),
    }));
  };

  const handleCreateRun = () => {
    const nextIdx = runs.length + 1;
    const starterIds = activeCabinetId && cabinets.some((c) => c.id === activeCabinetId)
      ? [activeCabinetId]
      : [];
    const created: CabinetRun = {
      id: uid(),
      name: `Run ${nextIdx}`,
      cabinetIds: starterIds,
      toleranceMm: 40,
      lockAnchors: true,
    };
    setProject((prev) => ({
      ...prev,
      cabinetRuns: [...(prev.cabinetRuns ?? []), created],
    }));
    setSelectedRunId(created.id);
  };

  const handleDeleteRun = (runId: string) => {
    const remaining = runs.filter((r) => r.id !== runId);
    setProject((prev) => ({ ...prev, cabinetRuns: remaining }));
    setSelectedRunId(remaining[0]?.id ?? null);
  };

  const toggleCabinetInRun = (run: CabinetRun, cabId: string) => {
    const exists = run.cabinetIds.includes(cabId);
    const nextIds = exists
      ? run.cabinetIds.filter((id) => id !== cabId)
      : [...run.cabinetIds, cabId];
    updateRun(run.id, (r) => ({ ...r, cabinetIds: nextIds }));
  };

  const moveCabinetOrder = (run: CabinetRun, cabId: string, delta: -1 | 1) => {
    const idx = run.cabinetIds.indexOf(cabId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= run.cabinetIds.length) return;
    const nextIds = [...run.cabinetIds];
    const [moved] = nextIds.splice(idx, 1);
    nextIds.splice(targetIdx, 0, moved);
    updateRun(run.id, (r) => ({ ...r, cabinetIds: nextIds }));
  };

  const orderedCabinets = useMemo(() => {
    if (!activeRun) return [];
    const byId = new Map(cabinets.map((c) => [c.id, c]));
    return activeRun.cabinetIds.map((id) => byId.get(id)).filter((c): c is Cabinet => !!c);
  }, [activeRun, cabinets]);

  const plan = useMemo(() => {
    if (!activeRun || orderedCabinets.length === 0) return null;
    return computeRunShelfAlignment(activeRun, cabinets, settings);
  }, [activeRun, orderedCabinets.length, cabinets, settings]);

  if (!open) return null;

  const handleApply = () => {
    if (!plan || orderedCabinets.length < 2) return;
    setCabinets((curr) => applyRunShelfAlignment(curr, plan));
    emitToast(
      `Aligned ${plan.summary.alignedShelves} shelf${plan.summary.alignedShelves === 1 ? "" : "s"} across ${plan.runName}.`,
      "ok",
    );
    onClose();
  };

  const handleReset = () => {
    if (!activeRun || activeRun.cabinetIds.length === 0) return;
    setCabinets((curr) => resetRunShelfAlignment(curr, activeRun.cabinetIds));
    emitToast(`Reset shelves to Auto for ${activeRun.name}.`, "ok");
  };

  // SVG schematic geometry (shared 0 mm finished floor)
  const schematic = (() => {
    if (!plan || plan.cabinets.length === 0) return null;
    const gapMm = 40;
    const totalWidthMm = plan.cabinets.reduce((s, c) => s + Math.max(150, c.width), 0) + gapMm * Math.max(0, plan.cabinets.length - 1);
    const maxH = Math.max(
      900,
      ...plan.cabinets.map((c) => c.floorLiftMm + c.height),
      ...plan.datums.map((d) => d.floorY + 120),
    );
    const padLeft = 74;
    const padRight = 56;
    const padTop = 36;
    const padBottom = 42;
    const drawW = 760;
    const drawH = 270;
    const scale = Math.min(drawW / Math.max(1, totalWidthMm), drawH / Math.max(1, maxH));
    const svgW = padLeft + totalWidthMm * scale + padRight;
    const svgH = padTop + maxH * scale + padBottom;
    const floorPx = padTop + maxH * scale;
    let curX = 0;
    const placed = plan.cabinets.map((cabLayout) => {
      const x = padLeft + curX * scale;
      const w = Math.max(150, cabLayout.width) * scale;
      curX += Math.max(150, cabLayout.width) + gapMm;
      return { cabLayout, x, w };
    });
    const placedById = new Map(placed.map((p) => [p.cabLayout.cabId, p]));
    return { svgW, svgH, floorPx, scale, padLeft, padRight, placed, placedById, totalSpanPx: totalWidthMm * scale };
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Align Shelves Across Side-by-Side Run"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[6px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0d1420] text-ink-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlignHorizontalJustifyStart size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold leading-tight text-ink-100">
                Side-by-Side Runs &amp; Shelf Alignment
              </h2>
              <p className="text-[11px] text-ink-400 truncate">
                Align shelves across linked cabinets onto shared floor-datum lines (0 mm finished floor)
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Run Selector Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#09101b] p-2.5">
            {runs.length > 0 ? (
              <>
                <select
                  aria-label="Select run group"
                  className="inp !w-auto min-w-[160px] !py-1 text-[12px]"
                  value={activeRun?.id ?? ""}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                >
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.cabinetIds.length} cab{r.cabinetIds.length === 1 ? "" : "s"})
                    </option>
                  ))}
                </select>
                {activeRun && (
                  <input
                    type="text"
                    aria-label="Run name"
                    className="inp !w-[160px] !py-1 text-[12px]"
                    value={activeRun.name}
                    onChange={(e) => updateRun(activeRun.id, (r) => ({ ...r, name: e.target.value }))}
                  />
                )}
              </>
            ) : (
              <span className="text-[12px] text-ink-400 px-1">
                No side-by-side runs yet. Create a run to link neighboring cabinets.
              </span>
            )}
            <Btn size="sm" variant="primary" onClick={handleCreateRun}>
              <Plus size={13} /> New Run
            </Btn>
            {activeRun && (
              <Btn size="sm" variant="danger" onClick={() => handleDeleteRun(activeRun.id)}>
                <Trash2 size={12} /> Delete Run
              </Btn>
            )}
            {activeRun && (
              <div className="ml-auto flex flex-wrap items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1.5 text-ink-300">
                  <span>Snap tolerance</span>
                  <input
                    type="number"
                    min={5}
                    max={250}
                    step={5}
                    className="inp !w-[64px] !py-0.5 !px-1.5 font-mono tabular-nums text-[11.5px]"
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
                  <span>Lock drawer &amp; rail anchors</span>
                </label>
              </div>
            )}
          </div>

          {!activeRun ? (
            <div className="flex flex-col items-center justify-center rounded-[5px] border border-dashed border-slate-300 dark:border-white/[0.12] py-12 text-center">
              <AlignHorizontalJustifyStart size={26} className="text-ink-400 mb-2" />
              <p className="text-[13px] font-medium text-ink-200">Group neighboring cabinets into a run</p>
              <p className="mt-1 max-w-md text-[11.5px] text-ink-400">
                Link cabinets that stand side-by-side (for example, a hanging-rail cabinet, a 60 cm drawer bank cabinet, and a full-shelf cabinet) to align eligible shelves onto shared floor-datum lines.
              </p>
              <Btn size="sm" variant="primary" className="mt-4" onClick={handleCreateRun}>
                <Plus size={13} /> New Run
              </Btn>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
              {/* Left: Cabinet membership & ordering */}
              <div className="space-y-3">
                <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#09101b]">
                  <div className="border-b border-slate-200 dark:border-white/[0.07] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Cabinets in Run ({orderedCabinets.length})
                  </div>
                  <div className="max-h-[185px] overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {orderedCabinets.length === 0 ? (
                      <div className="px-3 py-4 text-[11.5px] text-ink-400">
                        Check cabinets below to add them left-to-right.
                      </div>
                    ) : (
                      orderedCabinets.map((cab, idx) => (
                        <div key={cab.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11.5px]">
                          <div className="min-w-0 truncate">
                            <span className="font-mono text-[10px] text-ink-400 mr-1.5">{idx + 1}.</span>
                            <span className="font-medium text-ink-100">{cab.name}</span>
                            <span className="ml-1 font-mono text-[10px] text-ink-400">
                              {Math.round(cab.width)}×{Math.round(cab.height)}
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveCabinetOrder(activeRun, cab.id, -1)}
                              title="Move left"
                              className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/10 disabled:opacity-30"
                            >
                              <ArrowLeft size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedCabinets.length - 1}
                              onClick={() => moveCabinetOrder(activeRun, cab.id, 1)}
                              title="Move right"
                              className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/10 disabled:opacity-30"
                            >
                              <ArrowRight size={12} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#09101b]">
                  <div className="border-b border-slate-200 dark:border-white/[0.07] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    Include Cabinets
                  </div>
                  <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                    {cabinets.map((cab) => {
                      const checked = activeRun.cabinetIds.includes(cab.id);
                      return (
                        <label
                          key={cab.id}
                          className="flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-[11.5px] hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              className="chk !h-3.5 !w-3.5"
                              checked={checked}
                              onChange={() => toggleCabinetInRun(activeRun, cab.id)}
                            />
                            <span className="truncate font-medium text-ink-100">{cab.name}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[10px] text-ink-400 shrink-0">
                            {Math.round(cab.width)}W·{Math.round(cab.height)}H
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Live Floor-Datum Schematic + Table */}
              <div className="space-y-3 min-w-0">
                {plan && schematic ? (
                  <>
                    {/* KPI Summary strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: "Linked Cabinets", value: String(plan.cabinets.length) },
                        { label: "Shared Datums", value: String(plan.summary.sharedDatumCount) },
                        { label: "Shelves Aligned", value: `${plan.summary.alignedShelves}/${plan.summary.totalShelves}` },
                        { label: "Protected Zones", value: String(plan.summary.protectedZones) },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101b] px-2.5 py-1.5"
                        >
                          <div className="text-[10px] uppercase tracking-wider text-ink-400">{stat.label}</div>
                          <div className="font-mono tabular-nums text-[14px] font-semibold text-ink-100">
                            {stat.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* To-scale SVG schematic */}
                    <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#060b14] p-2.5 overflow-x-auto">
                      <svg
                        viewBox={`0 0 ${schematic.svgW} ${schematic.svgH}`}
                        className="w-full max-h-[300px] select-none"
                        role="img"
                        aria-label="Run shelf alignment floor-datum schematic"
                      >
                        {/* Shared finished floor line */}
                        <line
                          x1={schematic.padLeft - 24}
                          y1={schematic.floorPx}
                          x2={schematic.padLeft + schematic.totalSpanPx + 24}
                          y2={schematic.floorPx}
                          stroke="#64748b"
                          strokeWidth="1.5"
                        />
                        <text
                          x={schematic.padLeft - 28}
                          y={schematic.floorPx + 3}
                          textAnchor="end"
                          fontSize="9.5"
                          fontFamily="monospace"
                          fill="#64748b"
                        >
                          0 mm
                        </text>

                        {/* Cabinets */}
                        {schematic.placed.map(({ cabLayout, x, w }) => {
                          const cabFloorPx = schematic.floorPx - cabLayout.floorLiftMm * schematic.scale;
                          const cabTopPx = cabFloorPx - cabLayout.height * schematic.scale;
                          const cabHPx = cabLayout.height * schematic.scale;
                          const kickPx = cabLayout.kickMm * schematic.scale;
                          return (
                            <g key={cabLayout.cabId}>
                              <rect
                                x={x}
                                y={cabTopPx}
                                width={w}
                                height={cabHPx}
                                fill="rgba(148,163,184,0.08)"
                                stroke="#64748b"
                                strokeWidth="1.2"
                              />
                              {kickPx > 1 && (
                                <rect
                                  x={x}
                                  y={cabFloorPx - kickPx}
                                  width={w}
                                  height={kickPx}
                                  fill="rgba(100,116,139,0.22)"
                                  stroke="#64748b"
                                  strokeWidth="0.9"
                                />
                              )}
                              <text
                                x={x + w / 2}
                                y={cabTopPx - 8}
                                textAnchor="middle"
                                fontSize="10.5"
                                fontWeight="600"
                                fill="currentColor"
                                className="text-slate-700 dark:text-slate-200"
                              >
                                {cabLayout.cabName}
                              </text>
                              <text
                                x={x + w / 2}
                                y={schematic.floorPx + 14}
                                textAnchor="middle"
                                fontSize="9"
                                fontFamily="monospace"
                                fill="#64748b"
                              >
                                {Math.round(cabLayout.width)}×{Math.round(cabLayout.height)}
                              </text>
                            </g>
                          );
                        })}

                        {/* Protected zones (drawers & hanging rails) */}
                        {plan.cabinets.map((cabLayout) => {
                          const place = schematic.placedById.get(cabLayout.cabId);
                          if (!place) return null;
                          return cabLayout.protectedBands.map((band, bi) => {
                            const yTop = schematic.floorPx - band.topFloorY * schematic.scale;
                            const yBot = schematic.floorPx - band.bottomFloorY * schematic.scale;
                            const h = Math.max(4, yBot - yTop);
                            const isDrawer = band.kind === "drawers";
                            return (
                              <g key={`${cabLayout.cabId}-p-${bi}`}>
                                <rect
                                  x={place.x + 3}
                                  y={yTop}
                                  width={Math.max(4, place.w - 6)}
                                  height={h}
                                  fill={isDrawer ? "rgba(245,158,11,0.18)" : "rgba(217,119,6,0.12)"}
                                  stroke={isDrawer ? "#d97706" : "#b45309"}
                                  strokeWidth="0.9"
                                  strokeDasharray={isDrawer ? undefined : "4 2"}
                                />
                                {h >= 16 && place.w >= 34 && (
                                  <text
                                    x={place.x + place.w / 2}
                                    y={yTop + h / 2 + 3}
                                    textAnchor="middle"
                                    fontSize="8.2"
                                    fontFamily="monospace"
                                    fill="#b45309"
                                  >
                                    {isDrawer ? "DRAWERS" : "RAIL"}
                                  </text>
                                )}
                              </g>
                            );
                          });
                        })}

                        {/* Horizontal shared floor-datum guide lines */}
                        {plan.datums.map((d, di) => {
                          const yPx = schematic.floorPx - d.floorY * schematic.scale;
                          const isPrimary = d.source === "drawer-top" || d.source === "rail-shelf";
                          return (
                            <g key={`${d.floorY}-${di}`}>
                              <line
                                x1={schematic.padLeft - 14}
                                y1={yPx}
                                x2={schematic.padLeft + schematic.totalSpanPx + 10}
                                y2={yPx}
                                stroke={isPrimary ? "#0284c7" : "#38bdf8"}
                                strokeWidth={isPrimary ? "1.3" : "0.95"}
                                strokeDasharray="5 3"
                                opacity="0.88"
                              />
                              <text
                                x={schematic.padLeft - 18}
                                y={yPx + 3}
                                textAnchor="end"
                                fontSize="8.8"
                                fontFamily="monospace"
                                fontWeight={isPrimary ? "700" : "500"}
                                fill={isPrimary ? "#0284c7" : "#38bdf8"}
                              >
                                Y{Math.round(d.floorY)}
                              </text>
                            </g>
                          );
                        })}

                        {/* Before (faint dashed) vs Aligned (solid cobalt) shelves */}
                        {plan.assignments.map((a) => {
                          const place = schematic.placedById.get(a.zone.cabId);
                          if (!place) return null;
                          return (
                            <g key={a.zone.zoneId}>
                              {a.zone.existingFloorYs.map((fy, i) => {
                                const yPx = schematic.floorPx - fy * schematic.scale;
                                return (
                                  <line
                                    key={`old-${i}`}
                                    x1={place.x + 5}
                                    y1={yPx}
                                    x2={place.x + place.w - 5}
                                    y2={yPx}
                                    stroke="#94a3b8"
                                    strokeWidth="1"
                                    strokeDasharray="2 2"
                                    opacity="0.65"
                                  />
                                );
                              })}
                              {a.floorYs.map((fy, i) => {
                                const yPx = schematic.floorPx - fy * schematic.scale;
                                return (
                                  <line
                                    key={`new-${i}`}
                                    x1={place.x + 3}
                                    y1={yPx}
                                    x2={place.x + place.w - 3}
                                    y2={yPx}
                                    stroke="#0284c7"
                                    strokeWidth="2.1"
                                  />
                                );
                              })}
                            </g>
                          );
                        })}
                      </svg>
                      <div className="mt-1.5 flex flex-wrap items-center gap-4 px-1 text-[10.5px] text-ink-400">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-[2px] w-4 bg-sky-600" /> Aligned shelf
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-0 w-4 border-t border-dashed border-slate-400" /> Previous position
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block h-2.5 w-3.5 border border-amber-600/80 bg-amber-500/20" /> Protected drawer / rail zone
                        </span>
                      </div>
                    </div>

                    {/* Alignment Details Table */}
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
                        <div className="border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#09101b] px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
                          Shared Floor Datums ({plan.datums.length})
                        </div>
                        <div className="max-h-[160px] overflow-y-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead className="border-b border-slate-200 dark:border-white/[0.06] text-[10px] uppercase text-ink-400">
                              <tr>
                                <th className="px-2.5 py-1">Floor Y</th>
                                <th className="px-2.5 py-1">Source</th>
                                <th className="px-2.5 py-1 text-right">Zones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                              {plan.datums.length === 0 ? (
                                <tr>
                                  <td colSpan={3} className="px-2.5 py-3 text-ink-400">
                                    No shared datums found yet. Add at least 2 cabinets with shelves, drawers, or rails.
                                  </td>
                                </tr>
                              ) : (
                                plan.datums.map((d, i) => (
                                  <tr key={`${d.floorY}-${i}`}>
                                    <td className="px-2.5 py-1 font-mono tabular-nums font-medium text-sky-700 dark:text-sky-300">
                                      {Math.round(d.floorY)} mm
                                    </td>
                                    <td className="px-2.5 py-1 text-ink-300">
                                      {SOURCE_LABEL[d.source]}
                                    </td>
                                    <td className="px-2.5 py-1 text-right font-mono tabular-nums text-ink-200">
                                      {d.alignedZoneCount}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
                        <div className="border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#09101b] px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
                          Zone Status ({plan.assignments.length})
                        </div>
                        <div className="max-h-[160px] overflow-y-auto divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                          {plan.assignments.length === 0 ? (
                            <div className="px-2.5 py-3 text-[11px] text-ink-400">
                              No editable shelf zones inside the selected cabinets.
                            </div>
                          ) : (
                            plan.assignments.map((a) => (
                              <div key={a.zone.zoneId} className="flex items-start justify-between gap-2 px-2.5 py-1.5 text-[11px]">
                                <div className="min-w-0">
                                  <div className="font-medium text-ink-100 truncate">
                                    {a.zone.cabName} · {a.zone.label}
                                  </div>
                                  <div className="font-mono tabular-nums text-[10px] text-ink-400">
                                    {a.floorYs.length > 0
                                      ? `Floor Y: ${a.floorYs.map((y) => Math.round(y)).join(", ")} mm`
                                      : "No shelves"}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 text-[10px] font-medium ${
                                    a.alignedCount > 0
                                      ? "text-sky-700 dark:text-sky-300"
                                      : "text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {a.alignedCount > 0
                                    ? `${a.alignedCount} aligned`
                                    : a.skippedNote ?? "Unchanged"}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full min-h-[240px] items-center justify-center rounded-[5px] border border-dashed border-slate-300 dark:border-white/[0.12] px-6 text-center text-[12px] text-ink-400">
                    Select at least 2 cabinets from the left checklist to preview shared floor-datum shelf lines.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101b] px-4 py-2.5">
          <div>
            {activeRun && activeRun.cabinetIds.length > 0 && (
              <Btn size="sm" onClick={handleReset} title="Reset manual shelf positions in this run back to Auto">
                <RotateCcw size={12} /> Reset Run to Auto
              </Btn>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Btn size="sm" onClick={onClose}>Cancel</Btn>
            <Btn
              size="sm"
              variant="primary"
              disabled={!plan || orderedCabinets.length < 2 || plan.assignments.every((a) => a.localYs.length === 0)}
              onClick={handleApply}
            >
              <AlignHorizontalJustifyStart size={13} /> Align Shelves Across Run
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
