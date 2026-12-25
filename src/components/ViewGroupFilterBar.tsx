import { Eye, EyeOff, Filter } from "lucide-react";
import type { Cabinet, CabinetGroup } from "../types";
import type { ViewGroupFilter } from "../lib/cabinetGroups";

export function ViewGroupFilterBar({
  cabinets,
  visibleCount,
  groups,
  viewGroupFilter,
  onChangeViewGroupFilter,
  onToggleGroupVisible,
  onSetAllGroupsVisible,
  extraRight,
}: {
  cabinets: Cabinet[];
  visibleCount: number;
  groups: CabinetGroup[];
  viewGroupFilter: ViewGroupFilter;
  onChangeViewGroupFilter?: (next: ViewGroupFilter) => void;
  onToggleGroupVisible?: (groupId: string) => void;
  onSetAllGroupsVisible?: (visible: boolean) => void;
  extraRight?: React.ReactNode;
}) {
  const ungroupedCount = cabinets.filter((c) => !c.groupId).length;
  const hasGroups = groups.length > 0;
  const isFiltered = viewGroupFilter !== "all";
  const allSavedVisible = groups.every((g) => g.visible !== false);

  if (!hasGroups && !isFiltered && !extraRight) return null;

  return (
    <div className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-1.5 text-[11px]">
      {hasGroups && onChangeViewGroupFilter && (
        <div className="inline-flex items-center gap-1.5">
          <Filter size={11} className="text-ink-400 shrink-0" />
          <label className="text-[10.5px] font-semibold text-ink-400 whitespace-nowrap" htmlFor="view-group-filter-select">
            Group
          </label>
          <select
            id="view-group-filter-select"
            aria-label="Filter visible cabinets by group"
            value={viewGroupFilter}
            onChange={(e) => onChangeViewGroupFilter(e.target.value as ViewGroupFilter)}
            className="inp !w-auto min-w-[138px] max-w-[230px] !py-0.5 !px-2 text-[11px] font-medium"
          >
            <option value="all">All groups ({cabinets.length})</option>
            {ungroupedCount > 0 && (
              <option value="__ungrouped__">Ungrouped ({ungroupedCount})</option>
            )}
            {groups.map((g) => {
              const count = cabinets.filter((c) => c.groupId === g.id).length;
              return (
                <option key={g.id} value={g.id}>
                  {g.name} ({count})
                </option>
              );
            })}
          </select>
        </div>
      )}

      {isFiltered && onChangeViewGroupFilter && (
        <button
          type="button"
          onClick={() => onChangeViewGroupFilter("all")}
          className="rounded-[4px] border border-sky-500/45 bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-100 dark:hover:bg-sky-400/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Show All
        </button>
      )}

      {/* Existing saved eye toggles stay available when viewing All groups */}
      {!isFiltered && hasGroups && onToggleGroupVisible && (
        <>
          <span className="mx-0.5 h-3.5 w-px bg-slate-200 dark:bg-white/[0.1]" />
          {onSetAllGroupsVisible && !allSavedVisible && (
            <button
              type="button"
              onClick={() => onSetAllGroupsVisible(true)}
              className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-medium text-ink-300 hover:text-ink-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Show Hidden
            </button>
          )}
          <div className="flex flex-wrap items-center gap-1">
            {groups.map((g) => {
              const isVis = g.visible !== false;
              const count = cabinets.filter((c) => c.groupId === g.id).length;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onToggleGroupVisible(g.id)}
                  title={isVis ? `Hide ${g.name} in views` : `Show ${g.name} in views`}
                  className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isVis
                      ? "border-slate-300/80 bg-white text-ink-200 hover:border-sky-400/60 dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-ink-200"
                      : "border-amber-400/45 bg-amber-50/70 text-amber-800 opacity-80 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200"
                  }`}
                >
                  {isVis ? <Eye size={10} /> : <EyeOff size={10} />}
                  <span>{g.name}</span>
                  <span className="font-mono tabular-nums text-[9.5px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {(isFiltered || visibleCount < cabinets.length) && (
        <span className="font-mono tabular-nums text-[10.5px] text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">
          Showing {visibleCount} of {cabinets.length} · view only
        </span>
      )}

      {extraRight && (
        <div className="ml-auto flex items-center gap-1.5">
          {extraRight}
        </div>
      )}
    </div>
  );
}
