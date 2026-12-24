import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { History, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { Cabinet, PanelItem, ProjectInfo, Settings } from "../types";
import {
  computeRevisionDiff,
  deleteRevision,
  listRevisions,
  loadRevision,
  saveRevision,
  type ProjectRevisionMeta,
  type ProjectRevisionSnapshot,
} from "../lib/revisions";
import { Btn } from "./ui";
import { emitToast } from "../lib/toast";
import { useI18n } from "../lib/i18n";

export function RevisionHistoryModal({
  open,
  onClose,
  scope,
  project,
  cabinets,
  panels,
  settings,
  onRestore,
}: {
  open: boolean;
  onClose: () => void;
  scope: string;
  project: ProjectInfo;
  cabinets: Cabinet[];
  panels: PanelItem[];
  settings: Settings;
  onRestore: (snapshot: ProjectRevisionSnapshot) => void;
}) {
  const { t } = useI18n();
  const [revisions, setRevisions] = useState<ProjectRevisionMeta[]>([]);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [armedRestore, setArmedRestore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setArmedRestore(null);
    void listRevisions(scope).then((items) => {
      setRevisions(items);
      setSelectedId((prev) => (prev && items.some((i) => i.id === prev) ? prev : items[0]?.id ?? null));
    });
  }, [open, scope]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, open]);

  const selected = revisions.find((r) => r.id === selectedId) ?? null;
  const diff = useMemo(
    () => (selected ? computeRevisionDiff(selected, cabinets, settings) : null),
    [cabinets, selected, settings],
  );

  if (!open) return null;

  const handleSaveSnapshot = async () => {
    setBusy(true);
    try {
      const nextLabel = label.trim() || `Rev ${revisions.length + 1} (${new Date().toLocaleDateString()})`;
      const meta = await saveRevision(scope, nextLabel, { project, cabinets, panels, settings }, note);
      setRevisions((prev) => [meta, ...prev].slice(0, 25));
      setSelectedId(meta.id);
      setLabel("");
      setNote("");
      emitToast(`Saved revision "${meta.label}".`, "ok");
    } catch {
      emitToast("Could not save revision snapshot.", "err");
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (revId: string) => {
    setBusy(true);
    try {
      const snap = await loadRevision(scope, revId);
      if (!snap) {
        emitToast("Revision snapshot could not be loaded.", "err");
        return;
      }
      onRestore(snap);
      emitToast(`Restored revision "${snap.meta.label}".`, "ok");
      onClose();
    } finally {
      setBusy(false);
      setArmedRestore(null);
    }
  };

  const handleDelete = async (revId: string) => {
    const next = await deleteRevision(scope, revId);
    setRevisions(next);
    if (selectedId === revId) setSelectedId(next[0]?.id ?? null);
    emitToast("Deleted revision snapshot.", "ok");
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t("rev.title")}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171512] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 font-display text-[14.5px] font-bold text-ink-100">
            <History size={16} className="text-sky-600 dark:text-sky-400" />
            {t("rev.title")}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("action.close")}
            className="rounded p-1 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={15} />
          </button>
        </div>

        <div className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              className="inp flex-1 min-w-[180px] !py-1.5 text-[12.5px]"
              placeholder={t("rev.labelPlaceholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <input
              type="text"
              className="inp flex-1 min-w-[160px] !py-1.5 text-[12.5px]"
              placeholder={t("rev.notePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Btn size="sm" variant="primary" disabled={busy} onClick={() => void handleSaveSnapshot()}>
              <Plus size={12} /> {t("rev.freeze")}
            </Btn>
          </div>
        </div>

        <div className="grid flex-1 min-h-0 grid-cols-1 md:grid-cols-[260px_1fr] divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-white/10 overflow-hidden">
          <div className="overflow-y-auto p-2 space-y-1">
            {revisions.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-ink-400">
                {t("rev.empty")}
              </div>
            ) : (
              revisions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(r.id);
                    setArmedRestore(null);
                  }}
                  className={`w-full rounded-lg border p-2.5 text-start transition-colors ${
                    selectedId === r.id
                      ? "border-sky-400/60 bg-sky-50 dark:border-sky-400/40 dark:bg-sky-400/10"
                      : "border-slate-200/80 dark:border-white/[0.07] hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="truncate text-[12.5px] font-semibold text-ink-100">{r.label}</div>
                  <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-ink-400">
                    {new Date(r.createdAt).toLocaleString()} · {r.cabinetCount} cabs · {r.partCount} parts
                  </div>
                  {r.note && <div className="mt-1 truncate text-[11px] text-ink-400">{r.note}</div>}
                </button>
              ))
            )}
          </div>

          <div className="overflow-y-auto p-4 space-y-3">
            {!selected || !diff ? (
              <div className="py-12 text-center text-[12.5px] text-ink-400">
                {t("rev.selectHint")}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[13.5px] font-bold text-ink-100">{selected.label} {t("rev.vsCurrent")}</div>
                    <div className="font-mono text-[11px] tabular-nums text-ink-400">
                      {t("rev.partDelta")}{" "}
                      <span className={diff.partDelta > 0 ? "text-emerald-600 dark:text-emerald-400" : diff.partDelta < 0 ? "text-amber-600 dark:text-amber-400" : ""}>
                        {diff.partDelta > 0 ? `+${diff.partDelta}` : diff.partDelta}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {armedRestore === selected.id ? (
                      <>
                        <Btn size="sm" variant="ghost" onClick={() => setArmedRestore(null)}>{t("action.cancel")}</Btn>
                        <Btn size="sm" variant="warn" disabled={busy} onClick={() => void handleRestore(selected.id)}>
                          <RotateCcw size={12} /> {t("rev.confirmRestore")}
                        </Btn>
                      </>
                    ) : (
                      <Btn size="sm" onClick={() => setArmedRestore(selected.id)}>
                        <RotateCcw size={12} /> {t("rev.restore")}
                      </Btn>
                    )}
                    <Btn size="sm" variant="danger" onClick={() => void handleDelete(selected.id)} title="Delete snapshot">
                      <Trash2 size={12} />
                    </Btn>
                  </div>
                </div>

                {!diff.added.length && !diff.removed.length && !diff.changed.length ? (
                  <div className="rounded-lg border border-emerald-400/30 bg-emerald-50 dark:bg-emerald-400/10 p-3 text-[12px] text-emerald-800 dark:text-emerald-200">
                    {t("rev.matches")}
                  </div>
                ) : (
                  <div className="space-y-2.5 text-[12px]">
                    {diff.added.length > 0 && (
                      <div className="rounded-lg border border-emerald-300/60 dark:border-emerald-400/25 bg-emerald-50/70 dark:bg-emerald-400/[0.06] p-2.5">
                        <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                          {t("rev.added")} ({diff.added.length})
                        </div>
                        {diff.added.map((it, i) => (
                          <div key={i} className="flex justify-between gap-2 font-mono text-[11.5px] tabular-nums text-ink-200">
                            <span className="truncate font-sans">+ {it.name}</span>
                            <span className="shrink-0 text-ink-400">{it.dims}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {diff.changed.length > 0 && (
                      <div className="rounded-lg border border-amber-300/60 dark:border-amber-400/25 bg-amber-50/70 dark:bg-amber-400/[0.06] p-2.5">
                        <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                          {t("rev.modified")} ({diff.changed.length})
                        </div>
                        {diff.changed.map((it, i) => (
                          <div key={i} className="flex flex-wrap justify-between gap-2 text-[11.5px] text-ink-200">
                            <span className="font-medium">~ {it.name}</span>
                            <span className="font-mono tabular-nums text-ink-400">{it.from} → <strong className="text-ink-100">{it.to}</strong></span>
                          </div>
                        ))}
                      </div>
                    )}
                    {diff.removed.length > 0 && (
                      <div className="rounded-lg border border-red-300/60 dark:border-red-400/25 bg-red-50/70 dark:bg-red-400/[0.06] p-2.5">
                        <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-red-700 dark:text-red-300">
                          {t("rev.removed")} ({diff.removed.length})
                        </div>
                        {diff.removed.map((it, i) => (
                          <div key={i} className="flex justify-between gap-2 font-mono text-[11.5px] tabular-nums text-ink-200">
                            <span className="truncate font-sans">− {it.name}</span>
                            <span className="shrink-0 text-ink-400">{it.dims}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
