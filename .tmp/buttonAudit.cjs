"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// tests/buttonAudit.test.ts
var import_strict = __toESM(require("node:assert/strict"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var SRC_ROOT = import_node_path.default.resolve(process.cwd(), "src");
function collectTsFiles(dir) {
  const out = [];
  for (const entry of import_node_fs.default.readdirSync(dir, { withFileTypes: true })) {
    const full = import_node_path.default.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}
var files = collectTsFiles(SRC_ROOT);
import_strict.default.ok(files.length > 20, "expected source files under src/");
var emptyOnClickViolations = [];
var browserAlertOrOpenViolations = [];
for (const file of files) {
  const rel = import_node_path.default.relative(process.cwd(), file);
  const content = import_node_fs.default.readFileSync(file, "utf8");
  if (/onClick=\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/.test(content)) {
    emptyOnClickViolations.push(rel);
  }
  if (/\bwindow\.(alert|open)\s*\(/.test(content)) {
    browserAlertOrOpenViolations.push(rel);
  }
}
import_strict.default.deepEqual(emptyOnClickViolations, [], `Found empty onClick handlers: ${emptyOnClickViolations.join(", ")}`);
import_strict.default.deepEqual(
  browserAlertOrOpenViolations,
  [],
  `Found forbidden window.alert/window.open calls: ${browserAlertOrOpenViolations.join(", ")}`
);
var mustContain = [
  ["src/tabs/ProjectTab.tsx", /setValidation\(projectValidation\)/, "ProjectTab Open validation passes healthy projectValidation"],
  ["src/tabs/ProjectTab.tsx", /libNotice/, "ProjectTab Save-to-Library renders confirmation feedback"],
  ["src/tabs/NestingTab.tsx", /disabled=\{selSheets\.size === 0\}/, "NestingTab Clear sheets disables when empty"],
  ["src/tabs/NestingTab.tsx", /Saved<\/Btn>|\{exists \? "Saved" : "\+ Stock"\}/, "NestingTab Remnants indicate already-saved stock"],
  ["src/tabs/SettingsTab.tsx", /diagNotice/, "SettingsTab Diagnostics provide feedback notice"],
  ["src/components/PackDialog.tsx", /disabled=\{rows\.length <= 1\}/, "PackDialog disables delete when single row remains"],
  ["src/components/PanelPackDialog.tsx", /disabled=\{rows\.length <= 1\}/, "PanelPackDialog disables delete when single row remains"],
  ["src/components/MethodsModal.tsx", /disabled=\{isBuiltin\}/, "MethodsModal disables read-only builtin numeric inputs"],
  ["src/components/CabinetFaceSchematic.tsx", /disabled=\{targetCol\.shelves <= 0\}/, "CabinetFaceSchematic disables shelf decrement at 0"],
  ["src/components/cnc/CncViewportCanvas.tsx", /hasSimData/, "CncViewportCanvas guards Simulate/Reset when no toolpaths"]
];
for (const [relPath, pattern, desc] of mustContain) {
  const full = import_node_path.default.resolve(process.cwd(), relPath);
  const content = import_node_fs.default.readFileSync(full, "utf8");
  import_strict.default.match(content, pattern, `Audit regression check failed: ${desc} (${relPath})`);
}
console.log(`buttonAudit.test.ts passed (${files.length} source files scanned)`);
