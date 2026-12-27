import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, Printer, Receipt, Tags, X } from "lucide-react";
import type { Cabinet, LabelPrintMode, LabelTemplateSettings, ProjectInfo, Settings } from "../types";
import { resolveLabelTemplate } from "../lib/defaults";
import { resolveSheetCutParams, type NestGroup } from "../lib/nesting";
import { buildOrderedSheetList, buildSelectedSheetLabelsHtml, openPrintWindow } from "../lib/export";
import {
  buildLabelPrintCss,
  buildSampleLabelCardHtml,
  LABEL_SIZE_PRESETS,
  renderPartLabelCardHtml,
} from "../lib/labelTemplate";
import { getCabinetTypePrintLabel } from "../lib/workshopTypes";
import { emitToast } from "../lib/toast";
import { Btn, Field, Num } from "./ui";

type SheetScopeMode = "all" | "single" | "range";

export interface PrintLabelsModalProps {
  open: boolean;
  onClose: () => void;
  groups: NestGroup[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  project?: ProjectInfo | null;
  cabinets?: Cabinet[];
  /** Optional active sheet key `${group.key}::${sheet.index}` to preselect "This sheet only" */
  initialSheetKey?: string;
  /** Optional callback to open the full Label Template Designer modal */
  onOpenTemplateDesigner?: () => void;
  /** Default includeOffcuts when template preference is unset */
  defaultIncludeOffcuts?: boolean;
}

export function PrintLabelsModal({
  open,
  onClose,
  groups,
  settings,
  setSettings,
  project,
  cabinets,
  initialSheetKey,
  onOpenTemplateDesigner,
  defaultIncludeOffcuts = true,
}: PrintLabelsModalProps) {
  const orderedSheets = useMemo(() => buildOrderedSheetList(groups, settings), [groups, settings]);
  const totalSheets = orderedSheets.length;

  const baseTpl = useMemo(() => resolveLabelTemplate(settings.labelTemplate), [settings.labelTemplate]);
  // Local fallback overrides when setSettings isn't provided
  const [localTpl, setLocalTpl] = useState<LabelTemplateSettings>(baseTpl);
  useEffect(() => {
    if (open) setLocalTpl(baseTpl);
  }, [open, baseTpl]);

  const tpl = setSettings ? baseTpl : localTpl;
  const printMode: LabelPrintMode = tpl.printMode ?? "thermal";
  const includeOffcuts = tpl.includeOffcuts ?? defaultIncludeOffcuts;

  const [scopeMode, setScopeMode] = useState<SheetScopeMode>("all");
  const [singleKey, setSingleKey] = useState<string>("");
  const [rangeFrom, setRangeFrom] = useState<number>(1);
  const [rangeTo, setRangeTo] = useState<number>(Math.max(1, totalSheets));
  const [customSelectedKeys, setCustomSelectedKeys] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialSheetKey && orderedSheets.some((s) => s.sheetKey === initialSheetKey)) {
      setScopeMode("single");
      setSingleKey(initialSheetKey);
    } else {
      setScopeMode("all");
      setSingleKey(orderedSheets[0]?.sheetKey ?? "");
    }
    setRangeFrom(1);
    setRangeTo(Math.max(1, orderedSheets.length));
    setCustomSelectedKeys(null);
  }, [open, initialSheetKey, orderedSheets]);

  const updateTpl = (patch: Partial<LabelTemplateSettings>) => {
    const next = resolveLabelTemplate({ ...tpl, ...patch });
    if (setSettings) {
      setSettings({ ...settings, labelTemplate: next });
    } else {
      setLocalTpl(next);
    }
  };

  const selectedSheets = useMemo(() => {
    if (orderedSheets.length === 0) return [];
    if (scopeMode === "all") return orderedSheets;
    if (scopeMode === "single") {
      const hit = orderedSheets.find((s) => s.sheetKey === singleKey);
      return hit ? [hit] : [];
    }
    if (customSelectedKeys) {
      return orderedSheets.filter((s) => customSelectedKeys.has(s.sheetKey));
    }
    const lo = Math.max(1, Math.min(rangeFrom, rangeTo));
    const hi = Math.min(orderedSheets.length, Math.max(rangeFrom, rangeTo));
    return orderedSheets.filter((s) => s.seqNo >= lo && s.seqNo <= hi);
  }, [orderedSheets, scopeMode, singleKey, rangeFrom, rangeTo, customSelectedKeys]);

  const stats = useMemo(() => {
    let parts = 0;
    let offcuts = 0;
    selectedSheets.forEach((s) => {
      parts += s.partCount;
      if (includeOffcuts) offcuts += s.offcutCount;
    });
    return { parts, offcuts, total: parts + offcuts };
  }, [selectedSheets, includeOffcuts]);

  const sequencePreview = useMemo(() => {
    if (selectedSheets.length === 0) return "None";
    const shown = selectedSheets.slice(0, 6).map((s) => {
      const cnt = s.partCount + (includeOffcuts ? s.offcutCount : 0);
      return `S${s.seqNo} (${cnt})`;
    });
    if (selectedSheets.length > 6) shown.push(`+${selectedSheets.length - 6} more`);
    return shown.join(" → ");
  }, [selectedSheets, includeOffcuts]);

  const cabTypeMap = useMemo(
    () => (cabinets ? new Map<string, string>(cabinets.map((c) => [c.id, getCabinetTypePrintLabel(c.type)])) : null),
    [cabinets],
  );

  const previewDoc = useMemo(() => {
    const firstSheetEntry = selectedSheets[0] ?? orderedSheets[0];
    let cardHtml = "";
    if (firstSheetEntry && firstSheetEntry.sheet.placed.length > 0) {
      const s = firstSheetEntry.sheet;
      const pp = s.placed[0];
      const bitMm = resolveSheetCutParams(s, settings).bitMm;
      cardHtml = renderPartLabelCardHtml(
        {
          part: pp.part,
          partNo: 1,
          materialLabel: firstSheetEntry.materialLabel,
          projectName: project?.name,
          sheetNo: firstSheetEntry.sheetNo,
          rotated: pp.rotated,
          rotDeg: pp.rotDeg,
          mirrorX: pp.mirrorX,
          mirrorY: pp.mirrorY,
          boardX: settings.sheetMargin + pp.x,
          boardY: settings.sheetMargin + pp.y,
          cutW: pp.w,
          cutH: pp.h,
          sheet: s,
          sheetPlacedIndex: 0,
          marginMm: settings.sheetMargin,
          cabinetTypeLabel: cabTypeMap?.get(pp.part.cabId),
          cutBitLabel: `BIT Ø${bitMm}mm`,
        },
        tpl,
      );
    } else {
      cardHtml = buildSampleLabelCardHtml(tpl, "part", project?.name || "Villa Kitchen");
    }

    const css = buildLabelPrintCss(tpl, "grid");
    const dir = tpl.language === "ar" ? "rtl" : "ltr";
    const zoom = Math.min(1.38, Math.max(0.45, 96 / Math.max(tpl.widthMm, tpl.heightMm * 1.45)));
    return `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><style>
      ${css}
      body {
        margin: 0;
        padding: 14px;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
      }
      .stage { transform: scale(${zoom.toFixed(3)}); transform-origin: center center; }
      .lbl-card { box-shadow: 0 2px 12px rgba(15, 23, 42, 0.14); page-break-after: auto; break-after: auto; }
    </style></head><body><div class="stage">${cardHtml}</div></body></html>`;
  }, [selectedSheets, orderedSheets, settings, project?.name, cabTypeMap, tpl]);

  if (!open) return null;

  const toggleSheetChip = (sheetKey: string) => {
    setScopeMode("range");
    setCustomSelectedKeys((prev) => {
      const next = new Set(prev ?? selectedSheets.map((s) => s.sheetKey));
      if (next.has(sheetKey)) next.delete(sheetKey);
      else next.add(sheetKey);
      return next;
    });
  };

  const applyRangeChange = (nextFrom: number, nextTo: number) => {
    const clampedFrom = Math.max(1, Math.min(Math.max(1, totalSheets), nextFrom));
    const clampedTo = Math.max(1, Math.min(Math.max(1, totalSheets), nextTo));
    setScopeMode("range");
    setCustomSelectedKeys(null);
    setRangeFrom(clampedFrom);
    setRangeTo(clampedTo);
  };

  const handlePrint = () => {
    if (selectedSheets.length === 0 || stats.total === 0) return;
    const keys = new Set(selectedSheets.map((s) => s.sheetKey));
    const html = buildSelectedSheetLabelsHtml(groups, settings, project, cabinets, {
      selectedKeys: keys,
      includeOffcuts,
      printMode,
      template: tpl,
    });
    openPrintWindow(html);
    const scopeLabel =
      selectedSheets.length === 1
        ? `Sheet ${selectedSheets[0].seqNo}`
        : `Sheets ${selectedSheets[0].seqNo}–${selectedSheets[selectedSheets.length - 1].seqNo}`;
    const modeLabel = printMode === "thermal" ? `Thermal ${tpl.widthMm}×${tpl.heightMm} mm` : `A4 Grid ${tpl.widthMm}×${tpl.heightMm} mm`;
    emitToast(`Prepared ${stats.total} label${stats.total === 1 ? "" : "s"} (${scopeLabel} · ${modeLabel})`, "ok");
    onClose();
  };

  const canPrint = selectedSheets.length > 0 && stats.total > 0;
  const activeSheetLabel = orderedSheets.find((s) => s.sheetKey === singleKey);

  return (
    <div
      data-esc-layer="modal"
      className="fixed inset-0 z-[92] flex items-center justify-center bg-slate-900/60 dark:bg-black/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Print labels"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[8px] border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/10">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-100 flex items-center gap-2">
              <Printer size={15} className="text-sky-600 dark:text-sky-400" />
              Print Labels
            </h2>
            <p className="text-[11px] text-ink-400">
              Strictly ordered sheet by sheet (Sheet 1 → {totalSheets || 1}) and arrange #1, #2, #3 inside each sheet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print labels dialog"
            className="rounded-[4px] p-1.5 text-ink-400 hover:text-ink-100 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-4">
            {/* Label Size */}
            <section className="space-y-2 pb-3.5 border-b border-slate-200 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[12px] font-semibold text-ink-100">Label size</h3>
                <div className="flex flex-wrap items-center gap-1">
                  {LABEL_SIZE_PRESETS.map((preset) => {
                    const active = tpl.widthMm === preset.widthMm && tpl.heightMm === preset.heightMm;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateTpl({ widthMm: preset.widthMm, heightMm: preset.heightMm })}
                        className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? "border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500"
                            : "border-slate-300 dark:border-white/15 text-ink-300 hover:text-ink-100 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 max-w-xs">
                <Field label="Width (mm)">
                  <Num value={tpl.widthMm} min={35} max={240} step={1} onChange={(v) => updateTpl({ widthMm: v })} />
                </Field>
                <Field label="Height (mm)">
                  <Num value={tpl.heightMm} min={25} max={200} step={1} onChange={(v) => updateTpl({ heightMm: v })} />
                </Field>
              </div>
            </section>

            {/* Print Layout Mode */}
            <section className="space-y-2 pb-3.5 border-b border-slate-200 dark:border-white/[0.08]">
              <h3 className="text-[12px] font-semibold text-ink-100">Print layout</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateTpl({ printMode: "thermal" })}
                  className={`flex items-start gap-2.5 p-2.5 rounded-[6px] border text-left transition-colors ${
                    printMode === "thermal"
                      ? "border-sky-600 bg-sky-50 dark:border-sky-500 dark:bg-sky-500/15"
                      : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <Receipt size={15} className={`mt-0.5 shrink-0 ${printMode === "thermal" ? "text-sky-600 dark:text-sky-400" : "text-ink-400"}`} />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-ink-100">Thermal Roll</div>
                    <div className="text-[10.5px] text-ink-400 tabular-nums">1 label / page · {tpl.widthMm}×{tpl.heightMm} mm</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => updateTpl({ printMode: "grid" })}
                  className={`flex items-start gap-2.5 p-2.5 rounded-[6px] border text-left transition-colors ${
                    printMode === "grid"
                      ? "border-sky-600 bg-sky-50 dark:border-sky-500 dark:bg-sky-500/15"
                      : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <LayoutGrid size={15} className={`mt-0.5 shrink-0 ${printMode === "grid" ? "text-sky-600 dark:text-sky-400" : "text-ink-400"}`} />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-ink-100">A4 Grid</div>
                    <div className="text-[10.5px] text-ink-400">Multiple stickers per sheet</div>
                  </div>
                </button>
              </div>
            </section>

            {/* Which Sheets */}
            <section className="space-y-2.5 pb-3.5 border-b border-slate-200 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[12px] font-semibold text-ink-100">Sheets to print</h3>
                <label className="flex items-center gap-1.5 text-[11.5px] text-ink-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOffcuts}
                    onChange={(e) => updateTpl({ includeOffcuts: e.target.checked })}
                    className="accent-sky-600"
                  />
                  Include offcut remnants per sheet
                </label>
              </div>

              <div className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-[5px] bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode("all");
                    setCustomSelectedKeys(null);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] ${
                    scopeMode === "all" ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  All sheets ({totalSheets})
                </button>
                <button
                  type="button"
                  disabled={totalSheets === 0}
                  onClick={() => {
                    setScopeMode("single");
                    setCustomSelectedKeys(null);
                    if (!singleKey && orderedSheets[0]) setSingleKey(orderedSheets[0].sheetKey);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] disabled:opacity-40 ${
                    scopeMode === "single" ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  This sheet only
                </button>
                <button
                  type="button"
                  disabled={totalSheets === 0}
                  onClick={() => {
                    setScopeMode("range");
                    setCustomSelectedKeys(null);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] disabled:opacity-40 ${
                    scopeMode === "range" ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  Range / select
                </button>
              </div>

              {scopeMode === "single" && totalSheets > 0 && (
                <select
                  value={singleKey}
                  onChange={(e) => setSingleKey(e.target.value)}
                  className="inp !py-1.5 !text-[12px] w-full max-w-md"
                >
                  {orderedSheets.map((s) => (
                    <option key={s.sheetKey} value={s.sheetKey}>
                      Sheet {s.seqNo} (#{s.sheetNo}) — {s.materialLabel} ({s.partCount} parts{includeOffcuts && s.offcutCount ? ` + ${s.offcutCount} offcuts` : ""})
                    </option>
                  ))}
                </select>
              )}

              {scopeMode === "range" && totalSheets > 0 && (
                <div className="space-y-2">
                  <div className="flex items-end gap-2.5">
                    <div className="w-24">
                      <Field label="From sheet">
                        <Num
                          value={rangeFrom}
                          min={1}
                          max={totalSheets}
                          step={1}
                          onChange={(v) => applyRangeChange(v, rangeTo)}
                        />
                      </Field>
                    </div>
                    <div className="w-24">
                      <Field label="To sheet">
                        <Num
                          value={rangeTo}
                          min={1}
                          max={totalSheets}
                          step={1}
                          onChange={(v) => applyRangeChange(rangeFrom, v)}
                        />
                      </Field>
                    </div>
                    {customSelectedKeys && (
                      <button
                        type="button"
                        onClick={() => setCustomSelectedKeys(null)}
                        className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline pb-2"
                      >
                        Reset to range
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-[112px] overflow-y-auto pt-0.5">
                    {orderedSheets.map((s) => {
                      const isSel = selectedSheets.some((sel) => sel.sheetKey === s.sheetKey);
                      const cnt = s.partCount + (includeOffcuts ? s.offcutCount : 0);
                      return (
                        <button
                          key={s.sheetKey}
                          type="button"
                          onClick={() => toggleSheetChip(s.sheetKey)}
                          className={`px-2 py-1 rounded-[4px] border text-[11px] tabular-nums transition-colors ${
                            isSel
                              ? "border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500"
                              : "border-slate-300 dark:border-white/15 text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          }`}
                          title={`${s.materialLabel} — ${s.partCount} parts, ${s.offcutCount} offcuts`}
                        >
                          S{s.seqNo} · {cnt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {totalSheets === 0 && (
                <div className="rounded-[5px] border border-amber-300/70 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-200">
                  No nested sheets available yet. Add cabinets or run nesting first to print sheet-ordered labels.
                </div>
              )}
            </section>

            {/* Summary Strip */}
            <div className="rounded-[6px] border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] px-3 py-2.5 space-y-1 text-[11.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink-100 tabular-nums">
                  {selectedSheets.length} sheet{selectedSheets.length === 1 ? "" : "s"} · {stats.total} label{stats.total === 1 ? "" : "s"}
                  <span className="font-normal text-ink-400">
                    {" "}({stats.parts} parts{includeOffcuts ? `, ${stats.offcuts} offcuts` : ""})
                  </span>
                </span>
                {onOpenTemplateDesigner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTemplateDesigner();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    <Tags size={12} /> Customize template
                  </button>
                )}
              </div>
              <div className="text-[11px] text-ink-400 truncate">
                Order: <span className="font-mono text-ink-200">{sequencePreview}</span>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12px] font-semibold text-ink-100 flex items-center gap-1.5">
                <Tags size={13} className="text-sky-600 dark:text-sky-400" />
                Live preview
                <span className="text-[11px] font-mono font-normal text-ink-400 tabular-nums">
                  {tpl.widthMm} × {tpl.heightMm} mm
                </span>
              </div>
              <span className="text-[10.5px] text-ink-400">
                {selectedSheets[0]?.partCount ? `Sheet ${selectedSheets[0].seqNo} · #1` : "Sample"}
              </span>
            </div>

            <div className="rounded-[6px] border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-[#0b111c] overflow-hidden">
              <iframe
                title="Print labels live preview"
                srcDoc={previewDoc}
                sandbox=""
                className="w-full h-[270px] border-0 bg-transparent"
              />
            </div>

            <p className="text-[11px] text-ink-400 leading-snug">
              {printMode === "thermal"
                ? `Thermal Roll emits one sticker per page at ${tpl.widthMm}×${tpl.heightMm} mm with zero margins or blank breaks.`
                : `A4 Grid packs stickers sequentially by sheet with sheet dividers.`}
              {scopeMode === "single" && activeSheetLabel ? ` Printing ${activeSheetLabel.materialLabel} only.` : ""}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02]">
          <span className="text-[11px] text-ink-400">
            {canPrint
              ? `Ready to print ${stats.total} label${stats.total === 1 ? "" : "s"} in exact cut order.`
              : "Select at least one sheet with parts to print."}
          </span>
          <div className="flex items-center gap-2">
            <Btn size="sm" onClick={onClose}>Cancel</Btn>
            <Btn size="sm" variant="ok" disabled={!canPrint} onClick={handlePrint}>
              <Printer size={13} /> Print {stats.total > 0 ? `${stats.total} Label${stats.total === 1 ? "" : "s"}` : "Labels"}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
