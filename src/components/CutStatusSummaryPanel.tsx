import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Layers, Lock, Package, Trash2 } from "lucide-react";
import type { CabinetCutStatusSummary, PartCutStatus } from "../lib/cutSheets";

export interface CutStatusSummaryPanelProps {
  summaries: CabinetCutStatusSummary[];
  frozenSheetCount: number;
  stagedCutCount: number;
  defaultOpen?: boolean;
}

type StatusFilter = "all" | "warnings" | "uncut" | "cut";

function statusBadgeMeta(status: PartCutStatus): { label: string; cls: string } {
  if (status === "cut") {
    return {
      label: "Cut ✓",
      cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    };
  }
  if (status === "modified-replacement") {
    return {
      label: "Replaced (Uncut)",
      cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40",
    };
  }
  if (status === "deleted-after-cut") {
    return {
      label: "Deleted (Was Cut)",
      cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40",
    };
  }
  return {
    label: "Uncut",
    cls: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35",
  };
}

export function CutStatusSummaryPanel({
  summaries,
  frozenSheetCount,
  stagedCutCount,
  defaultOpen = false,
}: CutStatusSummaryPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const totals = useMemo(() => {
    let cut = 0;
    let uncut = 0;
    let replaced = 0;
    let deleted = 0;
    for (const s of summaries) {
      cut += s.cutCount;
      uncut += s.uncutCount;
      replaced += s.replacedCount;
      deleted += s.deletedCount;
    }
    return { cut, uncut, replaced, deleted, warnings: replaced + deleted };
  }, [summaries]);

  const filtered = useMemo(() => {
    return summaries.filter((s) => {
      if (filter === "warnings") return s.replacedCount > 0 || s.deletedCount > 0;
      if (filter === "uncut") return s.uncutCount > 0 || s.replacedCount > 0;
      if (filter === "cut") return s.cutCount > 0 && s.uncutCount === 0 && s.replacedCount === 0 && s.deletedCount === 0;
      return true;
    });
  }, [summaries, filter]);

  const toggleCab = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!summaries.length) return null;

  return (
    <section
      id="cut-status-summary-panel"
      className="rounded-[6px] border border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-[#0d1522] text-[12px] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {open ? <ChevronDown size={14} className="text-ink-400 shrink-0" /> : <ChevronRight size={14} className="text-ink-400 shrink-0" />}
          <Layers size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="font-semibold text-ink-100">Per-Cabinet Cut &amp; Uncut Status</span>
          <span className="font-mono text-[10.5px] text-ink-400">
            {frozenSheetCount} frozen · {stagedCutCount} marked
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] tabular-nums">
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300">
            <Lock size={10} /> {totals.cut} Cut
          </span>
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 text-sky-700 dark:text-sky-300">
            <Package size={10} /> {totals.uncut} Uncut
          </span>
          {totals.replaced > 0 && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 text-amber-800 dark:text-amber-300 font-semibold">
              <AlertTriangle size={10} /> {totals.replaced} Replaced
            </span>
          )}
          {totals.deleted > 0 && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-rose-500/45 bg-rose-500/15 px-1.5 py-0.5 text-rose-700 dark:text-rose-300 font-semibold">
              <Trash2 size={10} /> {totals.deleted} Deleted
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-200 dark:border-white/[0.08] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {([
                { id: "all", label: `All (${summaries.length})` },
                { id: "warnings", label: `Warnings (${summaries.filter((s) => s.replacedCount > 0 || s.deletedCount > 0).length})` },
                { id: "uncut", label: `Uncut Remaining (${summaries.filter((s) => s.uncutCount > 0 || s.replacedCount > 0).length})` },
                { id: "cut", label: `Fully Cut (${summaries.filter((s) => s.cutCount > 0 && s.uncutCount === 0 && s.replacedCount === 0 && s.deletedCount === 0).length})` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    filter === tab.id
                      ? "border-sky-500 bg-sky-600 text-white"
                      : "border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.03] text-ink-300 hover:border-sky-400/50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExpanded(new Set(filtered.map((s) => s.cabId)))}
                className="text-[11px] text-sky-700 dark:text-sky-300 hover:underline"
              >
                Expand all
              </button>
              <span className="text-ink-500">·</span>
              <button
                type="button"
                onClick={() => setExpanded(new Set())}
                className="text-[11px] text-ink-400 hover:underline"
              >
                Collapse
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-slate-200 dark:border-white/[0.1] px-3 py-3 text-center text-[11.5px] text-ink-400">
              No cabinets match this filter.
            </div>
          ) : (
            <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-200/80 dark:divide-white/[0.06] rounded-[5px] border border-slate-200 dark:border-white/[0.08]">
              {filtered.map((cab) => {
                const isOpen = expanded.has(cab.cabId);
                const hasWarn = cab.replacedCount > 0 || cab.deletedCount > 0;
                const allCut = cab.cutCount > 0 && cab.uncutCount === 0 && !hasWarn;
                return (
                  <div key={cab.cabId} className={hasWarn ? "bg-amber-50/40 dark:bg-amber-500/[0.04]" : ""}>
                    <button
                      type="button"
                      onClick={() => toggleCab(cab.cabId)}
                      className="w-full flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-slate-50/90 dark:hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isOpen ? <ChevronDown size={13} className="text-ink-400 shrink-0" /> : <ChevronRight size={13} className="text-ink-400 shrink-0" />}
                        {allCut ? (
                          <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : hasWarn ? (
                          <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
                        ) : (
                          <Package size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
                        )}
                        <span className="font-semibold text-ink-100 truncate">{cab.cabName}</span>
                        <span className="font-mono text-[10.5px] text-ink-400 tabular-nums">{cab.dimsLabel}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] tabular-nums">
                        {cab.cutCount > 0 && (
                          <span className="rounded-[3px] border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                            {cab.cutCount} Cut
                          </span>
                        )}
                        {cab.uncutCount > 0 && (
                          <span className="rounded-[3px] border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 text-sky-700 dark:text-sky-300">
                            {cab.uncutCount} Uncut
                          </span>
                        )}
                        {cab.replacedCount > 0 && (
                          <span className="rounded-[3px] border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 text-amber-800 dark:text-amber-300 font-semibold">
                            {cab.replacedCount} Replaced
                          </span>
                        )}
                        {cab.deletedCount > 0 && (
                          <span className="rounded-[3px] border border-rose-500/45 bg-rose-500/15 px-1.5 py-0.5 text-rose-700 dark:text-rose-300 font-semibold">
                            {cab.deletedCount} Deleted
                          </span>
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-200/70 dark:border-white/[0.06] bg-slate-50/60 dark:bg-black/20 px-3 py-1.5 space-y-1">
                        {cab.parts.map((p) => {
                          const meta = statusBadgeMeta(p.status);
                          return (
                            <div key={p.key} className="flex flex-wrap items-center justify-between gap-2 py-1 text-[11px]">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className={`rounded-[3px] border px-1.5 py-0.5 font-medium ${meta.cls}`}>
                                  {meta.label}
                                </span>
                                <span className="font-medium text-ink-100">{p.partName}</span>
                                <span className="font-mono text-[10.5px] text-ink-400 tabular-nums">
                                  ×{p.qty} ·{" "}
                                  {p.oldSize && p.newSize
                                    ? `${p.oldSize} → ${p.newSize} mm`
                                    : `${Math.round(p.w)}×${Math.round(p.h)} mm`}{" "}
                                  · {p.thickness}mm {p.material}
                                </span>
                              </div>
                              {p.sheetLabel && (
                                <span className="font-mono text-[10px] text-ink-400 shrink-0">{p.sheetLabel}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
