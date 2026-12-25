#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const pkgPath = path.join(rootDir, "package.json");
const dryRun = process.argv.includes("--dry-run");

const raw = fs.readFileSync(pkgPath, "utf8");
const pkg = JSON.parse(raw);
const current = String(pkg.version ?? "").trim();
const match = current.match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);

if (!match) {
  console.error(`ERROR: Cannot bump non-semver version "${current}" in package.json`);
  process.exit(1);
}

const next = `${match[1]}.${match[2]}.${Number(match[3]) + 1}${match[4]}`;

if (dryRun) {
  console.log(`[dry-run] Version would bump: ${current} -> ${next}`);
  process.exit(0);
}

pkg.version = next;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
console.log(`Version bumped: ${current} -> ${next}`);

let nextCacheVersion = null;
const swPath = path.join(rootDir, "public", "sw.js");
if (fs.existsSync(swPath)) {
  const swRaw = fs.readFileSync(swPath, "utf8");
  const swMatch = swRaw.match(/const CACHE = "cnc-cabinet-designer-v(\d+)";/);
  if (swMatch) {
    const nextCacheNum = Number(swMatch[1]) + 1;
    nextCacheVersion = `v${nextCacheNum}`;
    const swNext = swRaw.replace(
      /const CACHE = "cnc-cabinet-designer-v\d+";/,
      `const CACHE = "cnc-cabinet-designer-${nextCacheVersion}";`,
    );
    fs.writeFileSync(swPath, swNext, "utf8");
    console.log(`Service worker cache bumped: v${swMatch[1]} -> ${nextCacheVersion}`);
  }
}

const appVerPath = path.join(rootDir, "src", "lib", "appVersion.ts");
if (fs.existsSync(appVerPath)) {
  let verRaw = fs.readFileSync(appVerPath, "utf8");
  verRaw = verRaw.replace(
    /export const APP_VERSION = "[^"]*";/,
    `export const APP_VERSION = "${next}";`,
  );
  if (nextCacheVersion) {
    verRaw = verRaw.replace(
      /export const OFFLINE_CACHE_VERSION = "[^"]*";/,
      `export const OFFLINE_CACHE_VERSION = "${nextCacheVersion}";`,
    );
  }
  fs.writeFileSync(appVerPath, verRaw, "utf8");
  console.log(
    `Updated src/lib/appVersion.ts: APP_VERSION=${next}${nextCacheVersion ? `, OFFLINE_CACHE_VERSION=${nextCacheVersion}` : ""}`,
  );
}
