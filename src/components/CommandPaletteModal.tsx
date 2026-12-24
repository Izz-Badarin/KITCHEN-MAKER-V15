import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Command, Keyboard, Search, X } from "lucide-react";
import { useI18n } from "../lib/i18n";

export interface CommandPaletteItem {
  id: string;
  group: "Navigate" | "Cabinets" | "Actions";
  label: string;
  sub?: string;
  shortcut?: string;
  icon?: ReactNode;
  keywords?: string;
  onSelect: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandPaletteItem[];
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const tokens = q.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      const hay = `${item.label} ${item.sub ?? ""} ${item.group} ${item.keywords ?? ""}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        const chosen = filtered[activeIdx];
        onClose();
        chosen.onSelect();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [activeIdx, filtered, onClose, open]);

  if (!open) return null;

  const grouped = (["Navigate", "Cabinets", "Actions"] as const)
    .map((group) => ({ group, entries: filtered.filter((it) => it.group === group) }))
    .filter((g) => g.entries.length > 0);

  let flatCursor = 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-slate-950/55 pt-[12vh] px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171512] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-white/10 px-3.5 py-2.5">
          <Search size={15} className="shrink-0 text-sky-600 dark:text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            className="w-full bg-transparent text-[13.5px] text-ink-100 outline-none placeholder:text-ink-400"
            placeholder={t("palette.placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("palette.placeholder")}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t("action.close")}
            className="rounded p-1 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={14} />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-1.5">
          {grouped.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12.5px] text-ink-400">
              {t("palette.empty")}
            </div>
          ) : (
            grouped.map(({ group, entries }) => {
              const groupLabel =
                group === "Navigate"
                  ? t("palette.group.navigate")
                  : group === "Cabinets"
                    ? t("palette.group.cabinets")
                    : t("palette.group.actions");
              return (
              <div key={group} className="mb-1 last:mb-0">
                <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                  {groupLabel}
                </div>
                {entries.map((entry) => {
                  const idx = flatCursor++;
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        onClose();
                        entry.onSelect();
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-start text-[12.5px] transition-colors ${
                        active
                          ? "bg-sky-50 text-sky-900 dark:bg-sky-400/15 dark:text-sky-100"
                          : "text-ink-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="shrink-0 text-ink-400">{entry.icon ?? <Command size={13} />}</span>
                        <span className="truncate font-medium">{entry.label}</span>
                        {entry.sub && (
                          <span className="truncate font-mono text-[11px] tabular-nums text-ink-400">
                            {entry.sub}
                          </span>
                        )}
                      </span>
                      {entry.shortcut && (
                        <kbd className="shrink-0 rounded border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-ink-300">
                          {entry.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] px-3.5 py-1.5 text-[10.5px] text-ink-400">
          <span>{t("palette.hint")}</span>
          <span className="font-mono">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}

export function KeyboardShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();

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
  }, [open, onClose]);

  if (!open) return null;

  const localizedGroups = [
    {
      title: t("shortcuts.group.nav"),
      rows: [
        { keys: "Ctrl / ⌘ + K", desc: t("shortcuts.cmdPalette") },
        { keys: "?", desc: t("shortcuts.helpGuide") },
        { keys: "Esc", desc: t("shortcuts.escape") },
      ],
    },
    {
      title: t("shortcuts.group.edit"),
      rows: [
        { keys: "Ctrl / ⌘ + Z", desc: t("shortcuts.undo") },
        { keys: "Ctrl / ⌘ + Y  or  ⇧+Z", desc: t("shortcuts.redo") },
        { keys: "Enter", desc: t("shortcuts.enter") },
      ],
    },
    {
      title: t("shortcuts.group.cad"),
      rows: [
        { keys: "Mouse Wheel", desc: t("shortcuts.zoom") },
        { keys: "Space + Drag  or  Middle Drag", desc: t("shortcuts.pan") },
        { keys: "Arrow Keys", desc: t("shortcuts.nudge") },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t("shortcuts.title")}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171512] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 font-display text-[14px] font-bold text-ink-100">
            <Keyboard size={16} className="text-sky-600 dark:text-sky-400" />
            {t("shortcuts.title")}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("action.close")}
            className="rounded p-1 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={14} />
          </button>
        </div>

        <div className="space-y-4 p-4 max-h-[65vh] overflow-y-auto">
          {localizedGroups.map((group) => (
            <div key={group.title}>
              <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
                {group.title}
              </div>
              <div className="space-y-1.5">
                {group.rows.map((row) => (
                  <div
                    key={row.keys}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50 dark:bg-white/[0.02] px-3 py-2 text-[12px]"
                  >
                    <span className="text-ink-200">{row.desc}</span>
                    <kbd className="shrink-0 rounded border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] font-medium text-ink-200">
                      {row.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
