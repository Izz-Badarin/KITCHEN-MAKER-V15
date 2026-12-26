import { useSyncExternalStore } from "react";
import {
  PREPARING_UPDATE_MAX_POLL_MS,
  PREPARING_UPDATE_POLL_MS,
  buildPendingUpdateFromCheck,
  checkGitHubUpdates,
  clearDismissedGitHubUpdate,
  evaluateUpdateStatus,
  getInstalledVersionInfo,
  getPendingUpdateKey,
  loadDismissedGitHubUpdateKey,
  loadLastUpdateCheck,
  openGitHubUrlSafe,
  pickPreferredExeAsset,
  saveLastUpdateCheck,
  savePendingGitHubUpdate,
  type UpdateCheckStatus,
} from "./appUpdates";
import { emitToast } from "./toast";
import type { DesktopReleaseCheckResult, DesktopUpdateProgress } from "../vite-env";

export interface UpdateControllerSnapshot {
  checkStatus: UpdateCheckStatus;
  result: DesktopReleaseCheckResult | null;
  lastChecked: string | null;
  downloadState: DesktopUpdateProgress | null;
  isBusy: boolean;
  isDownloading: boolean;
  isLaunching: boolean;
  isPolling: boolean;
  phaseLabel: string;
}

const listeners = new Set<() => void>();
let progressUnsub: (() => void) | null = null;
let pollTimer: number | null = null;
let pollStartedAt = 0;

let snapshot: UpdateControllerSnapshot = {
  checkStatus: "idle",
  result: null,
  lastChecked: typeof window !== "undefined" ? loadLastUpdateCheck() : null,
  downloadState: null,
  isBusy: false,
  isDownloading: false,
  isLaunching: false,
  isPolling: false,
  phaseLabel: "",
};

function notify() {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<UpdateControllerSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  notify();
}

function formatPhaseLabel(progress: DesktopUpdateProgress | null): string {
  if (!progress) return "";
  if (progress.phase === "downloading") {
    return progress.percent > 0 ? `Downloading update (${progress.percent}%)...` : "Downloading update...";
  }
  if (progress.phase === "verifying") return "Verifying SHA-256...";
  if (progress.phase === "ready") return "Replacing app & restarting...";
  if (progress.phase === "cancelled") return "Update cancelled.";
  if (progress.phase === "error") return progress.error || "Update failed.";
  return "";
}

function ensureProgressSubscription() {
  if (progressUnsub || typeof window === "undefined") return;
  const bridge = window.cncDesktop;
  if (!bridge?.onUpdateProgress) return;
  progressUnsub = bridge.onUpdateProgress((progress) => {
    const downloading = progress.phase === "downloading" || progress.phase === "verifying";
    setState({
      downloadState: progress,
      isDownloading: downloading,
      phaseLabel: formatPhaseLabel(progress),
      ...(progress.phase === "cancelled" || progress.phase === "error"
        ? { isBusy: false, isLaunching: false }
        : {}),
    });
  });
}

export function stopPreparingPoll() {
  if (pollTimer !== null && typeof window !== "undefined") {
    window.clearInterval(pollTimer);
  }
  pollTimer = null;
  pollStartedAt = 0;
  if (snapshot.isPolling) {
    setState({ isPolling: false });
  }
}

function startPreparingPoll() {
  if (typeof window === "undefined") return;
  if (pollTimer !== null) return;
  pollStartedAt = Date.now();
  setState({ isPolling: true });
  pollTimer = window.setInterval(() => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    if (snapshot.isBusy) return;
    if (Date.now() - pollStartedAt >= PREPARING_UPDATE_MAX_POLL_MS) {
      stopPreparingPoll();
      return;
    }
    void checkForAppUpdates({ silent: true });
  }, PREPARING_UPDATE_POLL_MS);
}

export async function checkForAppUpdates(opts?: {
  silent?: boolean;
  clearDismissed?: boolean;
}): Promise<DesktopReleaseCheckResult | null> {
  ensureProgressSubscription();
  const silent = Boolean(opts?.silent);
  if (!silent) {
    setState({ checkStatus: "checking" });
  }
  try {
    const res = await checkGitHubUpdates();
    if (res.checkedAt) saveLastUpdateCheck(res.checkedAt);
    const nextStatus = evaluateUpdateStatus(res);
    setState({
      result: res,
      lastChecked: res.checkedAt || snapshot.lastChecked,
      checkStatus: silent && !res.ok ? snapshot.checkStatus : nextStatus,
    });

    if (!res.ok) {
      if (!silent) {
        emitToast(res.error || "Could not check GitHub for updates.", "err");
      }
      return res;
    }

    const pending = buildPendingUpdateFromCheck(res);
    if (nextStatus === "update_available" && pending) {
      stopPreparingPoll();
      if (opts?.clearDismissed) clearDismissedGitHubUpdate();
      const dismissed = !opts?.clearDismissed ? loadDismissedGitHubUpdateKey() : null;
      if (!dismissed || dismissed !== getPendingUpdateKey(pending)) {
        savePendingGitHubUpdate(pending);
      }
      if (!silent) {
        emitToast(`Update ready: ${pending.tag}`, "ok");
      }
    } else if (nextStatus === "changes_on_main" && pending) {
      if (opts?.clearDismissed) clearDismissedGitHubUpdate();
      const dismissed = !opts?.clearDismissed ? loadDismissedGitHubUpdateKey() : null;
      if (!dismissed || dismissed !== getPendingUpdateKey(pending)) {
        savePendingGitHubUpdate(pending);
        startPreparingPoll();
      } else {
        stopPreparingPoll();
      }
      if (!silent) {
        emitToast("Preparing the newest update automatically — it will be ready in a few minutes.", "ok");
      }
    } else if (nextStatus === "up_to_date") {
      stopPreparingPoll();
      clearDismissedGitHubUpdate();
      savePendingGitHubUpdate(null);
      if (!silent) {
        emitToast("You are already on the latest version.", "ok");
      }
    }
    return res;
  } catch (err) {
    const installed = getInstalledVersionInfo();
    const fallback: DesktopReleaseCheckResult = {
      ok: false,
      error: err instanceof Error ? err.message : "Could not check GitHub for updates.",
      checkedAt: new Date().toISOString(),
      currentVersion: installed.version,
      currentCommit: installed.buildCommit,
      hasRelease: false,
      recentCommits: [],
    };
    if (!silent) {
      setState({ checkStatus: "error", result: fallback });
    }
    return fallback;
  }
}

export async function runOneClickUpdate(): Promise<void> {
  ensureProgressSubscription();
  if (snapshot.isBusy) return;
  const installed = getInstalledVersionInfo();
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;

  setState({ isBusy: true, phaseLabel: "Checking latest release..." });
  let res = snapshot.result;
  if (!res?.ok || !res.release?.assets?.length) {
    res = await checkForAppUpdates({ silent: true, clearDismissed: true });
  }

  const release = res?.release;
  const preferredAsset = release?.assets?.length
    ? pickPreferredExeAsset(release.assets, installed.isPortable)
    : undefined;
  const checksumsAsset = release?.assets?.find((a) => a.kind === "checksums");

  if (!preferredAsset) {
    const status = res ? evaluateUpdateStatus(res) : "error";
    setState({ isBusy: false, isDownloading: false, isLaunching: false, phaseLabel: "" });
    if (status === "changes_on_main") {
      startPreparingPoll();
      emitToast("The update is still being prepared — it will switch to Update App automatically when ready.", "warn");
    } else {
      emitToast(res?.error || "No downloadable update package is ready yet.", "err");
    }
    return;
  }

  if (!bridge?.isDesktop || typeof bridge.downloadUpdate !== "function" || typeof bridge.installUpdate !== "function") {
    setState({ isBusy: false, phaseLabel: "" });
    openGitHubUrlSafe(preferredAsset.url);
    return;
  }

  // Step 1: Download strictly to OS temp & verify SHA-256 checksum
  setState({
    isDownloading: true,
    isLaunching: false,
    phaseLabel: "Downloading update...",
    downloadState: {
      phase: "downloading",
      receivedBytes: 0,
      totalBytes: preferredAsset.size || 0,
      percent: 0,
      fileName: preferredAsset.name,
    },
  });

  try {
    const downloaded = await bridge.downloadUpdate({
      assetUrl: preferredAsset.url,
      fileName: preferredAsset.name,
      checksumsUrl: checksumsAsset?.url,
      version: release?.version,
    });

    if (downloaded.phase === "cancelled") {
      setState({
        downloadState: downloaded,
        isBusy: false,
        isDownloading: false,
        isLaunching: false,
        phaseLabel: "Update cancelled.",
      });
      return;
    }

    if (downloaded.phase !== "ready" || !downloaded.filePath) {
      setState({
        downloadState: downloaded,
        isBusy: false,
        isDownloading: false,
        isLaunching: false,
        phaseLabel: downloaded.error || "Update download failed.",
      });
      emitToast(downloaded.error || "Update download failed.", "err");
      return;
    }

    // Step 2: Immediately replace in place & relaunch (zero second click!)
    setState({
      downloadState: downloaded,
      isDownloading: false,
      isLaunching: true,
      phaseLabel: "Replacing app & restarting...",
    });

    const mode = installed.isPortable ? "portable" : "setup";
    const installRes = await bridge.installUpdate({
      filePath: downloaded.filePath,
      mode,
      version: release?.version,
    });

    if (!installRes.ok) {
      setState({
        isBusy: false,
        isLaunching: false,
        phaseLabel: installRes.error || "Could not start in-place update.",
      });
      emitToast(installRes.error || "Could not start in-place update.", "err");
      return;
    }

    stopPreparingPoll();
    emitToast("Updating in place — the app will restart automatically.", "ok");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed.";
    setState({
      isBusy: false,
      isDownloading: false,
      isLaunching: false,
      phaseLabel: msg,
      downloadState: {
        phase: "error",
        receivedBytes: 0,
        totalBytes: 0,
        percent: 0,
        error: msg,
      },
    });
    emitToast(msg, "err");
  }
}

export async function cancelActiveUpdate(): Promise<void> {
  await window.cncDesktop?.cancelUpdateDownload?.();
  setState({
    isBusy: false,
    isDownloading: false,
    isLaunching: false,
    phaseLabel: "Update cancelled.",
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): UpdateControllerSnapshot {
  return snapshot;
}

export function useUpdateController(): UpdateControllerSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
