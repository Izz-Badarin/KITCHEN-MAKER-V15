import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ManualSheetPlacementMap, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import { isQarnawiProfile, qarnawiClampPilotDepthForMaterial } from "../lib/atcTools";
import {
  QARNAWI_CLAMP_MIN_CENTER_OFFSET,
  cncSheetPartOrder,
  resolveQarnawiSheetClampHoles,
  type CncSheetScrewHoleSpec,
} from "../lib/gcode";
import {
  applyManualPlacementsToGroups,
  compareNestGroups,
  resolveSheetCutParams,
  roundMm2,
  type NestGroup,
  type Sheet,
} from "../lib/nesting";
import { getSavedNesting, hydrateSavedNesting } from "../lib/savedNesting";
import { useUiTheme } from "../lib/theme";
import { Btn } from "../components/ui";

interface RoadmapSheetEntry {
  flatIndex: number;
  group: NestGroup;
  sheet: Sheet;
  clampKey: string;
  label: string;
  pilotDepth: number;
  eligible: boolean;
  hasManualOverride: boolean;
  holes: CncSheetScrewHoleSpec[];
  warnCount: number;
  closestWarnMm: number | null;
  sideLabel: "Bottom" | "Left" | "Manual" | "None";
}

function mirrorRect(x: number, y: number, w: number, h: number, SW: number, SH: number, nestFrom: Settings["nestFrom"]) {
  let mx = x;
  let my = y;
  if (nestFrom.includes("right")) mx = SW - mx - w;
  if (nestFrom.includes("bottom")) my = SH - my - h;
  return { x: mx, y: my };
}

function mirrorPoint(x: number, y: number, SW: number, SH: number, nestFrom: Settings["nestFrom"]) {
  return {
    x: nestFrom.includes("right") ? SW - x : x,
    y: nestFrom.includes("bottom") ? SH - y : y,
  };
}

export function ClampHolesTab({
  settings,
  setSettings,
  manualSheetPlacements,
  savedNestingScope,
  onGoToNesting,
  onGoToCnc,
}: {
  settings: Settings;
  setSettings?: (s: Settings) => void;
  manualSheetPlacements: ManualSheetPlacementMap;
  savedNestingScope: string;
  onGoToNesting: () => void;
  onGoToCnc: () => void;
}) {
  const theme = useUiTheme();
  const isDark = theme === "dark";
  const [rawGroups, setRawGroups] = useState<NestGroup[]>(() => getSavedNesting(savedNestingScope)?.groups ?? []);
  const [activeFlatIndex, setActiveFlatIndex] = useState<number | null>(null);
  const [clampAddMode, setClampAddMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fitBox, setFitBox] = useState<{ w: number; h: number }>({ w: 960, h: 640 });
  const zoomViewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ idx: number; pointerId: number } | null>(null);
  const [dragPreview, setDragPreview] = useState<{ idx: number; x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const sync = getSavedNesting(savedNestingScope)?.groups ?? [];
    setRawGroups(sync);
    hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (!alive || !snap?.groups?.length) return;
      setRawGroups(snap.groups);
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope]);

  const activeMachineProfile = useMemo(
    () =>
      settings.machineProfiles?.find((mp) => mp.id === settings.activeMachineProfileId) ??
      settings.machineProfiles?.[0],
    [settings.machineProfiles, settings.activeMachineProfileId],
  );
  const isQarnawi = isQarnawiProfile(activeMachineProfile);
  const autoEnabled = Boolean(settings.qarnawiBottomClampHolesEnabled);
  const margin = Math.max(0, settings.sheetMargin ?? 0);

  const liveGroups = useMemo(() => {
    if (!rawGroups.length) return [];
    const applied = applyManualPlacementsToGroups(rawGroups, manualSheetPlacements, settings);
    return [...applied].sort(compareNestGroups);
  }, [rawGroups, manualSheetPlacements, settings]);

  const entries: RoadmapSheetEntry[] = useMemo(() => {
    const out: RoadmapSheetEntry[] = [];
    for (const group of liveGroups) {
      for (const sheet of group.sheets) {
        const clampKey = `${group.key}::${sheet.index}`;
        const manualList = settings.qarnawiManualClampHolesBySheet?.[clampKey];
        const hasManualOverride = manualList !== undefined;
        const pilotDepth = qarnawiClampPilotDepthForMaterial(sheet.material);
        const eligible = isQarnawi && sheet.placed.length > 0 && sheet.thickness > pilotDepth;
        const cutParams = resolveSheetCutParams(sheet, settings);
        const order = cncSheetPartOrder(sheet, [], margin);
        const holes = eligible
          ? resolveQarnawiSheetClampHoles(
              sheet,
              activeMachineProfile,
              margin,
              order,
              Math.max(5, cutParams.gapMm),
              manualList,
              { autoEnabled },
            )
          : [];
        const warns = holes.filter((h) => h.warnCloseMm !== undefined);
        const closestWarnMm = warns.length ? Math.min(...warns.map((h) => h.warnCloseMm!)) : null;
        const sideLabel: RoadmapSheetEntry["sideLabel"] = hasManualOverride
          ? "Manual"
          : holes.length === 0
            ? "None"
            : holes.some((h) => h.side === "left")
              ? "Left"
              : "Bottom";
        const matTitle = MATERIAL_LABEL[sheet.material] ?? sheet.material;
        out.push({
          flatIndex: out.length,
          group,
          sheet,
          clampKey,
          label: `${matTitle} ${sheet.thickness}mm · #${sheet.index + 1}`,
          pilotDepth,
          eligible,
          hasManualOverride,
          holes,
          warnCount: warns.length,
          closestWarnMm,
          sideLabel,
        });
      }
    }
    return out;
  }, [liveGroups, settings, isQarnawi, activeMachineProfile, margin, autoEnabled]);

  const activeEntry = activeFlatIndex !== null ? entries[activeFlatIndex] ?? null : null;

  const commitManualHoles = useCallback(
    (clampKey: string, nextList: Array<{ x: number; y: number; side?: "bottom" | "left" }> | null) => {
      if (!setSettings) return;
      const curMap = settings.qarnawiManualClampHolesBySheet ?? {};
      const nextMap = { ...curMap };
      if (nextList === null) {
        delete nextMap[clampKey];
      } else {
        nextMap[clampKey] = nextList.map((h) => ({
          x: roundMm2(h.x),
          y: roundMm2(h.y),
          ...(h.side ? { side: h.side } : {}),
        }));
      }
      setSettings({ ...settings, qarnawiManualClampHolesBySheet: nextMap });
    },
    [settings, setSettings],
  );

  const navigateModal = useCallback(
    (delta: -1 | 1) => {
      setClampAddMode(false);
      setDragPreview(null);
      setActiveFlatIndex((cur) => {
        if (cur === null) return cur;
        const next = cur + delta;
        return next >= 0 && next < entries.length ? next : cur;
      });
    },
    [entries.length],
  );

  useEffect(() => {
    if (!activeEntry) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inInput = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (e.key === "Escape") {
        e.stopPropagation();
        if (clampAddMode) setClampAddMode(false);
        else setActiveFlatIndex(null);
      } else if (!inInput) {
        if (e.key === "ArrowLeft" && activeEntry.flatIndex > 0) {
          e.preventDefault();
          navigateModal(-1);
        } else if (e.key === "ArrowRight" && activeEntry.flatIndex < entries.length - 1) {
          e.preventDefault();
          navigateModal(1);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [activeEntry, clampAddMode, entries.length, navigateModal]);

  useEffect(() => {
    if (!activeEntry) return;
    const el = zoomViewportRef.current;
    if (!el) return;
    const measure = () => {
      setFitBox({
        w: Math.max(240, el.clientWidth - 24),
        h: Math.max(240, el.clientHeight - 24),
      });
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [activeEntry]);

  const clientToCanon = (svg: SVGSVGElement | null, entry: RoadmapSheetEntry, clientX: number, clientY: number) => {
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const SW = entry.sheet.sheetW;
    const SH = entry.sheet.sheetH;
    const dispX = Math.max(2, Math.min(SW - 2, svgPt.x));
    const dispY = Math.max(2, Math.min(SH - 2, svgPt.y));
    const p = mirrorPoint(dispX, dispY, SW, SH, settings.nestFrom);
    return { x: roundMm2(p.x), y: roundMm2(p.y) };
  };

  const sheetsWithHoles = entries.filter((e) => e.holes.length > 0).length;
  const totalWarnSheets = entries.filter((e) => e.warnCount > 0).length;

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50/70 dark:bg-[#070b12]">
      {/* Header bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Crosshair size={15} className="text-sky-600 dark:text-sky-400 shrink-0" />
            <h1 className="font-display text-[15px] font-semibold text-ink-100">Clamp Holes Roadmap</h1>
            <span className="text-[11.5px] text-ink-400 font-mono tabular-nums">
              {entries.length} sheet{entries.length === 1 ? "" : "s"} · {sheetsWithHoles} with holes
              {totalWarnSheets > 0 ? ` · ${totalWarnSheets} warning${totalWarnSheets === 1 ? "" : "s"}` : ""}
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] text-ink-400">
            Click any sheet to add, move, or remove clamp holes with all parts locked. Manual holes are always drilled in CNC Output even when Auto Clamps is off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {setSettings && isQarnawi && (
            <label className="inline-flex items-center gap-2 rounded-[4px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-ink-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => setSettings({ ...settings, qarnawiBottomClampHolesEnabled: e.target.checked })}
                className="accent-sky-600"
              />
              Auto Bottom Clamps (T2)
            </label>
          )}
          <Btn size="sm" variant="default" onClick={onGoToNesting}>
            <ArrowLeft size={12} /> Sheet Nesting
          </Btn>
          <Btn size="sm" variant="ok" onClick={onGoToCnc}>
            Continue to CNC Output <ArrowRight size={12} />
          </Btn>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-6">
        {entries.length === 0 ? (
          <div className="mx-auto mt-16 max-w-md rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] p-8 text-center">
            <Crosshair size={28} className="mx-auto mb-3 text-ink-400" />
            <h2 className="text-[15px] font-semibold text-ink-100">No Nested Sheets Yet</h2>
            <p className="mt-1.5 text-[12.5px] text-ink-400">
              Run Sheet Nesting first to see every board in this roadmap and place clamp holes before CNC Output.
            </p>
            <div className="mt-5 flex justify-center">
              <Btn variant="ok" onClick={onGoToNesting}>
                Go to Sheet Nesting
              </Btn>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {entries.map((entry) => {
              const SW = entry.sheet.sheetW;
              const SH = entry.sheet.sheetH;
              return (
                <div
                  key={entry.clampKey}
                  className={`group flex flex-col overflow-hidden rounded-lg border bg-white dark:bg-[#0a0f18] transition-colors ${
                    entry.warnCount > 0
                      ? "border-amber-500/55 dark:border-amber-400/50"
                      : entry.holes.length > 0
                        ? "border-slate-200 dark:border-white/12 hover:border-sky-500/60"
                        : "border-slate-200/80 dark:border-white/10 hover:border-sky-500/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setClampAddMode(false);
                      setActiveFlatIndex(entry.flatIndex);
                    }}
                    className="flex-1 text-left p-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[12.5px] font-semibold text-ink-100 truncate">{entry.label}</span>
                      <span className="font-mono text-[10.5px] text-ink-400 tabular-nums shrink-0">
                        {entry.flatIndex + 1}/{entries.length}
                      </span>
                    </div>

                    <div className="rounded border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-[#060a11] p-1.5">
                      <svg viewBox={`0 0 ${SW} ${SH}`} className="block w-full h-36" aria-label={`Sheet ${entry.flatIndex + 1} preview`}>
                        <rect
                          x={0}
                          y={0}
                          width={SW}
                          height={SH}
                          fill={isDark ? "#111827" : "#faf7f2"}
                          stroke={isDark ? "#334155" : "#cbd5e1"}
                          strokeWidth={4}
                        />
                        {entry.sheet.placed.map((p, i) => {
                          const pos = mirrorRect(p.x + margin, p.y + margin, p.w, p.h, SW, SH, settings.nestFrom);
                          return (
                            <rect
                              key={i}
                              x={pos.x}
                              y={pos.y}
                              width={p.w}
                              height={p.h}
                              fill={isDark ? "rgba(148,163,184,0.22)" : "rgba(100,116,139,0.18)"}
                              stroke={isDark ? "#475569" : "#94a3b8"}
                              strokeWidth={2}
                            />
                          );
                        })}
                        {entry.holes.map((h, hi) => {
                          const pt = mirrorPoint(h.x, h.y, SW, SH, settings.nestFrom);
                          const isWarn = h.warnCloseMm !== undefined;
                          const col = isWarn ? "#ea580c" : "#ef4444";
                          return (
                            <g key={hi}>
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={Math.max(18, (h.markerDiameter ?? 10) * 1.8)}
                                fill={col}
                                fillOpacity={isWarn ? 0.28 : 0.16}
                                stroke={col}
                                strokeWidth={5}
                              />
                              <circle cx={pt.x} cy={pt.y} r={10} fill={col} />
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-ink-300 font-mono tabular-nums">
                      <span className={entry.holes.length > 0 ? "text-ink-100 font-semibold" : "text-ink-400"}>
                        {entry.holes.length} hole{entry.holes.length === 1 ? "" : "s"}
                      </span>
                      <span aria-hidden="true" className="text-ink-400">·</span>
                      <span>{entry.eligible ? entry.sideLabel : `≤${entry.pilotDepth}mm skip`}</span>
                      <span aria-hidden="true" className="text-ink-400">·</span>
                      <span className="text-ink-400">{SW}×{SH}</span>
                    </div>
                    {entry.warnCount > 0 && entry.closestWarnMm !== null && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle size={11} />
                        {entry.warnCount} closer than {QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm ({entry.closestWarnMm.toFixed(1)}mm ctr)
                      </div>
                    )}
                  </button>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.02] px-3 py-2">
                    <Btn
                      size="sm"
                      variant={entry.holes.length === 0 && entry.eligible ? "ok" : "default"}
                      disabled={!entry.eligible}
                      onClick={() => {
                        setZoom(1);
                        setClampAddMode(false);
                        setActiveFlatIndex(entry.flatIndex);
                      }}
                    >
                      <Lock size={11} /> Edit Holes
                    </Btn>
                    {entry.hasManualOverride && setSettings && (
                      <Btn
                        size="sm"
                        variant="ghost"
                        onClick={() => commitManualHoles(entry.clampKey, null)}
                        title={autoEnabled ? "Restore automatic clamp holes" : "Clear manual clamp holes"}
                      >
                        <RotateCcw size={11} /> Reset
                      </Btn>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-screen locked-parts Clamp Hole Editor Modal */}
      {activeEntry &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex flex-col bg-slate-900/80 dark:bg-[#060a11]/95 p-2 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Clamp hole editor for ${activeEntry.label}`}
          >
            {/* Modal Toolbar */}
            <div className="mb-2 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-3 py-2 shadow-lg">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <div className="inline-flex items-center gap-0.5 rounded-[4px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateModal(-1)}
                    disabled={activeEntry.flatIndex <= 0}
                    className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    aria-label="Previous sheet"
                    title="Previous sheet (Left Arrow)"
                  >
                    <ArrowLeft size={13} />
                  </button>
                  <span className="px-1.5 font-mono text-[10.5px] font-semibold tabular-nums text-ink-200 whitespace-nowrap">
                    {activeEntry.flatIndex + 1} / {entries.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateModal(1)}
                    disabled={activeEntry.flatIndex >= entries.length - 1}
                    className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                    aria-label="Next sheet"
                    title="Next sheet (Right Arrow)"
                  >
                    <ArrowRight size={13} />
                  </button>
                </div>

                <span className="text-[13px] font-semibold text-ink-100 whitespace-nowrap">{activeEntry.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-ink-400 whitespace-nowrap">
                  {activeEntry.sheet.sheetW}×{activeEntry.sheet.sheetH}mm · {activeEntry.holes.length} hole{activeEntry.holes.length === 1 ? "" : "s"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/40 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-700 dark:text-sky-200">
                  <Lock size={10} /> Parts Locked
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {activeEntry.eligible && setSettings && (
                  <>
                    <Btn
                      size="sm"
                      variant={clampAddMode ? "warn" : "ok"}
                      onClick={() => setClampAddMode((v) => !v)}
                      title="Click anywhere on the sheet to place a clamp hole"
                    >
                      <Plus size={12} /> {clampAddMode ? "Click Sheet…" : "Add Hole"}
                    </Btn>
                    {activeEntry.hasManualOverride && (
                      <Btn
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setClampAddMode(false);
                          commitManualHoles(activeEntry.clampKey, null);
                        }}
                      >
                        <RotateCcw size={11} /> Reset Clamps
                      </Btn>
                    )}
                  </>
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
                <span className="min-w-[42px] text-center font-mono text-[11px] tabular-nums text-ink-300">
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
                <Btn size="sm" variant="default" onClick={() => setZoom(1)}>Fit</Btn>
                <button
                  type="button"
                  onClick={() => {
                    setClampAddMode(false);
                    setActiveFlatIndex(null);
                  }}
                  className="rounded border border-slate-300 dark:border-white/15 p-1.5 text-ink-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  aria-label="Close clamp hole editor"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Interactive SVG canvas (all parts non-interactive / locked) */}
            <div
              ref={zoomViewportRef}
              className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-[#070b12] p-2 flex items-center justify-center"
            >
              {(() => {
                const SW = activeEntry.sheet.sheetW;
                const SH = activeEntry.sheet.sheetH;
                const fitScale = Math.min(fitBox.w / SW, fitBox.h / SH);
                const dispW = Math.max(180, Math.round(SW * fitScale * zoom));
                const dispH = Math.max(180, Math.round(SH * fitScale * zoom));
                return (
                  <div
                    className="shrink-0 rounded shadow-xl ring-1 ring-slate-300/60 dark:ring-white/10 overflow-hidden"
                    style={{ width: dispW, height: dispH }}
                  >
                    <svg
                      viewBox={`0 0 ${SW} ${SH}`}
                      width={dispW}
                      height={dispH}
                      className={`block touch-none select-none ${clampAddMode ? "cursor-crosshair" : ""}`}
                      onClick={(e) => {
                        if (!clampAddMode || !activeEntry.eligible || !setSettings) return;
                        const pt = clientToCanon(e.currentTarget, activeEntry, e.clientX, e.clientY);
                        if (!pt) return;
                        const next = activeEntry.holes.map((h) => ({
                          x: h.x,
                          y: h.y,
                          ...(h.side ? { side: h.side } : {}),
                        }));
                        next.push({ x: pt.x, y: pt.y, side: pt.x <= pt.y ? "left" : "bottom" });
                        commitManualHoles(activeEntry.clampKey, next);
                      }}
                    >
                      <rect
                        x={0}
                        y={0}
                        width={SW}
                        height={SH}
                        fill={isDark ? "#0f172a" : "#fcfaf6"}
                        stroke={isDark ? "#475569" : "#94a3b8"}
                        strokeWidth={3}
                      />
                      {/* Locked Parts Layer — clicks and drags pass through */}
                      <g pointerEvents="none" opacity={0.68}>
                        {activeEntry.sheet.placed.map((p, i) => {
                          const pos = mirrorRect(p.x + margin, p.y + margin, p.w, p.h, SW, SH, settings.nestFrom);
                          return (
                            <g key={i}>
                              <rect
                                x={pos.x}
                                y={pos.y}
                                width={p.w}
                                height={p.h}
                                fill={isDark ? "rgba(100,116,139,0.28)" : "rgba(148,163,184,0.24)"}
                                stroke={isDark ? "#64748b" : "#64748b"}
                                strokeWidth={2}
                              />
                              <text
                                x={pos.x + p.w / 2}
                                y={pos.y + p.h / 2}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fill={isDark ? "#cbd5e1" : "#334155"}
                                fontSize={Math.max(12, Math.min(28, Math.min(p.w, p.h) * 0.14))}
                                fontFamily="JetBrains Mono, monospace"
                              >
                                {p.part.partNumber ? `#${p.part.partNumber} ` : ""}
                                {p.part.name.slice(0, 18)}
                              </text>
                            </g>
                          );
                        })}
                      </g>

                      {/* Interactive Clamp Holes Layer */}
                      {activeEntry.holes.map((h, idx) => {
                        const liveX = dragPreview && dragPreview.idx === idx ? dragPreview.x : h.x;
                        const liveY = dragPreview && dragPreview.idx === idx ? dragPreview.y : h.y;
                        const pt = mirrorPoint(liveX, liveY, SW, SH, settings.nestFrom);
                        const isWarn = h.warnCloseMm !== undefined;
                        const col = isWarn ? "#ea580c" : "#ef4444";
                        const outerR = Math.max(8, (h.markerDiameter ?? 10) / 2);
                        const innerR = Math.max(2, h.diameter / 2);
                        return (
                          <g
                            key={`hole-${idx}`}
                            style={{ cursor: clampAddMode ? "crosshair" : "grab" }}
                            onPointerDown={(e) => {
                              if (clampAddMode || !setSettings || e.button !== 0) return;
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              dragRef.current = { idx, pointerId: e.pointerId };
                              setDragPreview({ idx, x: h.x, y: h.y });
                            }}
                            onPointerMove={(e) => {
                              const d = dragRef.current;
                              if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                              e.stopPropagation();
                              const nextPt = clientToCanon(e.currentTarget.ownerSVGElement, activeEntry, e.clientX, e.clientY);
                              if (nextPt) setDragPreview({ idx, x: nextPt.x, y: nextPt.y });
                            }}
                            onPointerUp={(e) => {
                              const d = dragRef.current;
                              if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                              e.stopPropagation();
                              try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch {}
                              const nextPt = clientToCanon(e.currentTarget.ownerSVGElement, activeEntry, e.clientX, e.clientY);
                              dragRef.current = null;
                              setDragPreview(null);
                              if (nextPt) {
                                const base = activeEntry.holes.map((ch) => ({
                                  x: ch.x,
                                  y: ch.y,
                                  ...(ch.side ? { side: ch.side } : {}),
                                }));
                                base[idx] = { ...base[idx], x: nextPt.x, y: nextPt.y };
                                commitManualHoles(activeEntry.clampKey, base);
                              }
                            }}
                            onContextMenu={(e) => {
                              if (!setSettings) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const next = activeEntry.holes
                                .filter((_, i) => i !== idx)
                                .map((ch) => ({ x: ch.x, y: ch.y, ...(ch.side ? { side: ch.side } : {}) }));
                              commitManualHoles(activeEntry.clampKey, next);
                            }}
                          >
                            <title>
                              {isWarn
                                ? `Hole #${idx + 1}: ${h.warnCloseMm!.toFixed(1)}mm center offset (<${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm) · Drag to move, right-click to delete`
                                : `Hole #${idx + 1} (${Math.round(h.x)}, ${Math.round(h.y)}) · Drag to move, right-click to delete`}
                            </title>
                            <circle cx={pt.x} cy={pt.y} r={Math.max(outerR + 8, 20)} fill="transparent" />
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={outerR}
                              fill={col}
                              fillOpacity={isWarn ? 0.25 : 0.14}
                              stroke={col}
                              strokeWidth={2.5}
                              strokeDasharray="4 3"
                            />
                            <circle cx={pt.x} cy={pt.y} r={innerR} fill={col} />
                            <text
                              x={pt.x + outerR + 6}
                              y={pt.y + 4}
                              fill={col}
                              fontSize={14}
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                              pointerEvents="none"
                            >
                              #{idx + 1}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                );
              })()}
            </div>

            {/* Bottom hole list bar (easy click-to-delete without right-click) */}
            <div className="mt-2 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {activeEntry.holes.length === 0 ? (
                  <span className="text-ink-400">
                    {activeEntry.eligible
                      ? "No clamp holes on this sheet yet. Click Add Hole above, then click on the sheet."
                      : `Sheet thickness (${activeEntry.sheet.thickness}mm) must exceed ${activeEntry.pilotDepth}mm pilot depth.`}
                  </span>
                ) : (
                  activeEntry.holes.map((h, idx) => {
                    const isWarn = h.warnCloseMm !== undefined;
                    return (
                      <span
                        key={`chip-${idx}`}
                        className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono tabular-nums ${
                          isWarn
                            ? "border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                            : "border-slate-200 bg-slate-50 text-ink-200 dark:border-white/12 dark:bg-white/[0.04]"
                        }`}
                      >
                        <strong>#{idx + 1}</strong>
                        <span>X{Math.round(h.x)} Y{Math.round(h.y)}</span>
                        {isWarn && <span title={`Closer than ${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm center offset`}>⚠{h.warnCloseMm!.toFixed(1)}mm</span>}
                        {setSettings && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = activeEntry.holes
                                .filter((_, i) => i !== idx)
                                .map((ch) => ({ x: ch.x, y: ch.y, ...(ch.side ? { side: ch.side } : {}) }));
                              commitManualHoles(activeEntry.clampKey, next);
                            }}
                            className="text-red-600 hover:text-red-700 dark:text-red-400 cursor-pointer"
                            aria-label={`Delete hole ${idx + 1}`}
                            title="Delete hole"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>
              <Btn size="sm" variant="ok" onClick={() => { setActiveFlatIndex(null); onGoToCnc(); }}>
                Continue to CNC Output <ArrowRight size={11} />
              </Btn>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
