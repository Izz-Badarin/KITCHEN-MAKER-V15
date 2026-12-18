import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const SRC_ROOT = path.resolve(process.cwd(), "src");

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = collectTsFiles(SRC_ROOT);
assert.ok(files.length > 20, "expected source files under src/");

const emptyOnClickViolations: string[] = [];
const browserAlertOrOpenViolations: string[] = [];

for (const file of files) {
  const rel = path.relative(process.cwd(), file);
  const content = fs.readFileSync(file, "utf8");

  // No-op click handlers make buttons appear clickable while doing nothing
  if (/onClick=\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/.test(content)) {
    emptyOnClickViolations.push(rel);
  }

  // window.alert / window.open break desktop/iframe shells
  if (/\bwindow\.(alert|open)\s*\(/.test(content)) {
    browserAlertOrOpenViolations.push(rel);
  }
}

assert.deepEqual(emptyOnClickViolations, [], `Found empty onClick handlers: ${emptyOnClickViolations.join(", ")}`);
assert.deepEqual(
  browserAlertOrOpenViolations,
  [],
  `Found forbidden window.alert/window.open calls: ${browserAlertOrOpenViolations.join(", ")}`,
);

// Verify audited UX safeguards stay in place across key views & modals
const mustContain: Array<[string, RegExp, string]> = [
  ["src/tabs/ProjectTab.tsx", /setValidation\(projectValidation\)/, "ProjectTab Open validation passes healthy projectValidation"],
  ["src/tabs/ProjectTab.tsx", /libNotice/, "ProjectTab Save-to-Library renders confirmation feedback"],
  ["src/tabs/NestingTab.tsx", /disabled=\{selSheets\.size === 0\}/, "NestingTab Clear sheets disables when empty"],
  ["src/tabs/NestingTab.tsx", /Saved<\/Btn>|\{exists \? "Saved" : "\+ Stock"\}/, "NestingTab Remnants indicate already-saved stock"],
  ["src/tabs/SettingsTab.tsx", /diagNotice/, "SettingsTab Diagnostics provide feedback notice"],
  ["src/components/PackDialog.tsx", /disabled=\{rows\.length <= 1\}/, "PackDialog disables delete when single row remains"],
  ["src/components/PanelPackDialog.tsx", /disabled=\{rows\.length <= 1\}/, "PanelPackDialog disables delete when single row remains"],
  ["src/components/MethodsModal.tsx", /disabled=\{isBuiltin\}/, "MethodsModal disables read-only builtin numeric inputs"],
  ["src/components/CabinetFaceSchematic.tsx", /disabled=\{targetCol\.shelves <= 0\}/, "CabinetFaceSchematic disables shelf decrement at 0"],
  ["src/components/cnc/CncViewportCanvas.tsx", /hasSimData/, "CncViewportCanvas guards Simulate/Reset when no toolpaths"],
];

for (const [relPath, pattern, desc] of mustContain) {
  const full = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(full, "utf8");
  assert.match(content, pattern, `Audit regression check failed: ${desc} (${relPath})`);
}

console.log(`buttonAudit.test.ts passed (${files.length} source files scanned)`);
