#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const rawCommit = String(process.argv[2] || process.env.BUILD_COMMIT || "local").trim();
const commit = rawCommit && /^[a-zA-Z0-9._-]+$/.test(rawCommit) ? rawCommit.slice(0, 12) : "local";

const rootDir = process.cwd();
const pkgPath = path.join(rootDir, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const version = String(pkg.version || "12.0.0").trim();

const electronDir = path.join(rootDir, "electron");
fs.mkdirSync(electronDir, { recursive: true });
const buildInfoPath = path.join(electronDir, "build-info.json");
const info = {
  version,
  commit,
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(buildInfoPath, `${JSON.stringify(info, null, 2)}\n`, "utf8");

const appVerPath = path.join(rootDir, "src", "lib", "appVersion.ts");
if (fs.existsSync(appVerPath)) {
  const prev = fs.readFileSync(appVerPath, "utf8");
  const next = prev.replace(
    /export const APP_BUILD_COMMIT = "[^"]*";/,
    `export const APP_BUILD_COMMIT = "${commit}";`,
  );
  if (next !== prev) {
    fs.writeFileSync(appVerPath, next, "utf8");
  }
}

console.log(`Stamped build metadata: v${version} (${commit})`);
