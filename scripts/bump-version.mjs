#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgPath = path.resolve(__dirname, "..", "package.json");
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
