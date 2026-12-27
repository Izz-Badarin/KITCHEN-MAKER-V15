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
import type { DesktopReadyUpdateState, DesktopReleaseCheckResult, DesktopUpdateProgress } from "../vite-env";

export interface UpdateControllerSnapshot {
  checkStatus: UpdateCheckStatus;
  result: DesktopReleaseCheckResult | null;
  lastChecked: string | null;
  downloadState: DesktopUpdateProgress | null;
  readyUpdate: DesktopReadyUpdateState | null;
  confirmOpen: boolean;
  isBusy: boolean;
  isDownloading: boolean;
  isLaunching: boolean;
  isPolling: boolean;
  installOnClose: boolean;
  phaseLabel: string;
}

const listeners = new Set<() => void>();
let progressUnsub: (() => void) | null = null;
let readyUnsub: (() => void) | null = null;
let readyInitialized = false;
let pollTimer: number | null = null;
let pollStartedAt = 0;

let snapshot: UpdateControllerSnapshot = {
  checkStatus: "idle",
  result: null,
  lastChecked: typeof window !== "undefined" ? loadLastUpdateCheck() : null,
  downloadState: null,
  readyUpdate: null,
  confirmOpen: false,
  isBusy: false,
  isDownloading: false,
  isLaunching: false,
  isPolling: false,
  installOnClose: false,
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
  if (progress.phase === "ready") return "Update downloaded — waiting for your confirmation.";
  if (progress.phase === "cancelled") return "Update cancelled.";
  if (progress.phase === "error") return progress.error || "Update failed.";
  return "";
}

function applyReadyState(ready: DesktopReadyUpdateState | null) {
  if (!ready || !ready.hasReadyUpdate) {
    setState({ readyUpdate: ready, installOnClose: false });
    return;
  }
  setState({
    readyUpdate: ready,
    installOnClose: Boolean(ready.installOnClose),
    downloadState:
      snapshot.downloadState?.phase === "ready"
        ? snapshot.downloadState
        : {
            phase: "ready",
            receivedBytes: 0,
            totalBytes: 0,
            percent: 100,
            fileName: ready.fileName,
            filePath: ready.filePath,
            expectedVersion: ready.version,
            targetCommit: ready.targetCommit,
            checksumStatus: ready.checksumStatus,
          },
    phaseLabel: ready.installOnClose
      ? `Update v${ready.version || ""} queued — will install when you close the app.`
      : "Update downloaded — waiting for your confirmation.",
  });
}

function ensureBridgeSubscriptions() {
  if (typeof window === "undefined") return;
  const bridge = window.cncDesktop;
  if (!bridge) return;
  if (!progressUnsub && bridge.onUpdateProgress) {
    progressUnsub = bridge.onUpdateProgress((progress) => {
      const downloading = progress.phase === "downloading" || progress.phase === "verifying";
      setState({
        downloadState: progress,
        isDownloading: downloading,
        phaseLabel: formatPhaseLabel(progress),
        ...(progress.phase === "cancelled" || progress.phase === "error"
          ? { isBusy: false, isLaunching: false, confirmOpen: false }
          : {}),
      });
    });
  }
  if (!readyUnsub && bridge.onUpdateReadyChanged) {
    readyUnsub = bridge.onUpdateReadyChanged((ready) => {
      applyReadyState(ready);
    });
  }
  if (!readyInitialized && bridge.getReadyUpdateState) {
    readyInitialized = true;
    void bridge
      .getReadyUpdateState()
      .then((ready) => {
        applyReadyState(ready);
      })
      .catch(() => {
        // ignore in restricted environments
      });
  }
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
    if (snapshot.isBusy || snapshot.downloadState?.phase === "ready") return;
    if (Date.now() - pollStartedAt >= PREPARING_UPDATE_MAX_POLL_MS) {
      stopPreparingPoll();
      return;
    }
    void checkForAppUpdates({ silent: true });
  }, PREPARING_UPDATE_POLL_MS);
}

let inFlightCheckPromise: Promise<DesktopReleaseCheckResult | null> | null = null;

export async function checkForAppUpdates(opts?: {
  silent?: boolean;
  clearDismissed?: boolean;
}): Promise<DesktopReleaseCheckResult | null> {
  ensureBridgeSubscriptions();
  const silent = Boolean(opts?.silent);
  if (!silent && snapshot.checkStatus !== "checking") {
    setState({ checkStatus: "checking" });
  }
  if (inFlightCheckPromise) {
    return inFlightCheckPromise;
  }

  inFlightCheckPromise = (async () => {
    try {
      const res = await checkGitHubUpdates({ force: Boolean(opts?.clearDismissed) });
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
    } finally {
      inFlightCheckPromise = null;
    }
  })();

  return inFlightCheckPromise;
}

export function openUpdateConfirmPrompt(): void {
  if (snapshot.downloadState?.phase === "ready" || snapshot.readyUpdate?.hasReadyUpdate) {
    setState({ confirmOpen: true });
  }
}

export function dismissUpdateConfirmPrompt(): void {
  setState({ confirmOpen: false });
}

/**
 * Downloads and verifies the newest update package into OS temp WITHOUT closing the app.
 * Once verified, opens the explicit confirmation prompt so the user chooses:
 *  - Restart & Update Now
 *  - Update When I Close
 *  - Later
 */
export async function runOneClickUpdate(): Promise<void> {
  ensureBridgeSubscriptions();
  if (snapshot.isBusy) return;

  // If already downloaded and verified, just open the confirmation prompt.
  if (snapshot.downloadState?.phase === "ready" && snapshot.downloadState.filePath) {
    setState({ confirmOpen: true });
    return;
  }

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
      emitToast("The update is still being prepared — check again in a few minutes.", "warn");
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

  // Download strictly to OS temp & verify SHA-256 checksum. Never close the app here!
  setState({
    isDownloading: true,
    isLaunching: false,
    confirmOpen: false,
    installOnClose: false,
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
      targetCommit: release?.buildCommit,
    });

    if (downloaded.phase === "cancelled") {
      setState({
        downloadState: downloaded,
        isBusy: false,
        isDownloading: false,
        isLaunching: false,
        confirmOpen: false,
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
        confirmOpen: false,
        phaseLabel: downloaded.error || "Update download failed.",
      });
      emitToast(downloaded.error || "Update download failed.", "err");
      return;
    }

    // Stop here and ask the user explicitly before ever closing the app!
    stopPreparingPoll();
    setState({
      downloadState: downloaded,
      readyUpdate: {
        hasReadyUpdate: true,
        filePath: downloaded.filePath,
        fileName: downloaded.fileName,
        version: downloaded.expectedVersion || release?.version,
        targetCommit: downloaded.targetCommit || release?.buildCommit,
        checksumStatus: downloaded.checksumStatus,
        installOnClose: false,
        mode: installed.isPortable ? "portable" : "setup",
      },
      isBusy: false,
      isDownloading: false,
      isLaunching: false,
      installOnClose: false,
      confirmOpen: true,
      phaseLabel: "Update downloaded — waiting for your confirmation.",
    });
    emitToast(
      `Update v${downloaded.expectedVersion || release?.version || ""} downloaded & verified. Choose when to install.`,
      "ok",
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed.";
    setState({
      isBusy: false,
      isDownloading: false,
      isLaunching: false,
      confirmOpen: false,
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

/**
 * Called ONLY when the user explicitly accepts and clicks "Restart & Update Now".
 */
export async function acceptAndRestartUpdate(): Promise<void> {
  ensureBridgeSubscriptions();
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;
  const installed = getInstalledVersionInfo();
  const filePath = snapshot.downloadState?.filePath || snapshot.readyUpdate?.filePath;
  const version =
    snapshot.downloadState?.expectedVersion ||
    snapshot.readyUpdate?.version ||
    snapshot.result?.release?.version;
  const targetCommit =
    snapshot.downloadState?.targetCommit ||
    snapshot.readyUpdate?.targetCommit ||
    snapshot.result?.release?.buildCommit;

  if (!bridge?.isDesktop || typeof bridge.installUpdate !== "function") {
    emitToast("Restart & Update is only available in the Windows desktop app.", "warn");
    return;
  }
  if (!filePath) {
    emitToast("Download the update first before restarting.", "warn");
    return;
  }

  setState({
    isBusy: true,
    isLaunching: true,
    confirmOpen: false,
    phaseLabel: "Replacing app with new version & restarting...",
  });

  try {
    const mode = installed.isPortable ? "portable" : "setup";
    const installRes = await bridge.installUpdate({
      filePath,
      mode,
      version,
      targetCommit,
      relaunch: true,
      confirmed: true,
    });
    if (!installRes.ok) {
      const msg = installRes.error || "Could not start in-place update.";
      setState({
        isBusy: false,
        isLaunching: false,
        phaseLabel: installRes.cancelled ? "Update cancelled — app kept open." : msg,
      });
      emitToast(msg, installRes.cancelled ? "warn" : "err");
      return;
    }
    stopPreparingPoll();
    emitToast("Updating in place — the app will restart with the new version.", "ok");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not start update.";
    setState({ isBusy: false, isLaunching: false, phaseLabel: msg });
    emitToast(msg, "err");
  }
}

/**
 * Arms or disarms installing the verified update automatically when the user closes the app
 * (without reopening it).
 */
export async function scheduleUpdateOnClose(enabled = true): Promise<boolean> {
  ensureBridgeSubscriptions();
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;
  const filePath = snapshot.downloadState?.filePath || snapshot.readyUpdate?.filePath;
  const version =
    snapshot.downloadState?.expectedVersion ||
    snapshot.readyUpdate?.version ||
    snapshot.result?.release?.version;
  const targetCommit =
    snapshot.downloadState?.targetCommit ||
    snapshot.readyUpdate?.targetCommit ||
    snapshot.result?.release?.buildCommit;

  if (!bridge?.isDesktop || typeof bridge.setInstallOnClose !== "function") {
    emitToast("Update on Close is only available in the Windows desktop app.", "warn");
    return false;
  }
  if (enabled && !filePath) {
    emitToast("Download the update first before queueing it for close.", "warn");
    return false;
  }

  try {
    const res = await bridge.setInstallOnClose({
      enabled,
      filePath,
      version,
      targetCommit,
    });
    if (!res.ok) {
      emitToast(res.error || "Could not queue update on close.", "err");
      return false;
    }
    setState({
      installOnClose: res.enabled,
      confirmOpen: false,
      phaseLabel: res.enabled
        ? `Update v${version || ""} queued — will install when you close the app.`
        : "Update downloaded — waiting for your confirmation.",
    });
    emitToast(
      res.enabled
        ? `Update v${version || ""} will install automatically when you close the app.`
        : "Cancelled update on close — update remains downloaded.",
      "ok",
    );
    return true;
  } catch (err) {
    emitToast(err instanceof Error ? err.message : "Could not update close preference.", "err");
    return false;
  }
}

export async function cancelActiveUpdate(): Promise<void> {
  await window.cncDesktop?.cancelUpdateDownload?.();
  setState({
    isBusy: false,
    isDownloading: false,
    isLaunching: false,
    confirmOpen: false,
    phaseLabel: "Update cancelled.",
  });
}

function subscribe(listener: () => void) {
  ensureBridgeSubscriptions();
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
