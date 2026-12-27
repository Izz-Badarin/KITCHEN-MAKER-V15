import {
  APP_BUILD_COMMIT,
  APP_VERSION,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_SLUG,
  GITHUB_REPO_URL,
  OFFLINE_CACHE_VERSION,
} from "./appVersion";
import type { DesktopCommitSummary, DesktopReleaseCheckResult, DesktopUpdateAsset } from "../vite-env";

export type UpdateCheckStatus =
  | "idle"
  | "checking"
  | "up_to_date"
  | "changes_on_main"
  | "update_available"
  | "error";

export type AuditSeverity = "blocker" | "recommended" | "planned";
export type AuditCategory =
  | "Build & Release"
  | "Geometry & Quality"
  | "Desktop & Security"
  | "Docs & Polish";

export interface UpgradeAuditItem {
  id: string;
  title: string;
  category: AuditCategory;
  severity: AuditSeverity;
  status: "open" | "fixed";
  summary: string;
  recommendation: string;
}

export const LAST_UPDATE_CHECK_KEY = "cnc-last-github-update-check";

export const UPGRADE_AUDIT_ITEMS: UpgradeAuditItem[] = [
  {
    id: "geom-kitchen-slide-y",
    title: "2 failing kitchen drawer slide-hole Y assertions",
    category: "Geometry & Quality",
    severity: "blocker",
    status: "fixed",
    summary:
      "The geometry smoke test still hardcoded the old 55mm rear offset ([58.5, 198.5, 458.5] and [75, 215, 475]), while the app, 3D scene, and saved fixtures all use kitchenHoleLastOffset = 45mm.",
    recommendation:
      "Updated the 2 stale assertions in tests/geometry.smoke.test.ts to match the 45mm default ([58.5, 198.5, 448.5] and [75, 215, 465]) without changing any CNC drill output.",
  },
  {
    id: "ci-lockfile-cache",
    title: "GitHub Actions npm cache without package-lock.json",
    category: "Build & Release",
    severity: "blocker",
    status: "fixed",
    summary:
      "The original Windows EXE workflow enabled setup-node npm caching even though no package-lock.json is committed, which aborted cloud builds before installing packages.",
    recommendation:
      "Fixed in workflow by removing the broken lockfile cache flag and adding optional SHA-256 + GitHub Release publishing. Committing package-lock.json is recommended for faster reproducible builds.",
  },
  {
    id: "ci-release-publishing",
    title: "Setup & Portable EXE publishing on manual runs and tags",
    category: "Build & Release",
    severity: "recommended",
    status: "fixed",
    summary:
      "Previously, EXE downloads were only attached to GitHub Releases on v* tags; manual runs and main branch pushes produced temporary expiring artifacts only.",
    recommendation:
      "Workflow now generates SHA256SUMS.txt, stamps the commit SHA, writes structured Upgrade Audit release notes, and attaches both Setup and Portable EXEs directly to GitHub Releases.",
  },
  {
    id: "version-sync-script",
    title: "Version bump script sync with in-app version badge",
    category: "Build & Release",
    severity: "recommended",
    status: "fixed",
    summary:
      "scripts/bump-version.mjs previously updated package.json and public/sw.js without updating src/lib/appVersion.ts.",
    recommendation:
      "Updated bump-version.mjs to synchronize package.json, public/sw.js, and src/lib/appVersion.ts in lockstep, and updated build-windows-exe.bat to stamp the Git commit SHA.",
  },
  {
    id: "tests-42-suites-wired",
    title: "3 failing assertions & 3 skipped regression test suites",
    category: "Geometry & Quality",
    severity: "blocker",
    status: "fixed",
    summary:
      "test:hardware, test:cutouts, and test:criticalUpgrade had stale assertions after intentional geometry/toolpath/report upgrades, and test:assembly, test:criticalUpgrade, and test:assemblyQa were missing from npm test.",
    recommendation:
      "Updated stale assertions (adding Ø26mm multi-ring and side-cover overhang coverage), aligned UI placeholders to 45mm, and wired all 42 test suites into npm test.",
  },
  {
    id: "exe-icon-metadata-hygiene",
    title: "Packaged EXE runtime icons, metadata editing & artifact names",
    category: "Build & Release",
    severity: "blocker",
    status: "fixed",
    summary:
      "electron-builder.yml omitted build icons from runtime files, copied 1.7 MB of unused reference dumps, skipped EXE icon/metadata editing via signAndEditExecutable: false, and put spaces in installer filenames.",
    recommendation:
      "Bundled runtime icons, excluded dist/assets/aistudio/**/*, switched to signExecutable: false to keep icon/version metadata applied, and used hyphenated Setup/Portable filenames.",
  },
  {
    id: "electron-45-recovery-hardening",
    title: "Electron 45 console logging, Retry Load recovery & link allowlist",
    category: "Desktop & Security",
    severity: "recommended",
    status: "fixed",
    summary:
      "electron/main.cjs used the deprecated positional console-message listener, reloaded the error data URL on Reload, reacted to sub-frame/aborted load failures, lacked off-screen bounds clamping, and allowed arbitrary window.open hosts.",
    recommendation:
      "Upgraded console logging to event details, added cnc-retry://reload workspace recovery, scoped did-fail-load to main-frame non-aborted errors, clamped window position to active displays, and enforced the GitHub host allowlist.",
  },
  {
    id: "in-place-windows-updater",
    title: "True in-place Windows self-updater (no duplicate EXEs)",
    category: "Desktop & Security",
    severity: "recommended",
    status: "fixed",
    summary:
      "Portable updates previously saved a second EXE to Downloads without replacing the running copy, and Setup updates launched interactively without rollback backup or temp cleanup.",
    recommendation:
      "Both Portable and Setup now download strictly to OS temp, check target folder writability before exiting, replace/upgrade silently via an env-var-driven PowerShell helper with rollback backup, clean up backups and temp files after verified startup, and display a confirmation or rollback toast.",
  },
  {
    id: "one-click-update-detection",
    title: "One-click Update App button & commit-SHA release detection",
    category: "Desktop & Security",
    severity: "recommended",
    status: "fixed",
    summary:
      "Locally bumped versions (e.g. v12.0.1 Build: local) hid newer v12.0.0-build.N releases, prereleases were skipped by /releases/latest, and the banner told users to Build EXE instead of updating in one click.",
    recommendation:
      "Now scans recent releases including prereleases, matches embedded Build Commit SHAs, polls every 60s while Preparing until ready, and chains download → SHA-256 verify → in-place replace → relaunch from one Update App button.",
  },
  {
    id: "cut-bit-move-clearance",
    title: "Cut-bit + 0.01 mm clearance guard on manual part moves",
    category: "Geometry & Quality",
    severity: "recommended",
    status: "fixed",
    summary:
      "Manual moves, snapping, and Pull-Inside rounded coordinates to 0.1 mm (turning 4.01 mm into 4.00 mm), and the placement audit allowed 0.15 mm slack below required clearance.",
    recommendation:
      "Enforces at least bitDiameter + 0.01 mm with 0.01 mm outward rounding across CNC Output and Sheet Simulation drags, nudges, coordinate edits, rotations, snaps, and Pull-Inside actions, with a strict 0.001 mm audit epsilon.",
  },
  {
    id: "exe-code-signing",
    title: "Unsigned Windows executables trigger SmartScreen prompts",
    category: "Desktop & Security",
    severity: "recommended",
    status: "open",
    summary:
      "electron-builder.yml sets signExecutable: false (keeping custom icon/version metadata applied), so Windows Defender SmartScreen may warn users downloading new EXEs.",
    recommendation:
      "Add an EV/OV Windows code-signing certificate via GitHub Actions secrets when distributing broadly outside your own shop PCs.",
  },
  {
    id: "desktop-sandbox-hardening",
    title: "Electron renderer sandbox is enabled",
    category: "Desktop & Security",
    severity: "recommended",
    status: "fixed",
    summary:
      "electron/preload.cjs uses only contextBridge and ipcRenderer with no direct Node APIs, so sandbox mode can be enforced safely.",
    recommendation:
      "Enabled sandbox: true alongside contextIsolation: true and nodeIntegration: false in electron/main.cjs.",
  },
  {
    id: "offline-docs-manifest-drift",
    title: "Outdated offline docs & dark-only PWA manifest colors",
    category: "Docs & Polish",
    severity: "recommended",
    status: "fixed",
    summary:
      "README-OFFLINE.md referenced legacy v14 storage keys and v2 SW notes, and manifest.webmanifest / index.html used mismatched colors.",
    recommendation:
      "Refreshed README-OFFLINE.md to document current caching, storage, and EXE updates, and aligned manifest/theme colors with the warm studio light default (#f1ede6 / #a85b14).",
  },
  {
    id: "package-lock-reproducibility",
    title: "No package-lock.json committed for locked installs",
    category: "Build & Release",
    severity: "recommended",
    status: "open",
    summary:
      "Without a committed package-lock.json, Windows CI uses npm install instead of deterministic npm ci, so dependency versions can drift between builds.",
    recommendation:
      "Run npm install locally once, verify the build and tests, and commit package-lock.json so CI can switch to npm ci with cache enabled.",
  },
  {
    id: "signed-auto-updates",
    title: "Optional silent background auto-updater & macOS/Linux builds",
    category: "Desktop & Security",
    severity: "planned",
    status: "open",
    summary:
      "Current updates check silently when online (15-min cooldown) and install in place on click with SHA-256 verification and rollback backup for both Setup and Portable — ideal for plane-mode workshops and unsigned builds.",
    recommendation:
      "If you add code signing later, consider optional electron-updater background checks and cross-platform builds (macOS/Linux).",
  },
];

export function normalizeVersion(raw: string): string {
  return String(raw || "").trim().replace(/^v/i, "");
}

/**
 * Returns >0 if a > b, <0 if a < b, 0 if equal.
 */
export function compareSemver(aRaw: string, bRaw: string): number {
  const parse = (v: string) => {
    const clean = normalizeVersion(v).split("-")[0];
    const parts = clean.split(".").map((n) => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) ? parsed : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };
  const a = parse(aRaw);
  const b = parse(bRaw);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

export function classifyReleaseAsset(name: string): DesktopUpdateAsset["kind"] {
  const lower = name.toLowerCase();
  if (lower.includes("sha256") || lower.endsWith(".sha256")) return "checksums";
  if (lower.endsWith(".exe") && lower.includes("portable")) return "portable";
  if (lower.endsWith(".exe") && (lower.includes("setup") || lower.includes("installer"))) return "setup";
  if (lower.endsWith(".exe")) return "setup";
  return "other";
}

export function pickPreferredExeAsset(
  assets: DesktopUpdateAsset[],
  isPortable: boolean,
): DesktopUpdateAsset | undefined {
  if (isPortable) {
    return assets.find((a) => a.kind === "portable") ?? assets.find((a) => a.kind === "setup");
  }
  return assets.find((a) => a.kind === "setup") ?? assets.find((a) => a.kind === "portable");
}

export function getInstalledVersionInfo(): {
  version: string;
  buildCommit: string;
  isDesktop: boolean;
  isPortable: boolean;
  platform: string;
} {
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;
  return {
    version: bridge?.version || APP_VERSION,
    buildCommit: bridge?.buildCommit || APP_BUILD_COMMIT,
    isDesktop: Boolean(bridge?.isDesktop),
    isPortable: Boolean(bridge?.isPortable),
    platform: bridge?.platform || "web",
  };
}

export function extractBuildCommitFromReleaseBody(body?: string, targetCommitish?: string): string {
  const text = String(body || "");
  const match = text.match(/\*\*Build Commit\*\*:\s*`([a-f0-9]{7,40})`/i);
  if (match) return match[1].toLowerCase().slice(0, 12);
  const tc = String(targetCommitish || "").trim().toLowerCase();
  if (/^[a-f0-9]{7,40}$/.test(tc)) return tc.slice(0, 12);
  return "";
}

function shaMatches(a: string, b: string): boolean {
  const aa = a.trim().toLowerCase();
  const bb = b.trim().toLowerCase();
  if (!aa || !bb || aa === "local" || aa === "dev" || bb === "local" || bb === "dev") return false;
  return aa.startsWith(bb) || bb.startsWith(aa);
}

export function evaluateUpdateStatus(result: DesktopReleaseCheckResult): UpdateCheckStatus {
  if (!result.ok) return "error";
  const curSha = result.currentCommit.trim().toLowerCase();
  const isLocalBuild = !curSha || curSha === "local" || curSha === "dev";
  const headFull = result.mainHeadCommit?.sha?.trim().toLowerCase() ?? "";
  const headSha = headFull || result.mainHeadCommit?.shortSha?.trim().toLowerCase() || "";
  const commitDiffersFromHead = Boolean(headSha) && !isLocalBuild && !shaMatches(headSha, curSha);

  if (result.hasRelease && result.release) {
    const hasExeAsset = result.release.assets.some((a) => a.kind === "setup" || a.kind === "portable");
    const relSha = (result.release.buildCommit || extractBuildCommitFromReleaseBody(result.release.body)).toLowerCase();
    const cmp = compareSemver(result.release.version, result.currentVersion);
    const isBuildRelease = /-build\.\d+/i.test(result.release.tag);

    if (hasExeAsset) {
      // Exact same commit already installed: only flag changes_on_main if newer commits exist on main.
      if (relSha && !isLocalBuild && shaMatches(relSha, curSha)) {
        return commitDiffersFromHead ? "changes_on_main" : "up_to_date";
      }
      // Strictly higher semver release is always an update.
      if (cmp > 0) return "update_available";
      // Release matches latest main commit (even when local bump made currentVersion > repo version, e.g., 12.0.1 local vs 12.0.0-build.N).
      if (relSha && headSha && shaMatches(relSha, headSha)) {
        return "update_available";
      }
      // Local unstamped builds can jump directly onto any published build/equal-version release with EXEs.
      if (isLocalBuild && (isBuildRelease || cmp === 0 || Boolean(relSha))) {
        return "update_available";
      }
      // Build release whose commit differs from installed commit and is newer in recentCommits.
      if (relSha && !isLocalBuild && !shaMatches(relSha, curSha)) {
        const relIdx = result.recentCommits.findIndex((c) => shaMatches(c.sha, relSha));
        const curIdx = result.recentCommits.findIndex((c) => shaMatches(c.sha, curSha));
        if (relIdx !== -1 && (curIdx === -1 || relIdx < curIdx)) {
          return "update_available";
        }
        if (cmp === 0 && isBuildRelease) {
          return "update_available";
        }
      }
      if (cmp === 0 && isBuildRelease && commitDiffersFromHead) {
        return "update_available";
      }
    }
  }

  if (commitDiffersFromHead) {
    return "changes_on_main";
  }
  if (isLocalBuild && result.recentCommits.length > 0) {
    return "changes_on_main";
  }
  return "up_to_date";
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const PENDING_GITHUB_UPDATE_KEY = "cnc-pending-github-update";
export const DISMISSED_GITHUB_UPDATE_KEY = "cnc-dismissed-github-update";
export const GITHUB_UPDATE_EVENT = "cnc:github-update-available";
export const AUTO_UPDATE_CHECK_COOLDOWN_MS = 15 * 60 * 1000;
export const PREPARING_UPDATE_POLL_MS = 60 * 1000;
export const PREPARING_UPDATE_MAX_POLL_MS = 15 * 60 * 1000;

export type PendingGitHubUpdateKind = "release" | "main_commit";

export interface PendingGitHubUpdate {
  kind?: PendingGitHubUpdateKind;
  version: string;
  tag: string;
  url: string;
  detectedAt: string;
  commitMessage?: string;
  buildCommit?: string;
}

export function getPendingUpdateKey(update: PendingGitHubUpdate): string {
  const kind: PendingGitHubUpdateKind = update.kind === "main_commit" ? "main_commit" : "release";
  return `${kind}:${update.tag.trim().toLowerCase()}`;
}

export function loadDismissedGitHubUpdateKey(): string | null {
  try {
    return localStorage.getItem(DISMISSED_GITHUB_UPDATE_KEY);
  } catch {
    return null;
  }
}

export function clearDismissedGitHubUpdate(): void {
  try {
    localStorage.removeItem(DISMISSED_GITHUB_UPDATE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function dismissPendingGitHubUpdate(update: PendingGitHubUpdate): void {
  try {
    localStorage.setItem(DISMISSED_GITHUB_UPDATE_KEY, getPendingUpdateKey(update));
  } catch {
    // ignore storage errors
  }
  savePendingGitHubUpdate(null);
}

export function shouldRunAutoUpdateCheck(nowMs: number = Date.now()): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const last = loadLastUpdateCheck();
  if (!last) return true;
  const parsed = Date.parse(last);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed >= AUTO_UPDATE_CHECK_COOLDOWN_MS;
}

export function buildPendingUpdateFromCheck(result: DesktopReleaseCheckResult): PendingGitHubUpdate | null {
  const status = evaluateUpdateStatus(result);
  if (status === "update_available" && result.release) {
    const buildCommit =
      result.release.buildCommit || extractBuildCommitFromReleaseBody(result.release.body);
    return {
      kind: "release",
      version: result.release.version,
      tag: result.release.tag,
      url: result.release.url,
      detectedAt: result.checkedAt,
      ...(buildCommit ? { buildCommit } : {}),
    };
  }
  if (status === "changes_on_main" && result.mainHeadCommit) {
    return {
      kind: "main_commit",
      version: result.currentVersion,
      tag: result.mainHeadCommit.shortSha,
      url: result.mainHeadCommit.url || GITHUB_REPO_URL,
      detectedAt: result.checkedAt,
      commitMessage: result.mainHeadCommit.message,
    };
  }
  return null;
}

export function loadPendingGitHubUpdate(): PendingGitHubUpdate | null {
  try {
    const raw = localStorage.getItem(PENDING_GITHUB_UPDATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGitHubUpdate>;
    if (!parsed?.version || !parsed?.tag || !parsed?.url) return null;
    const installed = getInstalledVersionInfo();
    const kind: PendingGitHubUpdateKind = parsed.kind === "main_commit" ? "main_commit" : "release";
    const curSha = installed.buildCommit.trim().toLowerCase();
    const isLocalBuild = !curSha || curSha === "local" || curSha === "dev";

    if (kind === "main_commit") {
      const targetSha = String(parsed.tag).trim().toLowerCase();
      if (!isLocalBuild && shaMatches(targetSha, curSha)) {
        localStorage.removeItem(PENDING_GITHUB_UPDATE_KEY);
        return null;
      }
    } else {
      const relSha = typeof parsed.buildCommit === "string" ? parsed.buildCommit.trim().toLowerCase() : "";
      if (relSha && !isLocalBuild && shaMatches(relSha, curSha)) {
        localStorage.removeItem(PENDING_GITHUB_UPDATE_KEY);
        return null;
      }
      const cmp = compareSemver(parsed.version, installed.version);
      const isBuildTag = /-build\.\d+/i.test(parsed.tag);
      if (cmp < 0 && !isBuildTag && !(relSha && !shaMatches(relSha, curSha))) {
        localStorage.removeItem(PENDING_GITHUB_UPDATE_KEY);
        return null;
      }
    }

    const update: PendingGitHubUpdate = {
      kind,
      version: String(parsed.version),
      tag: String(parsed.tag),
      url: String(parsed.url),
      detectedAt: String(parsed.detectedAt || ""),
      ...(typeof parsed.commitMessage === "string" && parsed.commitMessage.trim()
        ? { commitMessage: parsed.commitMessage.trim() }
        : {}),
      ...(typeof parsed.buildCommit === "string" && parsed.buildCommit.trim()
        ? { buildCommit: parsed.buildCommit.trim() }
        : {}),
    };
    const dismissed = loadDismissedGitHubUpdateKey();
    if (dismissed && dismissed === getPendingUpdateKey(update)) {
      return null;
    }
    return update;
  } catch {
    return null;
  }
}

export function savePendingGitHubUpdate(update: PendingGitHubUpdate | null): void {
  try {
    if (!update) {
      localStorage.removeItem(PENDING_GITHUB_UPDATE_KEY);
    } else {
      localStorage.setItem(PENDING_GITHUB_UPDATE_KEY, JSON.stringify(update));
    }
  } catch {
    // ignore storage errors
  }
  try {
    window.dispatchEvent(new CustomEvent<PendingGitHubUpdate | null>(GITHUB_UPDATE_EVENT, { detail: update }));
  } catch {
    // ignore non-DOM environments
  }
}

export function loadLastUpdateCheck(): string | null {
  try {
    return localStorage.getItem(LAST_UPDATE_CHECK_KEY);
  } catch {
    return null;
  }
}

export function saveLastUpdateCheck(iso: string): void {
  try {
    localStorage.setItem(LAST_UPDATE_CHECK_KEY, iso);
  } catch {
    // ignore storage quota errors
  }
}

const WEB_UPDATE_CACHE_TTL_MS = 45_000;
let webUpdateCache: { checkedAtMs: number; result: DesktopReleaseCheckResult } | null = null;
let webReleasesEtag = "";
let webCachedRelease: DesktopReleaseCheckResult["release"] | undefined;
let webCommitsEtag = "";
let webCachedCommits: DesktopCommitSummary[] = [];
let webInFlightCheck: Promise<DesktopReleaseCheckResult> | null = null;

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs = 5500,
  opts?: { ifNoneMatch?: string; accept?: string; cache?: RequestCache },
): Promise<{ ok: boolean; status: number; notModified?: boolean; etag?: string; data?: unknown; error?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {};
    if (opts?.accept !== "") headers.Accept = opts?.accept ?? "application/vnd.github+json";
    if (opts?.ifNoneMatch) headers["If-None-Match"] = opts.ifNoneMatch;
    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal,
      cache: opts?.cache ?? "no-cache",
    });
    if (res.status === 304) {
      return { ok: true, status: 304, notModified: true, etag: res.headers.get("etag") || opts?.ifNoneMatch || "" };
    }
    if (!res.ok) {
      let apiMsg = "";
      try {
        const errJson = (await res.json()) as { message?: string; error?: string };
        if (typeof errJson?.message === "string") apiMsg = errJson.message;
        else if (typeof errJson?.error === "string") apiMsg = errJson.error;
      } catch {
        // ignore non-JSON body
      }
      if (res.status === 403) {
        const rem = res.headers.get("x-ratelimit-remaining");
        const resetSec = Number(res.headers.get("x-ratelimit-reset") || 0);
        const resetTime = resetSec > 0 ? new Date(resetSec * 1000).toLocaleTimeString() : "";
        if (rem === "0" || /rate limit/i.test(apiMsg)) {
          return {
            ok: false,
            status: 403,
            error: `GitHub API rate limit reached${resetTime ? ` (resets at ${resetTime})` : ""}. Wait a few minutes or open GitHub Releases directly.`,
          };
        }
        return {
          ok: false,
          status: 403,
          error: apiMsg ? `GitHub returned HTTP 403: ${apiMsg}` : `GitHub returned HTTP 403 for ${GITHUB_REPO_SLUG}.`,
        };
      }
      return { ok: false, status: res.status, error: apiMsg ? `GitHub returned HTTP ${res.status}: ${apiMsg}` : `GitHub returned HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, status: res.status, etag: res.headers.get("etag") || "", data };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Timed out connecting to GitHub."
        : "Could not reach GitHub. Check your internet connection or plane mode.";
    return { ok: false, status: 0, error: msg };
  } finally {
    window.clearTimeout(timer);
  }
}

export function mapGitHubReleaseResponse(raw: Record<string, unknown>) {
  const tag = String(raw.tag_name || "").trim();
  const rawAssets = Array.isArray(raw.assets) ? raw.assets : [];
  const assets: DesktopUpdateAsset[] = rawAssets
    .map((entry) => {
      const a = entry as Record<string, unknown>;
      const name = String(a.name || "");
      const url = String(a.browser_download_url || "");
      const size = Number(a.size || 0);
      return { name, url, size, kind: classifyReleaseAsset(name) };
    })
    .filter((a) => Boolean(a.name && a.url));

  const bodyFull = String(raw.body || "");
  const buildCommit = extractBuildCommitFromReleaseBody(bodyFull, typeof raw.target_commitish === "string" ? raw.target_commitish : undefined);
  return {
    tag: tag || `v${APP_VERSION}`,
    version: normalizeVersion(tag || APP_VERSION),
    name: String(raw.name || tag || "Latest Release"),
    url: String(raw.html_url || GITHUB_RELEASES_URL),
    publishedAt: String(raw.published_at || raw.created_at || ""),
    body: bodyFull.slice(0, 4000),
    prerelease: Boolean(raw.prerelease),
    ...(buildCommit ? { buildCommit } : {}),
    assets,
  };
}

export function mapGitHubCommitsResponse(raw: unknown): DesktopCommitSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 5).map((entry) => {
    const c = entry as Record<string, unknown>;
    const commitObj = (c.commit as Record<string, unknown> | undefined) ?? {};
    const authorObj = (commitObj.author as Record<string, unknown> | undefined) ?? {};
    const sha = String(c.sha || "");
    const messageFull = String(commitObj.message || "").trim();
    const message = messageFull.split(/\r?\n/)[0] || "(no commit message)";
    return {
      sha,
      shortSha: sha.slice(0, 7),
      message,
      date: String(authorObj.date || ""),
      author: String(authorObj.name || "Unknown"),
      url: String(c.html_url || GITHUB_REPO_URL),
    };
  });
}

/**
 * GitHub check for browser/PWA environments.
 * Uses the cached server-side proxy when available, with a fast ETag-aware direct GitHub fallback.
 */
export async function checkGitHubUpdatesWeb(opts?: { force?: boolean }): Promise<DesktopReleaseCheckResult> {
  const installed = getInstalledVersionInfo();
  const force = Boolean(opts?.force);

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      ok: false,
      error: "You are offline. Reconnect to check for updates.",
      checkedAt: new Date().toISOString(),
      currentVersion: installed.version,
      currentCommit: installed.buildCommit,
      hasRelease: false,
      recentCommits: [],
    };
  }

  if (!force && webUpdateCache && Date.now() - webUpdateCache.checkedAtMs < WEB_UPDATE_CACHE_TTL_MS) {
    return {
      ...webUpdateCache.result,
      currentVersion: installed.version,
      currentCommit: installed.buildCommit,
    };
  }

  if (webInFlightCheck) {
    return webInFlightCheck;
  }

  webInFlightCheck = (async () => {
    const checkedAt = new Date().toISOString();

    // Fast path: server-side cached proxy (ETag + shared cache + tight timeouts)
    if (typeof window !== "undefined" && (window.location.protocol === "http:" || window.location.protocol === "https:")) {
      const proxyUrl = `/api/v1/updates/check${force ? "?force=1" : ""}`;
      const proxyRes = await fetchJsonWithTimeout(proxyUrl, 6000, { accept: "application/json", cache: "no-store" });
      if (proxyRes.ok && proxyRes.data && typeof proxyRes.data === "object") {
        const d = proxyRes.data as Partial<DesktopReleaseCheckResult>;
        if (d.ok) {
          const merged: DesktopReleaseCheckResult = {
            ok: true,
            checkedAt: d.checkedAt || checkedAt,
            currentVersion: installed.version,
            currentCommit: installed.buildCommit,
            hasRelease: Boolean(d.hasRelease),
            release: d.release,
            mainHeadCommit: d.mainHeadCommit,
            recentCommits: Array.isArray(d.recentCommits) ? d.recentCommits : [],
          };
          webUpdateCache = { checkedAtMs: Date.now(), result: merged };
          return merged;
        }
      }
      // If proxy responded with a definitive GitHub error (e.g. 403 rate limit / 404 private repo), surface it immediately instead of double-hitting GitHub.
      if (!proxyRes.ok && (proxyRes.status === 403 || proxyRes.status === 429)) {
        return {
          ok: false,
          error: proxyRes.error || "GitHub API rate limit reached.",
          checkedAt,
          currentVersion: installed.version,
          currentCommit: installed.buildCommit,
          hasRelease: false,
          recentCommits: [],
        };
      }
    }

    const apiBase = `https://api.github.com/repos/${GITHUB_REPO_SLUG}`;
    const [releasesRes, commitsRes] = await Promise.all([
      fetchJsonWithTimeout(`${apiBase}/releases?per_page=5`, 5500, { ifNoneMatch: webReleasesEtag }),
      fetchJsonWithTimeout(`${apiBase}/commits?sha=main&per_page=5`, 3500, { ifNoneMatch: webCommitsEtag }),
    ]);

    if (!releasesRes.ok && releasesRes.status !== 404) {
      if (webUpdateCache) {
        return { ...webUpdateCache.result, currentVersion: installed.version, currentCommit: installed.buildCommit };
      }
      return {
        ok: false,
        error: releasesRes.error || commitsRes.error || "Unable to reach GitHub.",
        checkedAt,
        currentVersion: installed.version,
        currentCommit: installed.buildCommit,
        hasRelease: false,
        recentCommits: [],
      };
    }

    if (releasesRes.status === 404 && commitsRes.status === 404) {
      return {
        ok: false,
        error: `GitHub returned HTTP 404 for ${GITHUB_REPO_SLUG}. If this repository is private, unauthenticated in-app updates cannot access it.`,
        checkedAt,
        currentVersion: installed.version,
        currentCommit: installed.buildCommit,
        hasRelease: false,
        recentCommits: [],
      };
    }

    let release = webCachedRelease;
    if (releasesRes.ok && releasesRes.notModified) {
      if (releasesRes.etag) webReleasesEtag = releasesRes.etag;
    } else if (releasesRes.ok && releasesRes.data) {
      if (releasesRes.etag) webReleasesEtag = releasesRes.etag;
      const list = Array.isArray(releasesRes.data) ? releasesRes.data : [releasesRes.data];
      const mapped = list
        .filter((entry) => entry && typeof entry === "object" && !(entry as Record<string, unknown>).draft)
        .map((entry) => mapGitHubReleaseResponse(entry as Record<string, unknown>));
      release =
        mapped.find((r) => r.assets.some((a) => a.kind === "setup" || a.kind === "portable")) ??
        mapped[0];
      webCachedRelease = release;
    } else if (releasesRes.status === 404) {
      release = undefined;
      webCachedRelease = undefined;
    }

    let recentCommits = webCachedCommits;
    if (commitsRes.ok && commitsRes.notModified) {
      if (commitsRes.etag) webCommitsEtag = commitsRes.etag;
    } else if (commitsRes.ok && commitsRes.data) {
      if (commitsRes.etag) webCommitsEtag = commitsRes.etag;
      recentCommits = mapGitHubCommitsResponse(commitsRes.data);
      webCachedCommits = recentCommits;
    }

    const result: DesktopReleaseCheckResult = {
      ok: true,
      checkedAt,
      currentVersion: installed.version,
      currentCommit: installed.buildCommit,
      hasRelease: Boolean(release),
      release,
      mainHeadCommit: recentCommits[0],
      recentCommits,
    };
    webUpdateCache = { checkedAtMs: Date.now(), result };
    return result;
  })().finally(() => {
    webInFlightCheck = null;
  });

  return webInFlightCheck;
}

export async function checkGitHubUpdates(opts?: { force?: boolean }): Promise<DesktopReleaseCheckResult> {
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;
  if (bridge?.isDesktop && typeof bridge.checkForUpdates === "function") {
    return bridge.checkForUpdates(opts);
  }
  return checkGitHubUpdatesWeb(opts);
}

export function openGitHubUrlSafe(url: string): void {
  const bridge = typeof window !== "undefined" ? window.cncDesktop : undefined;
  if (bridge?.isDesktop && typeof bridge.openExternalSafe === "function") {
    void bridge.openExternalSafe(url);
    return;
  }
  try {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    window.location.href = url;
  }
}

export function formatUpgradeAuditMarkdown(
  items: UpgradeAuditItem[] = UPGRADE_AUDIT_ITEMS,
  latestInfo?: DesktopReleaseCheckResult | null,
): string {
  const installed = getInstalledVersionInfo();
  const lines: string[] = [
    "# CNC Cabinet Designer Pro — Upgrade Audit",
    "",
    `- **Repository**: ${GITHUB_REPO_SLUG}`,
    `- **Installed Version**: v${installed.version} (${installed.buildCommit})`,
    `- **Offline Cache**: ${OFFLINE_CACHE_VERSION}`,
    `- **Runtime**: ${installed.isDesktop ? `Desktop (${installed.isPortable ? "Portable" : "Installed"})` : "Browser / PWA"}`,
  ];
  if (latestInfo?.ok && latestInfo.release) {
    lines.push(`- **Latest GitHub Release**: ${latestInfo.release.tag} (${latestInfo.release.publishedAt.slice(0, 10) || "unknown date"})`);
  }
  lines.push("");

  const sections: { key: AuditSeverity; label: string }[] = [
    { key: "blocker", label: "Blockers (Fix First)" },
    { key: "recommended", label: "Recommended Upgrades" },
    { key: "planned", label: "Planned / Future" },
  ];

  for (const section of sections) {
    const group = items.filter((i) => i.severity === section.key);
    if (!group.length) continue;
    lines.push(`## ${section.label}`, "");
    for (const item of group) {
      const badge = item.status === "fixed" ? "[FIXED]" : "[OPEN]";
      lines.push(`- **${badge} ${item.title}** (*${item.category}*)`);
      lines.push(`  - ${item.summary}`);
      lines.push(`  - Next step: ${item.recommendation}`);
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd();
}
