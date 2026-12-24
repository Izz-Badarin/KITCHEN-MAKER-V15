import { useEffect, useMemo } from "react";
import { AlertTriangle, Lock, MapPin, RotateCcw, RotateCw, X } from "lucide-react";
import type { FrozenCutSheet, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import { partMatName, plyMaterialById } from "../lib/defaults";
import { countMisorientedFrozenDrawerGrooves } from "../lib/drawerGrooveOrientation";
import { Btn, Chip } from "./ui";

interface FrozenSheetsModalProps {
  open: boolean;
  onClose: () => void;
  frozenSheets: FrozenCutSheet[];
  settings: Settings;
  onJumpToSheet?: (groupKey: string, sheetIndex: number) => void;
  onResetCutMarks?: () => void;
  onFixDrawerGrooves?: () => void;
}

function frozenMatLabel(rec: FrozenCutSheet, settings: Settings): string {
  const mat = rec.material;
  const matId = rec.matId ?? null;
  if (mat === "back" || mat === "plywood") {
    const m = plyMaterialById(settings, matId);
    const name = mat === "back"
      ? partMatName(settings, { material: "back", matId })
      : m ? m.name : "Plywood";
    return `${name} — ${rec.thickness}mm`;
  }
  return `${MATERIAL_LABEL[mat]} — ${rec.thickness}mm`;
}

export function FrozenSheetsModal({
  open,
  onClose,
  frozenSheets,
  settings,
  onJumpToSheet,
  onResetCutMarks,
  onFixDrawerGrooves,
}: FrozenSheetsModalProps) {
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

  const grooveIssuesByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const rec of frozenSheets) {
      const n = countMisorientedFrozenDrawerGrooves(rec, settings.nestFrom);
      if (n > 0) map.set(rec.sheetKey, n);
    }
    return map;
  }, [frozenSheets, settings.nestFrom]);

  const totalGrooveIssues = useMemo(
    () => Array.from(grooveIssuesByKey.values()).reduce((a, b) => a + b, 0),
    [grooveIssuesByKey],
  );

  if (!open) return null;

  const totalParts = frozenSheets.reduce((sum, r) => sum + r.parts.length, 0);

  return (
    <div
      data-esc-layer="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Frozen Cut Sheets"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/65 dark:bg-[#050911]/80 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-[6px] border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0b121e] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09101a] px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Lock size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-[14px] font-semibold text-ink-100">
                Frozen Cut Sheets
              </h2>
              <Chip tone="green">{frozenSheets.length} sheet{frozenSheets.length === 1 ? "" : "s"}</Chip>
              {totalGrooveIssues > 0 && (
                <Chip tone="amber">
                  <AlertTriangle size={10} className="inline mr-0.5" />
                  {totalGrooveIssues} groove{totalGrooveIssues === 1 ? "" : "s"} ↓/←
                </Chip>
              )}
              <span className="font-mono text-[11px] tabular-nums text-ink-400">
                ({totalParts} frozen pcs)
              </span>
            </div>
            <p className="text-[11.5px] text-ink-400">
              These sheets are locked as already cut so re-nesting only rearranges your remaining uncut parts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Frozen Cut Sheets modal"
            className="shrink-0 rounded-[4px] p-1 text-ink-400 hover:bg-slate-200/70 hover:text-ink-100 dark:hover:bg-white/[0.08]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-[160px] flex-1 overflow-auto bg-white dark:bg-[#0b121e]">
          {frozenSheets.length === 0 ? (
            <div className="px-6 py-12 text-center text-[13px] text-ink-400">
              No sheets are frozen as cut.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0f1726] text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-400">
                <tr className="border-b border-slate-200 dark:border-white/[0.08]">
                  <th className="px-4 py-2">Sheet</th>
                  <th className="px-3 py-2">Material</th>
                  <th className="px-3 py-2 text-right">Pieces</th>
                  <th className="px-3 py-2">Frozen</th>
                  {onJumpToSheet && <th className="px-4 py-2 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06]">
                {frozenSheets.map((rec) => {
                  const dateLabel = rec.cutAt
                    ? new Date(rec.cutAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                    : "—";
                  return (
                    <tr key={rec.sheetKey} className="hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.06]">
                      <td className="px-4 py-2 font-mono font-semibold text-ink-100">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{rec.label || `Sheet #${rec.sheetIndex + 1}`}</span>
                          {(grooveIssuesByKey.get(rec.sheetKey) ?? 0) > 0 && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded-[3px] border border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 px-1 py-0.5 font-sans text-[9.5px] font-semibold text-amber-800 dark:text-amber-200"
                              title="Drawer side groove facing visual bottom or left"
                            >
                              <AlertTriangle size={9} /> {grooveIssuesByKey.get(rec.sheetKey)} groove ↓/←
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-[11.5px] text-ink-200">
                        {frozenMatLabel(rec, settings)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-100">
                        {rec.parts.length}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-ink-400 whitespace-nowrap">
                        {dateLabel}
                      </td>
                      {onJumpToSheet && (
                        <td className="px-4 py-2 text-right">
                          <Btn
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              onJumpToSheet(rec.groupKey, rec.sheetIndex);
                              onClose();
                            }}
                          >
                            <MapPin size={11} /> Jump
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09101a] px-4 py-2.5">
          <div className="font-mono text-[11px] tabular-nums text-ink-400">
            {frozenSheets.length} frozen sheet{frozenSheets.length === 1 ? "" : "s"} · {totalParts} locked pcs
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {totalGrooveIssues > 0 && onFixDrawerGrooves && (
              <Btn
                size="sm"
                variant="warn"
                onClick={onFixDrawerGrooves}
                title="Flip misoriented drawer sides 180° in place so grooves face visual top or right"
              >
                <RotateCw size={12} /> Fix Drawer Grooves (180°)
              </Btn>
            )}
            {frozenSheets.length > 0 && onResetCutMarks && (
              <Btn
                size="sm"
                variant="danger"
                onClick={() => {
                  onResetCutMarks();
                  onClose();
                }}
              >
                <RotateCcw size={12} /> Reset Cut Marks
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
