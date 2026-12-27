import { useMemo, useState } from "react";
import { Printer, RotateCcw, Tags, X } from "lucide-react";
import type { LabelLanguage, LabelTemplateFields, LabelTemplateSettings, Settings } from "../types";
import { DEFAULT_LABEL_FIELDS, DEFAULT_LABEL_TEMPLATE, resolveLabelTemplate } from "../lib/defaults";
import {
  buildLabelDocumentHtml,
  buildLabelPrintCss,
  buildSampleLabelCardHtml,
  LABEL_SIZE_PRESETS,
} from "../lib/labelTemplate";
import { openPrintWindow } from "../lib/export";
import { Btn, Field, Num } from "./ui";

const FIELD_GROUPS: {
  title: string;
  items: { key: keyof LabelTemplateFields; label: string; hint?: string }[];
}[] = [
  {
    title: "Identity",
    items: [
      { key: "sheetNo", label: "Sheet number" },
      { key: "partNo", label: "Part number" },
      { key: "projectName", label: "Project name" },
      { key: "groupName", label: "Group name" },
      { key: "cabinetName", label: "Cabinet name" },
      { key: "partName", label: "Part name" },
      { key: "rotation", label: "Rotation badge (↻90°)" },
      { key: "qrCode", label: "QR matrix code" },
    ],
  },
  {
    title: "Dimensions & specs",
    items: [
      { key: "dimensions", label: "Part size (L × W × Thk)" },
      { key: "cutSize", label: "Nested cut size" },
      { key: "material", label: "Material name" },
      { key: "boardXY", label: "Board XY position" },
      { key: "grain", label: "Grain / free rotate" },
      { key: "holeCount", label: "Hole count" },
      { key: "frontTag", label: "Front edge note" },
    ],
  },
  {
    title: "Banding & sheet map",
    items: [
      { key: "bandingText", label: "Banding side labels" },
      { key: "bandingDiagram", label: "Part banding diagram" },
      { key: "bandingArrows", label: "Arrows pointing to banded edge" },
      { key: "sheetMap", label: "Full nested sheet mini-map" },
      { key: "sheetMapMargins", label: "Dashed sheet margins" },
      { key: "sheetMapSheetNumber", label: "Sheet # above mini-map" },
    ],
  },
];

export function LabelTemplateDesigner({
  settings,
  setSettings,
  projectName,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  projectName?: string;
}) {
  const [previewMode, setPreviewMode] = useState<"part" | "offcut">("part");
  const tpl = resolveLabelTemplate(settings.labelTemplate);

  const update = (patch: Partial<LabelTemplateSettings>) => {
    setSettings({ ...settings, labelTemplate: resolveLabelTemplate({ ...tpl, ...patch }) });
  };
  const toggleField = (key: keyof LabelTemplateFields, value: boolean) => {
    update({ fields: { ...tpl.fields, [key]: value } });
  };
  const resetTemplate = () => {
    setSettings({
      ...settings,
      labelTemplate: { ...DEFAULT_LABEL_TEMPLATE, fields: { ...DEFAULT_LABEL_FIELDS } },
    });
  };

  const previewDoc = useMemo(() => {
    const cardHtml = buildSampleLabelCardHtml(tpl, previewMode, projectName || "Villa Kitchen");
    const css = buildLabelPrintCss(tpl, "grid");
    const dir = tpl.language === "ar" ? "rtl" : "ltr";
    // Compute comfortable zoom factor so 65..240mm stickers preview clearly inside the pane
    const zoom = Math.min(1.45, Math.max(0.45, 98 / Math.max(tpl.widthMm, tpl.heightMm * 1.45)));
    return `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><style>
      ${css}
      body {
        margin: 0;
        padding: 18px;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
      }
      .stage { transform: scale(${zoom.toFixed(3)}); transform-origin: center center; }
      .lbl-card { box-shadow: 0 2px 10px rgba(15, 23, 42, 0.14); page-break-after: auto; break-after: auto; }
    </style></head><body><div class="stage">${cardHtml}</div></body></html>`;
  }, [tpl, previewMode, projectName]);

  const printSample = () => {
    const cardHtml = buildSampleLabelCardHtml(tpl, previewMode, projectName || "Villa Kitchen");
    openPrintWindow(buildLabelDocumentHtml("Label Test Print", `<div class="lbl-grid">${cardHtml}</div>`, tpl));
  };

  const languages: { id: LabelLanguage; label: string }[] = [
    { id: "en", label: "English" },
    { id: "ar", label: "العربية (RTL)" },
    { id: "both", label: "Both / مزدوج" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left column: Controls */}
      <div className="lg:col-span-7 space-y-5">
        {/* Size & layout */}
        <section className="space-y-3 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink-100">Sticker size &amp; layout</h3>
            <div className="flex flex-wrap items-center gap-1">
              {LABEL_SIZE_PRESETS.map((preset) => {
                const active = tpl.widthMm === preset.widthMm && tpl.heightMm === preset.heightMm;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => update({ widthMm: preset.widthMm, heightMm: preset.heightMm })}
                    className={`px-2 py-1 text-[11px] font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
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

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Field label="Width (mm)">
              <Num
                value={tpl.widthMm}
                min={35}
                max={240}
                step={1}
                onChange={(v) => update({ widthMm: v })}
              />
            </Field>
            <Field label="Height (mm)">
              <Num
                value={tpl.heightMm}
                min={25}
                max={200}
                step={1}
                onChange={(v) => update({ heightMm: v })}
              />
            </Field>
            <Field label="Gap (mm)">
              <Num
                value={tpl.gapMm}
                min={0}
                max={15}
                step={0.5}
                onChange={(v) => update({ gapMm: v })}
              />
            </Field>
            <Field label="Padding (mm)">
              <Num
                value={tpl.paddingMm}
                min={0.5}
                max={12}
                step={0.2}
                onChange={(v) => update({ paddingMm: v })}
              />
            </Field>
            <Field label="Radius (mm)">
              <Num
                value={tpl.borderRadiusMm}
                min={0}
                max={10}
                step={0.5}
                onChange={(v) => update({ borderRadiusMm: v })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 pt-2">
            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-200">
              <span className="shrink-0 w-28">Text scale</span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={tpl.fontScale}
                onChange={(e) => update({ fontScale: Number(e.target.value) })}
                className="flex-1 min-w-0 accent-sky-600"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink-400 w-11 text-right">
                {Math.round(tpl.fontScale * 100)}%
              </span>
            </label>

            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-200">
              <span className="shrink-0 w-28">QR code size</span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={tpl.qrScale ?? 1}
                onChange={(e) => update({ qrScale: Number(e.target.value) })}
                className="flex-1 min-w-0 accent-sky-600"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink-400 w-11 text-right">
                {Math.round((tpl.qrScale ?? 1) * 100)}%
              </span>
            </label>

            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-200">
              <span className="shrink-0 w-28">Sheet map size</span>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.05}
                value={tpl.sheetMapScale ?? 1.5}
                onChange={(e) => update({ sheetMapScale: Number(e.target.value) })}
                className="flex-1 min-w-0 accent-sky-600"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink-400 w-11 text-right">
                {Math.round((tpl.sheetMapScale ?? 1.5) * 100)}%
              </span>
            </label>

            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-200">
              <span className="shrink-0 w-28">Banding diagram</span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={tpl.bandingScale ?? 1}
                onChange={(e) => update({ bandingScale: Number(e.target.value) })}
                className="flex-1 min-w-0 accent-sky-600"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink-400 w-11 text-right">
                {Math.round((tpl.bandingScale ?? 1) * 100)}%
              </span>
            </label>

            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-200">
              <span className="shrink-0 w-28">Side column</span>
              <input
                type="range"
                min={24}
                max={65}
                step={1}
                value={tpl.sideColumnPercent ?? 48}
                onChange={(e) => update({ sideColumnPercent: Number(e.target.value) })}
                className="flex-1 min-w-0 accent-sky-600"
              />
              <span className="font-mono text-[11px] tabular-nums text-ink-400 w-11 text-right">
                {Math.round(tpl.sideColumnPercent ?? 48)}%
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3 self-center">
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[5px] bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => update({ printMode: "thermal" })}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] whitespace-nowrap ${
                    (tpl.printMode ?? "thermal") === "thermal"
                      ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm"
                      : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  Thermal Roll
                </button>
                <button
                  type="button"
                  onClick={() => update({ printMode: "grid" })}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] whitespace-nowrap ${
                    tpl.printMode === "grid"
                      ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm"
                      : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  A4 Grid
                </button>
              </div>
              <label className="flex items-center gap-1.5 text-[12px] text-ink-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tpl.showBorder}
                  onChange={(e) => update({ showBorder: e.target.checked })}
                  className="accent-sky-600"
                />
                Border
              </label>
            </div>
          </div>
        </section>

        {/* Language & custom Arabic/English text */}
        <section className="space-y-3 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink-100">Language &amp; custom text</h3>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[5px] bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10">
              {languages.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => update({ language: l.id })}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                    tpl.language === l.id
                      ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm"
                      : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={tpl.fields.customHeader}
                onChange={(e) => toggleField("customHeader", e.target.checked)}
                aria-label="Show custom header line"
                className="accent-sky-600 shrink-0"
              />
              <input
                type="text"
                dir="auto"
                value={tpl.customHeader}
                onChange={(e) => update({ customHeader: e.target.value, fields: { ...tpl.fields, customHeader: e.target.value.trim().length > 0 ? true : tpl.fields.customHeader } })}
                placeholder="Header / Shop name (e.g. ورشة النجارة · Workshop)"
                className="w-full rounded-[4px] border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/60 px-2.5 py-1.5 text-[12px] text-ink-100 placeholder:text-ink-400/70 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={tpl.fields.customName}
                onChange={(e) => toggleField("customName", e.target.checked)}
                aria-label="Show custom name line"
                className="accent-sky-600 shrink-0"
              />
              <input
                type="text"
                dir="auto"
                value={tpl.customName}
                onChange={(e) => update({ customName: e.target.value, fields: { ...tpl.fields, customName: e.target.value.trim().length > 0 ? true : tpl.fields.customName } })}
                placeholder="Custom name / customer (e.g. مطبخ العميل أحمد)"
                className="w-full rounded-[4px] border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/60 px-2.5 py-1.5 text-[12px] text-ink-100 placeholder:text-ink-400/70 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={tpl.fields.customFooter}
                onChange={(e) => toggleField("customFooter", e.target.checked)}
                aria-label="Show custom footer line"
                className="accent-sky-600 shrink-0"
              />
              <input
                type="text"
                dir="auto"
                value={tpl.customFooter}
                onChange={(e) => update({ customFooter: e.target.value, fields: { ...tpl.fields, customFooter: e.target.value.trim().length > 0 ? true : tpl.fields.customFooter } })}
                placeholder="Footer note (e.g. يرجى فحص شريط الحافة قبل التركيب)"
                className="w-full rounded-[4px] border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/60 px-2.5 py-1.5 text-[12px] text-ink-100 placeholder:text-ink-400/70 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
          <p className="text-[11px] text-ink-400">
            Supports Arabic, English, or mixed text using offline system fonts. Dimensions stay left-to-right so numbers never reverse.
          </p>
        </section>

        {/* Field toggles */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink-100">Visible fields</h3>
            <button
              type="button"
              onClick={resetTemplate}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-400 hover:text-ink-100 transition-colors"
            >
              <RotateCcw size={12} /> Reset default
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {FIELD_GROUPS.map((grp) => (
              <div key={grp.title} className="space-y-1.5">
                <div className="text-[11px] font-semibold text-ink-400 pb-1 border-b border-slate-200 dark:border-white/[0.06]">
                  {grp.title}
                </div>
                {grp.items.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 text-[12px] text-ink-200 cursor-pointer select-none py-0.5"
                  >
                    <input
                      type="checkbox"
                      checked={tpl.fields[item.key]}
                      onChange={(e) => toggleField(item.key, e.target.checked)}
                      className="accent-sky-600 shrink-0"
                    />
                    <span className="truncate">{item.label}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Right column: Sticky WYSIWYG Preview */}
      <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12px] font-semibold text-ink-100 flex items-center gap-1.5">
            <Tags size={13} className="text-sky-600 dark:text-sky-400" />
            Live preview
            <span className="text-[11px] font-mono font-normal text-ink-400 tabular-nums">
              {tpl.widthMm} × {tpl.heightMm} mm
            </span>
          </div>
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[5px] bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => setPreviewMode("part")}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] ${
                previewMode === "part" ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200"
              }`}
            >
              Part
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("offcut")}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] ${
                previewMode === "offcut" ? "bg-white dark:bg-slate-900 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200"
              }`}
            >
              Offcut
            </button>
          </div>
        </div>

        <div className="rounded-[6px] border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-[#0b111c] overflow-hidden">
          <iframe
            title="Live sticker template preview"
            srcDoc={previewDoc}
            sandbox=""
            className="w-full h-[340px] border-0 bg-transparent"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-400">
          <span>Applies to Sheet Stickers, Cut List, and Shop Floor labels.</span>
          <Btn size="sm" variant="ok" onClick={printSample}>
            <Printer size={12} /> Test print
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function LabelTemplateModal({
  open,
  onClose,
  settings,
  setSettings,
  projectName,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  projectName?: string;
}) {
  if (!open) return null;
  return (
    <div
      data-esc-layer="modal"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/60 dark:bg-black/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Customize label template"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[8px] border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/10">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-100 flex items-center gap-2">
              <Tags size={15} className="text-sky-600 dark:text-sky-400" />
              Customize Label &amp; Sticker Template
            </h2>
            <p className="text-[11px] text-ink-400">
              Changes save automatically and apply to Nesting, DXF, Cut List, and Shop Floor prints.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close label designer"
            className="rounded-[4px] p-1.5 text-ink-400 hover:text-ink-100 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:p-5">
          <LabelTemplateDesigner settings={settings} setSettings={setSettings} projectName={projectName} />
        </div>
        <div className="flex items-center justify-end gap-2 px-4 py-2.5 border-t border-slate-200 dark:border-white/10">
          <Btn size="sm" variant="ok" onClick={onClose}>Done</Btn>
        </div>
      </div>
    </div>
  );
}
