import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCode2,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Wrench,
  X,
} from "lucide-react";
import type { Cabinet, CncOperationSpec, CncOperationType, CncWorkflowMode, CutSheetState, Part, Settings } from "../../types";
import { formatSheetBitReason, isCncPlacementLocked, resolveSheetCutParams, type NestGroup, type Sheet, type SheetPlacementAudit } from "../../lib/nesting";
import { isSheetKeyCut, isSheetKeyFrozen, sheetKeyOf } from "../../lib/cutSheets";
import type { Toolpath } from "../../lib/toolpath";
import type { CncValidationReport } from "../../lib/cncValidation";
import { partCanonicalKey } from "../../lib/camEngine";
import { formatCncSheetLabel } from "../../lib/defaults";
import { resolveJobTooling, type AtcOptimizationPlan } from "../../lib/atcTools";
import type { MachineToolProfile } from "../../types";
import {
  WORKSHOP_GROUPS,
  getCabinetTypeGroup,
  getCabinetTypeInfo,
  type WorkshopTypeGroup,
} from "../../lib/workshopTypes";
import type { CncSelectionTarget } from "./cncTypes";
import { pathLength } from "./cncTypes";
import { Btn } from "../ui";

const OP_TYPE_SHORT: Record<CncOperationType, string> = {
  profile: "PROF",
  pocket: "PCKT",
  cutout: "CUT",
  groove: "GRV",
  rabbet: "RAB",
  "drill-through": "THRU",
  "drill-blind": "BLND",
  "drill-hinge": "HNG",
  "drill-shelf": "SHLF",
  "drill-edge": "EDGE",
  engrave: "ENGR",
};

const OP_TYPE_LABEL: Record<CncOperationType, string> = {
  profile: "Profile",
  pocket: "Pocket",
  cutout: "Cutout",
  groove: "Groove",
  rabbet: "Rabbet",
  "drill-through": "Through Drill",
  "drill-blind": "Blind Drill",
  "drill-hinge": "Hinge Cup",
  "drill-shelf": "Shelf Pin",
  "drill-edge": "Edge Drill",
  engrave: "Engrave",
};

function formatRuntime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins <= 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatToolpathLabel(tp: Toolpath): string {
  const kind =
    tp.kind === "profile"
      ? "Profile Cut"
      : tp.kind === "cutout"
        ? "Cutout"
        : tp.kind === "groove"
          ? "Groove"
          : "Drill";
  const partMatch = tp.id.match(/^part-(\d+)/i);
  if (partMatch) return `${kind} · Part #${partMatch[1]}`;
  return `${kind} · ${tp.id.replace(/[-_]+/g, " ")}`;
}

export function CncLeftTreePanel({
  mode,
  cabinets = [],
  parts,
  selectedPartKeys,
  onTogglePartSelected,
  onSetAllPartsSelected,
  onToggleCabinetParts,
  groups,
  activeGroup,
  activeSheetIndex,
  onSelectSheet,
  operationsByPart,
  activePartKey,
  selection,
  onSelectTarget,
  onToggleOperationEnabled,
  onAddCustomOperation,
  visiblePaths,
  lockedPlacements,
  onJumpToToolpath,
  onRecalculateNest,
  nestingRunning,
  settings,
  programName,
  programLineCount,
  programExtension,
  estimatedSeconds,
  validationReport,
  atcPlan,
  onOpenNcView,
  onOpenExportTab,
  cutSheetState,
  onToggleSheetCut,
  projectName,
  profile,
  hideCabinets = false,
  placementConflictsBySheetKey,
}: {
  mode: CncWorkflowMode;
  cabinets?: Cabinet[];
  parts: Part[];
  selectedPartKeys: Set<string>;
  onTogglePartSelected: (partKey: string) => void;
  onSetAllPartsSelected: (selectAll: boolean) => void;
  onToggleCabinetParts: (cabId: string, select: boolean) => void;
  groups: NestGroup[];
  activeGroup: NestGroup | null;
  activeSheetIndex: number;
  onSelectSheet: (groupKey: string, sheetIndex: number) => void;
  operationsByPart: Map<string, CncOperationSpec[]>;
  activePartKey: string | null;
  selection: CncSelectionTarget;
  onSelectTarget: (target: CncSelectionTarget) => void;
  onToggleOperationEnabled: (partKey: string, opId: string, enabled: boolean) => void;
  onAddCustomOperation: (partKey: string, type: CncOperationType) => void;
  visiblePaths: Toolpath[];
  lockedPlacements: Record<string, { partKey?: string; instanceKey?: string; sheetIndex: number; x: number; y: number }>;
  onJumpToToolpath: (toolpathId: string) => void;
  onRecalculateNest: () => void;
  nestingRunning: boolean;
  settings: Settings;
  programName?: string;
  programLineCount?: number;
  programExtension?: string;
  estimatedSeconds?: number | null;
  validationReport?: CncValidationReport;
  atcPlan?: AtcOptimizationPlan;
  onOpenNcView?: () => void;
  onOpenExportTab?: () => void;
  cutSheetState?: CutSheetState | null;
  onToggleSheetCut?: (sheetKey: string) => void;
  placementConflictsBySheetKey?: Map<string, SheetPlacementAudit>;
  projectName?: string;
  profile?: MachineToolProfile;
  hideCabinets?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<WorkshopTypeGroup | "all">("all");
  const [opFilter, setOpFilter] = useState<"all" | "part" | "outdated" | "off">("all");
  const [toolFilter, setToolFilter] = useState<number | "all">("all");
  const [openSections, setOpenSections] = useState({
    parts: true,
    sheets: true,
    ops: true,
    paths: false,
    programs: true,
  });
  const [collapsedCabs, setCollapsedCabs] = useState<Set<string>>(new Set());
  const [opLimit, setOpLimit] = useState(120);
  const [pathLimit, setPathLimit] = useState(120);

  const cabById = useMemo(() => new Map<string, Cabinet>(cabinets.map((c) => [c.id, c])), [cabinets]);
  const machinableParts = useMemo(() => parts.filter((p) => !p.reference), [parts]);

  // Available workshop cabinet groups in this CNC job
  const availableTypeGroups = useMemo(() => {
    const counts = new Map<WorkshopTypeGroup, number>();
    const seenCabs = new Set<string>();
    for (const part of machinableParts) {
      if (seenCabs.has(part.cabId)) continue;
      seenCabs.add(part.cabId);
      const cab = cabById.get(part.cabId);
      if (!cab) continue;
      const g = getCabinetTypeGroup(cab.type);
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return WORKSHOP_GROUPS.filter((g) => (counts.get(g.id) ?? 0) > 0).map((g) => ({
      ...g,
      count: counts.get(g.id) ?? 0,
    }));
  }, [machinableParts, cabById]);

  const cabinetsTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<
      string,
      {
        cabId: string;
        cabName: string;
        typeLabel: string | null;
        typeBadgeClass: string;
        parts: { part: Part; key: string; outdated: boolean }[];
      }
    >();
    for (const part of machinableParts) {
      const cab = cabById.get(part.cabId);
      const typeInfo = cab ? getCabinetTypeInfo(cab.type) : null;
      const typeGroup = cab ? getCabinetTypeGroup(cab.type) : null;
      if (typeFilter !== "all" && typeGroup !== typeFilter) continue;

      const key = partCanonicalKey(part);
      const ops = operationsByPart.get(key) ?? [];
      const outdated = ops.some((o) => o.outdated);
      const hay = `${part.name} ${part.cabName} ${typeInfo?.label ?? ""} ${part.material} #${part.partNumber ?? ""}`.toLowerCase();
      if (q && !hay.includes(q)) continue;

      const entry =
        map.get(part.cabId) ?? {
          cabId: part.cabId,
          cabName: part.cabName,
          typeLabel: typeInfo?.label ?? null,
          typeBadgeClass: typeInfo?.badgeClass ?? "bg-stone-200 text-stone-800 border-stone-300 dark:bg-stone-700/60 dark:text-stone-200 dark:border-stone-500/40",
          parts: [],
        };
      entry.parts.push({ part, key, outdated });
      map.set(part.cabId, entry);
    }
    return [...map.values()];
  }, [machinableParts, cabById, operationsByPart, search, typeFilter]);

  const allJobOps = useMemo(() => {
    const list: CncOperationSpec[] = [];
    for (const part of machinableParts) {
      const key = partCanonicalKey(part);
      if (selectedPartKeys.size === 0 || selectedPartKeys.has(key)) {
        list.push(...(operationsByPart.get(key) ?? []));
      }
    }
    return list;
  }, [machinableParts, operationsByPart, selectedPartKeys]);

  const outdatedOpCount = useMemo(() => allJobOps.filter((o) => o.outdated).length, [allJobOps]);
  const disabledOpCount = useMemo(() => allJobOps.filter((o) => !o.enabled).length, [allJobOps]);

  const displayedOps = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list: CncOperationSpec[];
    if (opFilter === "part" && activePartKey) {
      list = [...(operationsByPart.get(activePartKey) ?? [])];
    } else if (opFilter === "outdated") {
      list = allJobOps.filter((o) => o.outdated);
    } else if (opFilter === "off") {
      list = allJobOps.filter((o) => !o.enabled);
    } else if (activePartKey && opFilter === "all") {
      list = [...(operationsByPart.get(activePartKey) ?? [])];
    } else {
      list = [...allJobOps];
    }
    if (q) {
      list = list.filter((o) =>
        `${o.label} ${OP_TYPE_LABEL[o.type]} ${o.partName} ${o.type} T${o.toolNumber}`.toLowerCase().includes(q),
      );
    }
    return list;
  }, [opFilter, activePartKey, operationsByPart, allJobOps, search]);

  const toolNumbers = useMemo(() => {
    const set = new Set<number>();
    visiblePaths.forEach((tp) => set.add(tp.toolNumber));
    return [...set].sort((a, b) => a - b);
  }, [visiblePaths]);

  const filteredPaths = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visiblePaths.filter((tp) => {
      if (toolFilter !== "all" && tp.toolNumber !== toolFilter) return false;
      if (q && !`${formatToolpathLabel(tp)} ${tp.id} T${tp.toolNumber}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [visiblePaths, toolFilter, search]);

  const sheetStats = useMemo(() => {
    let total = 0;
    let cut = 0;
    for (const grp of groups) {
      for (const s of grp.sheets) {
        total += 1;
        if (isSheetKeyCut(cutSheetState, sheetKeyOf(grp.key, s.index))) cut += 1;
      }
    }
    return { total, cut };
  }, [groups, cutSheetState]);

  const selectedCount = machinableParts.filter(
    (p) => selectedPartKeys.size === 0 || selectedPartKeys.has(partCanonicalKey(p)),
  ).length;

  const toggleSec = (k: keyof typeof openSections) =>
    setOpenSections((s) => ({ ...s, [k]: !s[k] }));

  const anySectionClosed = Object.values(openSections).some((v) => !v);
  const toggleAllSections = () => {
    setOpenSections({
      parts: anySectionClosed,
      sheets: anySectionClosed,
      ops: anySectionClosed,
      paths: anySectionClosed,
      programs: anySectionClosed,
    });
  };

  const errCount = validationReport?.errors.length ?? 0;
  const warnCount = validationReport?.warnings.length ?? 0;

  return (
    <aside
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-50/80 dark:bg-[#1a1714]"
      aria-label="Manufacturing Project Tree"
    >
      {/* Panel Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-100/90 dark:bg-[#201c18] px-3 py-2">
        <div className="min-w-0">
          <div className="text-[12px] font-semibold text-ink-100 truncate" title={projectName || "CNC Project Tree"}>
            {projectName?.trim() || "CNC Project Tree"}
          </div>
          <div className="font-mono text-[10px] text-ink-400 tabular-nums truncate">
            {selectedCount}p · {sheetStats.total > 0 ? `${sheetStats.total} sh` : `${allJobOps.length} ops`}
            {groups.length > 0 && (() => {
              const allS = groups.flatMap((g) => g.sheets);
              const c6 = allS.filter((s) => resolveSheetCutParams(s, settings).bitMm === 6).length;
              const c4 = allS.filter((s) => resolveSheetCutParams(s, settings).bitMm === 4).length;
              return c6 > 0 || c4 > 0 ? ` · ${c6}×Ø6 / ${c4}×Ø4` : "";
            })()}
          </div>
        </div>
        <button
          type="button"
          onClick={toggleAllSections}
          className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] px-2 py-1 text-[10.5px] font-medium text-ink-200 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 whitespace-nowrap"
          title={anySectionClosed ? "Expand all sections" : "Collapse all sections"}
        >
          {anySectionClosed ? "Expand all" : "Collapse"}
        </button>
      </div>

      {/* Search & Cabinet Type Filter (hidden inside Simulation) */}
      {!hideCabinets && (
      <div className="shrink-0 border-b border-slate-200 dark:border-white/[0.08] p-2.5 space-y-2">
        <label className="relative flex items-center">
          <Search size={13} className="pointer-events-none absolute left-2.5 text-ink-400" />
          <input
            type="search"
            className="inp !py-1.5 !pl-8 !pr-7 text-[12px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search unit, type (Sink, Top), part, tool…"
            aria-label="Filter manufacturing tree"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 rounded p-0.5 text-ink-400 hover:text-ink-100"
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </label>

        {availableTypeGroups.length > 1 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`shrink-0 rounded-[4px] border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                typeFilter === "all"
                  ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                  : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
              }`}
            >
              All ({availableTypeGroups.reduce((s, g) => s + g.count, 0)})
            </button>
            {availableTypeGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setTypeFilter(typeFilter === g.id ? "all" : g.id)}
                className={`shrink-0 rounded-[4px] border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                  typeFilter === g.id
                    ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                    : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
                }`}
              >
                {g.shortLabel} ({g.count})
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-200 dark:divide-white/[0.08]">
        {/* 1. CABINETS & PARTS (hidden inside Simulation) */}
        {!hideCabinets && (
        <div>
          <div className="flex items-center justify-between bg-slate-100/80 dark:bg-[#1e1b18] px-3 py-2">
            <button
              type="button"
              onClick={() => toggleSec("parts")}
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-200"
            >
              {openSections.parts ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <Box size={13} className="text-sky-600 dark:text-sky-400" />
              Cabinets &amp; Parts
            </button>
            <span className="font-mono text-[11px] text-ink-400 tabular-nums">
              {selectedCount}/{machinableParts.length}
            </span>
          </div>
          {openSections.parts && (
            <div className="p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5 pb-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSetAllPartsSelected(true)}
                    className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] px-2 py-1 text-[10.5px] font-medium text-ink-200 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetAllPartsSelected(false)}
                    className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] px-2 py-1 text-[10.5px] font-medium text-ink-400 hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-300"
                  >
                    Clear
                  </button>
                </div>
                {mode === "nesting" && (
                  <button
                    type="button"
                    onClick={onRecalculateNest}
                    disabled={nestingRunning}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/45 bg-sky-50 dark:bg-sky-500/10 px-2 py-1 text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={nestingRunning ? "animate-spin" : ""} /> Re-nest
                  </button>
                )}
              </div>

              {cabinetsTree.map((cab) => {
                const isCollapsed = collapsedCabs.has(cab.cabId);
                const cabSelectedCount = cab.parts.filter(
                  ({ key }) => selectedPartKeys.size === 0 || selectedPartKeys.has(key),
                ).length;
                const allCabSel = cabSelectedCount === cab.parts.length;
                const cabHasOutdated = cab.parts.some((p) => p.outdated);
                return (
                  <div
                    key={cab.cabId}
                    className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171512] overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 bg-slate-50/80 dark:bg-white/[0.025]">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedCabs((s) => {
                            const next = new Set(s);
                            if (next.has(cab.cabId)) next.delete(cab.cabId);
                            else next.add(cab.cabId);
                            return next;
                          })
                        }
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        {isCollapsed ? <ChevronRight size={13} className="shrink-0 text-ink-400" /> : <ChevronDown size={13} className="shrink-0 text-ink-400" />}
                        <span className="truncate text-[12px] font-semibold text-ink-100">{cab.cabName}</span>
                        {cab.typeLabel && (
                          <span className={`cab-type-chip shrink-0 ${cab.typeBadgeClass}`}>{cab.typeLabel}</span>
                        )}
                        {cabHasOutdated && (
                          <span title="One or more parts changed size" className="shrink-0 text-amber-500">
                            <AlertTriangle size={12} />
                          </span>
                        )}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[10px] text-ink-400 tabular-nums">
                          {cabSelectedCount}/{cab.parts.length}
                        </span>
                        <input
                          type="checkbox"
                          className="chk !h-3.5 !w-3.5"
                          checked={allCabSel}
                          onChange={(e) => onToggleCabinetParts(cab.cabId, e.target.checked)}
                          title={`Toggle all parts in ${cab.cabName}`}
                          aria-label={`Select all parts in ${cab.cabName}`}
                        />
                      </div>
                    </div>
                    {!isCollapsed && (
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                        {cab.parts.map(({ part, key, outdated }) => {
                          const checked = selectedPartKeys.size === 0 || selectedPartKeys.has(key);
                          const isFocused =
                            (selection?.kind === "part" && selection.partKey === key) || activePartKey === key;
                          const isLocked = isCncPlacementLocked(lockedPlacements, key);
                          const opCount = (operationsByPart.get(key) ?? []).filter((o) => o.enabled).length;
                          return (
                            <div
                              key={key}
                              className={`flex items-center gap-2 px-2.5 py-1.5 cursor-pointer transition-colors ${
                                isFocused
                                  ? "bg-sky-500/[0.12] dark:bg-sky-400/[0.14] text-ink-100"
                                  : "hover:bg-slate-100/80 dark:hover:bg-white/[0.035] text-ink-200"
                              }`}
                              onClick={() => onSelectTarget({ kind: "part", partKey: key })}
                            >
                              <input
                                type="checkbox"
                                className="chk !h-3.5 !w-3.5 shrink-0"
                                checked={checked}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => onTogglePartSelected(key)}
                                aria-label={`Include ${part.name}`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-[11.5px] font-medium">
                                    #{part.partNumber ?? "—"} {part.name}
                                  </span>
                                  {isLocked && (
                                    <span title="Locked on sheet" className="shrink-0 text-amber-500">
                                      <Lock size={11} />
                                    </span>
                                  )}
                                  {outdated && (
                                    <span title="Geometry changed — regenerate ops" className="shrink-0 text-amber-500">
                                      <AlertTriangle size={11} />
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[10px] text-ink-400 tabular-nums">
                                  {Math.round(part.w)}×{Math.round(part.h)}×{part.thickness}mm · {opCount} op{opCount === 1 ? "" : "s"}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {!cabinetsTree.length && (
                <p className="px-2 py-3 text-center text-[11.5px] text-ink-400">
                  No matching cabinets or parts.
                </p>
              )}
            </div>
          )}
        </div>
        )}

        {/* 2. SHEETS (NESTING MODE) */}
        {mode === "nesting" && (
          <div>
            <button
              type="button"
              onClick={() => toggleSec("sheets")}
              className="flex w-full items-center justify-between bg-slate-100/80 dark:bg-[#1e1b18] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-200"
            >
              <span className="flex items-center gap-1.5">
                {openSections.sheets ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <Layers size={13} className="text-sky-600 dark:text-sky-400" />
                Nested Sheets
              </span>
              <span className="font-mono text-[11px] text-ink-400 tabular-nums">
                {sheetStats.cut > 0 ? `${sheetStats.cut}/${sheetStats.total} cut` : sheetStats.total}
              </span>
            </button>
            {openSections.sheets && (
              <div className="p-2 space-y-2">
                {sheetStats.total > 0 && (
                  <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171512] px-2.5 py-1.5">
                    <div className="flex items-center justify-between text-[10.5px] text-ink-300 mb-1">
                      <span>Cutting progress</span>
                      <span className="font-mono font-semibold text-ink-100 tabular-nums">
                        {sheetStats.cut}/{sheetStats.total} sheets
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all"
                        style={{ width: `${sheetStats.total ? (sheetStats.cut / sheetStats.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                )}

                {groups.map((grp) => (
                  <div key={grp.key} className="space-y-1">
                    <div className="px-1 text-[10.5px] font-semibold text-ink-400 flex items-center justify-between">
                      <span className="truncate">{grp.material.toUpperCase()} · {grp.thickness}mm</span>
                      {grp.unplaced > 0 && (
                        <span className="text-red-600 dark:text-red-400 font-mono">{grp.unplaced} unplaced</span>
                      )}
                    </div>
                    {grp.sheets.map((s: Sheet) => {
                      const isCur = activeGroup?.key === grp.key && activeSheetIndex === s.index;
                      const lockedOnSheet = s.placed.filter((p) => isCncPlacementLocked(lockedPlacements, partCanonicalKey(p.part), p.instanceKey)).length;
                      const sk = sheetKeyOf(grp.key, s.index);
                      const isCut = isSheetKeyCut(cutSheetState, sk);
                      const isFrozen = isSheetKeyFrozen(cutSheetState, sk);
                      const sheetAudit = placementConflictsBySheetKey?.get(sk);
                      const hasRedConflict = Boolean(sheetAudit && sheetAudit.totalConflicts > 0);
                      const utilPct = Math.round(s.util * 100);
                      return (
                        <div
                          key={`${grp.key}:${s.index}`}
                          className={`rounded-[5px] border px-2 py-1.5 transition-colors ${
                            hasRedConflict
                              ? "border-red-500/75 bg-red-50/75 dark:border-red-400/70 dark:bg-red-950/35 text-ink-100"
                              : isCur
                                ? "border-sky-500/70 bg-sky-500/[0.1] dark:border-sky-400/60 dark:bg-sky-400/[0.12] text-ink-100"
                                : isCut
                                  ? isFrozen
                                    ? "border-emerald-500/45 bg-emerald-50/60 dark:bg-emerald-500/10 text-ink-100"
                                    : "border-dashed border-amber-500/55 bg-amber-50/60 dark:bg-amber-500/10 text-ink-100"
                                  : "border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#171512] text-ink-200 hover:border-sky-500/40"
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectSheet(grp.key, s.index);
                                onSelectTarget({ kind: "sheet", sheetIndex: s.index });
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              {/* Inline real SVG mini-thumbnail of nested parts */}
                              {(() => {
                                const sw = Math.max(1, s.sheetW || settings.sheetW || 1220);
                                const sh = Math.max(1, s.sheetH || settings.sheetH || 2440);
                                const bm = settings.sheetMargin ?? 0;
                                return (
                                  <svg
                                    viewBox={`0 0 ${sw} ${sh}`}
                                    className="h-9 w-6 shrink-0 rounded-[2px] border border-slate-300 dark:border-white/[0.15] bg-slate-50 dark:bg-[#0d1117]"
                                    aria-hidden="true"
                                  >
                                    {s.placed.map((pp, pi) => (
                                      <rect
                                        key={pi}
                                        x={bm + pp.x}
                                        y={sh - (bm + pp.y + pp.h)}
                                        width={Math.max(4, pp.w)}
                                        height={Math.max(4, pp.h)}
                                        className={
                                          sheetAudit?.conflictsByIndex.has(pi)
                                            ? "fill-red-500/65 stroke-red-700 dark:stroke-red-300"
                                            : isCur
                                              ? "fill-sky-500/45 stroke-sky-700 dark:stroke-sky-300"
                                              : "fill-slate-400/40 stroke-slate-600/70 dark:fill-slate-500/40 dark:stroke-slate-300/60"
                                        }
                                        strokeWidth={Math.max(10, sw * 0.015)}
                                      />
                                    ))}
                                  </svg>
                                );
                              })()}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span
                                    className="text-[11px] font-semibold truncate"
                                    title={formatCncSheetLabel(settings, { material: grp.material, matId: grp.matId, thickness: grp.thickness }, s.index)}
                                  >
                                    {formatCncSheetLabel(settings, { material: grp.material, matId: grp.matId, thickness: grp.thickness }, s.index)}
                                  </span>
                                  {hasRedConflict && sheetAudit && (
                                    <span
                                      className="shrink-0 inline-flex items-center gap-0.5 rounded-[3px] border border-red-500/70 bg-red-600 px-1 py-px font-mono text-[8.5px] font-bold text-white"
                                      title={`${sheetAudit.totalConflicts} part(s) outside margin or overlapping — export blocked`}
                                    >
                                      <AlertTriangle size={8} /> {sheetAudit.totalConflicts} RED
                                    </span>
                                  )}
                                  {(() => {
                                    const cp = resolveSheetCutParams(s, settings);
                                    const st = resolveJobTooling(
                                      profile,
                                      cp.gapMm,
                                      settings.cncSimulation?.cutBitMode ?? "auto-from-gap",
                                      {
                                        holeToolNumber: settings.cncSimulation?.holeToolNumber,
                                        drawerGrooveToolNumber: settings.cncSimulation?.drawerGrooveToolNumber,
                                        linearGrooveToolNumber: settings.cncSimulation?.linearGrooveToolNumber,
                                        cutToolNumber: settings.cncSimulation?.cutToolNumber,
                                      },
                                      { stockThicknessMm: s.thickness, material: s.material },
                                    );
                                    if (st.missingRequiredTool || st.incompatibleTools.length > 0) {
                                      return (
                                        <span
                                          className="shrink-0 inline-flex items-center gap-0.5 rounded-[3px] border border-red-500/60 bg-red-50 dark:bg-red-500/15 px-1 py-px font-mono text-[8.5px] font-bold text-red-700 dark:text-red-300"
                                          title={st.missingToolReason || st.incompatibleTools[0]}
                                        >
                                          <AlertTriangle size={8} /> NO BIT
                                        </span>
                                      );
                                    }
                                    return null;
                                  })()}
                                </div>
                                <div className="flex flex-wrap items-center gap-1 font-mono text-[9.5px] text-ink-400 tabular-nums">
                                  {(() => {
                                    const cp = resolveSheetCutParams(s, settings);
                                    const st = resolveJobTooling(
                                      profile,
                                      cp.gapMm,
                                      settings.cncSimulation?.cutBitMode ?? "auto-from-gap",
                                      {
                                        holeToolNumber: settings.cncSimulation?.holeToolNumber,
                                        drawerGrooveToolNumber: settings.cncSimulation?.drawerGrooveToolNumber,
                                        linearGrooveToolNumber: settings.cncSimulation?.linearGrooveToolNumber,
                                        cutToolNumber: settings.cncSimulation?.cutToolNumber,
                                      },
                                    );
                                    return (
                                      <span
                                        className={`rounded-[3px] border px-1 py-px text-[8.5px] font-bold ${
                                          st.missingRequiredTool
                                            ? "border-red-500/50 bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200"
                                            : cp.bitMm === 6
                                              ? "border-teal-600/45 bg-teal-50/90 text-teal-800 dark:border-teal-400/45 dark:bg-teal-950/75 dark:text-teal-200"
                                              : "border-amber-600/45 bg-amber-50/90 text-amber-800 dark:border-amber-400/45 dark:bg-amber-950/75 dark:text-amber-200"
                                        }`}
                                        title={`${formatSheetBitReason(s.bitDecisionReason)} · Gap ${cp.gapMm.toFixed(2)}mm · Margin ${cp.marginMm.toFixed(2)}mm`}
                                      >
                                        Ø{cp.bitMm}{st.cutTool ? ` · T${st.cutTool.toolNumber}` : ""}
                                      </span>
                                    );
                                  })()}
                                  <span>{s.placed.length}p · {utilPct}%{lockedOnSheet ? ` · 🔒${lockedOnSheet}` : ""}</span>
                                </div>
                              </div>
                            </button>
                            {onToggleSheetCut && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleSheetCut(sk);
                                }}
                                title={isCut ? "Unmark sheet as cut" : "Mark sheet as cut"}
                                className={`shrink-0 inline-flex items-center gap-0.5 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                  isCut
                                    ? isFrozen
                                      ? "border-emerald-600 bg-emerald-600 text-white"
                                      : "border-amber-600 bg-amber-600 text-white"
                                    : "border-slate-300 dark:border-white/[0.12] text-ink-300 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300"
                                }`}
                              >
                                <Check size={10} />
                                <span>{isCut ? "Cut" : "Mark"}</span>
                              </button>
                            )}
                          </div>
                          <div className="mt-1 h-1 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full ${isCur ? "bg-sky-600 dark:bg-sky-400" : isCut ? "bg-emerald-600 dark:bg-emerald-400" : "bg-slate-400 dark:bg-slate-500"}`}
                              style={{ width: `${Math.min(100, Math.max(0, utilPct))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
                {!groups.length && (
                  <p className="px-2 py-2 text-[11px] text-ink-400">No sheets calculated yet.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. MACHINING OPERATIONS */}
        <div>
          <div className="flex items-center justify-between bg-slate-100/80 dark:bg-[#1e1b18] px-3 py-2">
            <button
              type="button"
              onClick={() => toggleSec("ops")}
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-200"
            >
              {openSections.ops ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <Wrench size={13} className="text-sky-600 dark:text-sky-400" />
              Machining Ops
            </button>
            <span className="font-mono text-[11px] text-ink-400 tabular-nums">{displayedOps.length}</span>
          </div>
          {openSections.ops && (
            <div className="p-2 space-y-2">
              {/* Quick op filters */}
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "all", label: activePartKey ? "Selected part" : "All ops" },
                    ...(activePartKey ? [{ id: "part" as const, label: "Part only" }] : []),
                    ...(outdatedOpCount > 0 ? [{ id: "outdated" as const, label: `Outdated (${outdatedOpCount})` }] : []),
                    ...(disabledOpCount > 0 ? [{ id: "off" as const, label: `Off (${disabledOpCount})` }] : []),
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOpFilter(f.id)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      opFilter === f.id
                        ? f.id === "outdated"
                          ? "border-amber-600 bg-amber-600 text-white"
                          : "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                        : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {activePartKey && (
                <div className="flex flex-wrap gap-1">
                  <Btn size="sm" variant="default" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "drill-blind")}>
                    <Plus size={11} /> Drill
                  </Btn>
                  <Btn size="sm" variant="default" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "drill-edge")}>
                    <Plus size={11} /> Edge
                  </Btn>
                  <Btn size="sm" variant="default" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "pocket")}>
                    <Plus size={11} /> Pocket
                  </Btn>
                  <Btn size="sm" variant="default" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "groove")}>
                    <Plus size={11} /> Groove
                  </Btn>
                  <Btn size="sm" variant="default" className="!px-2 !py-1 text-[10.5px]" onClick={() => onAddCustomOperation(activePartKey, "engrave")}>
                    <Plus size={11} /> Text
                  </Btn>
                </div>
              )}

              <div className="max-h-64 overflow-y-auto space-y-1">
                {displayedOps.slice(0, opLimit).map((op) => {
                  const isSel = selection?.kind === "operation" && selection.operationId === op.id;
                  return (
                    <div
                      key={op.id}
                      onClick={() => onSelectTarget({ kind: "operation", partKey: op.partKey, operationId: op.id })}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectTarget({ kind: "operation", partKey: op.partKey, operationId: op.id });
                        }
                      }}
                      className={`flex items-center gap-2 rounded-[4px] border px-2 py-1.5 cursor-pointer transition-colors ${
                        isSel
                          ? "border-sky-500/70 bg-sky-500/[0.12] dark:border-sky-400/60 dark:bg-sky-400/[0.14]"
                          : "border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#171512] hover:bg-slate-100 dark:hover:bg-white/[0.035]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="chk !h-3.5 !w-3.5 shrink-0"
                        checked={op.enabled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onToggleOperationEnabled(op.partKey, op.id, e.target.checked)}
                        aria-label={`Enable ${op.label}`}
                      />
                      <span className="shrink-0 rounded-[3px] border border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-ink-200">
                        {OP_TYPE_SHORT[op.type]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-[11.5px] font-medium ${op.enabled ? "text-ink-100" : "text-ink-500 line-through"}`}>
                          {op.label}
                        </div>
                        <div className="truncate font-mono text-[10px] text-ink-400">
                          {!activePartKey || opFilter === "outdated" || opFilter === "off" ? `${op.partName} · ` : ""}
                          {op.drillSpindleId ? op.drillSpindleId.toUpperCase() : `T${op.toolNumber}`} · Z-{op.depth.toFixed(1)}mm
                        </div>
                      </div>
                      {op.outdated && (
                        <span title="Geometry changed — regenerate in right panel" className="shrink-0 text-amber-500">
                          <AlertTriangle size={12} />
                        </span>
                      )}
                    </div>
                  );
                })}
                {displayedOps.length > opLimit && (
                  <button
                    type="button"
                    onClick={() => setOpLimit(displayedOps.length)}
                    className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] px-2 py-1 text-[10.5px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/[0.08]"
                  >
                    Showing {opLimit} of {displayedOps.length} — Show all operations
                  </button>
                )}
                {!displayedOps.length && (
                  <p className="px-2 py-2 text-[11px] text-ink-400">
                    {opFilter === "outdated"
                      ? "All operations are up to date."
                      : opFilter === "off"
                        ? "No disabled operations."
                        : "Select a part to configure or add operations."}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4. TOOLPATHS */}
        <div>
          <button
            type="button"
            onClick={() => toggleSec("paths")}
            className="flex w-full items-center justify-between bg-slate-100/80 dark:bg-[#1e1b18] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-200"
          >
            <span className="flex items-center gap-1.5">
              {openSections.paths ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <Scissors size={13} className="text-sky-600 dark:text-sky-400" />
              Toolpaths
            </span>
            <span className="font-mono text-[11px] text-ink-400 tabular-nums">{filteredPaths.length}</span>
          </button>
          {openSections.paths && (
            <div className="p-2 space-y-1.5">
              {toolNumbers.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setToolFilter("all")}
                    className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      toolFilter === "all"
                        ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                        : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] text-ink-300"
                    }`}
                  >
                    All
                  </button>
                  {toolNumbers.map((tn) => (
                    <button
                      key={tn}
                      type="button"
                      onClick={() => setToolFilter(toolFilter === tn ? "all" : tn)}
                      className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        toolFilter === tn
                          ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                          : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.03] text-ink-300"
                      }`}
                    >
                      T{tn}
                    </button>
                  ))}
                </div>
              )}
              <div className="max-h-56 overflow-y-auto space-y-1">
                {filteredPaths.slice(0, pathLimit).map((tp, idx) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => onJumpToToolpath(tp.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#171512] px-2 py-1.5 text-left hover:border-sky-500/45 hover:bg-sky-500/[0.06] transition-colors"
                  >
                    <span className="font-mono text-[10px] text-ink-400 tabular-nums">{String(idx + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink-200">
                      {formatToolpathLabel(tp)}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-sky-700 dark:text-sky-300 tabular-nums">
                      T{tp.toolNumber} · {pathLength(tp).toFixed(0)}mm
                    </span>
                  </button>
                ))}
                {filteredPaths.length > pathLimit && (
                  <button
                    type="button"
                    onClick={() => setPathLimit(filteredPaths.length)}
                    className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] px-2 py-1 text-[10.5px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/[0.08]"
                  >
                    Showing {pathLimit} of {filteredPaths.length} — Show all toolpaths
                  </button>
                )}
                {!filteredPaths.length && (
                  <p className="px-2 py-2 text-[11px] text-ink-400">No active toolpaths for this filter.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 5. CNC PROGRAMS & READINESS */}
        <div>
          <button
            type="button"
            onClick={() => toggleSec("programs")}
            className="flex w-full items-center justify-between bg-slate-100/80 dark:bg-[#1e1b18] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-200"
          >
            <span className="flex items-center gap-1.5">
              {openSections.programs ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <FileCode2 size={13} className="text-sky-600 dark:text-sky-400" />
              CNC Program
            </span>
            <span className="font-mono text-[11px] text-ink-400 tabular-nums">{programExtension ?? ".TXT"}</span>
          </button>
          {openSections.programs && (
            <div className="p-2.5">
              <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171512] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11.5px] font-semibold text-ink-100">
                    {programName || "Syntec_Program"}{programExtension ?? ".TXT"}
                  </span>
                  <span className="font-mono text-[10.5px] text-sky-700 dark:text-sky-300 shrink-0 tabular-nums">
                    {programLineCount ?? 0} lines
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
                  <span className="inline-flex items-center gap-1 text-ink-300">
                    <Clock size={11} className="text-ink-400" />
                    Est. {formatRuntime(estimatedSeconds)}
                  </span>
                  {validationReport && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        errCount > 0
                          ? "text-red-700 dark:text-red-300"
                          : warnCount > 0
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {errCount > 0 ? (
                        <><AlertTriangle size={11} /> {errCount} fix{errCount === 1 ? "" : "es"} needed</>
                      ) : warnCount > 0 ? (
                        <><AlertTriangle size={11} /> {warnCount} tip{warnCount === 1 ? "" : "s"}</>
                      ) : (
                        <><CheckCircle2 size={11} /> Ready to export</>
                      )}
                    </span>
                  )}
                </div>

                {atcPlan && atcPlan.steps.length > 0 && (
                  <div className="rounded-[4px] bg-slate-50 dark:bg-black/25 px-2 py-1.5 font-mono text-[10.5px] text-ink-300">
                    <span className="font-semibold text-ink-200">ATC: </span>
                    {atcPlan.steps.map((s) => `T${s.toolNumber}`).join(" → ")}
                    <span className="text-ink-400"> ({atcPlan.toolChangeCount} chg)</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  {onOpenExportTab && (
                    <button
                      type="button"
                      onClick={onOpenExportTab}
                      className="w-full rounded-[4px] border border-sky-600 bg-sky-600 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 transition-colors"
                    >
                      Open Export &amp; Preflight
                    </button>
                  )}
                  {onOpenNcView && (
                    <button
                      type="button"
                      onClick={onOpenNcView}
                      className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.04] py-1.5 text-[11px] font-medium text-ink-200 hover:border-sky-500/50 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                    >
                      Inspect NC &amp; Compare K4.TXT
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
