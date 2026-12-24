import { AlertTriangle, Check, X } from "lucide-react";
import type { Cabinet } from "../types";
import { useI18n } from "../lib/i18n";
import { Btn } from "./ui";

export interface SyncConflict {
  cabinetId: string;
  cabinetName: string;
  senderName: string;
  receivedAt: number;
  localCab: Cabinet;
  remoteCab: Cabinet;
}

/**
 * Non-blocking conflict banner shown when a collaborator edits the same cabinet
 * within the active local edit window. Prevents silent last-write-wins overwrites.
 */
export function SyncConflictBanner({
  conflicts,
  onKeepLocal,
  onAcceptRemote,
}: {
  conflicts: SyncConflict[];
  onKeepLocal: (cabinetId: string) => void;
  onAcceptRemote: (conflict: SyncConflict) => void;
}) {
  const { t } = useI18n();
  if (conflicts.length === 0) return null;

  const fmt = (c: Cabinet) => `${c.width}×${c.height}×${c.depth} mm${(c.qty ?? 1) > 1 ? ` (×${c.qty})` : ""}`;
  const diffTags = (a: Cabinet, b: Cabinet): string[] => {
    const out: string[] = [];
    if (a.name !== b.name) out.push("Name");
    if (a.width !== b.width) out.push(`W: ${a.width}→${b.width}`);
    if (a.height !== b.height) out.push(`H: ${a.height}→${b.height}`);
    if (a.depth !== b.depth) out.push(`D: ${a.depth}→${b.depth}`);
    if ((a.qty ?? 1) !== (b.qty ?? 1)) out.push(`Qty: ${a.qty ?? 1}→${b.qty ?? 1}`);
    const countDrawers = (c: Cabinet) => c.rows.reduce((s, r) => s + r.columns.reduce((cs, col) => cs + col.drawers.length, 0), 0);
    const countDoors = (c: Cabinet) => c.rows.reduce((s, r) => s + r.columns.filter((col) => col.door).length, 0);
    if (countDoors(a) !== countDoors(b)) out.push(`Doors: ${countDoors(a)}→${countDoors(b)}`);
    if (countDrawers(a) !== countDrawers(b)) out.push(`Drawers: ${countDrawers(a)}→${countDrawers(b)}`);
    if (a.roomFinishColor !== b.roomFinishColor) out.push("Finish");
    if (a.matId !== b.matId) out.push("Material");
    return out;
  };

  return (
    <div
      className="fixed bottom-10 end-4 z-[110] flex w-[min(92vw,420px)] flex-col gap-2"
      role="alert"
      aria-live="polite"
    >
      {conflicts.slice(0, 3).map((cf) => {
        const changes = diffTags(cf.localCab, cf.remoteCab);
        return (
          <div
            key={cf.cabinetId}
            className="rounded-xl border border-amber-400/60 bg-white/95 dark:bg-[#1e1a14]/95 p-3 shadow-xl backdrop-blur-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle size={14} className="shrink-0" />
                <span className="truncate">{t("sync.conflictTitle")}</span>
              </div>
              <button
                type="button"
                onClick={() => onKeepLocal(cf.cabinetId)}
                aria-label={t("sync.keepMine")}
                className="rounded p-0.5 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
              >
                <X size={13} />
              </button>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-300">
              <strong className="text-ink-100">{cf.senderName}</strong> {t("sync.updatedBy")}{" "}
              <strong className="text-ink-100">{cf.cabinetName}</strong>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/25 p-2 font-mono text-[10.5px] tabular-nums">
              <div className="min-w-0">
                <div className="font-sans text-[9.5px] font-semibold uppercase tracking-wide text-ink-400">
                  {t("sync.yours")}
                </div>
                <div className="truncate text-ink-100">{fmt(cf.localCab)}</div>
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[9.5px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  {t("sync.remote")}
                </div>
                <div className="truncate text-ink-100">{fmt(cf.remoteCab)}</div>
              </div>
            </div>
            {changes.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {changes.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-amber-100/80 dark:bg-amber-500/15 border border-amber-300/60 dark:border-amber-400/25 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-amber-900 dark:text-amber-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-2.5 flex items-center justify-end gap-1.5">
              <Btn size="sm" variant="ghost" onClick={() => onKeepLocal(cf.cabinetId)}>
                {t("sync.keepMine")}
              </Btn>
              <Btn size="sm" variant="warn" onClick={() => onAcceptRemote(cf)}>
                <Check size={12} /> {t("sync.acceptRemote")}
              </Btn>
            </div>
          </div>
        );
      })}
    </div>
  );
}
