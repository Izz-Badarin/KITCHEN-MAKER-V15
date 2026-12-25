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
  checksumStatus?: "verified" | "missing" | "mismatch";
  error?: string;
}

interface CncDesktopBridge {
  isDesktop: boolean;
  platform: string;
  version: string;
  isPortable?: boolean;
  buildCommit?: string;
  checkForUpdates?: () => Promise<DesktopReleaseCheckResult>;
  downloadUpdate?: (payload: {
    assetUrl: string;
    fileName: string;
    checksumsUrl?: string;
  }) => Promise<DesktopUpdateProgress>;
  cancelUpdateDownload?: () => Promise<{ ok: boolean }>;
  installUpdate?: (payload: {
    filePath: string;
    mode: "setup" | "portable";
  }) => Promise<{ ok: boolean; error?: string }>;
  openExternalSafe?: (url: string) => Promise<{ ok: boolean; error?: string }>;
  showItemInFolder?: (filePath: string) => Promise<{ ok: boolean }>;
  onUpdateProgress?: (cb: (progress: DesktopUpdateProgress) => void) => () => void;
  onOpenUpdatesRequested?: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    cncDesktop?: CncDesktopBridge;
  }
}

export {};
