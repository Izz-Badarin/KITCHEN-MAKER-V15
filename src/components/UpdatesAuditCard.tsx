import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Btn } from "./ui";
import {
  UPGRADE_AUDIT_ITEMS,
  formatBytes,
  formatUpgradeAuditMarkdown,
  getInstalledVersionInfo,
  openGitHubUrlSafe,
  pickPreferredExeAsset,
  type AuditSeverity,
} from "../lib/appUpdates";
import {
  GITHUB_RELEASES_URL,
  GITHUB_REPO_SLUG,
  OFFLINE_CACHE_VERSION,
} from "../lib/appVersion";
import {
  acceptAndRestartUpdate,
  cancelActiveUpdate,
  checkForAppUpdates,
  runOneClickUpdate,
  scheduleUpdateOnClose,
  useUpdateController,
} from "../lib/updateController";
import { emitToast } from "../lib/toast";

type AuditFilter = "all" | AuditSeverity;

export function UpdatesAuditCard() {
  const installed = useMemo(() => getInstalledVersionInfo(), []);
  const ctrl = useUpdateController();
  const { checkStatus, result, lastChecked, downloadState, readyUpdate, installOnClose, isBusy, isDownloading, isLaunching, isPolling, phaseLabel } = ctrl;
  const hasReadyUpdate = Boolean(downloadState?.phase === "ready" || readyUpdate?.hasReadyUpdate);
  const readyVersion = downloadState?.expectedVersion || readyUpdate?.version || result?.release?.version || "";
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("all");
  const [copiedReport, setCopiedReport] = useState(false);
  const [swWaitingReg, setSwWaitingReg] = useState<ServiceWorkerRegistration | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Detect any already-waiting Service Worker update in browser/PWA mode (no network call).
  useEffect(() => {
    if (installed.isDesktop || !("serviceWorker" in navigator) || location.protocol === "file:") return;
    let active = true;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (active && reg?.waiting && navigator.serviceWorker.controller) {
          setSwWaitingReg(reg);
        }
      })
      .catch(() => {});
    const onSwUpdate = (ev: Event) => {
      const reg = (ev as CustomEvent<{ reg?: ServiceWorkerRegistration }>).detail?.reg;
      if (reg) setSwWaitingReg(reg);
    };
    window.addEventListener("cnc:sw-update", onSwUpdate);
    return () => {
      active = false;
      window.removeEventListener("cnc:sw-update", onSwUpdate);
    };
  }, [installed.isDesktop]);

  const preferredAsset = useMemo(() => {
    if (!result?.release?.assets?.length) return undefined;
    return pickPreferredExeAsset(result.release.assets, installed.isPortable);
  }, [result, installed.isPortable]);

  const setupAsset = useMemo(
    () => result?.release?.assets?.find((a) => a.kind === "setup"),
    [result],
  );

  const portableAsset = useMemo(
    () => result?.release?.assets?.find((a) => a.kind === "portable"),
    [result],
  );

  const handleApplySwUpdate = useCallback(() => {
    if (swWaitingReg?.waiting) {
      swWaitingReg.waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
    window.location.reload();
  }, [swWaitingReg]);

  const handleCopyAudit = useCallback(async () => {
    const markdown = formatUpgradeAuditMarkdown(UPGRADE_AUDIT_ITEMS, result);
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = markdown;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopiedReport(true);
    emitToast("Copied upgrade audit report as Markdown.", "ok");
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedReport(false), 2500);
  }, [result]);

  const filteredAudit = useMemo(
    () => (auditFilter === "all" ? UPGRADE_AUDIT_ITEMS : UPGRADE_AUDIT_ITEMS.filter((i) => i.severity === auditFilter)),
    [auditFilter],
  );

  const openBlockers = useMemo(
    () => UPGRADE_AUDIT_ITEMS.filter((i) => i.severity === "blocker" && i.status === "open").length,
    [],
  );
  const openRecommended = useMemo(
    () => UPGRADE_AUDIT_ITEMS.filter((i) => i.severity === "recommended" && i.status === "open").length,
    [],
  );

  const runtimeLabel = installed.isDesktop
    ? `Windows Desktop EXE (${installed.isPortable ? "Portable" : "Installed"})`
    : "Browser / PWA";

  return (
    <div className="space-y-3">
      {/* One-Click Automatic App Updater */}
      <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
        <div className="cad-pane-header">
          <span className="flex items-center gap-1.5 font-display text-[12.5px] font-semibold text-ink-100">
            <GitBranch size={15} className="text-sky-600 dark:text-sky-400" />
            App Updates (One-Click In-Place)
          </span>
          <span className="font-mono text-[10.5px] text-ink-400">{GITHUB_REPO_SLUG}</span>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#09101a] p-3">
              <div className="text-[10.5px] uppercase tracking-wide font-semibold text-ink-400">Installed version</div>
              <div className="mt-1 font-mono text-[18px] font-bold tabular-nums text-sky-700 dark:text-sky-300">
                v{installed.version}
              </div>
              <div className="text-[11px] font-mono text-ink-400">
                Build: {installed.buildCommit} · Cache: {OFFLINE_CACHE_VERSION}
              </div>
            </div>
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#09101a] p-3">
              <div className="text-[10.5px] uppercase tracking-wide font-semibold text-ink-400">Runtime mode</div>
              <div className="mt-1 text-[12.5px] font-semibold text-ink-100">{runtimeLabel}</div>
              <div className="text-[11px] text-ink-400 mt-0.5">
                Offline-safe: checks only run when online.
              </div>
            </div>
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#09101a] p-3">
              <div className="text-[10.5px] uppercase tracking-wide font-semibold text-ink-400">Last checked</div>
              <div className="mt-1 font-mono text-[12.5px] tabular-nums text-ink-100">
                {lastChecked ? new Date(lastChecked).toLocaleString() : "Never checked"}
              </div>
              <div className="text-[11px] text-ink-400 mt-0.5">
                Replaces this app in place (zero duplicate EXEs) with rollback backup until restart.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasReadyUpdate && installed.isDesktop ? (
              <>
                <Btn
                  variant="primary"
                  disabled={isBusy}
                  onClick={() => void acceptAndRestartUpdate()}
                >
                  {isLaunching ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  {isLaunching ? (phaseLabel || "Restarting...") : `Restart & Update${readyVersion ? ` (v${readyVersion})` : ""}`}
                </Btn>
                {installOnClose ? (
                  <Btn disabled={isBusy} onClick={() => void scheduleUpdateOnClose(false)}>
                    <X size={13} /> Cancel Update on Close
                  </Btn>
                ) : (
                  <Btn disabled={isBusy} onClick={() => void scheduleUpdateOnClose(true)}>
                    Update When I Close
                  </Btn>
                )}
              </>
            ) : checkStatus === "update_available" && preferredAsset ? (
              <Btn
                variant="primary"
                disabled={isBusy}
                onClick={() => void runOneClickUpdate()}
              >
                {isBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                {isBusy ? (phaseLabel || "Downloading update...") : installed.isDesktop ? "Download Update" : "Download Installer"}
              </Btn>
            ) : (
              <Btn
                variant="primary"
                disabled={checkStatus === "checking" || isBusy}
                onClick={() => void checkForAppUpdates({ clearDismissed: true })}
              >
                {checkStatus === "checking" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                {checkStatus === "checking" ? "Checking for Updates..." : "Check for Updates"}
              </Btn>
            )}
            {checkStatus === "update_available" && (
              <Btn
                disabled={checkStatus !== "update_available" ? false : isBusy}
                onClick={() => void checkForAppUpdates({ clearDismissed: true })}
              >
                <RefreshCw size={13} /> Refresh
              </Btn>
            )}
            {isDownloading && (
              <Btn variant="danger" size="sm" onClick={() => void cancelActiveUpdate()}>
                <X size={12} /> Cancel
              </Btn>
            )}
            <Btn variant="ghost" onClick={() => openGitHubUrlSafe(GITHUB_RELEASES_URL)}>
              <ExternalLink size={13} /> Release History
            </Btn>
            {swWaitingReg?.waiting && (
              <Btn variant="warn" onClick={handleApplySwUpdate}>
                <Download size={13} /> Apply Web Update &amp; Reload
              </Btn>
            )}
          </div>

          {/* Result Status Banner */}
          {checkStatus === "up_to_date" && (
            <div className="flex items-start gap-2.5 rounded-[4px] border border-emerald-300 dark:border-emerald-400/30 bg-emerald-50 dark:bg-emerald-400/10 p-3 text-[12px] text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="font-semibold">You are up to date (v{installed.version})</div>
                <div className="text-[11.5px] opacity-90 mt-0.5">
                  {result?.release
                    ? `Latest available release is ${result.release.tag}.`
                    : "No newer update is currently available."}
                </div>
              </div>
            </div>
          )}

          {checkStatus === "changes_on_main" && (
            <div className="flex items-start gap-2.5 rounded-[4px] border border-amber-300 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-400/10 p-3 text-[12px] text-amber-900 dark:text-amber-200">
              {isPolling ? (
                <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin text-amber-600 dark:text-amber-400" />
              ) : (
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div className="space-y-1">
                <div className="font-semibold">
                  Preparing the latest update{result?.mainHeadCommit?.shortSha ? ` (${result.mainHeadCommit.shortSha})` : ""}…
                </div>
                <div className="text-[11.5px] opacity-90">
                  A new update package is being prepared automatically. This page refreshes silently every minute and will show the single <b>Update App</b> button the moment it is ready — no manual build needed.
                </div>
              </div>
            </div>
          )}

          {checkStatus === "error" && (
            <div className="flex items-start gap-2.5 rounded-[4px] border border-red-300 dark:border-red-400/30 bg-red-50 dark:bg-red-400/10 p-3 text-[12px] text-red-900 dark:text-red-200">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <div className="font-semibold">Could not check for updates</div>
                <div className="text-[11.5px] opacity-90 mt-0.5">
                  {result?.error || "Check your internet connection or disable plane mode, then retry. All offline tools continue working normally."}
                </div>
              </div>
            </div>
          )}

          {checkStatus === "update_available" && result?.release && (
            <div className="rounded-[4px] border border-sky-300 dark:border-sky-400/35 bg-sky-50 dark:bg-sky-400/10 p-3.5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[13px] font-bold text-sky-900 dark:text-sky-200">
                    <Sparkles size={15} className="text-sky-600 dark:text-sky-400" />
                    Update Ready: {result.release.tag}
                  </div>
                  <div className="text-[11px] font-mono text-sky-800/80 dark:text-sky-300/80 mt-0.5">
                    v{installed.version} → v{result.release.version}
                    {result.release.buildCommit ? ` · commit ${result.release.buildCommit.slice(0, 7)}` : ""}
                    {result.release.publishedAt ? ` · ${result.release.publishedAt.slice(0, 10)}` : ""}
                  </div>
                </div>
                <Btn size="sm" onClick={() => openGitHubUrlSafe(result.release!.url)}>
                  <ExternalLink size={12} /> Release Notes
                </Btn>
              </div>

              {result.release.body.trim() && (
                <pre className="max-h-36 overflow-auto rounded-[4px] border border-sky-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#09101a] p-2.5 text-[11px] font-mono whitespace-pre-wrap text-ink-200">
                  {result.release.body.trim().slice(0, 1600)}
                </pre>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {hasReadyUpdate && installed.isDesktop ? (
                  <>
                    <Btn
                      variant="primary"
                      disabled={isBusy}
                      onClick={() => void acceptAndRestartUpdate()}
                    >
                      {isLaunching ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                      {isLaunching ? "Restarting..." : "Restart & Update Now"}
                    </Btn>
                    {installOnClose ? (
                      <Btn disabled={isBusy} onClick={() => void scheduleUpdateOnClose(false)}>
                        <X size={13} /> Cancel Update on Close
                      </Btn>
                    ) : (
                      <Btn disabled={isBusy} onClick={() => void scheduleUpdateOnClose(true)}>
                        Update When I Close
                      </Btn>
                    )}
                  </>
                ) : preferredAsset ? (
                  <Btn
                    variant="primary"
                    disabled={isBusy}
                    onClick={() => void runOneClickUpdate()}
                  >
                    {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                    {isBusy
                      ? (phaseLabel || "Downloading update...")
                      : installed.isDesktop
                        ? `Download Update (${formatBytes(preferredAsset.size)})`
                        : `Download ${preferredAsset.kind === "portable" ? "Portable EXE" : "Setup EXE"} (${formatBytes(preferredAsset.size)})`}
                  </Btn>
                ) : null}
                {!installed.isDesktop && setupAsset && portableAsset && (
                  <Btn onClick={() => openGitHubUrlSafe(portableAsset.url)}>
                    <Download size={13} /> Portable EXE ({formatBytes(portableAsset.size)})
                  </Btn>
                )}
              </div>
              {installed.isDesktop && preferredAsset && (
                <p className="text-[11px] text-sky-900/80 dark:text-sky-200/80">
                  {installOnClose
                    ? `Queued: v${readyVersion} will install silently in place when you close the app (without reopening).`
                    : "Downloading never closes your app. After SHA-256 verification, you choose to restart & update now or install automatically when you close the app."}
                </p>
              )}
            </div>
          )}

          {/* Live One-Click Progress */}
          {downloadState && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#09101a] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <span className="font-semibold text-ink-100">
                  {isLaunching
                    ? "Replacing app in place & restarting..."
                    : phaseLabel || downloadState.error || "Update status"}
                </span>
                <span className="font-mono tabular-nums text-ink-400">
                  {downloadState.totalBytes > 0
                    ? `${formatBytes(downloadState.receivedBytes)} / ${formatBytes(downloadState.totalBytes)} (${downloadState.percent}%)`
                    : formatBytes(downloadState.receivedBytes)}
                </span>
              </div>

              {(downloadState.phase === "downloading" || downloadState.phase === "verifying" || downloadState.phase === "ready") && (
                <div className="h-2 rounded-[3px] bg-slate-200 dark:bg-ink-700 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      downloadState.phase === "ready" ? "bg-emerald-500" : "bg-sky-500"
                    }`}
                    style={{ width: `${Math.max(2, Math.min(100, downloadState.percent || 0))}%` }}
                  />
                </div>
              )}

              {downloadState.phase === "ready" && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-mono">
                  {downloadState.checksumStatus === "verified" ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck size={13} /> SHA-256 verified · ready for your confirmation
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                      <AlertTriangle size={13} /> No checksum file attached · ready for your confirmation
                    </span>
                  )}
                  {!isLaunching && installed.isDesktop && (
                    <div className="flex items-center gap-1.5">
                      <Btn size="sm" variant="primary" disabled={isBusy} onClick={() => void acceptAndRestartUpdate()}>
                        <Download size={12} /> Restart &amp; Update
                      </Btn>
                      {!installOnClose && (
                        <Btn size="sm" disabled={isBusy} onClick={() => void scheduleUpdateOnClose(true)}>
                          Update on Close
                        </Btn>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Recent Changes */}
          {result?.ok && result.recentCommits.length > 0 && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-200">
                  <GitCommitHorizontal size={14} className="text-sky-600 dark:text-sky-400" />
                  Recent Changes
                </span>
                <span className="text-[10.5px] font-mono text-ink-400">Latest {result.recentCommits.length}</span>
              </div>
              <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {result.recentCommits.map((commit) => (
                  <li key={commit.sha} className="py-1.5 flex items-baseline justify-between gap-3 text-[11.5px]">
                    <button
                      type="button"
                      onClick={() => openGitHubUrlSafe(commit.url)}
                      className="min-w-0 truncate text-left text-ink-200 hover:text-sky-700 dark:hover:text-sky-300"
                      title={commit.message}
                    >
                      <span className="font-mono text-[10.5px] text-sky-700 dark:text-sky-400 mr-2">
                        {commit.shortSha}
                      </span>
                      {commit.message}
                    </button>
                    <span className="shrink-0 font-mono text-[10px] text-ink-400">
                      {commit.date ? commit.date.slice(0, 10) : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Upgrade Audit Checklist */}
      <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
        <div className="cad-pane-header flex-wrap gap-2">
          <span className="flex items-center gap-1.5 font-display text-[12.5px] font-semibold text-ink-100">
            <ShieldCheck size={15} className="text-sky-600 dark:text-sky-400" />
            Upgrade Audit — What Needs Upgrading
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] text-ink-400">
              {openBlockers} blocker{openBlockers === 1 ? "" : "s"} · {openRecommended} recommended open
            </span>
            <Btn size="sm" onClick={() => void handleCopyAudit()}>
              {copiedReport ? <ClipboardCheck size={12} /> : <Copy size={12} />}
              {copiedReport ? "Copied" : "Copy Markdown"}
            </Btn>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter upgrade audit">
            {(
              [
                { id: "all", label: `All (${UPGRADE_AUDIT_ITEMS.length})` },
                { id: "blocker", label: "Blockers" },
                { id: "recommended", label: "Recommended" },
                { id: "planned", label: "Planned" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAuditFilter(tab.id)}
                className={`rounded-[4px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  auditFilter === tab.id
                    ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400/60 dark:bg-sky-400/15 dark:text-sky-200 font-semibold"
                    : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-ink-400 hover:text-ink-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/[0.07] rounded-[4px] border border-slate-200 dark:border-white/[0.07]">
            {filteredAudit.map((item) => {
              const severityStyle =
                item.severity === "blocker"
                  ? "border-red-300 bg-red-50 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300"
                  : item.severity === "recommended"
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300"
                    : "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.12] dark:bg-white/[0.05] dark:text-ink-300";
              return (
                <div key={item.id} className="p-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-[3px] border px-1.5 py-0.5 text-[10px] font-mono uppercase font-semibold ${severityStyle}`}>
                        {item.severity}
                      </span>
                      <span className="text-[12.5px] font-semibold text-ink-100">{item.title}</span>
                      <span className="text-[10.5px] font-mono text-ink-400">{item.category}</span>
                    </div>
                    <span
                      className={`rounded-[3px] px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                        item.status === "fixed"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300"
                          : "bg-slate-200/80 text-ink-300 dark:bg-white/[0.07] dark:text-ink-300"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-ink-300 leading-relaxed">{item.summary}</p>
                  <p className="text-[11px] text-ink-400">
                    <b className="text-ink-200">Next step:</b> {item.recommendation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
