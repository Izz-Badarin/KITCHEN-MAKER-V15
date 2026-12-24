import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BLUM_PROFILE_ID, DEFAULT_SETTINGS, makeCabinet, migrateSettings, mkColumn, mkDrawer, recommendedShelves, sameConfig } from "../src/lib/defaults";
import { allParts, allPartsMerged, allProjectPartsMerged, boxHeight, carcassDepth, drawerBoxDims, effectiveCarcassDepth, generateCabinetParts, kickH, totalCabinetDepth, validateCabinet } from "../src/lib/model";
import { nestParts } from "../src/lib/nesting";
import {
  DEFAULT_METHOD_ID,
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  WORKSHOP_METHOD_ID,
  WORKSHOP_165_SNAPSHOT,
  applyMethodWorkshopSettings,
  applyRoomPreset,
  computeAutoCountertopRuns,
  countertopBomRows,
  defaultManufacturingMethods,
  extractMethodFromCabinet,
  extractMethodFromProjectJson,
  fittingHardwareBom,
  generateRoomParts,
  migrateManufacturingMethods,
  solveCarcassJoints,
} from "../src/lib/polyboard";
import { buildFromCatalogPreset, snapCabinetNextInRun } from "../src/lib/catalog";
import { clientQuoteHtml, labelsHtml, shopDrawingHtml } from "../src/lib/export";
import { generateToolpaths } from "../src/lib/toolpath";
import { buildDxf } from "../src/lib/dxf";
import { collectProductionIssues } from "../src/lib/preflight";
import { IZZAT_USER_NAME, QARNAWI_USER_NAME, DEFAULT_WORKSHOP_USERS } from "../src/lib/users";
import type { Cabinet, ProjectInfo, Settings } from "../src/types";

const baseSettings: Settings = {
  ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  manufacturingMethods: defaultManufacturingMethods(),
  activeMethodId: DEFAULT_METHOD_ID,
};

// 1. Legacy compatibility with DEFAULT_METHOD_ID ("method-standard-flush")
{
  const cab = { ...makeCabinet("base", 600, 720, 560, "Std Base"), hasToeKick: true };
  const parts = generateCabinetParts(cab, baseSettings);
  const top = parts.find((p) => p.panelKey === "top");
  const sideL = parts.find((p) => p.panelKey === "side-L");
  const kickFront = parts.find((p) => p.panelKey === "kick-front");
  assert.ok(top && sideL && kickFront, "standard base with toe kick emits top, side-L, and toe kick front");
  assert.equal(top.w, 600 - 2 * baseSettings.bodyThk, "underpass top fits between side panels");
  assert.equal(sideL.h, 720 - baseSettings.kickHeight, "underpass side spans full carcass box height");
  const cornerHoles = parts
    .filter((p) => /box back/i.test(p.name))
    .flatMap((p) => p.holes);
  assert.ok(
    cornerHoles.length > 0 && cornerHoles.every((h) => h.kind === "fitting" && h.depth === 10),
    "drawer box back corner connectors are blind 10mm fitting holes",
  );
  assert.equal(
    parts.filter((p) => !/box back/i.test(p.name)).flatMap((p) => p.holes).filter((h) => h.kind === "fitting").length,
    0,
    "standard flush method emits zero carcass fitting holes",
  );
  assert.equal(
    parts.flatMap((p) => p.grooves).filter((g) => g.kind === "back-groove").length,
    0,
    "applied back emits no back-groove channel",
  );
}

// 2. Overpass vs Underpass joint math + Grooved back + Confirmat/Cabineo fitting holes
{
  const kitchenSettings: Settings = {
    ...baseSettings,
    activeMethodId: "method-grooved-kitchen",
  };
  const cab = { ...makeCabinet("base", 800, 720, 560, "Overpass Kitchen Base"), hasToeKick: true };
  const BH = 720 - kitchenSettings.kickHeight;
  const method = kitchenSettings.manufacturingMethods.find((m) => m.id === "method-grooved-kitchen")!;
  const joint = solveCarcassJoints(cab, kitchenSettings, method, BH, kitchenSettings.mdfThk, kitchenSettings.backThk);
  assert.equal(joint.topOver, true);
  assert.equal(joint.bottomOver, true);
  assert.equal(joint.topW, 800, "overpass top spans full cabinet width");
  assert.equal(joint.bottomW, 800, "overpass bottom spans full cabinet width");
  assert.equal(joint.sideH, BH - 2 * kitchenSettings.bodyThk, "sides shrink by top + bottom thickness");
  assert.equal(joint.backMode, "grooved");

  const parts = generateCabinetParts(cab, kitchenSettings);
  const sideL = parts.find((p) => p.panelKey === "side-L")!;
  const sideR = parts.find((p) => p.panelKey === "side-R")!;
  const top = parts.find((p) => p.panelKey === "top")!;
  const bottom = parts.find((p) => p.panelKey === "bottom")!;
  const back = parts.find((p) => p.name === "Back")!;

  assert.equal(top.w, 800);
  assert.equal(bottom.w, 800);
  assert.equal(sideL.h, BH - 2 * kitchenSettings.bodyThk);
  assert.ok(sideL.grooves.some((g) => g.kind === "back-groove"), "side-L has back-groove channel");
  assert.ok(sideR.grooves.some((g) => g.kind === "back-groove"), "side-R has back-groove channel");
  assert.ok(top.grooves.some((g) => g.kind === "back-groove"), "top has back-groove channel");
  assert.ok(bottom.grooves.some((g) => g.kind === "back-groove"), "bottom has back-groove channel");

  const insideW = 800 - 2 * kitchenSettings.bodyThk;
  const minExpectedBack = Math.min(insideW + 2 * joint.grooveDepthMm - 1, BH - 2 * kitchenSettings.bodyThk + 2 * joint.grooveDepthMm - 1);
  assert.equal(Math.min(back.w, back.h), minExpectedBack, "grooved back stretches cleanly into the side/top/bottom grooves");

  const fittingHoles = parts.flatMap((p) => p.holes).filter((h) => h.kind === "fitting");
  assert.ok(fittingHoles.length > 0, "overpass confirmat/cabineo method produces CNC fitting bores");

  const hw = fittingHardwareBom([cab], kitchenSettings);
  assert.ok(hw.some((r) => r.item.includes("Confirmat") && r.qty > 0), "BOM counts Confirmat screws");
}

// 3. Minifix Cam-Lock + Dowel + Adjustable Plinth Legs + PanelOverride
{
  const euroSettings: Settings = {
    ...baseSettings,
    activeMethodId: "method-euro-minifix",
  };
  const cab = { ...makeCabinet("base", 600, 720, 560, "Euro Cam Base"), hasToeKick: true };
  cab.panelOverrides = {
    "side-L": {
      band: { top: true, bottom: true, left: true, right: true },
      edgeThicknessMm: 2,
      frontInsetMm: 10,
      rearInsetMm: 5,
      grainLock: false,
    },
  };
  const parts = generateCabinetParts(cab, euroSettings);
  const sideL = parts.find((p) => p.panelKey === "side-L")!;
  const sideR = parts.find((p) => p.panelKey === "side-R")!;
  assert.equal(sideL.edgeThicknessMm, 2, "PanelOverride custom edge gauge is applied");
  assert.deepEqual(sideL.band, { top: true, bottom: true, left: true, right: true }, "PanelOverride 4-edge banding wins");
  assert.equal(sideL.grain, false, "PanelOverride grainLock overrides default grain");
  assert.equal(sideL.w, sideR.w - 15, "PanelOverride frontInset (10) + rearInset (5) reduces side-L depth by 15mm");
  assert.ok(!parts.some((p) => p.panelKey === "kick-front"), "legs plinth mode omits plywood kick box parts");

  const hw = fittingHardwareBom([cab], euroSettings);
  assert.ok(hw.some((r) => r.item.includes("Minifix") && r.qty > 0), "Minifix cams are summed into BOM");
  assert.ok(hw.some((r) => r.item.includes("Wood Dowel") && r.qty > 0), "paired wood dowels are summed into BOM");
  assert.ok(hw.some((r) => r.item.includes("Adjustable Plinth Leg") && r.qty === 4), "4 plinth legs are added for <850mm base");
}

// 4. Method migration resilience
{
  const migrated = migrateManufacturingMethods(undefined);
  assert.ok(migrated.length >= 4 && migrated.some((m) => m.id === DEFAULT_METHOD_ID), "method migration populates defaults cleanly");
}

// 5. Room Mode: presets, countertops + sink/cooktop cutouts, fillers, plinth, and allProjectPartsMerged
{
  const room = applyRoomPreset("u-shape");
  assert.equal(room.walls.length, 3, "U-shape room preset creates 3 architectural walls");
  room.fillers.push({
    id: "f-1",
    label: "Left Scribe",
    x: 0,
    y: 0,
    z: 0,
    width: 60,
    height: 720,
    depth: 560,
    mat: "plywood",
  });
  const sink = { ...makeCabinet("sinkBase", 800, 720, 560, "Sink-01"), hasToeKick: true };
  sink.plan = { x: 60, z: 0 };
  const hob = makeCabinet("cooktopBase", 800, 720, 560, "Hob-01");
  hob.plan = { x: 860, z: 0 };
  const returnedCab = makeCabinet("base", 600, 720, 560, "Return-01");
  returnedCab.plan = { x: 1800, z: 400, rotDeg: 90 };

  const slabs = computeAutoCountertopRuns([sink, hob, returnedCab], room);
  assert.equal(slabs.length, 2, "adjacent base cabinets merge into one slab, separate Z/X run forms second slab");
  assert.equal(slabs[0]!.width, 1600, "merged sink + hob slab spans combined width");
  assert.equal(slabs[0]!.cutouts.length, 2, "sink and cooktop bases auto-generate countertop cutouts");

  const project: ProjectInfo = {
    name: "Kitchen Test",
    client: "",
    ref: "KT-01",
    notes: "",
    room,
  };
  const roomParts = generateRoomParts(project, [sink, hob], baseSettings);
  assert.ok(roomParts.some((p) => p.name === "Left Scribe"), "room filler emits cuttable panel in generateRoomParts");
  assert.ok(!roomParts.some((p) => p.name.startsWith("Countertop Slab")), "countertop slab is excluded from wood/MDF CNC cut parts");
  assert.ok(!roomParts.some((p) => p.name.startsWith("Countertop Backsplash")), "countertop backsplash is excluded from wood/MDF CNC cut parts");
  assert.ok(!roomParts.some((p) => p.name.startsWith("Continuous Plinth Fascia")), "continuous plinth is OFF by default for new rooms");
  const roomPartsWithPlinth = generateRoomParts({ ...project, room: { ...room, continuousPlinth: true } }, [sink, hob], baseSettings);
  assert.ok(roomPartsWithPlinth.some((p) => p.name.startsWith("Continuous Plinth Fascia")), "explicit continuousPlinth: true still computes fascia in low-level generateRoomParts");
  const ctBom = countertopBomRows([sink, hob, returnedCab], room);
  assert.ok(ctBom.some((r) => r.category === "Countertops" && (r.item.includes("Slab") || r.item.includes("Countertop"))), "countertop BOM row is emitted for client quote and BOM");

  const legacyCount = allPartsMerged([sink, hob], baseSettings).filter((p) => p.material !== "glass" && !p.reference).length;
  const mergedWithoutRoom = allProjectPartsMerged([sink, hob], baseSettings, { ...project, room: { ...room, continuousPlinth: true } });
  assert.equal(mergedWithoutRoom.length, legacyCount, "allProjectPartsMerged excludes all Room Elements from Cut List, Nesting, and BOM");
  assert.ok(!mergedWithoutRoom.some((p) => p.cabName === "Room Elements" || p.cabId.startsWith("room:") || /Continuous Plinth Fascia/i.test(p.name)), "no Room Elements leak into merged project parts");
}

// 6. CAM Toolpath & DXF export check on fitting holes and back-grooves
{
  const euroSettings: Settings = {
    ...baseSettings,
    activeMethodId: "method-euro-minifix",
  };
  const cab = makeCabinet("base", 600, 720, 560, "CAM Test");
  const parts = generateCabinetParts(cab, euroSettings);
  const top = parts.find((p) => p.panelKey === "top")!;
  const tp = generateToolpaths(top, euroSettings.machineProfiles[0]);
  assert.ok(tp.some((op) => op.kind === "hole"), "fitting bores map to CAM drill ops");
  assert.ok(tp.some((op) => op.kind === "groove"), "back-groove maps to CAM groove op");
  const dxf = buildDxf([cab], euroSettings, "plywood", true);
  assert.ok(dxf.includes("FITTING_HOLES"), "DXF export puts fitting bores on FITTING_HOLES layer");
  assert.ok(dxf.includes("ENTITIES") && dxf.includes("ENDSEC"), "DXF export succeeds with fitting bores and back-grooves");
}

console.log("PASS polyboard: methods, overpass/underpass joints, grooved backs, panel overrides, fittings BOM, and room mode");

// 7. Workshop 16.5mm preset & Method capture/import from uploaded project JSON
{
  const wsMethod = baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID);
  assert.ok(wsMethod, "built-in Workshop 16.5mm White method exists");
  assert.equal(WORKSHOP_165_SNAPSHOT.bodyThk, 16.5);
  assert.equal(WORKSHOP_165_SNAPSHOT.dividerDeduct, 33);
  assert.equal(WORKSHOP_165_SNAPSHOT.shelfHoleCenter, 39);
  assert.equal(WORKSHOP_165_SNAPSHOT.shelfHoleSpacing, 32);
  assert.equal(WORKSHOP_165_SNAPSHOT.shelfHolesPerSide, 3);

  const jsonPath = resolve(process.cwd(), "public/assets/aistudio/1______a79645c5.json");
  const rawJson = readFileSync(jsonPath, "utf8");
  const imported = extractMethodFromProjectJson(rawJson, "Imported 16.5 White", 8);
  assert.ok(imported.method && !imported.error, "extractMethodFromProjectJson parses uploaded project JSON cleanly");
  assert.equal(imported.method!.workshopSettings?.bodyThk, 16.5);
  assert.equal(imported.method!.workshopSettings?.mdfThk, 19);
  assert.equal(imported.method!.workshopSettings?.backThk, 5);
  assert.equal(imported.method!.workshopSettings?.dividerDeduct, 33);
  assert.equal(imported.method!.workshopSettings?.plyName, "Polyboard WHITE");

  const wsSettings = applyMethodWorkshopSettings(baseSettings, imported.method!);
  assert.equal(wsSettings.bodyThk, 16.5);
  assert.equal(wsSettings.dividerDeduct, 33);
  assert.equal(wsSettings.shelfHoleCenter, 39);
  assert.equal(wsSettings.shelfHolesPerSide, 3);
}

// 8. Cabinet #9 Vertical Divider R1C1 opposite-face banding & exact Y-position matching Side panel L + short divider (<330mm) centering
{
  const jsonPath = resolve(process.cwd(), "public/assets/aistudio/1______a79645c5.json");
  const projectJson = JSON.parse(readFileSync(jsonPath, "utf8").replace(/^\uFEFF/, "")) as { settings: Settings; cabinets: Cabinet[] };
  const cab9 = projectJson.cabinets[8]!;
  assert.ok(cab9 && cab9.width === 750 && cab9.height === 1800, "Cabinet #9 loaded from uploaded JSON");

  const migratedSettings: Settings = {
    ...baseSettings,
    ...projectJson.settings,
    manufacturingMethods: migrateManufacturingMethods(projectJson.settings.manufacturingMethods),
    activeMethodId: WORKSHOP_METHOD_ID,
  };
  const parts = generateCabinetParts(cab9, migratedSettings);
  const sideL = parts.find((p) => p.name === "Side panel L")!;
  const div = parts.find((p) => p.name === "Vertical divider R1C1")!;
  assert.ok(sideL && div, "Cabinet #9 generates both Side panel L and Vertical divider R1C1");

  // Front edge orientation opposite Side panel L
  assert.equal(sideL.band.right, true, "Side panel L front edge is on RIGHT");
  assert.equal(div.band.left, true, "Vertical divider R1C1 front edge is on LEFT (opposite Side panel L)");
  assert.equal(!!div.band.right, false, "Vertical divider R1C1 rear edge is NOT front-banded");

  // Y positions match Side panel L after deducting bottom bodyThk (16.5mm = dividerDeduct / 2)
  const expectedYs = 4 * (migratedSettings.shelfHolesPerSide ?? 3);
  const sideShelfYs = [...new Set(sideL.holes.filter((h) => h.kind === "shelf").map((h) => h.y))].sort((a, b) => a - b);
  const divShelfYs = [...new Set(div.holes.filter((h) => h.kind === "shelf").map((h) => h.y))].sort((a, b) => a - b);
  assert.equal(sideShelfYs.length, expectedYs);
  assert.equal(divShelfYs.length, expectedYs);
  for (let i = 0; i < sideShelfYs.length; i++) {
    assert.ok(Math.abs(sideShelfYs[i]! - 16.5 - divShelfYs[i]!) < 0.25, `shelf hole ${i + 1} divider Y matches Side L in cabinet coords`);
  }
  assert.ok(
    Math.abs(divShelfYs[0]! - (div.h - divShelfYs[divShelfYs.length - 1]!)) < 0.25,
    "Vertical divider shelf grid has symmetric top & bottom margins",
  );

  // Front-edge X distance matches Side panel L (sideL from right edge, divider from left edge)
  const sideLFromFront = sideL.w - Math.max(...sideL.holes.filter((h) => h.kind === "shelf").map((h) => h.x));
  const divFromFront = Math.min(...div.holes.filter((h) => h.kind === "shelf").map((h) => h.x));
  assert.ok(Math.abs(sideLFromFront - divFromFront) < 0.25, "Vertical divider shelf pin distance from front edge equals Side panel L");

  // Short vertical divider (<330mm height) with 1 shelf centers hole pattern vertically
  const shortSettings = applyMethodWorkshopSettings(baseSettings, baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID)!);
  const shortCab = makeCabinet("custom", 750, 340, 500, "Short Div Cab");
  shortCab.hasFronts = false;
  shortCab.hasBack = true;
  shortCab.rows = [
    {
      id: "r1",
      h: 340,
      columns: [
        mkColumn({ shelves: 1, width: 400 }),
        mkColumn({ shelves: 0, width: 200 }),
      ],
    },
  ];
  const shortParts = generateCabinetParts(shortCab, shortSettings);
  const shortDiv = shortParts.find((p) => p.name === "Vertical divider R1C1")!;
  assert.ok(shortDiv && shortDiv.h < 330, `short divider height ${shortDiv?.h} < 330mm`);
  const shortDivYs = shortDiv.holes.filter((h) => h.kind === "shelf").map((h) => h.y);
  const avgShortY = shortDivYs.reduce((a, b) => a + b, 0) / shortDivYs.length;
  assert.ok(Math.abs(avgShortY - shortDiv.h / 2) < 0.25, `short divider (<330mm) single shelf centers on h/2 (${shortDiv.h / 2}), got ${avgShortY}`);

  // Extract reusable method directly from Cabinet
  const extracted = extractMethodFromCabinet(cab9, migratedSettings, "Cab 9 Method");
  assert.equal(extracted.name, "Cab 9 Method");
  assert.equal(extracted.workshopSettings?.bodyThk, 16.5);
}

// 9. Khazana presets & flush snap-insert placement
{
  const alcove = buildFromCatalogPreset("wardrobe-split-shelf-alcove", {}, [], baseSettings)!;
  const hiddenTower = buildFromCatalogPreset("wardrobe-hidden-drawers-tower", {}, [alcove], baseSettings)!;
  const bookcase = buildFromCatalogPreset("tall-bookcase-display", {}, [alcove, hiddenTower], baseSettings)!;
  const media = buildFromCatalogPreset("media-floating-console", {}, [alcove, hiddenTower, bookcase], baseSettings)!;
  assert.ok(alcove && hiddenTower && bookcase && media, "all 4 Khazana presets build valid cabinets");
  assert.equal(alcove.rows[0]?.columns.length, 2, "Wardrobe Split Shelf + 200mm Alcove creates 2 columns");
  assert.equal(alcove.rows[0]?.columns[1]?.width, 200, "Second alcove column is 200mm wide");

  const cab1: Cabinet = { ...alcove, layout: { x: 0, y: 0 }, plan: { x: 0, z: 0 } };
  const snapFlush = snapCabinetNextInRun(hiddenTower, [cab1], true);
  assert.equal(snapFlush.layoutX, cab1.width, "flush snap places next cabinet at exact right edge without gap");
  assert.equal(snapFlush.planX, cab1.width);
  const snapGap = snapCabinetNextInRun(hiddenTower, [cab1], false);
  assert.equal(snapGap.layoutX, cab1.width + 4, "non-flush snap keeps legacy 4mm gap");
}

// 10. Upgraded labels (offline matrix SVG + FRONT datum), Shop Drawing HTML & Client Quote HTML
{
  const wsSettings = applyMethodWorkshopSettings(baseSettings, baseSettings.manufacturingMethods.find((m) => m.id === WORKSHOP_METHOD_ID)!);
  const cab = buildFromCatalogPreset("wardrobe-split-shelf-alcove", {}, [], wsSettings)!;
  const lbl = labelsHtml([cab], wsSettings);
  assert.ok(lbl.includes('shape-rendering="crispEdges"'), "labelsHtml embeds deterministic offline SVG matrix barcode");
  assert.ok(lbl.includes("FRONT: LEFT (opp Side L)"), "labelsHtml flags Vertical divider opposite-Side-L front datum");

  const shop = shopDrawingHtml([cab], wsSettings, { name: "Villa Test", client: "Client A", ref: "V-1", notes: "" });
  assert.ok(shop.includes("Shop Drawing"), "shopDrawingHtml emits shop drawing sheet");
  assert.ok(shop.includes("Vertical divider R1C1"), "shopDrawingHtml boring table includes Vertical divider R1C1");

  const quote = clientQuoteHtml([cab], wsSettings, {
    project: {
      name: "Quote Test",
      client: "Client B",
      ref: "Q-9",
      notes: "",
      bomCurrency: "USD",
      bomUnitCosts: {
        "Materials::Polyboard WHITE (2440×1220)::sheets": 100,
      },
    },
    markupPct: 25,
    deliveryFee: 50,
    installFee: 150,
    quoteNotes: "Valid for 14 days",
  });
  assert.ok(quote.includes("Client Cabinetry Quote"), "clientQuoteHtml emits commercial client proposal");
  assert.ok(quote.includes("Valid for 14 days"), "clientQuoteHtml embeds quote notes");
  assert.ok(quote.includes("Fabrication & Margin (25%)"), "clientQuoteHtml displays configured markup percentage");
}

// 11. Shop methods: عزات ابو رياش (sides full height) & محمد القرناوي (900×800×575 → Top/Bot 900×575, L/R 767×575, total depth 580 with 5mm back veneer)
{
  const methods = migrateManufacturingMethods(undefined);
  const izzatMethod = methods.find((m) => m.id === IZZAT_METHOD_ID)!;
  const qarnawiMethod = methods.find((m) => m.id === QARNAWI_METHOD_ID)!;
  assert.ok(izzatMethod && izzatMethod.name === "عزات ابو رياش", "عزات ابو رياش method is seeded");
  assert.ok(qarnawiMethod && qarnawiMethod.name === "محمد القرناوي", "محمد القرناوي method is seeded");
  assert.equal(izzatMethod.defaultDrawerProfileId, "universal-standard", "عزات ابو رياش defaults to Universal slide brand");
  assert.equal(qarnawiMethod.defaultDrawerProfileId, "universal-standard", "محمد القرناوي defaults to Universal slide brand");

  const qarnawiSettings = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: qarnawiMethod.id }, qarnawiMethod);
  const qBox = { ...makeCabinet("doorBase", 900, 800, 575, "Qarnawi-900", qarnawiSettings), hasToeKick: false, hasFronts: true, hasBack: true };
  qBox.rows[0]!.h = 800;
  assert.equal(carcassDepth(qBox, qarnawiSettings), 575, "محمد القرناوي keeps entered carcass depth 575mm");
  assert.equal(totalCabinetDepth(qBox, qarnawiSettings), 575 + 5 + qarnawiSettings.mdfThk, "محمد القرناوي adds 5mm back veneer + front MDF door outside carcass");

  const qRawParts = generateCabinetParts(qBox, qarnawiSettings);
  const qTop = qRawParts.find((p) => p.panelKey === "top")!;
  const qBot = qRawParts.find((p) => p.panelKey === "bottom")!;
  const qSideL = qRawParts.find((p) => p.panelKey === "side-L")!;
  const qSideR = qRawParts.find((p) => p.panelKey === "side-R")!;
  assert.equal(qTop.w, 900);
  assert.equal(qTop.h, 575);
  assert.equal(qBot.w, 900);
  assert.equal(qBot.h, 575);
  assert.equal(qSideL.w, 575);
  assert.equal(qSideL.h, 767, "Side L height is 800 - 33 = 767");
  assert.equal(qSideR.w, 575);
  assert.equal(qSideR.h, 767, "Side R height is 800 - 33 = 767");

  const qCutListParts = allParts([qBox], qarnawiSettings);
  const cutSideL = qCutListParts.find((p) => p.panelKey === "side-L")!;
  assert.equal(cutSideL.w, 767);
  assert.equal(cutSideL.h, 575);

  const izzatSettings = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: izzatMethod.id }, izzatMethod);
  const iBox = { ...makeCabinet("doorBase", 900, 800, 575, "Izzat-900", izzatSettings), hasToeKick: false, hasFronts: true, hasBack: true };
  iBox.rows[0]!.h = 800;
  const iRawParts = generateCabinetParts(iBox, izzatSettings);
  const iTop = iRawParts.find((p) => p.panelKey === "top")!;
  const iSideL = iRawParts.find((p) => p.panelKey === "side-L")!;
  assert.equal(iSideL.h, 800, "عزات ابو رياش keeps full 800mm side height");
  assert.equal(iTop.w, 867, "عزات ابو رياش keeps top/bottom inside sides (900 - 33 = 867)");
  assert.equal(carcassDepth(iBox, izzatSettings), 575, "عزات ابو رياش keeps entered carcass depth 575mm");
  assert.equal(totalCabinetDepth(iBox, izzatSettings), 575 + 5 + izzatSettings.mdfThk, "عزات ابو رياش adds 5mm back veneer + front MDF door outside carcass");
}

// 12. Full-user calculation audit: Default, عزات ابو رياش, محمد القرناوي, overpass drawers, stacked boxes, kitchen drawer profiles
{
  const methods = migrateManufacturingMethods(undefined);
  assert.equal(DEFAULT_WORKSHOP_USERS.length, 2, "2 seeded workshop users linked to عزات ابو رياش and محمد القرناوي");
  assert.equal(DEFAULT_WORKSHOP_USERS[0]!.name, IZZAT_USER_NAME);
  assert.equal(DEFAULT_WORKSHOP_USERS[0]!.defaultMethodId, IZZAT_METHOD_ID);
  assert.equal(DEFAULT_WORKSHOP_USERS[1]!.name, QARNAWI_USER_NAME);
  assert.equal(DEFAULT_WORKSHOP_USERS[1]!.defaultMethodId, QARNAWI_METHOD_ID);

  // Check every user/method baseline produces valid geometry & zero blocking preflight issues on custom cabinets
  const userConfigs: { label: string; methodId: string; expectTopOver: boolean; expectDepth: number; expectTotalDepth: number }[] = [
    { label: "Default", methodId: DEFAULT_METHOD_ID, expectTopOver: false, expectDepth: 575, expectTotalDepth: 580 },
    { label: IZZAT_USER_NAME, methodId: IZZAT_METHOD_ID, expectTopOver: false, expectDepth: 575, expectTotalDepth: 580 },
    { label: QARNAWI_USER_NAME, methodId: QARNAWI_METHOD_ID, expectTopOver: true, expectDepth: 575, expectTotalDepth: 580 },
  ];

  for (const cfg of userConfigs) {
    const method = methods.find((m) => m.id === cfg.methodId)!;
    const s: Settings = applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: cfg.methodId }, method);
    const customCab = makeCabinet("custom", 900, 800, 575, `Audit-${cfg.label}`, s);
    customCab.hasFronts = true;
    customCab.hasBack = true;
    customCab.rows[0]!.columns = [
      {
        ...mkColumn({
          shelves: 1,
          drawers: [
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 }),
            mkDrawer(200, { slideDepthCm: 50 }),
          ],
        }),
      },
    ];

    assert.equal(effectiveCarcassDepth(customCab, s), cfg.expectDepth, `${cfg.label}: carcass depth = ${cfg.expectDepth}`);
    assert.equal(totalCabinetDepth(customCab, s), cfg.expectTotalDepth, `${cfg.label}: total cabinet depth = ${cfg.expectTotalDepth}`);
    const cabNoBack = { ...customCab, hasBack: false };
    assert.equal(totalCabinetDepth(cabNoBack, s), cfg.expectDepth, `${cfg.label}: no-back total depth stays ${cfg.expectDepth}`);
    const parts = generateCabinetParts(customCab, s);
    const sideL = parts.find((p) => p.panelKey === "side-L")!;
    const sideR = parts.find((p) => p.panelKey === "side-R")!;
    const top = parts.find((p) => p.panelKey === "top")!;
    const bottom = parts.find((p) => p.panelKey === "bottom")!;

    // Verify all holes stay inside panel bounds for every user method
    for (const part of parts) {
      for (const h of part.holes) {
        assert.ok(h.x >= 0 && h.x <= part.w, `${cfg.label} ${part.name} hole x=${h.x} inside [0, ${part.w}]`);
        assert.ok(h.y >= 0 && h.y <= part.h, `${cfg.label} ${part.name} hole y=${h.y} inside [0, ${part.h}]`);
      }
    }

    if (cfg.expectTopOver) {
      // Top & bottom span 900x575, L/R shrink by 33mm -> 767x575
      assert.equal(top.w, 900);
      assert.equal(bottom.w, 900);
      assert.equal(sideL.h, 767);
      assert.equal(sideR.h, 767);
      // Verify top drawer slide holes are not artificially clamped below sides.L.h - 12 (should reach > 755mm when body=16.5)
      const slideYs = sideL.holes.filter((h) => h.kind === "slide").map((h) => h.y);
      assert.ok(slideYs.length > 0, "محمد القرناوي emits drawer slide bores");
      assert.ok(Math.max(...slideYs) <= sideL.h, "slide bores remain inside overpass side panel height");
    } else {
      assert.equal(sideL.h, 800);
      assert.equal(top.w, 867);
      assert.equal(bottom.w, 867);
    }

    const cabIssues = validateCabinet(customCab, s);
    assert.equal(cabIssues.filter((i) => i.level === "err").length, 0, `${cfg.label} passes validateCabinet without errors`);
    const prodIssues = collectProductionIssues([customCab], s);
    assert.equal(prodIssues.filter((i) => i.level === "error").length, 0, `${cfg.label} passes preflight without blocking errors`);
  }

  // Stacked boxes with grooved-back + Euro Minifix + legs plinth
  const euroMethod = methods.find((m) => m.id === "method-euro-minifix")!;
  const euroSettings: Settings = { ...baseSettings, activeMethodId: euroMethod.id };
  const stackedCab = makeCabinet("tall", 800, 2100, 600, "Stacked Euro Tower", euroSettings);
  stackedCab.hasToeKick = true;
  stackedCab.stack = [1300, 700];
  stackedCab.rows = [
    { id: "r1", h: 1300, box: 0, columns: [mkColumn({ shelves: 2 })] },
    { id: "r2", h: 700, box: 1, columns: [mkColumn({ shelves: 1 })] },
  ];
  const stackedParts = generateCabinetParts(stackedCab, euroSettings);
  const backB1 = stackedParts.find((p) => p.name === "Back B1");
  const backB2 = stackedParts.find((p) => p.name === "Back B2");
  assert.ok(backB1 && backB2, "stacked boxes emit Back B1 and Back B2");
  const topB1 = stackedParts.find((p) => p.name === "Top B1")!;
  const sideLB1 = stackedParts.find((p) => p.name === "Side panel L B1")!;
  assert.ok(topB1.grooves.some((g) => g.kind === "back-groove"), "stacked box Top B1 receives back-groove");
  assert.ok(sideLB1.grooves.some((g) => g.kind === "back-groove"), "stacked box Side panel L B1 receives back-groove");
  assert.ok(!stackedParts.some((p) => p.name.startsWith("Toe kick")), "legs plinth omits stacked toe-kick wood parts");
  const euroHw = fittingHardwareBom([stackedCab], euroSettings);
  const minifixItem = euroHw.find((r) => r.item.includes("Minifix"));
  assert.ok(minifixItem && minifixItem.qty >= 16, `stacked 2-box cabinet multiplies Minifix cams (${minifixItem?.qty})`);

  // Kitchen drawer profile inheritance from method.defaultDrawerProfileId + sameConfig identity
  const customDrawerMethod = { ...methods.find((m) => m.id === QARNAWI_METHOD_ID)!, defaultDrawerProfileId: BLUM_PROFILE_ID };
  const profSettings: Settings = applyMethodWorkshopSettings(
    { ...baseSettings, manufacturingMethods: [...methods.filter((m) => m.id !== QARNAWI_METHOD_ID), customDrawerMethod], activeMethodId: QARNAWI_METHOD_ID },
    customDrawerMethod,
  );
  const kitchenCab = makeCabinet("cooktopBase", 600, 720, 560, "Kitchen-Profile-Check", profSettings);
  kitchenCab.isKitchen = true;
  const db = drawerBoxDims(567, kitchenCab.rows[0]!.columns[0]!.drawers[0]!, profSettings, kitchenCab);
  assert.equal(db.profile.id, BLUM_PROFILE_ID, "kitchen drawer inherits method.defaultDrawerProfileId");

  const cabA = makeCabinet("custom", 600, 720, 560, "CabA", profSettings);
  const cabB = { ...makeCabinet("custom", 600, 720, 560, "CabB", profSettings), backMaterial: "plywood" as const };
  assert.equal(sameConfig(cabA, cabB), false, "sameConfig distinguishes cabinets with different backMaterial");
}

// 13. Universal 3-part toe kick, per-cabinet kickHeight, & محمد القرناوي exclusive shelf standard
{
  const methods = migrateManufacturingMethods(undefined);
  const checkMethods = [DEFAULT_METHOD_ID, WORKSHOP_METHOD_ID, IZZAT_METHOD_ID, QARNAWI_METHOD_ID];

  for (const mId of checkMethods) {
    const method = methods.find((m) => m.id === mId)!;
    const s = migrateSettings(applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: mId }, method));
    assert.equal(s.kickInNesting, true, `${method.name}: kickInNesting enabled for all users`);

    // 800 x 575, 16.5mm body, 100mm toe kick -> front 790x100, sides 483.5x100 (qty 2)
    const cab = makeCabinet("doorBase", 800, 820, 575, `Kick-${mId}`, s, { kickHeight: 100, hasToeKick: true });
    assert.equal(boxHeight(cab, s), 720);
    assert.equal(kickH(cab, s), 100);

    const raw = generateCabinetParts(cab, s);
    const rawFront = raw.find((p) => p.panelKey === "kick-front");
    const rawSides = raw.find((p) => p.panelKey === "kick-side");
    assert.ok(rawFront && rawFront.w === 790 && rawFront.h === 100 && rawFront.qty === 1, `${method.name}: raw kick front 790x100 (got ${rawFront?.w}x${rawFront?.h})`);
    assert.ok(rawSides && rawSides.w === 483.5 && rawSides.h === 100 && rawSides.qty === 2, `${method.name}: raw kick sides 483.5x100 x2 (got ${rawSides?.w}x${rawSides?.h} x${rawSides?.qty})`);

    const cut = allParts([cab], s);
    const kickFront = cut.find((p) => p.panelKey === "kick-front");
    const kickSides = cut.find((p) => p.panelKey === "kick-side");
    assert.ok(kickFront && Math.max(kickFront.w, kickFront.h) === 790 && Math.min(kickFront.w, kickFront.h) === 100 && kickFront.qty === 1, `${method.name}: cut kick front 790x100 (got ${kickFront?.w}x${kickFront?.h})`);
    assert.ok(kickSides && Math.max(kickSides.w, kickSides.h) === 483.5 && Math.min(kickSides.w, kickSides.h) === 100 && kickSides.qty === 2, `${method.name}: cut kick sides 483.5x100 x2 (got ${kickSides?.w}x${kickSides?.h} x${kickSides?.qty})`);

    const groups = nestParts(cut, s);
    const nestedParts = groups.flatMap((g) => g.sheets.flatMap((sh) => sh.placed));
    assert.ok(nestedParts.some((pl) => pl.part.name.includes("Toe kick front")), `${method.name}: toe kick front included in nesting`);
    assert.equal(nestedParts.filter((pl) => pl.part.name.includes("Toe kick side")).length, 2, `${method.name}: both toe kick sides included in nesting`);

    const dxf = buildDxf([cab], s, null, true);
    assert.ok(dxf.includes("Toe kick front") && dxf.includes("Toe kick side"), `${method.name}: toe kick emitted in DXF`);
  }

  // Per-cabinet kickHeight overrides & row preservation
  const sDefault = migrateSettings({ ...baseSettings, kickHeight: 100 });
  const cabNoKick = makeCabinet("base", 800, 720, 575, "NoKick", sDefault, { kickHeight: 0, hasToeKick: false });
  assert.equal(kickH(cabNoKick, sDefault), 0);
  assert.equal(boxHeight(cabNoKick, sDefault), 720);
  assert.ok(!allParts([cabNoKick], sDefault).some((p) => p.name.includes("Toe kick")), "kickHeight=0 omits toe kick parts");

  const cab120 = makeCabinet("base", 800, 840, 575, "Kick120", sDefault, { kickHeight: 120, hasToeKick: true });
  assert.equal(kickH(cab120, sDefault), 120);
  assert.equal(boxHeight(cab120, sDefault), 720);
  assert.equal(cab120.rows[0]!.h, 720, "box height / interior rows stay 720 when kickHeight is 120");
  const front120 = allParts([cab120], sDefault).find((p) => p.panelKey === "kick-front");
  assert.ok(front120 && Math.max(front120.w, front120.h) === 790 && Math.min(front120.w, front120.h) === 120, "per-cabinet kickHeight=120 controls part height");
  assert.equal(sameConfig(cabNoKick, cab120), false, "sameConfig distinguishes different kickHeight values");

  // Wall unit never gets toe kick even if kickHeight passed
  const wallCab = makeCabinet("wall", 800, 720, 350, "WallUnit", sDefault, { kickHeight: 100, hasToeKick: true });
  assert.equal(kickH(wallCab, sDefault), 0);
  assert.ok(!allParts([wallCab], sDefault).some((p) => p.name.includes("Toe kick")), "wall unit omits toe kick");

  // محمد القرناوي exclusive shelf & boring standard vs عزات ابو رياش in the same project
  const qMethod = methods.find((m) => m.id === QARNAWI_METHOD_ID)!;
  const qSettings = migrateSettings(applyMethodWorkshopSettings({ ...baseSettings, activeMethodId: QARNAWI_METHOD_ID }, qMethod));
  assert.equal(qSettings.shelfFrontSetback, 20);
  assert.equal(qSettings.shelfGapMin, 400);
  assert.equal(qSettings.shelfGapMax, 450);
  assert.equal(qSettings.shelfGapTarget, 425);
  assert.equal(qSettings.shelfHolesPerSide, 1);
  assert.equal(qSettings.shelfHoleCenter, 59);

  // Automatic shelf count at 900mm height -> Qarnawi targets 425mm (1 shelf), Izzat targets 325mm (2 shelves)
  assert.equal(recommendedShelves(900, qSettings), 1, "Qarnawi recommends 1 shelf for 900mm height (~442mm gap in 400-450 range)");

  const qShelfCab = makeCabinet("doorBase", 800, 900, 575, "QarnawiShelfCab", qSettings, { kickHeight: 0, hasToeKick: false });
  qShelfCab.hasFronts = true;
  qShelfCab.hasBack = true;
  qShelfCab.methodId = QARNAWI_METHOD_ID;
  qShelfCab.rows[0]!.h = 900;
  qShelfCab.rows[0]!.columns = [mkColumn({ shelves: 1 })];

  const iShelfCab = makeCabinet("doorBase", 800, 900, 575, "IzzatShelfCab", qSettings, { kickHeight: 0, hasToeKick: false });
  iShelfCab.hasFronts = true;
  iShelfCab.hasBack = true;
  iShelfCab.methodId = IZZAT_METHOD_ID;
  iShelfCab.rows[0]!.h = 900;
  iShelfCab.rows[0]!.columns = [mkColumn({ shelves: 1 })];

  // Qarnawi shelf depth = D - 20; pin holes: 1 per edge at X=59 and X=D-59
  const qParts = generateCabinetParts(qShelfCab, qSettings);
  const qShelf = qParts.find((p) => p.name.startsWith("Shelf"))!;
  const qSideL = qParts.find((p) => p.panelKey === "side-L")!;
  const qShelfHoles = qSideL.holes.filter((h) => h.kind === "shelf");
  assert.equal(qShelf.h, qSideL.w - 20, "Qarnawi shelf depth = carcass depth - 20mm");
  assert.equal(qShelfHoles.length, 2, "Qarnawi drills 1 pin hole front + 1 pin hole back per shelf (2 total on Side L)");
  assert.ok(qShelfHoles.some((h) => h.x === 59) && qShelfHoles.some((h) => h.x === qSideL.w - 59), "Qarnawi shelf holes centered at 59mm from front and rear edges");
  assert.equal(validateCabinet(qShelfCab, qSettings).filter((v) => v.msg.includes("Shelf spacing")).length, 0, "Qarnawi 900mm 1-shelf spacing passes 400-450mm validation without warning");

  // Izzat cabinet in the same Qarnawi project keeps Izzat's standard (5mm setback, 3 holes per edge at 39mm)
  const iParts = generateCabinetParts(iShelfCab, qSettings);
  const iShelf = iParts.find((p) => p.name.startsWith("Shelf"))!;
  const iSideL = iParts.find((p) => p.panelKey === "side-L")!;
  const iShelfHoles = iSideL.holes.filter((h) => h.kind === "shelf");
  assert.equal(iShelf.h, iSideL.w - 5, "Izzat shelf depth = carcass depth - 5mm even when active project method is Qarnawi");
  assert.equal(iShelfHoles.length, 6, "Izzat keeps 3 pin holes per side edge (6 total on Side L)");
  assert.ok(iShelfHoles.some((h) => h.x === 39), "Izzat keeps 39mm edge setback");
}

console.log("PASS polyboard: workshop 16.5mm method, cab #9 divider alignment/centering, Khazana presets, shop drawing, client quote, and all-user audit");

