import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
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
  buildPendingUpdateFromCheck,
  checkGitHubUpdates,
  clearDismissedGitHubUpdate,
  evaluateUpdateStatus,
  formatBytes,
  formatUpgradeAuditMarkdown,
  getInstalledVersionInfo,
  loadLastUpdateCheck,
  openGitHubUrlSafe,
  pickPreferredExeAsset,
  saveLastUpdateCheck,
  savePendingGitHubUpdate,
  type AuditSeverity,
  type UpdateCheckStatus,
} from "../lib/appUpdates";
import {
  GITHUB_ACTIONS_EXE_URL,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_SLUG,
  OFFLINE_CACHE_VERSION,
} from "../lib/appVersion";
import { emitToast } from "../lib/toast";
import type { DesktopReleaseCheckResult, DesktopUpdateProgress } from "../vite-env";

type AuditFilter = "all" | AuditSeverity;

export function UpdatesAuditCard() {
  const installed = useMemo(() => getInstalledVersionInfo(), []);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>("idle");
  const [result, setResult] = useState<DesktopReleaseCheckResult | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(() => loadLastUpdateCheck());
  const [downloadState, setDownloadState] = useState<DesktopUpdateProgress | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("all");
  const [copiedReport, setCopiedReport] = useState(false);
  const [swWaitingReg, setSwWaitingReg] = useState<ServiceWorkerRegistration | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const bridge = window.cncDesktop;
    const unsub = bridge?.onUpdateProgress?.((progress) => {
      setDownloadState(progress);
      if (progress.phase === "ready" || progress.phase === "cancelled" || progress.phase === "error") {
        setIsDownloading(false);
      }
    });
    return () => {
      unsub?.();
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

  const handleCheckUpdates = useCallback(async () => {
    setCheckStatus("checking");
    try {
      const res = await checkGitHubUpdates();
      setResult(res);
      setLastChecked(res.checkedAt);
      saveLastUpdateCheck(res.checkedAt);
      const nextStatus = evaluateUpdateStatus(res);
      setCheckStatus(nextStatus);
      const pending = buildPendingUpdateFromCheck(res);
      if (nextStatus === "update_available" && pending) {
        clearDismissedGitHubUpdate();
        savePendingGitHubUpdate(pending);
        emitToast(`Update available: ${pending.tag}`, "ok");
      } else if (nextStatus === "changes_on_main" && pending) {
        clearDismissedGitHubUpdate();
        savePendingGitHubUpdate(pending);
        emitToast("New commits detected on GitHub main branch.", "warn");
      } else if (nextStatus === "up_to_date") {
        clearDismissedGitHubUpdate();
        savePendingGitHubUpdate(null);
        emitToast("You are up to date with GitHub.", "ok");
      }
    } catch (err) {
      setCheckStatus("error");
      setResult({
        ok: false,
        error: err instanceof Error ? err.message : "Could not check GitHub for updates.",
        checkedAt: new Date().toISOString(),
        currentVersion: installed.version,
        currentCommit: installed.buildCommit,
        hasRelease: false,
        recentCommits: [],
      });
    }
  }, [installed.buildCommit, installed.version]);

  const preferredAsset = useMemo(() => {
    if (!result?.release?.assets?.length) return undefined;
    return pickPreferredExeAsset(result.release.assets, installed.isPortable);
  }, [result, installed.isPortable]);

  const checksumsAsset = useMemo(
    () => result?.release?.assets?.find((a) => a.kind === "checksums"),
    [result],
  );

  const setupAsset = useMemo(
    () => result?.release?.assets?.find((a) => a.kind === "setup"),
    [result],
  );

  const portableAsset = useMemo(
    () => result?.release?.assets?.find((a) => a.kind === "portable"),
    [result],
  );

  const handleDownloadUpdate = useCallback(async () => {
    const bridge = window.cncDesktop;
    if (!preferredAsset) return;
    if (!bridge?.isDesktop || typeof bridge.downloadUpdate !== "function") {
      openGitHubUrlSafe(preferredAsset.url);
      return;
    }
    setIsDownloading(true);
    setDownloadState({
      phase: "downloading",
      receivedBytes: 0,
      totalBytes: preferredAsset.size || 0,
      percent: 0,
      fileName: preferredAsset.name,
    });
    try {
      const done = await bridge.downloadUpdate({
        assetUrl: preferredAsset.url,
        fileName: preferredAsset.name,
        checksumsUrl: checksumsAsset?.url,
        version: result?.release?.version,
      });
      setDownloadState(done);
      setIsDownloading(false);
      if (done.phase === "ready") {
        emitToast(`Downloaded ${preferredAsset.name}`, "ok");
      } else if (done.phase === "error") {
        emitToast(done.error || "Update download failed.", "err");
      }
    } catch (err) {
      setIsDownloading(false);
      setDownloadState({
        phase: "error",
        receivedBytes: 0,
        totalBytes: 0,
        percent: 0,
        error: err instanceof Error ? err.message : "Download failed.",
      });
    }
  }, [checksumsAsset, preferredAsset, result?.release?.version]);

  const handleCancelDownload = useCallback(async () => {
    await window.cncDesktop?.cancelUpdateDownload?.();
    setIsDownloading(false);
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    if (!downloadState?.filePath) return;
    const bridge = window.cncDesktop;
    if (!bridge?.isDesktop || typeof bridge.installUpdate !== "function") return;
    setIsLaunching(true);
    const mode = installed.isPortable ? "portable" : "setup";
    const res = await bridge.installUpdate({
      filePath: downloadState.filePath,
      mode,
      version: result?.release?.version,
    });
    if (!res.ok) {
      setIsLaunching(false);
      emitToast(res.error || "Could not start in-place update.", "err");
    } else {
      emitToast("Closing to update in place — the app will relaunch automatically.", "ok");
    }
  }, [downloadState?.filePath, installed.isPortable, result?.release?.version]);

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
      {/* GitHub Update Checker & One-Click Updater */}
      <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
        <div className="cad-pane-header">
          <span className="flex items-center gap-1.5 font-display text-[12.5px] font-semibold text-ink-100">
            <GitBranch size={15} className="text-sky-600 dark:text-sky-400" />
            Desktop EXE &amp; GitHub Updates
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
                Offline-first: GitHub is only contacted when you click Check.
              </div>
            </div>
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#09101a] p-3">
              <div className="text-[10.5px] uppercase tracking-wide font-semibold text-ink-400">Last checked</div>
              <div className="mt-1 font-mono text-[12.5px] tabular-nums text-ink-100">
                {lastChecked ? new Date(lastChecked).toLocaleString() : "Never checked"}
              </div>
              <div className="text-[11px] text-ink-400 mt-0.5">
                Replaces this app in place (no duplicate EXE) with a rollback backup cleaned up after restart.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Btn
              variant="primary"
              disabled={checkStatus === "checking" || isDownloading}
              onClick={() => void handleCheckUpdates()}
            >
              {checkStatus === "checking" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <RefreshCw size={14} />
              )}
              {checkStatus === "checking" ? "Checking GitHub..." : "Check GitHub for Updates"}
            </Btn>
            <Btn onClick={() => openGitHubUrlSafe(GITHUB_RELEASES_URL)}>
              <ExternalLink size={13} /> Open GitHub Releases
            </Btn>
            <Btn variant="ghost" onClick={() => openGitHubUrlSafe(GITHUB_ACTIONS_EXE_URL)}>
              <Sparkles size={13} /> EXE Build Workflow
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
                    ? `Latest GitHub Release is ${result.release.tag}.`
                    : "No newer Release was found on GitHub."}
                </div>
              </div>
            </div>
          )}

          {checkStatus === "changes_on_main" && (
            <div className="flex items-start gap-2.5 rounded-[4px] border border-amber-300 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-400/10 p-3 text-[12px] text-amber-900 dark:text-amber-200">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <div className="font-semibold">New changes detected on GitHub main branch</div>
                <div className="text-[11.5px] opacity-90">
                  Source updates exist on GitHub that are newer than this build. Every push to{" "}
                  <code>main</code> now auto-publishes Setup &amp; Portable EXE releases — check{" "}
                  <b>EXE Build Workflow</b> if a build is still running, then click{" "}
                  <b>Check GitHub for Updates</b> again once finished.
                </div>
              </div>
            </div>
          )}

          {checkStatus === "error" && (
            <div className="flex items-start gap-2.5 rounded-[4px] border border-red-300 dark:border-red-400/30 bg-red-50 dark:bg-red-400/10 p-3 text-[12px] text-red-900 dark:text-red-200">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <div className="font-semibold">Could not reach GitHub</div>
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
                    New Release Available: {result.release.tag}
                  </div>
                  <div className="text-[11px] font-mono text-sky-800/80 dark:text-sky-300/80 mt-0.5">
                    v{installed.version} → v{result.release.version}
                    {result.release.publishedAt ? ` · Published ${result.release.publishedAt.slice(0, 10)}` : ""}
                  </div>
                </div>
                <Btn size="sm" onClick={() => openGitHubUrlSafe(result.release!.url)}>
                  <ExternalLink size={12} /> View Release Notes
                </Btn>
              </div>

              {result.release.body.trim() && (
                <pre className="max-h-40 overflow-auto rounded-[4px] border border-sky-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#09101a] p-2.5 text-[11px] font-mono whitespace-pre-wrap text-ink-200">
                  {result.release.body.trim().slice(0, 2000)}
                </pre>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {preferredAsset && (
                  <Btn
                    variant="primary"
                    disabled={isDownloading || isLaunching}
                    onClick={() => void handleDownloadUpdate()}
                  >
                    <Download size={13} />
                    {installed.isDesktop
                      ? `Download & Update (${preferredAsset.kind === "portable" ? "Portable" : "Setup"} · ${formatBytes(preferredAsset.size)})`
                      : `Download ${preferredAsset.kind === "portable" ? "Portable EXE" : "Setup EXE"} (${formatBytes(preferredAsset.size)})`}
                  </Btn>
                )}
                {!installed.isDesktop && setupAsset && portableAsset && (
                  <Btn onClick={() => openGitHubUrlSafe(portableAsset.url)}>
                    <Download size={13} /> Portable EXE ({formatBytes(portableAsset.size)})
                  </Btn>
                )}
                {isDownloading && (
                  <Btn variant="danger" size="sm" onClick={() => void handleCancelDownload()}>
                    <X size={12} /> Cancel
                  </Btn>
                )}
              </div>
            </div>
          )}

          {/* Direct Download Links for Current Release (when already up-to-date) */}
          {checkStatus === "up_to_date" && (setupAsset || portableAsset) && (
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-ink-400">
              <span>Latest Windows installers:</span>
              {setupAsset && (
                <Btn size="sm" onClick={() => openGitHubUrlSafe(setupAsset.url)}>
                  <Download size={12} /> Setup EXE ({formatBytes(setupAsset.size)})
                </Btn>
              )}
              {portableAsset && (
                <Btn size="sm" onClick={() => openGitHubUrlSafe(portableAsset.url)}>
                  <Download size={12} /> Portable EXE ({formatBytes(portableAsset.size)})
                </Btn>
              )}
            </div>
          )}

          {/* Download Progress & Verification */}
          {downloadState && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#09101a] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <span className="font-semibold text-ink-100">
                  {downloadState.phase === "downloading" && `Downloading ${downloadState.fileName || "update"}...`}
                  {downloadState.phase === "verifying" && "Verifying SHA-256 checksum..."}
                  {downloadState.phase === "ready" && `Ready to install: ${downloadState.fileName || "Update"}`}
                  {downloadState.phase === "cancelled" && "Download cancelled."}
                  {downloadState.phase === "error" && (downloadState.error || "Download failed.")}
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
                      downloadState.phase === "ready"
                        ? "bg-emerald-500"
                        : "bg-sky-500"
                    }`}
                    style={{ width: `${Math.max(2, Math.min(100, downloadState.percent || 0))}%` }}
                  />
                </div>
              )}

              {downloadState.phase === "ready" && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono">
                    {downloadState.checksumStatus === "verified" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck size={13} /> SHA-256 verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                        <AlertTriangle size={13} /> No checksum file attached on this release
                      </span>
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {downloadState.filePath && (
                      <Btn
                        size="sm"
                        onClick={() => void window.cncDesktop?.showItemInFolder?.(downloadState.filePath!)}
                      >
                        <FolderOpen size={12} /> Show Temp File
                      </Btn>
                    )}
                    <Btn
                      size="sm"
                      variant="primary"
                      disabled={isLaunching}
                      onClick={() => void handleInstallUpdate()}
                    >
                      {isLaunching ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                      {isLaunching ? "Restarting to Update..." : "Update & Restart"}
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent GitHub Commits */}
          {result?.ok && result.recentCommits.length > 0 && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.07] p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-200">
                  <GitCommitHorizontal size={14} className="text-sky-600 dark:text-sky-400" />
                  Recent Changes on GitHub (main)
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
