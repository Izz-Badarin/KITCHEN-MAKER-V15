import { useMemo, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import type { Cabinet, Settings } from "../types";
import {
  CATALOG_CATEGORIES,
  CATALOG_PRESETS,
  type CatalogCategory,
  getCatalogCategoryLabel,
  getPresetDisplayName,
  getPresetDisplaySubtitle,
  matchesCatalogSearch,
  swapCabinetWithPreset,
} from "../lib/catalog";
import { CatalogThumb } from "./CatalogThumb";
import { useI18n } from "../lib/i18n";

export interface CabinetSwapperProps {
  cabinet: Cabinet;
  settings: Settings;
  onSwap: (next: Cabinet) => void;
  onClose?: () => void;
}

export function CabinetSwapper({ cabinet, settings, onSwap, onClose }: CabinetSwapperProps) {
  const { lang, t, isRtl } = useI18n();
  const [cat, setCat] = useState<CatalogCategory | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return CATALOG_PRESETS.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      return matchesCatalogSearch(p, query);
    });
  }, [cat, query]);

  const handleApply = (presetId: string) => {
    const next = swapCabinetWithPreset(cabinet, presetId, settings);
    if (!next) return;
    onSwap(next);
  };

  return (
    <div
      className="rounded-md border border-sky-300/70 dark:border-sky-400/35 bg-white dark:bg-[#0d1626] p-3 space-y-2.5"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-100">
            <RefreshCw className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>{t("swap.title")}</span>
            <span className="text-[11px] font-normal text-ink-400 tabular-nums">
              · {t("swap.currentSize")}: {cabinet.width}×{cabinet.height}×{cabinet.depth}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-ink-300">{t("swap.subtitle")}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
            aria-label={t("action.close")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-3.5 w-3.5 text-ink-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("action.search")}
          className="inp py-1.5 ps-8 text-xs"
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {CATALOG_CATEGORIES.map((c) => {
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                  : "border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
              }`}
            >
              {getCatalogCategoryLabel(c.id, lang)}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="py-5 text-center text-xs text-ink-400">{t("swap.empty")}</div>
      ) : (
        <div className="grid max-h-60 grid-cols-1 gap-1.5 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApply(preset.id)}
              className="group flex items-center gap-2 rounded-md border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.02] p-2 text-start hover:border-sky-500/70 hover:bg-sky-50/60 dark:hover:bg-sky-400/10 transition-colors"
            >
              <CatalogThumb kind={preset.preview} className="h-10 w-8" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11.5px] font-semibold text-ink-100 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                  {getPresetDisplayName(preset, lang)}
                </div>
                <div className="truncate text-[10.5px] text-ink-400">
                  {getPresetDisplaySubtitle(preset, lang)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
