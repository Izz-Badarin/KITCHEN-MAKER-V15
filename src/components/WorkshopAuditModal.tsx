import { AlertTriangle, CheckCircle2, CircleAlert, ShieldCheck, X } from "lucide-react";
import type { AuditCategory, UnifiedAuditIssue, UnifiedAuditReport } from "../lib/workshopAudit";
import { Btn } from "./ui";

const CATEGORY_LABEL: Record<AuditCategory, string> = {
  machining: "Machining Safety",
  geometry: "Geometry & Joinery",
  materials: "Materials & Banding",
};

const TAB_LABEL: Record<NonNullable<UnifiedAuditIssue["targetTab"]>, string> = {
  settings: "Open Settings",
  edit: "Open Cabinet",
  cut: "Open Cut List",
  nest: "Open Nesting",
  drill: "Open Drilling",
  cnc: "Open CNC",
};

export interface WorkshopAuditModalProps {
  open: boolean;
  onClose: () => void;
  report: UnifiedAuditReport;
  onNavigate?: (issue: UnifiedAuditIssue) => void;
  onProceedExport?: () => void;
  exportLabel?: string;
}

export function WorkshopAuditModal({
  open,
  onClose,
  report,
  onNavigate,
  onProceedExport,
  exportLabel = "Export Anyway",
}: WorkshopAuditModalProps) {
  if (!open) return null;

  const categories: AuditCategory[] = ["machining", "geometry", "materials"];
  const canProceed = report.blocking === 0;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0d1626] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workshop-audit-title"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-3">
          <div className="min-w-0">
            <h2 id="workshop-audit-title" className="flex items-center gap-2 text-sm font-semibold text-ink-100">
              {report.blocking > 0 ? (
                <CircleAlert className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
              ) : report.warnings > 0 ? (
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span>Pre-Export Workshop Safety Audit</span>
            </h2>
            <p className="mt-0.5 text-xs text-ink-300 tabular-nums">
              {report.blocking} blocking · {report.warnings} warning{report.warnings === 1 ? "" : "s"} · Exact-stop G61 {report.exactStopG61 ? "ON" : "OFF"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
            aria-label="Close audit"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-4">
          {report.issues.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-md border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>All machining safety, geometry, cutout, drilling, and material checks passed. Ready to export.</span>
            </div>
          ) : (
            categories.map((cat) => {
              const items = report.issues.filter((i) => i.category === cat);
              const stats = report.byCategory[cat];
              return (
                <section key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-1 text-xs">
                    <span className="font-semibold text-ink-100">{CATEGORY_LABEL[cat]}</span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-400">
                      {stats.blocking > 0 ? `${stats.blocking} blocking · ` : ""}
                      {stats.warnings} warning{stats.warnings === 1 ? "" : "s"}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">No issues found in {CATEGORY_LABEL[cat].toLowerCase()}.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      {items.map((issue, idx) => (
                        <li key={`${cat}-${issue.area}-${idx}`} className="flex flex-wrap items-start justify-between gap-2 py-2 text-[11.5px]">
                          <div className="min-w-0 flex-1">
                            <span
                              className={`mr-1.5 font-mono text-[10px] font-semibold uppercase ${
                                issue.level === "error"
                                  ? "text-red-600 dark:text-red-300"
                                  : "text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {issue.level === "error" ? "BLOCK" : "WARN"}
                            </span>
                            <span className="font-semibold text-ink-100">{issue.area}:</span>{" "}
                            <span className="text-ink-300">{issue.message}</span>
                          </div>
                          {issue.targetTab && onNavigate && (
                            <Btn
                              size="sm"
                              className="!px-2 !py-0.5 text-[10px] whitespace-nowrap shrink-0"
                              onClick={() => {
                                onClose();
                                onNavigate(issue);
                              }}
                            >
                              {TAB_LABEL[issue.targetTab]}
                            </Btn>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-2.5">
          <span className="text-[11px] text-ink-400">
            {canProceed
              ? report.warnings > 0
                ? "Warnings can be reviewed or overridden to export."
                : "Project cleared for safe workshop export."
              : "Fix blocking issues before exporting cut files."}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <Btn size="sm" onClick={onClose}>Close</Btn>
            {onProceedExport && (
              <Btn
                size="sm"
                variant={report.warnings > 0 ? "default" : "ok"}
                disabled={!canProceed}
                onClick={() => {
                  onClose();
                  onProceedExport();
                }}
              >
                {report.warnings > 0 ? exportLabel : "Proceed to Export"}
              </Btn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
