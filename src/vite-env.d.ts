/// <reference types="vite/client" />

export interface DesktopUpdateAsset {
  name: string;
  url: string;
  size: number;
  kind: "setup" | "portable" | "checksums" | "other";
}

export interface DesktopCommitSummary {
  sha: string;
  shortSha: string;
  message: string;
  date: string;
  author: string;
  url: string;
}

export interface DesktopReleaseCheckResult {
  ok: boolean;
  error?: string;
  checkedAt: string;
  currentVersion: string;
  currentCommit: string;
  hasRelease: boolean;
  release?: {
    tag: string;
    version: string;
    name: string;
    url: string;
    publishedAt: string;
    body: string;
    prerelease: boolean;
    buildCommit?: string;
    assets: DesktopUpdateAsset[];
  };
  mainHeadCommit?: DesktopCommitSummary;
  recentCommits: DesktopCommitSummary[];
}

export interface DesktopUpdateProgress {
  phase: "downloading" | "verifying" | "ready" | "cancelled" | "error";
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  fileName?: string;
  filePath?: string;
  sha256?: string;
  expectedVersion?: string;
  targetCommit?: string;
  checksumStatus?: "verified" | "missing" | "mismatch";
  error?: string;
}

export interface DesktopReadyUpdateState {
  hasReadyUpdate: boolean;
  filePath?: string;
  fileName?: string;
  version?: string;
  targetCommit?: string;
  checksumStatus?: "verified" | "missing" | "mismatch";
  installOnClose: boolean;
  mode: "setup" | "portable";
}

export interface DesktopPostUpdateStatus {
  status: "success" | "rolled_back";
  mode: "setup" | "portable";
  version?: string;
  actualVersion?: string;
  actualCommit?: string;
  verified?: boolean;
  error?: string;
  cleanedUp?: boolean;
}

interface CncDesktopBridge {
  isDesktop: boolean;
  platform: string;
  version: string;
  isPortable?: boolean;
  buildCommit?: string;
  checkForUpdates?: (opts?: { force?: boolean }) => Promise<DesktopReleaseCheckResult>;
  downloadUpdate?: (payload: {
    assetUrl: string;
    fileName: string;
    checksumsUrl?: string;
    version?: string;
    targetCommit?: string;
  }) => Promise<DesktopUpdateProgress>;
  cancelUpdateDownload?: () => Promise<{ ok: boolean }>;
  installUpdate?: (payload: {
    filePath: string;
    mode: "setup" | "portable";
    version?: string;
    targetCommit?: string;
    relaunch?: boolean;
    confirmed?: boolean;
  }) => Promise<{ ok: boolean; cancelled?: boolean; elevated?: boolean; mode?: "setup" | "portable"; targetPath?: string; error?: string }>;
  setInstallOnClose?: (payload: {
    enabled: boolean;
    filePath?: string;
    version?: string;
    targetCommit?: string;
  }) => Promise<{ ok: boolean; enabled: boolean; needsElevation?: boolean; error?: string }>;
  getReadyUpdateState?: () => Promise<DesktopReadyUpdateState>;
  openExternalSafe?: (url: string) => Promise<{ ok: boolean; error?: string }>;
  showItemInFolder?: (filePath: string) => Promise<{ ok: boolean }>;
  consumePostUpdateStatus?: () => Promise<DesktopPostUpdateStatus | null>;
  onUpdateProgress?: (cb: (progress: DesktopUpdateProgress) => void) => () => void;
  onUpdateReadyChanged?: (cb: (state: DesktopReadyUpdateState) => void) => () => void;
  onPostUpdateStatus?: (cb: (status: DesktopPostUpdateStatus) => void) => () => void;
  onOpenUpdatesRequested?: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    cncDesktop?: CncDesktopBridge;
  }
}

export {};
