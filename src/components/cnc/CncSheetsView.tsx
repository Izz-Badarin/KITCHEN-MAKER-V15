import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  ListOrdered,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Unlock,
} from "lucide-react";
import type {
  Cabinet,
  CncLockedPlacement,
  CutSheetState,
  PartMaterial,
  Settings,
} from "../../types";
import {
  effectiveRotDeg,
  isCncPlacementLocked,
  type NestGroup,
  type RotDeg,
  type Sheet,
  type SheetPlacementAudit,
} from "../../lib/nesting";
import {
  isSheetKeyCut,
  isSheetKeyFrozen,
  sheetKeyOf,
} from "../../lib/cutSheets";
import { formatCncSheetLabel } from "../../lib/defaults";
import { partCanonicalKey } from "../../lib/camEngine";
import { formatPlacementTransformBadge } from "../../lib/sheetMirror";
import { getCabinetTypeInfo } from "../../lib/workshopTypes";
import { Btn } from "../ui";

function SheetThumbnail({
  sheet,
  isActive,
  focusBoard,
  audit,
}: {
  sheet: Sheet;
  isActive: boolean;
  focusBoard: number | null;
  audit?: SheetPlacementAudit;
}) {
  const sw = Math.max(10, sheet.sheetW || 1220);
  const sh = Math.max(10, sheet.sheetH || 2440);
  return (
    <svg
      viewBox={`0 0 ${sw} ${sh}`}
      className={`h-32 w-full rounded-[4px] border bg-stone-50 dark:bg-[#141210] ${
        audit && audit.totalConflicts > 0
          ? "border-red-500/80"
          : isActive
            ? "border-sky-500/70"
            : "border-stone-200 dark:border-white/[0.08]"
      }`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <rect
        x={0}
        y={0}
        width={sw}
        height={sh}
        className="fill-stone-100 stroke-stone-300 dark:fill-[#1d1a16] dark:stroke-white/15"
        strokeWidth={Math.max(sw, sh) * 0.006}
      />
      {sheet.placed.map((p, idx) => {
        const isFocused = isActive && focusBoard === idx;
        const isMirrored = Boolean(p.mirrorX || p.mirrorY);
        const isConflict = Boolean(audit?.conflictsByIndex.has(idx));
        const fillClass = isConflict
          ? "fill-red-500/60 stroke-red-700 dark:fill-red-500/55 dark:stroke-red-300"
          : isFocused
            ? "fill-sky-500/55 stroke-sky-700 dark:fill-sky-400/50 dark:stroke-sky-200"
            : isMirrored
              ? "fill-amber-400/35 stroke-amber-600 dark:fill-amber-400/25 dark:stroke-amber-300"
              : "fill-sky-500/20 stroke-sky-700/70 dark:fill-sky-400/20 dark:stroke-sky-300/60";
        return (
          <g key={`${partCanonicalKey(p.part)}-${idx}`}>
            <rect
              x={p.x}
              y={sh - p.y - p.h}
              width={Math.max(4, p.w)}
              height={Math.max(4, p.h)}
              className={fillClass}
              strokeWidth={Math.max(sw, sh) * 0.0035}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function CncSheetsView({
  groups,
  activeGroup,
  activeSheetIndex,
  placedSheet,
  cabinets,
  settings,
  cutState,
  includeCutSheets,
  onChangeIncludeCutSheets,
  onJumpToMaterial,
  onSelectSheet,
  onOpenSimulate,
  onToggleSheetCut,
  onRenest,
  nestingRunning,
  isNestOutOfDate,
  pendingCutChanges,
  removedSpareCount,
  onRestoreSpareKicks,
  partOrder,
  focusBoard,
  onFocusBoard,
  lockedPlacements,
  onToggleLockPart,
  onMovePartOrder,
  onRestoreNestOrder,
  onRestoreNestLayout,
  onReNestUnlocked,
  onMirrorSheet,
  onResetSheetMirror,
  onTransformPlacedPart,
  onResetPartTransform,
  onStartArrangeOnBed,
  arrangeSequenceActive,
  isSheetFrozen,
  hasMirroredParts,
  placementConflictsBySheetKey,
}: {
  groups: NestGroup[];
  activeGroup: NestGroup | null;
  activeSheetIndex: number;
  placedSheet: Sheet | null;
  cabinets: Cabinet[];
  settings: Settings;
  cutState: CutSheetState;
  includeCutSheets: boolean;
  onChangeIncludeCutSheets: (v: boolean) => void;
  onJumpToMaterial: (mat: PartMaterial) => void;
  onSelectSheet: (groupKey: string, sheetIndex: number) => void;
  onOpenSimulate: (groupKey?: string, sheetIndex?: number) => void;
  onToggleSheetCut: (sheetKey: string) => void;
  onRenest: () => void;
  nestingRunning: boolean;
  isNestOutOfDate: boolean;
  pendingCutChanges: boolean;
  removedSpareCount: number;
  onRestoreSpareKicks?: () => void;
  partOrder: number[];
  focusBoard: number | null;
  onFocusBoard: (idx: number | null) => void;
  lockedPlacements: Record<string, CncLockedPlacement>;
  onToggleLockPart: (partKey: string, instanceKey?: string) => void;
  onMovePartOrder: (partIdx: number, delta: -1 | 1) => void;
  onRestoreNestOrder: () => void;
  placementConflictsBySheetKey?: Map<string, SheetPlacementAudit>;
  onRestoreNestLayout: () => void;
  onReNestUnlocked: () => void;
  onMirrorSheet?: (axis: "x" | "y") => void;
  onResetSheetMirror?: () => void;
  onTransformPlacedPart?: (partIndex: number, next: { rotDeg?: RotDeg; mirrorX?: boolean; mirrorY?: boolean }) => void;
  onResetPartTransform?: (partIndex: number) => void;
  onStartArrangeOnBed: () => void;
  arrangeSequenceActive: boolean;
  isSheetFrozen: boolean;
  hasMirroredParts: boolean;
}) {
  const [orderSearch, setOrderSearch] = useState("");
  const cabById = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);

  const activeSheetKey =
    activeGroup && placedSheet ? sheetKeyOf(activeGroup.key, placedSheet.index) : null;
  const activeSheetIsCut = activeSheetKey ? isSheetKeyCut(cutState, activeSheetKey) : false;

  const materialTabs = useMemo(
    () =>
      (
        [
          { mat: "plywood" as const, label: "Plywood", thk: settings.bodyThk },
          { mat: "mdf" as const, label: "MDF", thk: settings.mdfThk },
          { mat: "back" as const, label: "Veneer", thk: settings.backThk },
        ] as const
      ).map((item) => {
        const matching = groups.filter((g) => g.material === item.mat);
        const total = matching.reduce((sum, g) => sum + g.sheets.length, 0);
        const cut = matching.reduce(
          (sum, g) =>
            sum +
            g.sheets.filter((s) => isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length,
          0,
        );
        return { ...item, matching, total, cut, active: activeGroup?.material === item.mat };
      }),
    [groups, cutState, activeGroup?.material, settings.bodyThk, settings.mdfThk, settings.backThk],
  );

  const visibleSheets = useMemo(() => {
    if (!activeGroup) return [];
    return activeGroup.sheets.filter((s) => {
      if (includeCutSheets) return true;
      return !isSheetKeyCut(cutState, sheetKeyOf(activeGroup.key, s.index));
    });
  }, [activeGroup, includeCutSheets, cutState]);

  const orderedEntries = useMemo(() => {
    if (!placedSheet) return [];
    const q = orderSearch.trim().toLowerCase();
    return partOrder
      .map((partIndex, orderIdx) => ({
        partIndex,
        orderIdx,
        placed: placedSheet.placed[partIndex],
      }))
      .filter((entry): entry is { partIndex: number; orderIdx: number; placed: Sheet["placed"][number] } => {
        if (!entry.placed) return false;
        if (!q) return true;
        const p = entry.placed.part;
        const hay = `${p.name} ${p.cabName} #${p.partNumber ?? ""} ${p.material}`.toLowerCase();
        return hay.includes(q);
      });
  }, [placedSheet, partOrder, orderSearch]);

  const activeLabel =
    placedSheet ? formatCncSheetLabel(settings, placedSheet, placedSheet.index) : "No sheet selected";

  return (
    <div className="flex flex-1 min-h-0 flex-col lg:flex-row lg:overflow-hidden bg-[#f5f1ea] dark:bg-[#171512]">
      {/* Left / Main: Material tabs & Sheet Arrangement Grid */}
      <div className="flex-1 min-w-0 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[5px] border border-stone-200 dark:border-white/[0.1] bg-white dark:bg-[#1e1b18] p-0.5 gap-0.5">
              {materialTabs.map((item) => (
                <button
                  key={item.mat}
                  type="button"
                  disabled={item.total === 0}
                  onClick={() => onJumpToMaterial(item.mat)}
                  className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
                    item.active
                      ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950"
                      : item.total > 0
                        ? "text-ink-300 hover:bg-stone-100 dark:hover:bg-white/[0.06] hover:text-ink-100"
                        : "text-ink-500 opacity-45 cursor-not-allowed"
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-85">
                    {item.total}sh{item.cut > 0 ? ` · ${item.cut}✓` : ""}
                  </span>
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-300 cursor-pointer select-none">
              <input
                type="checkbox"
                className="chk !h-3.5 !w-3.5"
                checked={includeCutSheets}
                onChange={(e) => onChangeIncludeCutSheets(e.target.checked)}
              />
              Show cut sheets
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onRestoreSpareKicks && removedSpareCount > 0 && (
              <Btn size="sm" onClick={onRestoreSpareKicks}>
                <RotateCcw size={12} /> Restore Kicks ({removedSpareCount})
              </Btn>
            )}
            <Btn
              size="sm"
              variant={isNestOutOfDate || pendingCutChanges ? "warn" : "default"}
              disabled={nestingRunning}
              onClick={onRenest}
            >
              <RefreshCw size={12} className={nestingRunning ? "animate-spin" : ""} />
              {cutState.stagedCutKeys.length > 0 || cutState.frozenSheets.length > 0
                ? "Re-nest Uncut"
                : "Re-nest"}
            </Btn>
          </div>
        </div>

        {!activeGroup || visibleSheets.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-stone-300 dark:border-white/[0.12] bg-white/70 dark:bg-[#1e1b18] p-10 text-center">
            <Layers size={28} className="text-ink-400 mb-2" />
            <div className="text-[13px] font-semibold text-ink-100">No sheets to display</div>
            <p className="mt-1 text-[11.5px] text-ink-400">
              Switch material above, enable &ldquo;Show cut sheets&rdquo;, or run Re-nest.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {visibleSheets.map((s) => {
              const sKey = sheetKeyOf(activeGroup.key, s.index);
              const isSelected = s.index === activeSheetIndex;
              const isCut = isSheetKeyCut(cutState, sKey);
              const isFrozen = isSheetKeyFrozen(cutState, sKey);
              const lockedCount = s.placed.filter(
                (p) => isCncPlacementLocked(lockedPlacements, partCanonicalKey(p.part), p.instanceKey),
              ).length;
              const mirrored = s.placed.some((p) => p.mirrorX || p.mirrorY);
              const sheetArea = Math.max(1, (s.sheetW || 1220) * (s.sheetH || 2440));
              const usedArea = s.placed.reduce((acc, p) => acc + p.w * p.h, 0);
              const utilPct = Math.min(100, Math.round((usedArea / sheetArea) * 100));
              const label = formatCncSheetLabel(settings, s, s.index);
              const sheetAudit = placementConflictsBySheetKey?.get(sKey);
              const hasRedConflict = Boolean(sheetAudit && sheetAudit.totalConflicts > 0);
              return (
                <div
                  key={sKey}
                  onClick={() => onSelectSheet(activeGroup.key, s.index)}
                  className={`group cursor-pointer rounded-[8px] border p-2.5 transition-colors space-y-2 ${
                    hasRedConflict
                      ? "border-red-500/75 bg-red-50/70 dark:bg-red-950/30 ring-1 ring-red-500/35"
                      : isSelected
                        ? "border-sky-500 bg-white dark:bg-[#231f1b] ring-1 ring-sky-500/35"
                        : "border-stone-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#1c1916] hover:border-sky-400/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-ink-100">{label}</div>
                      <div className="font-mono text-[10.5px] text-ink-400 tabular-nums">
                        {s.placed.length} parts · {utilPct}% util
                        {lockedCount > 0 ? ` · ${lockedCount} locked` : ""}
                        {mirrored ? " · mirrored" : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasRedConflict && sheetAudit && (
                        <span className="rounded-[4px] bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {sheetAudit.totalConflicts} Red
                        </span>
                      )}
                      {isCut && (
                        <span
                          className={`rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold ${
                            isFrozen
                              ? "bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200"
                          }`}
                        >
                          {isFrozen ? "Frozen" : "Cut"}
                        </span>
                      )}
                    </div>
                  </div>

                  <SheetThumbnail sheet={s} isActive={isSelected} focusBoard={focusBoard} audit={sheetAudit} />

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSheetCut(sKey);
                      }}
                      className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                        isCut
                          ? "border-emerald-600/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                          : "border-stone-200 dark:border-white/[0.12] text-ink-300 hover:border-sky-500/50 hover:text-ink-100"
                      }`}
                    >
                      <Check size={11} />
                      {isCut ? (isFrozen ? "Frozen" : "Cut") : "Mark Cut"}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSimulate(activeGroup.key, s.index);
                      }}
                      className="inline-flex items-center gap-1 rounded-[4px] bg-sky-600/12 dark:bg-sky-400/15 px-2 py-1 text-[10.5px] font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-600/20 dark:hover:bg-sky-400/25 transition-colors"
                    >
                      <Play size={10} /> Simulate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Column: Active Sheet Controls & Cut Order Arrangement */}
      <aside className="w-full lg:w-[390px] shrink-0 min-h-0 overflow-y-auto border-t lg:border-t-0 lg:border-l border-stone-200 dark:border-white/[0.08] bg-white dark:bg-[#1a1714] p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2 border-b border-stone-200/80 dark:border-white/[0.07] pb-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
              Active Sheet
            </div>
            <div className="truncate text-[13px] font-semibold text-ink-100">{activeLabel}</div>
            {placedSheet && (
              <div className="font-mono text-[10.5px] text-ink-400 tabular-nums">
                {Math.round(placedSheet.sheetW)}×{Math.round(placedSheet.sheetH)}×{placedSheet.thickness}mm · {placedSheet.placed.length} parts
              </div>
            )}
          </div>
          {activeSheetKey && (
            <Btn
              size="sm"
              variant={activeSheetIsCut ? "ok" : "default"}
              onClick={() => onToggleSheetCut(activeSheetKey)}
            >
              <Check size={11} />
              {activeSheetIsCut ? (isSheetFrozen ? "Frozen" : "Cut") : "Mark Cut"}
            </Btn>
          )}
        </div>

        {placedSheet && (
          <>
            <div className="flex flex-wrap gap-1.5">
              <Btn
                size="sm"
                variant={arrangeSequenceActive ? "ok" : "primary"}
                onClick={onStartArrangeOnBed}
                title="Switch to Simulate view with Arrange Order active so you can click parts in exact cut order"
              >
                <ListOrdered size={12} />
                {arrangeSequenceActive ? "Return to Arrange" : "Arrange on Bed"}
              </Btn>
              {onMirrorSheet && (
                <>
                  <Btn
                    size="sm"
                    variant={placedSheet.placed.some((p) => p.mirrorX) ? "ok" : "default"}
                    disabled={isSheetFrozen}
                    onClick={() => onMirrorSheet("x")}
                  >
                    <FlipHorizontal2 size={11} /> Mirror X
                  </Btn>
                  <Btn
                    size="sm"
                    variant={placedSheet.placed.some((p) => p.mirrorY) ? "ok" : "default"}
                    disabled={isSheetFrozen}
                    onClick={() => onMirrorSheet("y")}
                  >
                    <FlipVertical2 size={11} /> Mirror Y
                  </Btn>
                </>
              )}
              {onResetSheetMirror && hasMirroredParts && (
                <Btn size="sm" variant="ghost" disabled={isSheetFrozen} onClick={onResetSheetMirror}>
                  <RotateCcw size={11} /> Reset Mirror
                </Btn>
              )}
              <Btn size="sm" variant="ghost" onClick={onReNestUnlocked}>
                <RefreshCw size={11} /> Re-nest Unlocked
              </Btn>
              <Btn size="sm" variant="ghost" onClick={onRestoreNestLayout}>
                Restore Layout
              </Btn>
              <Btn size="sm" variant="ghost" onClick={onRestoreNestOrder}>
                Reset Order
              </Btn>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-ink-200">
                  Cut Sequence ({placedSheet.placed.length})
                </span>
                {placedSheet.placed.length > 6 && (
                  <label className="relative flex items-center w-44">
                    <Search size={11} className="pointer-events-none absolute left-2 text-ink-400" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Filter parts…"
                      className="inp !py-1 !pl-6 text-[11px]"
                    />
                  </label>
                )}
              </div>

              <div className="max-h-[420px] overflow-y-auto rounded-[6px] border border-stone-200 dark:border-white/[0.08] divide-y divide-stone-200/70 dark:divide-white/[0.05]">
                {orderedEntries.map(({ partIndex, orderIdx, placed }) => {
                  const pKey = partCanonicalKey(placed.part);
                  const isLocked = isCncPlacementLocked(lockedPlacements, pKey, placed.instanceKey);
                  const isFocused = focusBoard === partIndex;
                  const deg = effectiveRotDeg(placed);
                  const badge = formatPlacementTransformBadge(placed, "symbols");
                  const isMirrored = Boolean(placed.mirrorX || placed.mirrorY);
                  const cabType = cabById.get(placed.part.cabId)?.type;
                  const tInfo = cabType ? getCabinetTypeInfo(cabType) : null;
                  return (
                    <div
                      key={`${pKey}-${partIndex}`}
                      onClick={() => onFocusBoard(partIndex)}
                      className={`px-2.5 py-2 cursor-pointer transition-colors space-y-1.5 ${
                        isFocused
                          ? "bg-sky-500/[0.1] dark:bg-sky-400/[0.12]"
                          : "hover:bg-stone-50 dark:hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-stone-200/80 dark:bg-white/[0.08] font-mono text-[10px] font-semibold text-ink-200 tabular-nums">
                          {orderIdx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[11.5px] font-semibold text-ink-100">
                              #{placed.part.partNumber ?? "—"} {placed.part.name}
                            </span>
                            {badge && (
                              <span
                                className={`shrink-0 rounded-[3px] border px-1 py-px font-mono text-[9px] font-semibold ${
                                  isMirrored
                                    ? "border-amber-500/50 bg-amber-100/80 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                                    : "border-sky-500/40 bg-sky-100/70 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200"
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-ink-400 font-mono tabular-nums">
                            <span className="truncate font-sans">{placed.part.cabName}</span>
                            {tInfo && <span className="text-ink-500">· {tInfo.label}</span>}
                            <span>· {Math.round(placed.w)}×{Math.round(placed.h)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={orderIdx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMovePartOrder(partIndex, -1);
                            }}
                            title="Move earlier in cut order"
                            className="rounded p-1 text-ink-400 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100 disabled:opacity-30"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={orderIdx === partOrder.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMovePartOrder(partIndex, 1);
                            }}
                            title="Move later in cut order"
                            className="rounded p-1 text-ink-400 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100 disabled:opacity-30"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLockPart(pKey, placed.instanceKey);
                            }}
                            title={isLocked ? "Unlock part placement" : "Lock part placement"}
                            className={`rounded p-1 hover:bg-stone-200/70 dark:hover:bg-white/[0.08] ${
                              isLocked ? "text-amber-600 dark:text-amber-400" : "text-ink-400"
                            }`}
                          >
                            {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
                          </button>
                        </div>
                      </div>

                      {isFocused && onTransformPlacedPart && (
                        <div
                          className="flex flex-wrap items-center gap-1 pt-1 border-t border-sky-500/20"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Btn
                            size="sm"
                            variant="ghost"
                            disabled={isSheetFrozen || isLocked}
                            onClick={() =>
                              onTransformPlacedPart(partIndex, {
                                rotDeg: ((deg + 90) % 360) as RotDeg,
                              })
                            }
                          >
                            <RotateCw size={10} /> 90°
                          </Btn>
                          <Btn
                            size="sm"
                            variant={placed.mirrorX ? "ok" : "ghost"}
                            disabled={isSheetFrozen || isLocked}
                            onClick={() =>
                              onTransformPlacedPart(partIndex, { mirrorX: !placed.mirrorX })
                            }
                          >
                            <FlipHorizontal2 size={10} /> Mirror X
                          </Btn>
                          <Btn
                            size="sm"
                            variant={placed.mirrorY ? "ok" : "ghost"}
                            disabled={isSheetFrozen || isLocked}
                            onClick={() =>
                              onTransformPlacedPart(partIndex, { mirrorY: !placed.mirrorY })
                            }
                          >
                            <FlipVertical2 size={10} /> Mirror Y
                          </Btn>
                          {onResetPartTransform && (deg !== 0 || isMirrored) && (
                            <Btn
                              size="sm"
                              variant="ghost"
                              disabled={isSheetFrozen || isLocked}
                              onClick={() => onResetPartTransform(partIndex)}
                            >
                              <RotateCcw size={10} /> Reset
                            </Btn>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {orderedEntries.length === 0 && (
                  <p className="px-3 py-5 text-center text-[11.5px] text-ink-400">
                    No matching parts on this sheet.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
