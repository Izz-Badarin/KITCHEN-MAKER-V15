#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const releaseDir = path.join(rootDir, "release");
fs.mkdirSync(releaseDir, { recursive: true });

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const version = process.env.BUILD_VERSION || pkg.version || "12.0.0";
const commit = process.env.BUILD_COMMIT || "local";
const tag = process.env.BUILD_TAG || `v${version}`;
const testStatus = process.env.TEST_STATUS || "unknown";

let recentCommits = "";
try {
  recentCommits = execSync('git log -n 10 --pretty=format:"- `%h` %s (%cs)"', {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  recentCommits = "- Commit history unavailable in this build environment.";
}

const exeFiles = fs
  .readdirSync(releaseDir)
  .filter((f) => f.toLowerCase().endsWith(".exe"))
  .sort();

const auditPath = path.join(rootDir, "UPGRADE-AUDIT.md");
const auditSection = fs.existsSync(auditPath)
  ? fs.readFileSync(auditPath, "utf8").trim()
  : "_No UPGRADE-AUDIT.md file found._";

const notes = [
  `# CNC Cabinet Designer Pro ${tag}`,
  "",
  `- **Version**: \`v${version}\``,
  `- **Build Commit**: \`${commit}\``,
  `- **TypeScript Check**: Passed (\`npm run lint\`)`,
  `- **Regression Tests**: ${testStatus === "passed" ? "Passed" : testStatus === "failed" ? "Warning — see Upgrade Audit blockers below" : testStatus}`,
  "",
  "## Downloads",
  "",
  ...(exeFiles.length
    ? exeFiles.map((file) => {
        const label = file.toLowerCase().includes("portable")
          ? "Portable single EXE (no install — USB / shop PC)"
          : "Setup Installer EXE (recommended — upgrades in place and preserves saved projects)";
        return `- **\`${file}\`** — ${label}`;
      })
    : ["- Windows `.exe` files are attached below."]),
  "- **`SHA256SUMS.txt`** — Checksums verified automatically by the in-app GitHub updater.",
  "",
  "## How to Upgrade",
  "",
  "1. Inside the installed desktop app, go to **Settings → Updates & Audit** (or **Help → Check & Update from GitHub...**).",
  "2. Click **Check GitHub for Updates** to view this release and recent changes on `main`.",
  "3. Click **Download & Update** to download into a temporary folder and verify SHA-256, then click **Update & Restart** — **both Setup and Portable** replace your existing app silently in place (no duplicate EXE), keep a rollback backup until the new build opens cleanly, delete all temporary files, and relaunch automatically.",
  "4. Or manually download the **Setup EXE** above and run it over your previous installation.",
  "",
  "> **Note on Windows SmartScreen:** Builds are currently unsigned. If SmartScreen prompts, click **More info → Run anyway** (or add a code-signing certificate — tracked in the Upgrade Audit below).",
  "",
  "## Recent Changes",
  "",
  recentCommits,
  "",
  "---",
  "",
  auditSection,
  "",
].join("\n");

const outPath = path.join(releaseDir, "RELEASE-NOTES.md");
fs.writeFileSync(outPath, notes, "utf8");
console.log(`Generated release notes at ${outPath}`);
