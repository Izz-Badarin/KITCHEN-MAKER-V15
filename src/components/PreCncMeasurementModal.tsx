import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Lock,
  Ruler,
  ShieldCheck,
  X,
} from "lucide-react";
import type { Cabinet, ColumnSpec, PanelItem, Settings } from "../types";
import type { CabinetCutStatusSummary, PartCutStatusItem } from "../lib/cutSheets";
import { allParts, backThkOf, boxHeight, carcassDepth, frontThk, kickH } from "../lib/model";
import { resolveCabinetMethod, solveCarcassJoints } from "../lib/polyboard";
import { CabinetFaceSchematic } from "./CabinetFaceSchematic";

export interface PreCncMeasurementModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  exportTargetLabel: string;
  cabinets: Cabinet[];
  panels: PanelItem[];
  summaries: CabinetCutStatusSummary[];
  settings: Settings;
  includeCutSheets: boolean;
  exportableSheetCount: number;
  cutSheetCount: number;
  hasPendingCutChanges: boolean;
}

type RecheckFilter = "all" | "warnings" | "unchecked";

function summarizeInterior(cab: Cabinet): { doors: number; drawers: number; shelves: number } {
  let doors = 0;
  let drawers = 0;
  let shelves = 0;
  const walkCols = (cols: ColumnSpec[] | undefined) => {
    if (!cols) return;
    for (const c of cols) {
      if (c.door) doors += c.door.type === "double" || c.door.type === "sliding" ? 2 : 1;
      drawers += c.drawers?.length ?? 0;
      shelves += c.shelves ?? 0;
      if (c.rows) for (const r of c.rows) walkCols(r.columns);
      if (c.sub) walkCols(c.sub);
    }
  };
  for (const r of cab.rows) walkCols(r.columns);
  return { doors, drawers, shelves };
}

function fmtMm(v: number): string {
  return `${Math.round(v * 10) / 10}`;
}

export function PreCncMeasurementModal({
  open,
  onClose,
  onConfirm,
  exportTargetLabel,
  cabinets,
  panels,
  summaries,
  settings,
  includeCutSheets,
  exportableSheetCount,
  cutSheetCount,
  hasPendingCutChanges,
}: PreCncMeasurementModalProps) {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<RecheckFilter>("all");

  useEffect(() => {
    if (open) {
      setCheckedIds(new Set());
      setExpandedIds(new Set(summaries.map((s) => s.cabId)));
      setFilter("all");
    }
  }, [open, summaries]);

  const cabMap = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);
  const panelMap = useMemo(() => new Map(panels.map((p) => [`panel:${p.id}`, p])), [panels]);

  const cabDetailsMap = useMemo(() => {
    const out = new Map<
      string,
      {
        bh: number;
        kick: number;
        netDepth: number;
        innerW: number;
        methodName: string;
        topW: number;
        sideH: number;
        backW: number;
        backH: number;
        interior: { doors: number; drawers: number; shelves: number };
        parts: Array<{
          key: string;
          name: string;
          material: string;
          w: number;
          h: number;
          thickness: number;
          qty: number;
          grain: boolean;
        }>;
      }
    >();
    for (const cab of cabinets) {
      const method = resolveCabinetMethod(cab, settings);
      const bh = boxHeight(cab, settings);
      const kick = kickH(cab, settings);
      const netDepth = carcassDepth(cab, settings);
      const joint = solveCarcassJoints(cab, settings, method, bh, frontThk(cab, settings), backThkOf(cab, settings));
      const rawParts = allParts([cab], settings);
      out.set(cab.id, {
        bh,
        kick,
        netDepth,
        innerW: Math.max(0, cab.width - settings.bodyThk * 2),
        methodName: method.name,
        topW: joint.topW,
        sideH: joint.sideH,
        backW: joint.backW,
        backH: joint.backH,
        interior: summarizeInterior(cab),
        parts: rawParts.map((p, idx) => ({
          key: `${p.name}|${p.w}|${p.h}|${p.thickness}|${p.material}|${idx}`,
          name: p.name,
          material: p.material,
          w: p.w,
          h: p.h,
          thickness: p.thickness,
          qty: Math.max(1, p.qty || 1),
          grain: !!p.grain,
        })),
      });
    }
    return out;
  }, [cabinets, settings]);

  const warningCount = useMemo(
    () => summaries.reduce((sum, s) => sum + s.replacedCount + s.deletedCount, 0),
    [summaries],
  );

  const visibleSummaries = useMemo(() => {
    if (filter === "warnings") return summaries.filter((s) => s.replacedCount > 0 || s.deletedCount > 0);
    if (filter === "unchecked") return summaries.filter((s) => !checkedIds.has(s.cabId));
    return summaries;
  }, [summaries, filter, checkedIds]);

  const allChecked = summaries.length === 0 || summaries.every((s) => checkedIds.has(s.cabId));
  const allExpanded = visibleSummaries.length > 0 && visibleSummaries.every((s) => expandedIds.has(s.cabId));

  const toggleOne = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllChecked = () => {
    if (allChecked) setCheckedIds(new Set());
    else setCheckedIds(new Set(summaries.map((s) => s.cabId)));
  };

  const toggleAllExpanded = () => {
    if (allExpanded) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const s of visibleSummaries) next.delete(s.cabId);
        return next;
      });
    } else {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const s of visibleSummaries) next.add(s.cabId);
        return next;
      });
    }
  };

  const statusMetaForPart = (
    partList: PartCutStatusItem[],
    partName: string,
    w: number,
    h: number,
  ): PartCutStatusItem | undefined =>
    partList.find(
      (sp) =>
        sp.partName === partName &&
        Math.abs(sp.w - w) < 0.6 &&
        Math.abs(sp.h - h) < 0.6,
    ) ?? partList.find((sp) => sp.partName === partName);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pre-cnc-measure-title"
        className="w-full max-w-5xl rounded-lg border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#0d1626] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-3">
          <div className="min-w-0">
            <h2 id="pre-cnc-measure-title" className="flex items-center gap-2 text-sm font-semibold text-ink-100">
              <Ruler size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Full Pre-CNC Cabinet Measurement Check</span>
            </h2>
            <p className="mt-0.5 text-[11.5px] text-ink-300">
              Verify every cabinet diagram, derived measurement, and cut-part size before downloading <strong>{exportTargetLabel}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close measurement check"
            className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary & Controls Strip */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0a1220] px-4 py-2 text-[11px] font-mono tabular-nums text-ink-200">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Body <strong>{settings.bodyThk}mm</strong></span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span>MDF <strong>{settings.mdfThk}mm</strong></span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span>Back <strong>{settings.backThk}mm</strong></span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span>
              Exporting <strong>{exportableSheetCount}</strong>{" "}
              {includeCutSheets ? "sheet(s) (incl. cut)" : "uncut sheet(s)"}
              {cutSheetCount > 0 && !includeCutSheets ? ` (${cutSheetCount} cut skipped)` : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-sans">
            <div className="inline-flex items-center rounded border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0d1626] p-0.5 text-[10.5px]">
              {(["all", "warnings", "unchecked"] as RecheckFilter[]).map((f) => {
                const label =
                  f === "all"
                    ? `All (${summaries.length})`
                    : f === "warnings"
                      ? `Warnings (${summaries.filter((s) => s.replacedCount > 0 || s.deletedCount > 0).length})`
                      : `Unchecked (${summaries.filter((s) => !checkedIds.has(s.cabId)).length})`;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-[3px] px-2 py-0.5 font-medium whitespace-nowrap transition-colors ${
                      filter === f
                        ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950 font-semibold"
                        : "text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={toggleAllExpanded}
              className="text-[11px] font-medium text-ink-300 hover:text-ink-100 hover:underline whitespace-nowrap"
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
            <button
              type="button"
              onClick={toggleAllChecked}
              className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline whitespace-nowrap"
            >
              {allChecked ? "Uncheck all" : "Confirm all checked"}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {hasPendingCutChanges && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/45 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-100">
              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                You have staged cut-sheet changes that have not been applied yet. Consider clicking <strong>Re-nest Uncut Parts</strong> before exporting.
              </span>
            </div>
          )}

          {warningCount > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-900 dark:text-rose-100">
              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>
                <strong>{warningCount}</strong> part{warningCount === 1 ? "" : "s"} changed or were deleted after being cut on a frozen sheet. Check highlighted cabinets carefully!
              </span>
            </div>
          )}

          {visibleSummaries.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-300 dark:border-white/[0.15] p-6 text-center text-xs text-ink-300">
              No cabinets match this filter.
            </div>
          ) : (
            visibleSummaries.map((cabSum) => {
              const cab = cabMap.get(cabSum.cabId);
              const detail = cabDetailsMap.get(cabSum.cabId);
              const panel = panelMap.get(cabSum.cabId);
              const checked = checkedIds.has(cabSum.cabId);
              const expanded = expandedIds.has(cabSum.cabId);
              const hasWarn = cabSum.replacedCount > 0 || cabSum.deletedCount > 0;
              const diffParts = cabSum.parts.filter(
                (p) => p.status === "modified-replacement" || p.status === "deleted-after-cut",
              );

              return (
                <section
                  key={cabSum.cabId}
                  className={`rounded-lg border transition-colors overflow-hidden ${
                    checked
                      ? "border-emerald-500/45 bg-emerald-50/35 dark:bg-emerald-500/[0.04]"
                      : hasWarn
                        ? "border-amber-500/50 bg-amber-50/40 dark:bg-amber-500/[0.05]"
                        : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#091220]"
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200/70 dark:border-white/[0.07]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        className="chk shrink-0"
                        checked={checked}
                        onChange={() => toggleOne(cabSum.cabId)}
                        aria-label={`Confirm measurements for ${cabSum.cabName}`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleExpand(cabSum.cabId)}
                        className="flex items-center gap-1.5 text-left min-w-0 group"
                      >
                        {expanded ? (
                          <ChevronDown size={14} className="shrink-0 text-ink-400" />
                        ) : (
                          <ChevronRight size={14} className="shrink-0 text-ink-400" />
                        )}
                        <span className="font-semibold text-[13px] text-ink-100 truncate">{cabSum.cabName}</span>
                        <span className="text-[11px] text-ink-400 capitalize whitespace-nowrap">
                          {cabSum.kindLabel}
                        </span>
                        <span className="text-ink-500" aria-hidden="true">·</span>
                        <span className="font-mono text-[11.5px] font-semibold tabular-nums text-ink-100 whitespace-nowrap">
                          {cabSum.dimsLabel}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                      {checked && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-sans font-semibold">
                          <CheckCircle2 size={12} /> Checked
                        </span>
                      )}
                      {cabSum.cutCount > 0 && <span className="text-emerald-700 dark:text-emerald-300">{cabSum.cutCount} cut</span>}
                      {cabSum.uncutCount > 0 && <span className="text-sky-700 dark:text-sky-300">{cabSum.uncutCount} uncut</span>}
                      {cabSum.replacedCount > 0 && (
                        <span className="font-semibold text-amber-800 dark:text-amber-300">{cabSum.replacedCount} replaced</span>
                      )}
                      {cabSum.deletedCount > 0 && (
                        <span className="font-semibold text-rose-700 dark:text-rose-300">{cabSum.deletedCount} deleted</span>
                      )}
                    </div>
                  </div>

                  {/* Expanded Full Details */}
                  {expanded && (
                    <div className="p-3 space-y-3">
                      {diffParts.length > 0 && (
                        <div className="rounded border border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-950 dark:text-amber-100 space-y-0.5">
                          {diffParts.map((dp) => (
                            <div key={dp.key} className="flex items-center gap-1.5 font-mono tabular-nums">
                              <AlertTriangle size={11} className="shrink-0 text-amber-600 dark:text-amber-400" />
                              <span className="font-sans font-semibold">{dp.partName}:</span>
                              {dp.status === "modified-replacement" ? (
                                <span>
                                  was {dp.oldSize} → now <strong>{dp.newSize}</strong> (replacement queued in uncut)
                                </span>
                              ) : (
                                <span>
                                  deleted after cut (was {dp.oldSize}{dp.sheetLabel ? ` on ${dp.sheetLabel}` : ""})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {cab && detail ? (
                        <div className="grid gap-3 md:grid-cols-[210px_1fr] items-start">
                          {/* Diagram & Key Derived Sizes */}
                          <div className="space-y-2">
                            <div className="rounded border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#070f1a] p-1.5">
                              <CabinetFaceSchematic cabinet={cab} settings={settings} />
                            </div>
                            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10.5px] font-mono tabular-nums text-ink-300">
                              <span>Box H:</span>
                              <span className="text-right text-ink-100 font-semibold">{fmtMm(detail.bh)} mm</span>
                              <span>Toe Kick:</span>
                              <span className="text-right text-ink-100">{fmtMm(detail.kick)} mm</span>
                              <span>Carcass D:</span>
                              <span className="text-right text-ink-100">{fmtMm(detail.netDepth)} mm</span>
                              <span>Inner W:</span>
                              <span className="text-right text-ink-100">{fmtMm(detail.innerW)} mm</span>
                              <span>Top / Bot:</span>
                              <span className="text-right text-ink-200">{fmtMm(detail.topW)} mm</span>
                              <span>Side H:</span>
                              <span className="text-right text-ink-200">{fmtMm(detail.sideH)} mm</span>
                              {cab.hasBack !== false && (
                                <>
                                  <span>Back:</span>
                                  <span className="text-right text-ink-200">
                                    {fmtMm(detail.backW)}×{fmtMm(detail.backH)}
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="border-t border-slate-200/70 dark:border-white/[0.06] pt-1 text-[10.5px] text-ink-400">
                              {detail.methodName} · {detail.interior.doors} door{detail.interior.doors === 1 ? "" : "s"} ·{" "}
                              {detail.interior.drawers} drawer{detail.interior.drawers === 1 ? "" : "s"} ·{" "}
                              {detail.interior.shelves} shel{detail.interior.shelves === 1 ? "f" : "ves"}
                            </div>
                          </div>

                          {/* Complete Cut-Part Table */}
                          <div className="overflow-x-auto rounded border border-slate-200 dark:border-white/[0.08]">
                            <table className="w-full text-left text-[11px] border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] text-[10.5px] text-ink-400">
                                  <th className="py-1.5 pl-2.5 pr-2 font-medium">Part</th>
                                  <th className="py-1.5 px-2 font-medium">Material</th>
                                  <th className="py-1.5 px-2 font-medium text-right">W × H × T (mm)</th>
                                  <th className="py-1.5 px-2 font-medium text-right">Qty</th>
                                  <th className="py-1.5 pl-2 pr-2.5 font-medium text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                                {detail.parts.map((pt) => {
                                  const match = statusMetaForPart(cabSum.parts, pt.name, pt.w, pt.h);
                                  const statusLabel =
                                    match?.status === "cut"
                                      ? `Cut${match.sheetLabel ? ` (${match.sheetLabel})` : ""}`
                                      : match?.status === "modified-replacement"
                                        ? "Replaced"
                                        : match?.status === "deleted-after-cut"
                                          ? "Deleted"
                                          : "Uncut";
                                  const statusCls =
                                    match?.status === "cut"
                                      ? "text-emerald-700 dark:text-emerald-300"
                                      : match?.status === "modified-replacement"
                                        ? "text-amber-800 dark:text-amber-300 font-semibold"
                                        : match?.status === "deleted-after-cut"
                                          ? "text-rose-700 dark:text-rose-300 font-semibold"
                                          : "text-sky-700 dark:text-sky-300";
                                  return (
                                    <tr key={pt.key} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                                      <td className="py-1 pl-2.5 pr-2 font-medium text-ink-100">
                                        <span className="inline-flex items-center gap-1">
                                          <span>{pt.name}</span>
                                          {pt.grain && (
                                            <Lock size={10} className="text-ink-400 shrink-0" aria-label="Grain locked" />
                                          )}
                                        </span>
                                      </td>
                                      <td className="py-1 px-2 capitalize text-ink-300">{pt.material}</td>
                                      <td className="py-1 px-2 font-mono tabular-nums text-right text-ink-100 whitespace-nowrap">
                                        {fmtMm(pt.w)} × {fmtMm(pt.h)} × {fmtMm(pt.thickness)}
                                      </td>
                                      <td className="py-1 px-2 font-mono tabular-nums text-right text-ink-200">
                                        {pt.qty}
                                      </td>
                                      <td className={`py-1 pl-2 pr-2.5 font-mono tabular-nums text-right whitespace-nowrap ${statusCls}`}>
                                        {statusLabel}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : panel ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px] font-mono tabular-nums text-ink-200">
                          <div>
                            <span className="font-sans text-ink-400 mr-1.5">Size:</span>
                            <strong className="text-ink-100">
                              {fmtMm(panel.w)} × {fmtMm(panel.h)} × {fmtMm(panel.thk)} mm
                            </strong>
                            <span className="mx-2 text-ink-500">·</span>
                            <span className="capitalize">{panel.material}</span>
                            <span className="mx-2 text-ink-500">·</span>
                            <span>Qty {panel.pack ?? 1}</span>
                            {panel.grain && (
                              <>
                                <span className="mx-2 text-ink-500">·</span>
                                <span className="inline-flex items-center gap-1 text-ink-300">
                                  <Lock size={10} /> Grain locked
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-ink-300">
                          This cabinet was removed from the project, but some of its parts remain on cut sheets. Review the warning callout above before exporting.
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-3">
          <span className="flex items-center gap-1.5 text-[11.5px] font-mono tabular-nums text-ink-300">
            <ShieldCheck size={14} className={allChecked ? "text-emerald-600 dark:text-emerald-400" : "text-ink-400"} />
            {allChecked
              ? "All cabinet sizes verified — ready to generate CNC output."
              : `${checkedIds.size} of ${summaries.length} cabinet(s) checked`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[5px] border border-slate-300 dark:border-white/[0.14] px-3 py-1.5 text-[11.5px] font-medium text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!allChecked}
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 rounded-[5px] bg-emerald-600 px-3.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Download size={13} /> Confirm &amp; Generate CNC
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
