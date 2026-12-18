import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { defaultRoomConfig } from "../src/lib/polyboard";
import {
  applyCabinetDoorMaterial,
  applyCabinetFinishColor,
  applyStudioThemeToProject,
  CABINET_FINISH_PRESETS,
  contrastTextForHex,
  COUNTERTOP_FINISH_PRESETS,
  ensurePlywoodMaterialInSettings,
  findCabinetFinishPreset,
  isValidHexColor,
  KITCHEN_STUDIO_THEMES,
  primaryCabinetDoorMaterial,
  primaryCabinetMdfFinish,
} from "../src/lib/cabinetFinishes";

// 1. Validate presets and themes are well-formed hex colors
for (const preset of CABINET_FINISH_PRESETS) {
  assert.equal(isValidHexColor(preset.color), true, `Preset ${preset.id} has valid hex color`);
  assert.ok(preset.name.length > 0);
}

for (const ct of COUNTERTOP_FINISH_PRESETS) {
  assert.equal(isValidHexColor(ct.color), true, `Countertop ${ct.id} has valid hex color`);
}

for (const theme of KITCHEN_STUDIO_THEMES) {
  assert.equal(isValidHexColor(theme.frontColor), true, `Theme ${theme.id} frontColor valid`);
  assert.equal(isValidHexColor(theme.carcassColor), true, `Theme ${theme.id} carcassColor valid`);
  assert.equal(isValidHexColor(theme.countertopColor), true, `Theme ${theme.id} countertopColor valid`);
}

// 2. Contrast label calculation
assert.equal(contrastTextForHex("#1e242c"), "#f8fafc", "dark obsidian finish yields light text");
assert.equal(contrastTextForHex("#f4f3ef"), "#0f172a", "alpine white finish yields dark text");
assert.equal(contrastTextForHex("invalid", "#123456"), "#123456", "invalid hex returns fallback");

// 3. Preset lookup & applyCabinetFinishColor
const walnutPreset = CABINET_FINISH_PRESETS.find((p) => p.id === "wood-walnut")!;
assert.equal(findCabinetFinishPreset(walnutPreset.color)?.id, "wood-walnut");
assert.equal(findCabinetFinishPreset(walnutPreset.color.toUpperCase())?.id, "wood-walnut");

const baseCab = makeCabinet("base", 600, 720, 560, "Base 1", DEFAULT_SETTINGS);
baseCab.rows[0].columns[0].door = { material: "mdf", finish: "white", dir: "L", double: false };
baseCab.covers = [{ id: "cv-1", pos: "left", mat: "mdf", finish: "white", matId: DEFAULT_SETTINGS.defaultPlyId, thick: 18 }];

const coloredCab = applyCabinetFinishColor(baseCab, walnutPreset.color, "fronts");
assert.equal(coloredCab.roomFinishColor, walnutPreset.color);
assert.equal(coloredCab.roomFinishScope, "fronts");
assert.equal(coloredCab.rows[0].columns[0].door?.finish, "oak", "oak preset updates MDF door finish");
assert.equal(coloredCab.covers?.[0].finish, "oak", "oak preset updates MDF cover finish");
assert.equal(primaryCabinetMdfFinish(coloredCab), "oak");

const clearedCab = applyCabinetFinishColor(coloredCab, undefined);
assert.equal(clearedCab.roomFinishColor, undefined);
assert.equal(clearedCab.roomFinishScope, undefined);

// 4. applyCabinetDoorMaterial & primaryCabinetDoorMaterial
const glassCab = applyCabinetDoorMaterial(baseCab, "glass", DEFAULT_SETTINGS);
assert.equal(primaryCabinetDoorMaterial(glassCab), "glass");

const polyCab = applyCabinetDoorMaterial(baseCab, "poly", DEFAULT_SETTINGS);
assert.equal(primaryCabinetDoorMaterial(polyCab), "poly");
assert.equal(polyCab.covers?.[0].mat, "plywood");

// 5. ensurePlywoodMaterialInSettings & applyStudioThemeToProject
const { nextSettings: sWithOak, matId: oakId } = ensurePlywoodMaterialInSettings(
  DEFAULT_SETTINGS,
  "Natural White Oak",
  "#c29b6c",
  false,
);
assert.ok(sWithOak.plyMaterials.some((m) => m.id === oakId && m.color === "#c29b6c"));

// Re-applying with updated color mutates matching material rather than duplicating
const { nextSettings: sUpdatedOak, matId: oakId2 } = ensurePlywoodMaterialInSettings(
  sWithOak,
  "Natural White Oak",
  "#b89060",
  false,
);
assert.equal(oakId2, oakId);
assert.equal(sUpdatedOak.plyMaterials.find((m) => m.id === oakId)?.color, "#b89060");

const sageTheme = KITCHEN_STUDIO_THEMES.find((t) => t.id === "sage-oak")!;
const room = defaultRoomConfig("straight");
const applied = applyStudioThemeToProject(sageTheme, [baseCab], DEFAULT_SETTINGS, room);
assert.equal(applied.cabinets[0].roomFinishColor, sageTheme.frontColor);
assert.equal(applied.cabinets[0].roomFinishScope, sageTheme.frontScope);
assert.equal(applied.settings.mdfFinish, sageTheme.mdfFinish);
assert.equal(applied.room.roomColorMode, "finish");
assert.equal(applied.room.countertop?.enabled, true);
assert.equal(applied.room.countertop?.color, sageTheme.countertopColor);

console.log("cabinetFinishes.test.ts passed");
