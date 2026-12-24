import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Search, X } from "lucide-react";
import type { Part, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import { partMatName, plyMaterialById } from "../lib/defaults";
import { formatPartCabLabel } from "../lib/cabinetGroups";
import { partToggleId } from "../lib/model";
import { Btn, Chip } from "./ui";

interface CutExcludedPartsModalProps {
  open: boolean;
  onClose: () => void;
  excludedParts: Part[];
  settings: Settings;
  initialGroupFilter?: string;
  onRestoreSingle?: (part: Part) => void;
  onRestoreMany?: (parts: Part[], label: string) => void;
  onRestoreAll?: () => void;
}

function partMaterialKey(p: Part): string {
  return `${p.material}@${p.thickness}@${p.matId ?? "def"}`;
}

function partMaterialLabel(p: Part, settings: Settings): string {
  if (p.material === "back" || p.material === "plywood") {
    const m = plyMaterialById(settings, p.matId ?? null);
    const name = p.material === "back"
      ? partMatName(settings, { material: "back", matId: p.matId ?? null })
      : m ? m.name : "Plywood";
    return `${name} — ${p.thickness}mm`;
  }
  return `${MATERIAL_LABEL[p.material]} — ${p.thickness}mm`;
}

export function CutExcludedPartsModal({
  open,
  onClose,
  excludedParts,
  settings,
  initialGroupFilter = "all",
  onRestoreSingle,
  onRestoreMany,
  onRestoreAll,
}: CutExcludedPartsModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterGroup, setFilterGroup] = useState(initialGroupFilter);
  const [filterMat, setFilterMat] = useState("all");
  const [filterCab, setFilterCab] = useState("all");

  useEffect(() => {
    if (!open) return;
    setSearchQuery("");
    setFilterGroup(initialGroupFilter);
    setFilterMat("all");
    setFilterCab("all");
  }, [open, initialGroupFilter]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of excludedParts) {
      const k = partMaterialKey(p);
      if (!seen.has(k)) seen.set(k, partMaterialLabel(p, settings));
    }
    return [...seen.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [excludedParts, settings]);

  const cabOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of excludedParts) {
      if (!seen.has(p.cabId)) seen.set(p.cabId, formatPartCabLabel(p));
    }
    return [...seen.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [excludedParts]);

  const groupOptions = useMemo(() => {
    const seen = new Map<string, string>();
    let hasUngrouped = false;
    for (const p of excludedParts) {
      if (p.groupId && p.groupName) seen.set(p.groupId, p.groupName);
      else hasUngrouped = true;
    }
    const list = [...seen.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    if (hasUngrouped && list.length > 0) list.push({ value: "__ungrouped__", label: "Ungrouped" });
    return list;
  }, [excludedParts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return excludedParts.filter((p) => {
      if (filterGroup === "__ungrouped__" && p.groupId) return false;
      if (filterGroup !== "all" && filterGroup !== "__ungrouped__" && p.groupId !== filterGroup) return false;
      if (filterMat !== "all" && partMaterialKey(p) !== filterMat) return false;
      if (filterCab !== "all" && p.cabId !== filterCab) return false;
      if (!q) return true;
      const cabLabel = formatPartCabLabel(p);
      const sizeStr = `${Math.round(p.w)}x${Math.round(p.h)} ${Math.round(p.w)}×${Math.round(p.h)}`;
      return `${p.name} ${cabLabel} ${p.groupName ?? ""} ${p.note ?? ""} ${sizeStr}`
        .toLowerCase()
        .includes(q);
    });
  }, [excludedParts, filterGroup, filterMat, filterCab, searchQuery]);

  const totalPieces = useMemo(
    () => excludedParts.reduce((a, p) => a + p.qty, 0),
    [excludedParts],
  );
  const visiblePieces = useMemo(
    () => filtered.reduce((a, p) => a + p.qty, 0),
    [filtered],
  );
  const isFiltered = searchQuery.trim().length > 0 || filterGroup !== "all" || filterMat !== "all" || filterCab !== "all";
  const canRestore = Boolean(onRestoreSingle || onRestoreMany || onRestoreAll);

  if (!open) return null;

  const clearFilters = () => {
    setSearchQuery("");
    setFilterGroup("all");
    setFilterMat("all");
    setFilterCab("all");
  };

  return (
    <div
      data-esc-layer="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Cut Excluded Parts"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/65 dark:bg-[#050911]/80 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-[6px] border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09101a] px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-[14px] font-semibold text-ink-100">
                Cut Excluded Parts
              </h2>
              <Chip tone="green">{totalPieces} pcs</Chip>
              {excludedParts.length !== totalPieces && (
                <span className="font-mono text-[11px] tabular-nums text-ink-400">
                  ({excludedParts.length} rows)
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-ink-400">
              These parts are marked Cut and excluded from nesting, DXF, and new cut exports until restored.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cut Excluded Parts modal"
            className="shrink-0 rounded-[4px] p-1 text-ink-400 hover:bg-slate-200/70 hover:text-ink-100 dark:hover:bg-white/[0.08]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter Toolbar */}
        {excludedParts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] px-4 py-2.5">
            <label className="relative flex-1 min-w-[180px] max-w-xs">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search part, cabinet, size…"
                aria-label="Search excluded parts"
                className="inp !w-full !pl-8 !pr-7 !py-1.5 text-[12px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-100"
                >
                  <X size={12} />
                </button>
              )}
            </label>
            {groupOptions.length > 0 && (
              <select
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                aria-label="Filter excluded parts by group"
                className="inp !w-auto !py-1.5 !px-2 text-[12px]"
              >
                <option value="all">All groups</option>
                {groupOptions.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            )}
            <select
              value={filterMat}
              onChange={(e) => setFilterMat(e.target.value)}
              aria-label="Filter excluded parts by material"
              className="inp !w-auto !py-1.5 !px-2 text-[12px]"
            >
              <option value="all">All materials</option>
              {matOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={filterCab}
              onChange={(e) => setFilterCab(e.target.value)}
              aria-label="Filter excluded parts by cabinet"
              className="inp !w-auto max-w-[240px] !py-1.5 !px-2 text-[12px]"
            >
              <option value="all">All cabinets</option>
              {cabOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {isFiltered && (
              <Btn size="sm" variant="ghost" onClick={clearFilters}>
                Clear filters
              </Btn>
            )}
          </div>
        )}

        {/* Table / Empty States */}
        <div className="min-h-[200px] flex-1 overflow-auto bg-white dark:bg-[#0b121e]">
          {excludedParts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
              <CheckCircle2 size={28} className="text-emerald-600 dark:text-emerald-400" />
              <div className="text-[13.5px] font-semibold text-ink-100">
                All parts restored to nesting
              </div>
              <p className="max-w-sm text-[12px] text-ink-400">
                There are no cut-excluded parts left. Every active part is included in sheet nesting.
              </p>
              <Btn size="sm" variant="primary" onClick={onClose}>
                Close
              </Btn>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="text-[13px] font-medium text-ink-200">
                No excluded parts match your filters.
              </div>
              <Btn size="sm" variant="ghost" onClick={clearFilters}>
                Clear filters
              </Btn>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f1726] text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-400">
                <tr className="border-b border-slate-200 dark:border-white/[0.08]">
                  <th className="px-4 py-2">Part</th>
                  <th className="px-3 py-2">Cabinet</th>
                  <th className="px-3 py-2">Material</th>
                  <th className="px-3 py-2 text-right">Size (mm)</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  {canRestore && <th className="px-4 py-2 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
                {filtered.map((p, idx) => {
                  const key = `${partToggleId(p)}-${idx}`;
                  const cabLabel = formatPartCabLabel(p);
                  return (
                    <tr
                      key={key}
                      className="hover:bg-emerald-50/45 dark:hover:bg-emerald-500/[0.06] transition-colors"
                    >
                      <td className="px-4 py-2 align-middle">
                        <div className="font-medium text-ink-100">{p.name}</div>
                        {p.note && (
                          <div className="truncate max-w-[260px] text-[10.5px] text-ink-400">
                            {p.note}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 align-middle text-ink-200">
                        <span className="inline-block max-w-[220px] truncate" title={cabLabel}>
                          {cabLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2 align-middle text-[11.5px] text-ink-300">
                        {partMaterialLabel(p, settings)}
                      </td>
                      <td className="px-3 py-2 align-middle text-right font-mono text-[11.5px] tabular-nums text-ink-200 whitespace-nowrap">
                        {Math.round(p.w * 10) / 10} × {Math.round(p.h * 10) / 10}
                      </td>
                      <td className="px-3 py-2 align-middle text-right font-mono text-[12px] font-semibold tabular-nums text-ink-100">
                        {p.qty}
                      </td>
                      {canRestore && onRestoreSingle && (
                        <td className="px-4 py-2 align-middle text-right">
                          <Btn
                            size="sm"
                            variant="ok"
                            onClick={() => onRestoreSingle(p)}
                            aria-label={`Restore ${p.name} from ${cabLabel} to nesting`}
                            title="Restore this part back to To Cut & nesting"
                          >
                            <RotateCcw size={11} /> Restore
                          </Btn>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09101a] px-4 py-2.5">
          <div className="font-mono text-[11px] tabular-nums text-ink-400">
            {excludedParts.length > 0
              ? isFiltered
                ? `Showing ${visiblePieces} of ${totalPieces} pcs (${filtered.length} of ${excludedParts.length} rows)`
                : `${totalPieces} pcs excluded (${excludedParts.length} rows)`
              : "0 pcs excluded"}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isFiltered && filtered.length > 0 && onRestoreMany && (
              <Btn
                size="sm"
                variant="ok"
                onClick={() => onRestoreMany(filtered, "filtered")}
                title="Restore only the excluded parts matching the current search and filters"
              >
                <RotateCcw size={12} /> Restore Visible ({visiblePieces} pcs)
              </Btn>
            )}
            {excludedParts.length > 0 && onRestoreAll && (
              <Btn
                size="sm"
                variant={isFiltered ? "ghost" : "ok"}
                onClick={onRestoreAll}
                title="Restore every cut-excluded part back to To Cut & nesting"
              >
                <RotateCcw size={12} /> Restore All ({totalPieces} pcs)
              </Btn>
            )}
            <Btn size="sm" variant="default" onClick={onClose}>
              Close
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
