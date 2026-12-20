import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import {
  CATALOG_CATEGORIES,
  CATALOG_PRESETS,
  getCatalogCategoryLabel,
  getPresetDisplayName,
  getPresetDisplaySubtitle,
  matchesCatalogSearch,
  swapCabinetWithPreset,
} from "../src/lib/catalog";
import { I18N_MESSAGES, translate } from "../src/lib/i18n";
import { generateCabinetParts } from "../src/lib/model";
import { createWorkshopPackZip, previewWorkshopPackManifest } from "../src/lib/workshopPack";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

console.log("khazanaUpgrade.regression.test.ts");

test("1. All requested Khazana categories exist with EN/AR labels", () => {
  const catIds = new Set(CATALOG_CATEGORIES.map((c) => c.id));
  for (const required of ["base", "wall", "tall", "appliance", "wardrobe", "bedroom", "bathroom", "shoe", "office", "media"] as const) {
    assert.ok(catIds.has(required), `Missing category: ${required}`);
    assert.ok(getCatalogCategoryLabel(required, "en").length > 0);
    assert.ok(getCatalogCategoryLabel(required, "ar").length > 0);
  }
});

test("2. Every catalog preset has EN/AR labels and builds valid cuttable parts", () => {
  assert.ok(CATALOG_PRESETS.length >= 40, `Expected >=40 presets, got ${CATALOG_PRESETS.length}`);
  for (const preset of CATALOG_PRESETS) {
    assert.ok(preset.name.trim().length > 0, `Preset ${preset.id} missing EN name`);
    assert.ok((preset.nameAr ?? "").trim().length > 0, `Preset ${preset.id} missing AR name`);
    assert.ok((preset.subtitleAr ?? "").trim().length > 0, `Preset ${preset.id} missing AR subtitle`);
    assert.equal(getPresetDisplayName(preset, "ar"), preset.nameAr);
    assert.equal(getPresetDisplaySubtitle(preset, "ar"), preset.subtitleAr);

    const cab = preset.build({}, DEFAULT_SETTINGS);
    assert.ok(cab.width > 0 && cab.height > 0 && cab.depth > 0, `Invalid dims on ${preset.id}`);
    assert.ok(cab.rows.length > 0, `Empty rows on ${preset.id}`);
    const parts = generateCabinetParts(cab, DEFAULT_SETTINGS);
    assert.ok(parts.length >= 3, `Preset ${preset.id} produced too few parts (${parts.length})`);
    for (const part of parts) {
      assert.ok(part.w > 0 && part.h > 0 && part.qty > 0, `Invalid part ${part.name} in ${preset.id}`);
    }
  }
});

test("3. Bilingual catalog search matches English and Arabic", () => {
  const vanity = CATALOG_PRESETS.find((p) => p.id === "bathroom-vanity-single");
  assert.ok(vanity);
  assert.ok(matchesCatalogSearch(vanity, "vanity"));
  assert.ok(matchesCatalogSearch(vanity, "مغسلة"));
  assert.ok(matchesCatalogSearch(vanity, "bathroom"));
  assert.ok(!matchesCatalogSearch(vanity, "zzzz_nonexistent_xyz"));
});

test("4. In-place swapper preserves identity, dimensions, pose, method, and material", () => {
  const sourcePreset = CATALOG_PRESETS.find((p) => p.id === "base-double-door")!;
  const orig = {
    ...sourcePreset.build({ width: 820, height: 760, depth: 575, name: "Kitchen Sink Left", qty: 2 }, DEFAULT_SETTINGS),
    matId: "ply-custom-1",
    methodId: "izzat-method",
    plan: { x: 1200, z: 45, rotDeg: 90, wallId: "north" },
    layout: { x: 1200, y: 0 },
    hasToeKick: true,
    kickHeight: 110,
  };

  const swapped = swapCabinetWithPreset(orig, "base-3-drawers", DEFAULT_SETTINGS);
  assert.ok(swapped);
  assert.equal(swapped.id, orig.id);
  assert.equal(swapped.name, "Kitchen Sink Left");
  assert.equal(swapped.width, 820);
  assert.equal(swapped.height, 760);
  assert.equal(swapped.depth, 575);
  assert.equal(swapped.qty, 2);
  assert.equal(swapped.matId, "ply-custom-1");
  assert.equal(swapped.methodId, "izzat-method");
  assert.deepEqual(swapped.plan, orig.plan);
  assert.deepEqual(swapped.layout, orig.layout);
  assert.equal(swapped.hasToeKick, true);
  assert.equal(swapped.kickHeight, 110);
  assert.equal(swapped.rows[0]?.columns[0]?.drawers.length, 3, "Expected 3 drawers after swap");
});

test("5. I18N EN/AR dictionaries have identical keys and non-empty values", () => {
  const enKeys = Object.keys(I18N_MESSAGES.en).sort();
  const arKeys = Object.keys(I18N_MESSAGES.ar).sort();
  assert.deepEqual(enKeys, arKeys);
  for (const key of enKeys as (keyof typeof I18N_MESSAGES.en)[]) {
    assert.ok(translate("en", key).trim().length > 0, `Empty EN key: ${key}`);
    assert.ok(translate("ar", key).trim().length > 0, `Empty AR key: ${key}`);
  }
});

test("6. Workshop Production Pack ZIP builds valid flat archive", () => {
  const cab = CATALOG_PRESETS.find((p) => p.id === "base-3-drawers")!.build({ name: "Base 600" }, DEFAULT_SETTINGS);
  const input = {
    cabinets: [cab],
    settings: DEFAULT_SETTINGS,
    project: {
      name: "Khazana Test Villa",
      panels: [],
    } as any,
    includeCnc: false,
    appVersion: "11.0.0",
  };
  const preview = previewWorkshopPackManifest(input);
  assert.ok(preview.fileCount >= 10);
  assert.ok(preview.dxfCount >= 1);

  const pack = createWorkshopPackZip(input);
  assert.ok(pack.filename.endsWith(".zip"));
  assert.ok(pack.archive.byteLength > 500, "ZIP archive should be non-empty");
  // Check PK\x03\x04 local file header magic bytes
  assert.equal(pack.archive[0], 0x50);
  assert.equal(pack.archive[1], 0x4b);
  assert.equal(pack.archive[2], 0x03);
  assert.equal(pack.archive[3], 0x04);
  for (const e of pack.manifest.entries) {
    assert.ok(!e.name.includes("/") && !e.name.includes("\\") && !e.name.includes(".."), `Unsafe ZIP name: ${e.name}`);
  }
});

console.log(`\nPassed ${passed} Khazana upgrade checks.`);
