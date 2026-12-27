import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileArchive, X } from "lucide-react";
import type {
  Cabinet,
  Customer,
  ManualSheetPlacementMap,
  ProjectInfo,
  Settings,
} from "../types";
import type { LibraryItem } from "../lib/defaults";
import type {
  CutListOverrides,
  GrainOverrides,
  RotationOverrides,
  SizeOverrides,
  SkipNestOverrides,
} from "../lib/model";
import { downloadBlob } from "../lib/export";
import {
  collectToolpathSafetyInputsForGroups,
  createWorkshopPackZip,
  previewWorkshopPackManifest,
  resolveNestGroups,
} from "../lib/workshopPack";
import { buildUnifiedWorkshopAudit, type UnifiedAuditIssue } from "../lib/workshopAudit";
import { WorkshopAuditModal } from "./WorkshopAuditModal";
import { useI18n } from "../lib/i18n";

export interface WorkshopPackModalProps {
  open: boolean;
  onClose: () => void;
  cabinets: Cabinet[];
  settings: Settings;
  project?: ProjectInfo | null;
  customers?: Customer[] | null;
  library?: LibraryItem[];
  grain?: GrainOverrides;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  savedNestingScope?: string;
  savedByUserId?: string;
  savedByUserName?: string;
  onDone?: (msg: string) => void;
  onNavigateToIssue?: (issue: UnifiedAuditIssue) => void;
}

export function WorkshopPackModal({
  open,
  onClose,
  cabinets,
  settings,
  project,
  customers,
  library,
  grain,
  rotation,
  skipNest,
  sizeOverride,
  cutListOverrides,
  manualSheetPlacements,
  savedNestingScope,
  savedByUserId,
  savedByUserName,
  onDone,
  onNavigateToIssue,
}: WorkshopPackModalProps) {
  const { t, isRtl } = useI18n();
  const [includeCnc, setIncludeCnc] = useState(false);
  const [includeCutSheets, setIncludeCutSheets] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);

  const hasContent = cabinets.length > 0 || (project?.panels?.length ?? 0) > 0;

  const packInput = useMemo(
    () => ({
      cabinets,
      settings,
      project,
      customers,
      library,
      grain,
      rotation,
      skipNest,
      sizeOverride,
      cutListOverrides,
      manualSheetPlacements,
      includeCnc,
      includeCutSheets,
      savedNestingScope,
      savedByUserId,
      savedByUserName,
    }),
    [cabinets, settings, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides, manualSheetPlacements, includeCnc, includeCutSheets, savedNestingScope, savedByUserId, savedByUserName],
  );

  const auditReport = useMemo(() => {
    if (!open || !hasContent) return null;
    let toolpathSafetyInputs = undefined;
    try {
      const { groups } = resolveNestGroups(packInput);
      toolpathSafetyInputs = collectToolpathSafetyInputsForGroups(groups, settings);
    } catch {
      toolpathSafetyInputs = undefined;
    }
    return buildUnifiedWorkshopAudit({
      cabinets,
      settings,
      panels: project?.panels ?? [],
      sizeOverride,
      grain,
      rotation,
      skipNest,
      cutListOverrides,
      toolpathSafetyInputs,
    });
  }, [open, hasContent, packInput, cabinets, settings, project?.panels, sizeOverride, grain, rotation, skipNest, cutListOverrides]);

  const manifest = useMemo(() => {
    if (!open || !hasContent) return null;
    try {
      return previewWorkshopPackManifest(packInput);
    } catch {
      return null;
    }
  }, [open, hasContent, packInput]);

  if (!open) return null;

  const handleDownload = () => {
    if (!hasContent || busy) return;
    setBusy(true);
    setErr(null);
    window.setTimeout(() => {
      try {
        const result = createWorkshopPackZip(packInput);
        const buffer = new ArrayBuffer(result.archive.byteLength);
        new Uint8Array(buffer).set(result.archive);
        downloadBlob(result.filename, new Blob([buffer], { type: "application/zip" }));
        onDone?.(`${t("pack.success")} (${result.manifest.fileCount})`);
        onClose();
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  const staticRows = manifest
    ? [
        { key: "00-job-summary.txt", label: t("pack.file.summary"), count: 1 },
        { key: "01-cut-list.csv", label: t("pack.file.cutCsv"), count: 1 },
        { key: "02-cut-list.html", label: t("pack.file.cutHtml"), count: 1 },
        { key: "03-drilling-list.csv", label: t("pack.file.drillCsv"), count: 1 },
        { key: "04-nesting-layout.csv", label: t("pack.file.nestCsv"), count: 1 },
        { key: "dxf", label: t("pack.file.dxf"), count: manifest.dxfCount },
        { key: "05-part-labels.html", label: t("pack.file.labels"), count: 1 },
        { key: "06-bom-report.html", label: t("pack.file.bom"), count: 1 },
        { key: "07-client-quote.html", label: t("pack.file.quote"), count: 1 },
        { key: "08-project-backup.json", label: t("pack.file.backup"), count: 1 },
        ...(includeCnc ? [{ key: "cnc", label: t("pack.file.cnc"), count: manifest.cncCount }] : []),
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0d1626] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workshop-pack-title"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-3">
          <div className="min-w-0">
            <h2 id="workshop-pack-title" className="flex items-center gap-2 text-sm font-semibold text-ink-100">
              <FileArchive className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">{t("pack.title")}</span>
            </h2>
            <p className="mt-0.5 text-xs text-ink-300">{t("pack.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
            aria-label={t("action.close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {!hasContent ? (
            <div className="rounded-md border border-dashed border-slate-300 dark:border-white/[0.15] p-6 text-center text-xs text-ink-300">
              {t("pack.emptyProject")}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-300 tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-ink-100">{manifest?.fileCount ?? 0}</span>
                  <span>{t("pack.ready")}</span>
                  <span aria-hidden="true">·</span>
                  <span>{manifest?.sheetCount ?? 0} sheets</span>
                  <span aria-hidden="true">·</span>
                  <span>{manifest?.partCount ?? 0} parts</span>
                </div>
                {auditReport && (
                  <button
                    type="button"
                    onClick={() => setAuditOpen(true)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      auditReport.blocking > 0
                        ? "border-red-400/60 bg-red-50 text-red-700 dark:border-red-400/40 dark:bg-red-400/15 dark:text-red-200"
                        : auditReport.warnings > 0
                          ? "border-amber-400/60 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200"
                          : "border-emerald-400/60 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-200"
                    }`}
                  >
                    {auditReport.label}
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto rounded-md border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                {staticRows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 text-ink-200 min-w-0 truncate">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-ink-400 tabular-nums shrink-0">
                      ×{row.count}
                    </span>
                  </div>
                ))}
              </div>

              <label className="flex items-start gap-2.5 rounded-md border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="chk mt-0.5"
                  checked={includeCnc}
                  onChange={(e) => setIncludeCnc(e.target.checked)}
                />
                <span className="text-xs text-ink-200 leading-snug">{t("pack.includeCnc")}</span>
              </label>

              {manifest && manifest.cutSheetCount > 0 && (
                <label className="flex items-start gap-2.5 rounded-md border border-amber-400/45 bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="chk mt-0.5"
                    checked={includeCutSheets}
                    onChange={(e) => setIncludeCutSheets(e.target.checked)}
                  />
                  <span className="text-xs text-amber-900 dark:text-amber-100 leading-snug">
                    Include <strong>{manifest.cutSheetCount}</strong> sheet{manifest.cutSheetCount === 1 ? "" : "s"} marked Cut in DXF &amp; CNC files
                    <span className="block text-[11px] opacity-80">
                      Default OFF exports {manifest.uncutSheetCount} uncut sheet{manifest.uncutSheetCount === 1 ? "" : "s"} only.
                    </span>
                  </span>
                </label>
              )}

              {includeCnc && manifest && manifest.cncWarningCount > 0 && (
                <div className="flex items-start gap-2 rounded-md border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div>{t("pack.cncWarning")}</div>
                    {manifest.cncSampleWarning && (
                      <div className="font-mono text-[11px] opacity-85">{manifest.cncSampleWarning}</div>
                    )}
                  </div>
                </div>
              )}

              {err && (
                <div className="rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                  {err}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-transparent px-3 py-1.5 text-xs font-medium text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0"
          >
            {t("action.cancel")}
          </button>
          <button
            type="button"
            onClick={() => {
              if (auditReport && auditReport.blocking > 0) {
                setAuditOpen(true);
                return;
              }
              handleDownload();
            }}
            disabled={!hasContent || busy}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 dark:bg-sky-400 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-300 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {busy
                ? t("pack.building")
                : auditReport && auditReport.blocking > 0
                  ? `Review ${auditReport.blocking} Blocking`
                  : t("action.downloadZip")}
            </span>
          </button>
        </div>
      </div>
      {auditReport && (
        <WorkshopAuditModal
          open={auditOpen}
          onClose={() => setAuditOpen(false)}
          report={auditReport}
          onNavigate={onNavigateToIssue}
          onProceedExport={handleDownload}
          exportLabel="Export Pack Anyway"
        />
      )}
    </div>
  );
}
