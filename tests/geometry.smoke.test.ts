import { modelBounds } from "../src/three/bounds";
import { layout3DCabs } from "../src/lib/layout3d";
import { DEFAULT_PLY_ID, DEFAULT_SETTINGS, applyWaste, bomOrderQty, bomWasteItem, doorHingeCount, duplicateCabinet, makeCabinet, migrateSettings, mkDrawer, plyMaterialById, wastePctOf } from "../src/lib/defaults";
import { buildDxf, buildDxfForSheet } from "../src/lib/dxf";
import { buildFrontSvg, buildSideSvg, layoutCabs, overlapBoxes, panelPositions } from "../src/tabs/View2DTab";
import { bomReportHtml, cutListCsv, frontElevationHtml, frontElevationDxf, frontElevationSvg, projectJson, readProjectFile } from "../src/lib/export";
import { explodedReportHtml } from "../src/lib/explodedReport";
import { bomCostKey, formatBomMoney, normalizeBomCurrency, sanitizeBomUnitCosts } from "../src/lib/bomCosting";
import * as THREE from "three";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { allParts, allPartsMerged, allProjectPartsMerged, applyManualRotation, backThkOf, bandLengthMm, canonicalPartId, carcassDepth, coverCenterX, coverPanelDims, doorDims, doorMaterial, drillOps, frontThk, fullDoorAutoDims, generateCabinetParts, generatePanelParts, glassDoorRefs, kickH, partToggleId, railShelfYs, resolveSlidePatternX, rotatePartManual, rotatePartOnce, stackOn, stackedHeights, totalBandingM, validateCabinet } from "../src/lib/model";
import type { Cabinet, PanelItem, Part } from "../src/types";
import { nestParts, layoutIsValid, sheetDimsFor, drawerSlideGrooveGeometry, computeSafeWholeSheetShift, computeSheetShiftSlack, NEST_SHIFT_HEADROOM_MM } from "../src/lib/nesting";
import type { Settings } from "../src/types";
import { buildCabinetGroup } from "../src/three/scene";
import { captureCabinetShots } from "../src/lib/cabShots";
import { reNestUnlockedPartsOnSheet } from "../src/lib/camEngine";
import { cncSheetDefaultStartNodes } from "../src/lib/gcode";
import { createIzzat12ToolPreset, createQarnawi20ToolPreset, safeMarginForCutBit } from "../src/lib/atcTools";
import { defaultManufacturingMethods, IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "../src/lib/polyboard";
import { generateToolpaths } from "../src/lib/toolpath";
import { runCncValidation } from "../src/lib/cncValidation";

/* Node has no DOM — scene.ts bakes textures / label sprites on a 2D canvas.
 * A minimal stub keeps those code paths alive in the smoke suite. */
(globalThis as any).document = {
  createElement: () => {
    const ctx = {
      font: "", fillStyle: "", strokeStyle: "", lineWidth: 1, textAlign: "", textBaseline: "",
      createLinearGradient: () => ({ addColorStop: () => {} }),
      fillRect: () => {}, clearRect: () => {}, fill: () => {}, beginPath: () => {},
      moveTo: () => {}, lineTo: () => {}, stroke: () => {}, ellipse: () => {}, arc: () => {},
      rect: () => {}, roundRect: () => {}, fillText: () => {}, strokeText: () => {},
      measureText: (t: string) => ({ width: (t || "").length * 30 }),
    };
    return { width: 0, height: 0, style: {}, getContext: () => ctx };
  },
};

/* Geometry-engine regression suite — run with `npm test`. */

let failures = 0;
const check = (label: string, ok: boolean, detail = "") => {
  if (ok) console.log("  PASS  " + label);
  else {
    failures++;
    console.log("  FAIL  " + label + (detail ? " — " + detail : ""));
  }
};

const S: Settings = { ...DEFAULT_SETTINGS };

/* 1 — toe kick: front = width − 10, sides = outer depth − 75 − bodyThk (×2) */
{
  const c = makeCabinet("base", 600, 720, 600, "KickTest");
  c.hasToeKick = true;
  const parts = allParts([c], S);
  const kick = parts.filter((p) => p.name.includes("Toe kick"));
  const front = kick.find((p) => p.name.includes("front"));
  const side = kick.find((p) => p.name.includes("side"));
  check("kick exists on base unit", kick.length >= 2, `${kick.length}`);
  check("kick height = setting", !!front && Math.min(front.w, front.h) === S.kickHeight, `${front?.w}×${front?.h}`);
  check("kick front w = 600−10", !!front && Math.max(front.w, front.h) === 590, `${front?.w}×${front?.h}`);
  check(
    "kick side w = D−75−bodyThk",
    !!side && Math.min(side.w, side.h) === S.kickHeight && Math.max(side.w, side.h) === Math.round((c.depth - 75 - S.bodyThk) * 10) / 10 && side.qty === 2,
    `${side?.w}×${side?.h} qty=${side?.qty}`,
  );
  check("no kick on wall unit", allParts([makeCabinet("wall", 800, 720, 350, "W")], S).every((p) => !p.name.includes("Toe kick")));
  check("kickH helper", kickH(c, S) === S.kickHeight && kickH(makeCabinet("wall", 800, 720, 350, "W"), S) === 0);
}

/* 2 — stacked boxes: 2 boxes = 4 sides + 2 tops + 2 bottoms + 2 backs */
{
  const c = makeCabinet("tall", 720, 2800, 600, "Wardrobe");
  c.hasToeKick = true;
  c.stack = [2000, 800];
  c.rows = [
    { id: "r1", h: 2000 - S.kickHeight, box: 0, columns: [] },
    { id: "r2", h: 800, box: 1, columns: [] },
  ];
  const parts = allParts([c], S);
  const named = (n: string) => parts.filter((p) => p.name.toLowerCase().includes(n.toLowerCase()) && !p.name.toLowerCase().includes("kick"));
  check("stacked: 4 side panels", named("Side").length === 4, `${named("Side").length}`);
  check("stacked: 2 tops", named("Top").length === 2, `${named("Top").length}`);
  check("stacked: 2 bottoms", named("Bottom").length === 2, `${named("Bottom").length}`);
  check("stacked: 2 backs", named("Back").length === 2, `${named("Back").length}`);
  check("stacked: no validation errors", validateCabinet(c, S).filter((v) => v.level === "err").length === 0);
  check("stackedHeights", JSON.stringify(stackedHeights(c)) === "[2000,800]");
  check("stackOn", stackOn(c) === true);
}

/* 3 — slide-hole pattern: 35cm drawer → 4 holes per side panel, within bounds */
{
  const c = makeCabinet("base", 600, 720, 560, "Drw");
  const z = c.rows[0].columns[0];
  z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  z.door = null;
  const ops = drillOps([c], S).filter((o) => o.type === "slide");
  const per = S.slideHolePatterns["35"].length;
  check("slide holes = pattern × 2 side panels", ops.length === per * 2, `${ops.length} vs ${per * 2}`);
  // every hole must be inside the side panel bounds (rotation-safe check)
  const sides = allParts([c], S).filter((p) => p.name.toLowerCase().includes("side"));
  const inside = ops.every((o) => sides.some((sp) => o.x >= 0 && o.y >= 0 && o.x <= Math.max(sp.w, sp.h) && o.y <= Math.max(sp.w, sp.h)));
  check("slide holes within panel bounds", inside);
}

/* 4 — shelf pins: 2 shelves → 24 pins (2 shelves × 2 sides × 3 per row × 2) */
{
  const c = makeCabinet("base", 600, 720, 560, "Shf");
  const z = c.rows[0].columns[0];
  z.shelves = 2;
  z.drawers = [];
  c.rows[0].columns = [z];
  const ops = drillOps([c], S).filter((o) => o.type === "shelf");
  const per = 2 * 2 * Math.max(1, Math.round(S.shelfHolesPerSide)) * 2;
  check("shelf pins count", ops.length === per, `${ops.length} vs ${per}`);
}

/* ============ default cabinet interiors: drawer base + oven tower ============ */
{
  const base = makeCabinet("base", 600, 720, 560, "DefaultBase");
  const baseDrawers = base.rows[0].columns[0].drawers;
  check("base default has three drawers (Front MDF OFF by default)", baseDrawers.length === 3 && baseDrawers.every((drawer) => !drawer.frontMdf) && !base.hasFronts);
  check("base drawer fronts fill the cabinet section", baseDrawers.reduce((sum, drawer) => sum + drawer.frontHeight, 0) === base.rows[0].h);
  const tall = makeCabinet("tall", 600, 2100, 560, "DefaultOvenTower");
  check("oven tower has standard drawer and appliance zones", JSON.stringify(tall.rows.map((section) => section.h)) === "[300,300,600,400,500]");
  check("oven tower has two 300mm drawers (Front MDF OFF by default)", tall.rows.slice(0, 2).every((section) => section.columns[0].drawers[0]?.frontHeight === 300 && !section.columns[0].drawers[0]?.frontMdf));
  check("oven and microwave zones are open", [tall.rows[2], tall.rows[3]].every((section) => section.columns[0].drawers.length === 0 && section.columns[0].shelves === 0));
  check("oven tower top storage has a shelf", (tall.rows[4]?.columns[0].shelves ?? 0) > 0);
  const doorBase = makeCabinet("doorBase", 600, 720, 560, "DefaultDoorBase");
  check("door base has double doors and a shelf (hasFronts OFF by default)", doorBase.rows[0].columns[0].door?.type === "double" && doorBase.rows[0].columns[0].shelves > 0 && !doorBase.hasFronts);
  const sinkBase = makeCabinet("sinkBase", 900, 720, 560, "DefaultSinkBase");
  check("sink base has double doors and clear interior", sinkBase.rows[0].columns[0].door?.type === "double" && sinkBase.rows[0].columns[0].shelves === 0);
  const cooktopBase = makeCabinet("cooktopBase", 800, 720, 560, "DefaultCooktopBase");
  const cooktopDrawers = cooktopBase.rows[0].columns[0].drawers;
  check("cooktop base has shallow top and two deep drawers (Front MDF OFF by default)", cooktopDrawers.length === 3 && cooktopDrawers[0].frontHeight < cooktopDrawers[1].frontHeight && cooktopDrawers.every((drawer) => !drawer.frontMdf));
  const openWall = makeCabinet("openWall", 600, 720, 350, "DefaultOpenWall");
  check("open wall cabinet has open shelves", openWall.rows[0].columns[0].shelves >= 2 && !openWall.hasFronts);
  const fridge = makeCabinet("fridgeHousing", 900, 2100, 650, "DefaultFridgeHousing");
  check("fridge housing has 1800mm appliance opening and top storage bay", fridge.rows.map((section) => section.h).join(",") === "1800,300" && fridge.rows[1].columns[0].drawers.length === 0);
}

/* 5 — manual shelf Y: holes land at the given Y */
{
  const c = makeCabinet("base", 600, 720, 560, "ManY");
  const z = c.rows[0].columns[0];
  z.shelves = 1;
  z.drawers = [];
  z.shelfMode = "manual";
  z.shelfPositions = [240];
  const ops = drillOps([c], S).filter((o) => o.type === "shelf");
  // side panels are rotated in the cut list (rotPoint swaps x/y), so the shelf's
  // original Y can appear as either the op's x or y — check both.
  const coords = [...ops.map((o) => Math.round(o.x)), ...ops.map((o) => Math.round(o.y))];
  check("manual shelf Y places pins at 240", coords.includes(240), coords.join(","));
}

/* 6 — banding totals: > 0 for a base cabinet */
{
  const c = makeCabinet("base", 600, 720, 560, "Band");
  const m = totalBandingM([c], S);
  check("banding > 0", m > 0, `${m.toFixed(1)}m`);
}

/* 7 — nesting: MDF uses 1220×3050 sheet, plywood 1220×2440; layouts valid */
{
  const S3050: Settings = { ...S, mdfSheet: "1220x3050" };
  check("mdf sheet 1220×3050", sheetDimsFor("mdf", S3050).w === 1220 && sheetDimsFor("mdf", S3050).h === 3050);
  check("plywood sheet 1220×2440", sheetDimsFor("plywood", S).w === 1220 && sheetDimsFor("plywood", S).h === 2440);
  const c = makeCabinet("tall", 720, 2500, 600, "NestMdf");
  c.hasFronts = true;
  const g = nestParts(allParts([c], S3050), S3050);
  const mdfG = g.find((x) => x.material === "mdf");
  check("long MDF door nests on 1220×3050 sheet", !mdfG || mdfG.sheets.every((s) => s.sheetW === 1220 && s.sheetH === 3050), `sheets=${mdfG?.sheets.length}`);
  if (mdfG) {
    const dims = sheetDimsFor("mdf", S3050);
    const ok = mdfG.sheets.every((s) => layoutIsValid([s], dims.w - 2 * S.sheetMargin, dims.h - 2 * S.sheetMargin));
    check("all MDF sheets overlap-free", ok);
  }
}

/* 8 — cover panels are real parts */
{
  const c = makeCabinet("tall", 720, 2000, 600, "Cov");
  c.covers = [{ id: "c1", side: "L", mat: "mdf" }];
  const parts = allParts([c], S);
  const cover = parts.find((p) => p.name.includes("Cover") || p.name.includes("cover"));
  check("cover panel becomes a part", !!cover, parts.map((p) => p.name).slice(0, 6).join(","));
}

/* 9 — full-height door on stacked boxes yields ONE MDF door */
{
  const c = makeCabinet("tall", 720, 2800, 600, "FullDoor");
  c.hasToeKick = true;
  c.stack = [2000, 800];
  c.hasFronts = true;
  c.rows = [
    {
      id: "r1",
      h: 1900,
      box: 0,
      columns: [
        { id: "c1", width: 720, shelves: 0, drawers: [], door: { type: "single", overlay: "semi", material: "mdf", mdfThk: 18, hingeBrand: "Blum Clip Top", hasHandle: true, handlePos: "center", full: true } },
      ],
    },
    { id: "r2", h: 800, box: 1, columns: [] },
  ];
  const doors = allParts([c], S).filter((p) => p.name.startsWith("Door"));
  check("exactly one full-height door", doors.length === 1, `${doors.length}`);
  if (doors[0]) check("door spans full height", Math.max(doors[0].w, doors[0].h) > 2800 - S.kickHeight - 10, `${doors[0].w}×${doors[0].h}`);
}

/* 10 — universal 35mm hinge: Ø35 cups bored ONLY in the DOOR — the plywood
   side panels carry ZERO hinge holes, and door cups are never exported to DXF */
{
  const c = makeCabinet("base", 600, 720, 560, "Hinge");
  const z = c.rows[0].columns[0];
  z.drawers = [];
  z.door = { type: "single", overlay: "semi", material: "mdf", mdfThk: 18, hingeBrand: "Blum Clip Top", hasHandle: true, handlePos: "center", full: false };
  const parts = allParts([c], S);
  const door = parts.find((p) => p.name.startsWith("Door"));
  const cups = door ? door.holes.filter((h) => h.kind === "hinge") : [];
  check("door has 2× Ø35 hinge cups (auto)", cups.length === 2 && cups.every((h) => h.dia === 35), `${cups.length} cups`);
  const sideCups = parts.filter((p) => p.name.toLowerCase().includes("side")).flatMap((p) => p.holes.filter((h) => h.kind === "hinge"));
  check("plywood side panels have ZERO hinge holes", sideCups.length === 0, `${sideCups.length}`);
  // hinge-count override is respected on the door
  z.door = { ...z.door!, hingeCount: 4 };
  const parts4 = allParts([c], S);
  const door4 = parts4.find((p) => p.name.startsWith("Door"));
  check("hinge-count override → 4 cups", (door4?.holes.filter((h) => h.kind === "hinge").length ?? 0) === 4, `${door4?.holes.filter((h) => h.kind === "hinge").length}`);
}

/* 42 — skipNest: excluded parts drop from nesting + DXF but stay countable */
{
  const c = makeCabinet("base", 600, 720, 560, "SkipNest");
  const base = allParts([c], S);
  check("skipNest: test cabinet has parts", base.length > 1, "parts=" + base.length);
  const skipId = canonicalPartId(base[0]);
  const skipped = allParts([c], S, {}, [], {}, { [skipId]: true });
  check("skipNest: flag attached", skipped[0].skipNest === true, skipped[0].name);
  const noSpareS: Settings = { ...S, spareKickFillEnabled: false };
  const allNest = nestParts(base, noSpareS);
  const skipNestG = nestParts(skipped, noSpareS);
  const allQty = allNest.reduce((a, g) => a + g.partCount, 0);
  const skipQty = skipNestG.reduce((a, g) => a + g.partCount, 0);
  check("skipNest: nesting drops the unchecked part", allQty - skipQty === base[0].qty, "all=" + allQty + " skip=" + skipQty);
  const dxfAll = buildDxf([c], noSpareS, null, false, {}, null, [], {});
  const dxfSkip = buildDxf([c], noSpareS, null, false, {}, null, [], {}, { [skipId]: true });
  check("skipNest: DXF shrinks when a part is excluded", dxfSkip.length < dxfAll.length, "all=" + dxfAll.length + " skip=" + dxfSkip.length);
}
/* 43 — sizeOverride: nest-only size change flows to nesting + DXF, not 3D */
{
  const c = makeCabinet("custom", 600, 720, 560, "SizeOverride");
  const base = allParts([c], S);
  const tgt = base.find((p) => p.shape === "rect");
  check("sizeOverride: test cabinet has rect parts", !!tgt, "parts=" + base.length);
  const sid = canonicalPartId(tgt);
  const ov = { w: tgt.w, h: Math.round((tgt.h + 80) * 10) / 10 };
  const sized = allParts([c], S, {}, [], {}, {}, { [sid]: ov });
  const s = sized.find((p) => p.canonicalId === sid);
  check("sizeOverride: dims applied on the sheet part", !!s && s.w === ov.w && s.h === ov.h, s ? `${s.w}x${s.h}` : "missing");
  check("sizeOverride: flag attached", !!s && !!s.sizeOverride && s.sizeOverride.w === ov.w, "");
  const areaAll = nestParts(base, S).reduce((a, g) => a + g.totalArea, 0);
  const areaOv = nestParts(sized, S).reduce((a, g) => a + g.totalArea, 0);
  check("sizeOverride: nesting area grows with override", areaOv > areaAll, `all=${areaAll.toFixed(0)} ov=${areaOv.toFixed(0)}`);
  const dxfAll2 = buildDxf([c], S, null, false, {}, null, [], {});
  const dxfOv = buildDxf([c], S, null, false, {}, null, [], {}, {}, { [sid]: ov });
  check("sizeOverride: DXF changes with override", dxfOv !== dxfAll2, `${dxfAll2.length}->${dxfOv.length}`);
}
/* 11 — raw project panels (Add-panel feature) flow into allParts like cabinet parts */
{
  const c = makeCabinet("base", 600, 720, 560, "Pn");
  const parts = allParts(
    [c],
    S,
    {},
    [
      { id: "p1", name: "Oak top", w: 600, h: 560, thk: 0, material: "mdf", finish: "oak", grain: true },
      { id: "p2", name: "Ply piece", w: 400, h: 300, thk: 0, material: "plywood" },
    ],
  );
  const oak = parts.find((p) => p.cabName === "Panel" && p.name === "Oak top");
  const ply = parts.find((p) => p.cabName === "Panel" && p.name === "Ply piece");
  check("panel: oak MDF part exists", !!oak, parts.map((p) => p.name).join(","));
  check("panel: thk 0 → MDF auto 19mm", !!oak && oak.thickness === 19, `${oak?.thickness}`);
  check("panel: oak MDF banded + grain locked", !!oak && !!oak.band.top && !!oak.grain);
  check("panel: ply thk 0 → auto 16.5mm + banded", !!ply && ply.thickness === 16.5 && !!ply.band.left, `${ply?.thickness}`);
  check("panel: allParts has no panels by default", allParts([c], S).every((p) => p.cabName !== "Panel"));
}

/* 12 — hinge rule (E): ≤1000→2 · ≤1500→3 · ≤2000→4 · ≤2400→5 · >2400→6,
   cups 140mm from top & bottom with extras evenly in between */
{
  // new bands (replaces the old ≤1000→2 … >2400→6 rule): <900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6
  check("hinges: 899mm → 2", doorHingeCount(899) === 2, `${doorHingeCount(899)}`);
  check("hinges: 900mm → 3 (was 2)", doorHingeCount(900) === 3, `${doorHingeCount(900)}`);
  check("hinges: 1000mm → 3 (was 2)", doorHingeCount(1000) === 3, `${doorHingeCount(1000)}`);
  check("hinges: 1200mm → 3", doorHingeCount(1200) === 3, `${doorHingeCount(1200)}`);
  check("hinges: 1799mm → 3", doorHingeCount(1799) === 3, `${doorHingeCount(1799)}`);
  check("hinges: 1800mm → 4", doorHingeCount(1800) === 4, `${doorHingeCount(1800)}`);
  check("hinges: 2000mm → 4", doorHingeCount(2000) === 4, `${doorHingeCount(2000)}`);
  check("hinges: 2399mm → 4", doorHingeCount(2399) === 4, `${doorHingeCount(2399)}`);
  check("hinges: 2400mm → 5", doorHingeCount(2400) === 5, `${doorHingeCount(2400)}`);
  check("hinges: 2600mm → 5 (was 6)", doorHingeCount(2600) === 5, `${doorHingeCount(2600)}`);
  check("hinges: 2999mm → 5", doorHingeCount(2999) === 5, `${doorHingeCount(2999)}`);
  check("hinges: 3000mm → 6", doorHingeCount(3000) === 6, `${doorHingeCount(3000)}`);
  const c = makeCabinet("tall", 600, 2100, 560, "Hng");
  c.rows = [
    {
      id: "r1",
      h: 2000,
      columns: [
        {
          id: "c1",
          width: 0,
          shelves: 0,
          fixed: false,
          drawers: [],
          door: { type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: 4 },
        },
      ],
    },
  ];
  const door = generateCabinetParts(c, S).find((p) => p.name.startsWith("Door"));
  const cupYs = (door?.holes.filter((h) => h.kind === "hinge").map((h) => Math.round(h.y)) ?? []).sort((a, b) => a - b);
  const dh = door ? Math.max(door.w, door.h) : 0;
  check("cups: 4 hinges → 4 cups", cupYs.length === 4, `${cupYs.length}`);
  check("cups: first at 140 from bottom", cupYs[0] === 140, `${cupYs[0]}`);
  check("cups: last at 140 from top", cupYs.length === 4 && Math.abs(cupYs[3] - (dh - 140)) < 1, `${cupYs[3]} vs ${dh - 140}`);
}

/* 13 — hanging rail bracket pilot holes: centered (part.w/2), 70mm & 102mm from outer top (or divider top), 1mm depth, both users */
{
  const railDia = S.railHoleDiameter ?? 4;
  const izzatS = { ...S, activeMethodId: IZZAT_METHOD_ID, bodyThk: 16.5 };
  const qarnawiS = { ...S, activeMethodId: QARNAWI_METHOD_ID, bodyThk: 16.5 };

  // A) عزات (full-height sides, topOver = false) — 70mm & 102mm from outer top = side top edge
  const cIzzat = makeCabinet("tall", 600, 2400, 560, "RailIzzat");
  cIzzat.rows = [{ id: "r1", h: 2400, columns: [{ id: "c1", width: 0, shelves: 0, fixed: false, drawers: [], door: null, rail: "suits" as const, railHeight: 1100 }] }];
  const izzatParts = generateCabinetParts(cIzzat, izzatS);
  const izzatSideL = izzatParts.find((p) => p.name === "Side panel L")!;
  const izzatSideR = izzatParts.find((p) => p.name === "Side panel R")!;
  const izzatRailL = izzatSideL.holes.filter((h) => h.kind === "rail");
  const izzatRailR = izzatSideR.holes.filter((h) => h.kind === "rail");
  check("rail (عزات): 2 centered Ø4×1mm holes on Side L at h-70 & h-102",
    izzatRailL.length === 2 &&
    izzatRailL.every((h) => h.x === izzatSideL.w / 2 && h.dia === railDia && h.depth === 1) &&
    izzatRailL.some((h) => h.y === izzatSideL.h - 70) &&
    izzatRailL.some((h) => h.y === izzatSideL.h - 102),
    JSON.stringify(izzatRailL));
  check("rail (عزات): 2 centered Ø4×1mm holes on Side R at h-70 & h-102",
    izzatRailR.length === 2 &&
    izzatRailR.every((h) => h.x === izzatSideR.w / 2 && h.dia === railDia && h.depth === 1) &&
    izzatRailR.some((h) => h.y === izzatSideR.h - 70) &&
    izzatRailR.some((h) => h.y === izzatSideR.h - 102),
    JSON.stringify(izzatRailR));

  // B) محمد القرناوي (top over sides, topOver = true, T = 16.5) — 70mm & 102mm from OUTER cabinet top
  const cQarnawi = makeCabinet("tall", 600, 2400, 560, "RailQarnawi");
  cQarnawi.rows = [{ id: "r1", h: 2400, columns: [{ id: "c1", width: 0, shelves: 0, fixed: false, drawers: [], door: null, rail: "suits" as const, railHeight: 1100 }] }];
  const qarnawiParts = generateCabinetParts(cQarnawi, qarnawiS);
  const qSideL = qarnawiParts.find((p) => p.name === "Side panel L")!;
  const qSideR = qarnawiParts.find((p) => p.name === "Side panel R")!;
  const qRailL = qSideL.holes.filter((h) => h.kind === "rail");
  const qRailR = qSideR.holes.filter((h) => h.kind === "rail");
  check("rail (محمد القرناوي): outer-top 70/102mm maps to side h-53.5 & h-85.5, centered, 1mm deep",
    qRailL.length === 2 && qRailR.length === 2 &&
    qRailL.every((h) => h.x === qSideL.w / 2 && h.depth === 1) &&
    qRailR.every((h) => h.x === qSideR.w / 2 && h.depth === 1) &&
    qRailL.some((h) => h.y === qSideL.h + 16.5 - 70) &&
    qRailL.some((h) => h.y === qSideL.h + 16.5 - 102),
    JSON.stringify(qRailL));

  // C) Divided cabinet — vertical divider measures 70mm & 102mm from DIVIDER top and centers on divider width
  const cDiv = makeCabinet("tall", 1000, 2400, 560, "RailDiv");
  cDiv.rows = [{
    id: "r1",
    h: 2400,
    columns: [
      { id: "c1", width: 0, shelves: 0, fixed: false, drawers: [], door: null, rail: "suits" as const },
      { id: "c2", width: 0, shelves: 2, fixed: false, drawers: [], door: null },
    ],
  }];
  const qDivParts = generateCabinetParts(cDiv, qarnawiS);
  const qDiv = qDivParts.find((p) => p.name.startsWith("Vertical divider"))!;
  const qDivRails = qDiv.holes.filter((h) => h.kind === "rail");
  check("rail (divided): divider holes measure from divider top and center on divider.w/2",
    qDivRails.length === 2 &&
    qDivRails.every((h) => h.x === qDiv.w / 2 && h.depth === 1) &&
    qDivRails.some((h) => h.y === qDiv.h - 70) &&
    qDivRails.some((h) => h.y === qDiv.h - 102),
    JSON.stringify(qDivRails));

  // D) Double rail — upper pair at outer top 70/102mm + lower pair 32mm apart at railDouble2
  cIzzat.rows[0].columns[0].rail = "double";
  const dblParts = generateCabinetParts(cIzzat, izzatS);
  const dblL = dblParts.find((p) => p.name === "Side panel L")!.holes.filter((h) => h.kind === "rail");
  check("rail: double → 4 holes per side (top 70/102mm + lower 32mm pair)",
    dblL.length === 4 &&
    dblL.some((h) => h.y === izzatSideL.h - 70) &&
    dblL.some((h) => h.y === izzatSideL.h - 102) &&
    dblL.some((h) => h.y === izzatS.railDouble2) &&
    dblL.some((h) => h.y === izzatS.railDouble2 - 32),
    JSON.stringify(dblL));

  // E) Custom offsets & depth from Settings override defaults
  const customRailS = { ...izzatS, railHoleTopOffset1: 80, railHoleTopOffset2: 120, railHoleDepth: 2.5 };
  cIzzat.rows[0].columns[0].rail = "suits";
  const customL = generateCabinetParts(cIzzat, customRailS).find((p) => p.name === "Side panel L")!.holes.filter((h) => h.kind === "rail");
  check("rail: custom Settings offsets & depth honored",
    customL.length === 2 &&
    customL.every((h) => h.depth === 2.5) &&
    customL.some((h) => h.y === izzatSideL.h - 80) &&
    customL.some((h) => h.y === izzatSideL.h - 120),
    JSON.stringify(customL));

  // F) DXF export routes "rail" holes to existing SHELF_HOLES layer
  const dxfOut = buildDxf([cIzzat], izzatS);
  check("rail: DXF routes rail holes to SHELF_HOLES layer", dxfOut.includes("SHELF_HOLES"), "missing SHELF_HOLES");
}

/* 14 — cover thickness auto (P): thk 0 → MDF 19 / plywood 16.5 */
{
  const c = makeCabinet("tall", 600, 2000, 560, "CovAuto");
  c.covers = [
    { id: "c1", side: "L", mat: "mdf", w: 560, h: 2000, thk: 0 },
    { id: "c2", side: "T", mat: "plywood", w: 600, h: 560, thk: 0 },
    { id: "c3", side: "R", mat: "mdf", w: 560, h: 2000, thk: 25 },
  ];
  const parts = generateCabinetParts(c, S);
  const mdfCover = parts.find((p) => p.name === "Cover panel Left");
  const plyCover = parts.find((p) => p.name === "Cover panel Top");
  const expCover = parts.find((p) => p.name === "Cover panel Right");
  check("cover: MDF thk 0 → auto 19mm", mdfCover?.thickness === 19, `${mdfCover?.thickness}`);
  check("cover: ply thk 0 → auto 16.5mm", plyCover?.thickness === 16.5, `${plyCover?.thickness}`);
  check("cover: explicit thk wins", expCover?.thickness === 25, `${expCover?.thickness}`);
}

/* 15 — Phase 2: rail shelves auto/manual (D) + door manual height override (F) */
{
  const col = { id: "c1", width: 0, shelves: 0, fixed: false, drawers: [] as import("../src/types").DrawerSpec[], door: null, rail: "suits" as const, railHeight: 1000, railShelf: true };
  const autoYs = railShelfYs(col, S, 2000);
  check("railShelf auto: 1000mm space / 250 gap → 3 shelves", autoYs.length === 3, `${autoYs.length}`);
  // 60mm-first rule: shelf #1 pinned at rail + railShelfGap, the REST keeps ≥ minGap
  check("railShelf auto: first shelf at rail + 60", Math.abs(autoYs[0] - 1060) < 0.01, `${autoYs[0]}`);
  check("railShelf auto: every gap after the first ≥ 250", autoYs.slice(1).every((y, i) => y - autoYs[i] >= 249.9), autoYs.map((y) => Math.round(y)).join(","));
  const manYs = railShelfYs({ ...col, railShelfMode: "manual", shelfPositions: [1200, 1600], railShelfCount: 2 }, S, 2000);
  check("railShelf manual: exact Y positions", manYs.length === 2 && manYs[0] === 1200 && manYs[1] === 1600, manYs.map((y) => Math.round(y)).join(","));
  const baseDoor = { type: "single" as const, style: "overlay" as const, swing: "left" as const, material: "mdf" as const, mdfThk: 19, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center" as const };
  const d1 = doorDims(600, 1000, baseDoor, S);
  const d2 = doorDims(600, 1000, { ...baseDoor, hOverride: 800 }, S);
  check("doorDims: auto height from section", Math.abs(d1.h - (1000 - 2 * S.doorGap)) < 0.01, `${d1.h}`);
  check("doorDims: manual H override wins, width untouched", d2.h === 800 && d2.w === d1.w, `${d2.h}/${d2.w}`);
}

/* 16 — Phase 3: glass-door reference holes (H) — dashed, not drilled */
{
  const c = makeCabinet("custom", 600, 620, 560, "Glass");
  c.rows[0].columns[0].door = {
    type: "single",
    style: "overlay",
    swing: "right",
    material: "glass",
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: false,
    handlePos: "center",
  };
  check("glass door: no cut part in allParts", allParts([c], S).every((p) => p.material !== "glass"));
  const refs = glassDoorRefs([c], S);
  check("glass ref: exactly one reference part", refs.length === 1, `${refs.length}`);
  const r0 = refs[0];
  check("glass ref: flagged reference:true", r0?.reference === true);
  check("glass ref: 2 cups for a 614mm leaf", r0?.holes.length === 2, `${r0?.holes.length}`);
  const dw = r0?.w ?? 0;
  check("glass ref: Ø35 cups on the hinged (right) edge", r0?.holes.every((h) => h.dia === S.hingeCupDiameter && Math.abs(h.x - (dw - S.hingeCupEdge)) < 0.01), r0?.holes.map((h) => `${h.x}`).join(","));
  check("glass ref: cups at 140 / dh-140", Math.abs(r0?.holes[0]?.y - 140) < 0.01 && Math.abs((r0?.holes[1]?.y ?? 0) - (r0?.h - 140)) < 0.01, r0?.holes.map((h) => h.y).join(","));
}

/* 17 — Phase 4: DXF keeps the default plywood group (J) + glass reference text (H) */
{
  const c = makeCabinet("custom", 600, 620, 560, "Dxf");
  c.rows[0].columns[0].door = {
    type: "single",
    style: "overlay",
    swing: "left",
    material: "glass",
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: false,
    handlePos: "center",
  };
  const panel: import("../src/types").PanelItem = { id: "p1", name: "RawPanel", w: 400, h: 300, thk: 0, material: "plywood" };
  const dxfDef = buildDxf([c], S, "plywood", true, {}, DEFAULT_PLY_ID, [panel]);
  check("dxf J: default-matId panel kept in the DEFAULT plywood export", dxfDef.includes("RawPanel"));
  check("dxf: no GLASS DOOR REF (BOM only)", !dxfDef.includes("GLASS DOOR") && !dxfDef.includes("NOT DRILLED"));
  check("dxf: Ø35 cup CIRCLEs still excluded", !/0\nCIRCLE\n8\nHINGE_HOLES/.test(dxfDef));
  // strict AutoCAD R12: only core R12 entities, explicit $ACADVER AC1009,
  // banding arrows as closed LINE triangles (LWPOLYLINE does not exist in R12)
  const dxfTypes = new Set<string>();
  const dLines = dxfDef.split("\n");
  for (let i = 0; i + 1 < dLines.length; i += 2) {
    // walk real code/value pairs — a VALUE "0" (layer flags, Z coords) must not
    // be mistaken for an entity marker
    if (dLines[i] === "0" && !["SECTION", "ENDSEC", "TABLE", "LAYER", "ENDTAB", "EOF"].includes(dLines[i + 1])) dxfTypes.add(dLines[i + 1]);
  }
  check("dxf: only core R12 entities (LINE/CIRCLE/TEXT)", [...dxfTypes].every((t) => t === "LINE" || t === "CIRCLE" || t === "TEXT"), [...dxfTypes].join(","));
  check("dxf: declares $ACADVER AC1009 (AutoCAD R12)", dxfDef.includes("$ACADVER\n1\nAC1009"));
  check("dxf: banding arrows drawn as BANDING LINEs", dxfDef.includes("0\nLINE\n8\nBANDING"));
}

/* 18 — Phase 5: bend length = total banded-edge length (I) */
{
  const parts = generateCabinetParts(makeCabinet("custom", 600, 1000, 560, "Bend"), S);
  const side = parts.find((p) => p.name === "Side panel L");
  check("bend: side panel banded on one edge = its length", side ? Math.abs(bandLengthMm(side) - side.h) < 0.01 : false, side ? `${bandLengthMm(side)} vs ${side.h}` : "no side");
  const shelf = parts.find((p) => p.name.startsWith("Shelf"));
  check("bend: shelf front edge = its width", shelf ? Math.abs(bandLengthMm(shelf) - shelf.w) < 0.01 : false, shelf ? `${bandLengthMm(shelf)}` : "no shelf");
  const all4 = side ? ({ ...side, band: { top: true, bottom: true, left: true, right: true } } as Part) : null;
  check("bend: 4 edges = 2w + 2h", all4 ? bandLengthMm(all4) === 2 * all4.w + 2 * all4.h : false);
}

/* 19 — C3: front-view drag persistence — manual layout wins, others reflow (plan drag uses the same commit path) */
{
  const a = makeCabinet("base", 600, 720, 560, "A");
  const b = makeCabinet("base", 600, 720, 560, "B");
  const pos = layoutCabs([a, b]);
  check("front: auto-flow side by side", pos[1].x === 604 && pos[1].y === 0, `${pos[1].x},${pos[1].y}`);
  const b2 = { ...b, layout: { x: 1000, y: 400 } };
  const pos2 = layoutCabs([a, b2]);
  const pa = pos2.find((p) => p.cab.id === a.id)!;
  const pb = pos2.find((p) => p.cab.id === b2.id)!;
  check("front: manual layout wins (dragged cabinet)", pb.x === 1000 && pb.y === 400, `${pb.x},${pb.y}`);
  check("front: unplaced cabinets reflow after the placed one", pa.x === 1604 && pa.y === 0, `${pa.x},${pa.y}`);
  // panels auto-flow after the rightmost cabinet; manual layout wins
  const pp = panelPositions([a, b2], [
    { id: "p1", name: "P1", w: 200, h: 300, thk: 0, material: "mdf" },
    { id: "p2", name: "P2", w: 150, h: 250, thk: 0, material: "mdf", layout: { x: 50, y: 0 } },
  ]);
  check("panels: manual layout first, auto after rightmost", pp[1].x === 50 && pp[0].x === 2244, `${pp[0].x},${pp[1].x}`);
}

/* 20 — D2: dimensioned front elevation export (print/HTML + DXF) */
{
  const a = makeCabinet("base", 600, 720, 560, "A");
  const b = makeCabinet("base", 600, 720, 560, "B");
  const html = frontElevationHtml([a, b]);
  check("elev html: title + mm note", html.includes("Front Elevation — Dimensioned") && html.includes("dimensions in mm"));
  check("elev html: overall width dimension", html.includes(">1204<"));
  check("elev html: chain segments (600 / 4-gap / 600)", html.includes(">600<") && html.includes(">4<"));
  const dxf = frontElevationDxf([a, b]);
  check("elev dxf: 4 layers", ["FLOOR", "ELEVATION", "DIMENSION", "LABEL"].every((l) => dxf.includes(`\n2\n${l}\n`)));
  check("elev dxf: overall text", dxf.includes("1204 OVERALL"));
  check("elev dxf: INSUNITS mm", dxf.includes("$INSUNITS\n70\n4"));
  check("elev dxf: ends with EOF", dxf.trimEnd().endsWith("EOF"));
  const svg = frontElevationSvg([a]);
  check("elev svg: per-cabinet W/H labels", svg.includes(">600<") && svg.includes(">720<"));
  check("elev svg: empty project → empty string", frontElevationSvg([]) === "");
}

/* 21 — E4: OBJ export math — flat clones with baked world matrices under a ×1000 root = millimetres */
{
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); // 1 metre cube
  box.position.set(0.5, 0.5, 0.5);
  box.updateMatrixWorld(true);
  const g = new THREE.Group();
  g.name = "cabinets_mm";
  g.scale.setScalar(1000);
  const c = box.clone();
  c.matrixAutoUpdate = false;
  c.matrix.copy(box.matrixWorld);
  g.add(c);
  g.updateWorldMatrix(true, true);
  const obj = new OBJExporter().parse(g);
  const vs = obj.split("\n").filter((l: string) => l.startsWith("v "));
  const xs = vs.map((l: string) => parseFloat(l.split(" ")[1]));
  const ys = vs.map((l: string) => parseFloat(l.split(" ")[2]));
  check("obj: 24 vertices (8 corners x 3 faces, no dedup)", vs.length === 24, `${vs.length}`);
  check("obj: 1m cube exports as 1000mm", Math.max(...xs) === 1000 && Math.max(...ys) === 1000, `x${Math.max(...xs)} y${Math.max(...ys)}`);
  check("obj: floor corner at origin", xs.includes(0) && ys.includes(0));
}

/* ================= full doors, back material, slot override, reports ================= */
{
  // a second plywood in the library so "back follows material" is observable
  const S2: Settings = {
    ...S,
    plyMaterials: [...(S.plyMaterials ?? []), { id: "ply-baltic", name: "Baltic Birch", color: "#c9a06a", opacity: 1, solid: false }],
  };

  // Phase #3 — Back inherits the cabinet plywood (buildBody)
  const c = makeCabinet("base", 600, 720, 560, "BackMat");
  c.matId = "ply-baltic";
  const back = allParts([c], S2).find((p) => p.name === "Back");
  check("back: carries the cabinet matId", back?.matId === "ply-baltic", `${back?.matId}`);
  check("back: material stays 'back' (banding/grain rules untouched)", back?.material === "back", `${back?.material}`);
  const group = nestParts(allParts([c], S2), S2).find((g) => g.material === "back");
  check("back: nesting groups per plywood, not back@def", group?.matId === "ply-baltic", `${group?.matId}`);

  // Phase #3 — same for stacked boxes (buildStackedBody)
  const st = makeCabinet("base", 600, 1440, 560, "BackMatStack");
  st.matId = "ply-baltic";
  st.stack = [720, 720];
  const backs = allParts([st], S2).filter((p) => p.name.startsWith("Back"));
  check("back stacked: one back per box", backs.length === 2, `${backs.length}`);
  check("back stacked: every box back follows the plywood", backs.every((p) => p.matId === "ply-baltic"), backs.map((p) => String(p.matId)).join(","));

  // default plywood still resolves when the cabinet has no matId
  const dflt = allParts([makeCabinet("base", 600, 720, 560, "BackDef")], S2).find((p) => p.name === "Back");
  check("back: no matId → project default plywood", dflt?.matId === DEFAULT_PLY_ID, `${dflt?.matId}`);
}

/* door W×H auto + override (rule F) */
{
  const mk = (over: Record<string, number>) =>
    ({ type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", ...over }) as any;
  const auto = doorDims(600, 720, mk({}), S);
  check("doorDims: auto h = row − 2×gap", auto.h === 720 - 2 * S.doorGap, `${auto.h}`);
  check("doorDims: auto w = face − 2×gap", auto.w === 600 - 2 * S.doorGap, `${auto.w}`);
  check("doorDims: wAuto/hAuto reported", auto.wAuto === auto.w && auto.hAuto === auto.h, `${auto.wAuto}/${auto.hAuto}`);
  const ovr = doorDims(600, 720, mk({ hOverride: 700, wOverride: 640 }), S);
  check("doorDims: height override wins", ovr.h === 700 && ovr.hAuto === 720 - 2 * S.doorGap, `${ovr.h}`);
  check("doorDims: width override wins", ovr.w === 640 && ovr.wAuto === 600 - 2 * S.doorGap, `${ovr.w}`);
  const dbl = doorDims(600, 720, mk({ type: "double" }), S);
  check("doorDims: double leaf splits the opening", dbl.count === 2 && Math.abs(dbl.wAuto * 2 + S.doorGap - (600 - 2 * S.doorGap)) < 0.51, `${dbl.wAuto}`);
  const fd = fullDoorAutoDims(makeCabinet("base", 600, 1440, 560, "FD"), S);
  check("fullDoor auto dims span the carcass, not the cabinet", fd.hAuto < 1440 && fd.hAuto > 1440 - S.bodyThk * 2 - 2 * S.doorGap - S.kickHeight - 1, `${fd.wAuto}×${fd.hAuto}`);
}

/* per-cabinet slot-from-front override */
{
  const global80 = makeCabinet("base", 600, 720, 560, "SlotG");
  global80.slot = "left";
  const g = allParts([global80], S).find((p) => p.name.startsWith("Side panel L"));
  check("slot: global slotFromFront used by default", !!g && g.note.includes(`${S.slotFromFront}mm from front`), g?.note.slice(-60));

  const c = makeCabinet("base", 600, 720, 560, "SlotC");
  c.slot = "left";
  c.slotFromFront = 120;
  const p = allParts([c], S).find((x) => x.name.startsWith("Side panel L"));
  check("slot: per-cabinet override wins over global", !!p && p.note.includes("120mm from front") && !p.note.includes("80mm from front"), p?.note.slice(-60));
  const gr = p?.grooves.find((x: any) => x.kind === "slot");
  const D = carcassDepth(c, S);
  // allParts rotates every piece once (L↔W), so the depth axis may read on x OR y —
  // what must hold either way: the groove is slotFromFront away from a panel end
  const along = gr ? [Math.abs(gr!.x1 + gr!.x2) / 2, Math.abs(gr!.y1 + gr!.y2) / 2] : [-1];
  const distFromEnd = Math.min(...[along[0], along[1], D - along[0], D - along[1]].map(Math.abs));
  check("slot: groove sits 120mm from the front end of the depth axis", !!gr && Math.abs(distFromEnd - 120) < 0.6, `${Math.round(distFromEnd * 10) / 10} (D=${D})`);
  check("slot: groove width = settings.slotWidth", !!gr && Math.abs(gr!.y2 - gr!.y1 - S.slotWidth) < 0.01, `${gr ? gr!.y2 - gr!.y1 : "-"}`);
}

/* full-door variants (L/R/Double) are parsed, not just "mdf"/"glass" */
{
  const c = makeCabinet("base", 900, 1440, 560, "FullDoor");
  c.stack = [720, 720];
  for (const v of ["mdf-left", "mdf-right", "mdf-double"] as const) {
    c.fullDoor = v;
    const doors = generateCabinetParts(c, S).filter((p) => p.name.startsWith("Door"));
    check(`fullDoor ${v}: one full-height MDF door part per leaf on a stacked box`, doors.length >= 1, `${doors.length}`);
    if (v === "mdf-double") check("fullDoor mdf-double: two leaves", doors.length === 2, `${doors.length}`);
    if (v === "mdf-left") check("fullDoor mdf-left: single leaf", doors.length === 1, `${doors.length}`);
    // the door must span the whole carcass (both boxes), not one box
    if (v === "mdf-left") {
      const full = 720 + 720 - kickH(c, S) - 2 * S.doorGap;
      check("fullDoor leaf covers the stacked boxes", Math.abs(Math.max(doors[0].w, doors[0].h) - full) < 1.5, `${Math.max(doors[0].w, doors[0].h)} vs ${full}`);
    }
  }
  // glass fronts are REFERENCE ONLY — hardware counted, no cut part drilled
  c.fullDoor = "glass-double";
  check("fullDoor glass-*: no plywood/MDF cut part (reference only)", generateCabinetParts(c, S).filter((p) => p.name.startsWith("Door")).length === 0);
  c.fullDoor = "off";
  check("fullDoor off: no cabinet-level door parts", generateCabinetParts(c, S).filter((p) => p.name.startsWith("Door")).length === 0);
}

/* BOM report — drawer boxes gone, shelf pins counted as shelves ×4 */
{
  const c = makeCabinet("base", 600, 720, 560, "BomReport");
  c.rows = [{ id: "r1", h: 720, columns: [{ id: "c1", width: 0, shelves: 2, fixed: false, drawers: [], door: null }] }] as any;
  const parts = allParts([c], S);
  const shelves = parts.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
  check("shelf parts exist for the pin math", shelves === 2, `${shelves}`);
  const html = bomReportHtml([c], S);
  check("report: no 'Drawer boxes' hardware row", !/Drawer boxes/i.test(html));
  check("report: shelf pins use the ×4 rule", html.includes(`${shelves * 4}`) && html.includes("shelves x4"), "");
  check("report: hinge note carries the NEW bands", html.includes("<900-&gt;2") || html.includes("900-1799-&gt;3") || html.includes("900-1799->3"), "");
}

/* exploded per-cabinet report — renders offline, one section per cabinet */
{
  const a = makeCabinet("base", 600, 720, 560, "EXP-A");
  a.rows = [{ id: "r1", h: 720, columns: [{ id: "c1", width: 0, shelves: 1, fixed: false, drawers: [], door: { type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center" } as any }] }] as any;
  const b = makeCabinet("wall", 800, 600, 320, "EXP-B");
  const html = explodedReportHtml([a, b], S, [], {}, { name: "Smoke Project" } as any, null, {});
  check("exploded report: non-trivial html", html.length > 20000, `${Math.round(html.length / 1024)} KB`);
  check("exploded report: one section per cabinet", html.includes("Cabinet 1/2") && html.includes("Cabinet 2/2"), "");
  check("exploded report: exploded + open-door pages", html.includes("Exploded View") && html.includes("Open Door View"), "");
  check("exploded report: per-cabinet panel size table", html.includes("Panel Size Table"), "");
  check("exploded report: drilling map page", html.includes("Drilling Map"), "");
  check("exploded report: vectors only, no external assets", html.includes("<svg") && !/<(script|link)\s+[^>]*src=["']?(https?:)?\/\//i.test(html));
  check("exploded report: table names the plywood, not 'plywood'", html.includes("Plywood") , "");
}

/* 22 — 2D front view: Z is taken from the Plan View; DIFFERENT Z = no overlap */
{
  const a = makeCabinet("base", 600, 720, 560, "ZA");
  const b = makeCabinet("base", 600, 720, 560, "ZB");
  const box = (c: typeof a, x: number, y: number, z: number) => ({
    id: c.id,
    name: c.name,
    x,
    y,
    w: c.width,
    h: c.height,
    z,
  });
  // same depth plane → the X/Y intersection is a real overlap
  check("2D overlap: same Z → overlap flagged", overlapBoxes([box(a, 0, 0, 0), box(b, 200, 0, 0)]).length === 1);
  // different plan Z → different depth planes → NO overlap in the 2D view
  check("2D overlap: different Z (500mm) → NO overlap", overlapBoxes([box(a, 0, 0, 0), box(b, 200, 0, 500)]).length === 0);
  // touching edges on the same plane are NOT overlap (unchanged rule)
  check("2D overlap: touching edges (same Z) → NOT overlap", overlapBoxes([box(a, 0, 0, 0), box(b, 600, 0, 0)]).length === 0);
  // a ≤1mm Z difference is the same plane (floating-point tolerance)
  check("2D overlap: 1mm Z diff = same plane", overlapBoxes([box(a, 0, 0, 0), box(b, 200, 0, 1)]).length === 1);
  // raw panels carry their plan Z through the same rule
  check("2D overlap: panel with different Z → NO overlap", overlapBoxes([box(a, 0, 0, 0), { id: "p1", name: "P", x: 100, y: 0, w: 300, h: 400, z: 80 }]).length === 0);
}

/* 23 — glass doors live in the BOM only (table rows AND the full report),
   while the CNC DXF stays completely glass-free */
{
  // neutral cabinet name — the word "glass" in the DXF is ONLY acceptable if
  // the user named their own cabinet that way
  const c = makeCabinet("custom", 600, 620, 560, "GdCab");
  c.rows[0].columns = [c.rows[0].columns[0]];
  c.rows[0].columns[0].door = {
    type: "single",
    style: "overlay",
    swing: "left",
    material: "glass",
    mdfThk: S.mdfThk,
    hingeBrand: "Universal 35mm",
    hasHandle: false,
    handlePos: "center",
  };
  c.qty = 2; // BOM counts both copies
  const html = bomReportHtml([c], S);
  check("bom report: glass door line present with size", /Glass door - \d+x\d+/.test(html), "no 'Glass door' BOM row");
  check("bom report: glass door qty = cabinet qty (2), ordered exact (no +10%)", /Glass door - \d+x\d+<\/td><td class="num">2<\/td><td class="num"><b>2<\/b><\/td><td>pcs<\/td>/.test(html), "net 2 / order 2 not found");
  check("bom report: glass row notes NOT in DXF", html.includes("NOT in DXF"));
  // and the DXF must not contain the word glass at all (no text, no layer, no label)
  const dxfAll = buildDxf([c], S, null, true);
  check("dxf: zero mentions of glass in every flat export", !/glass/i.test(dxfAll), dxfAll.match(/glass/gi)?.length?.toString() ?? "");
}

/* 24 — banding edges land on the TRUE front edge after auto-rotation.
   Drawer cabinets exposed the bug: the slide holes hug the front edge, but the
   banding marker was drawn on the opposite edge (the remap was inverted). */
{
  const c = makeCabinet("base", 600, 720, 560, "BandEdge");
  const z = c.rows[0].columns[0];
  c.rows[0].columns = [z];
  z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  z.door = null;
  const parts = allParts([c], S);
  const L = parts.find((p) => p.name === "Side panel L")!;
  const R = parts.find((p) => p.name === "Side panel R")!;
  // rotated L: front edge (x=D) maps to y'=0 = BOTTOM; mirrored R: front (x=0) maps to y'=D = TOP
  check("slide hole front edge is explicit after automatic rotation", L.drawerSlideFrontEdge === "bottom" && R.drawerSlideFrontEdge === "top", `${L.drawerSlideFrontEdge}/${R.drawerSlideFrontEdge}`);
  check("band L: front edge = bottom after rotation", L.band.bottom === true && !L.band.top, JSON.stringify(L.band));
  check("band R: front edge = top after rotation (mirrored)", R.band.top === true && !R.band.bottom, JSON.stringify(R.band));
  // slide holes are measured FROM the front edge: on the rotated L panel the
  // front edge is the bottom (ascending Y = the X pattern); on the mirrored R
  // panel it is the top (descending Y = the X pattern). The rear bracket hole
  // legitimately sits past mid-depth (depth×10−33), so compare against the
  // pattern itself instead of "all holes in the front half".
  const pat35 = [...S.slideHolePatterns["35"]].sort((a, b) => a - b);
  const slideY = L.holes.filter((h) => h.kind === "slide").map((h) => h.y).sort((a, b) => a - b);
  check("band L: slide holes measured from the front edge (bottom) = 35cm pattern", JSON.stringify(slideY.map((v) => Math.round(v))) === JSON.stringify(pat35), slideY.join(","));
  const slideYR = R.holes.filter((h) => h.kind === "slide").map((h) => R.h - h.y).sort((a, b) => a - b);
  check("band R: mirrored slide holes measured from the front edge (top) = 35cm pattern", JSON.stringify(slideYR.map((v) => Math.round(v))) === JSON.stringify(pat35), slideYR.join(","));

  const customFront = makeCabinet("base", 600, 720, 560, "CustomSlideFront");
  customFront.rows[0].columns[0].drawers = [{
    id: "custom-front", hidden: false, frontHeight: 220, slideDepthCm: 50, frontMdf: true,
    holePatternX: [80, 160, 280, 420],
  }];
  customFront.rows[0].columns[0].door = null;
  const customParts = allParts([customFront], S);
  const customL = customParts.find((p) => p.name === "Side panel L")!;
  const customR = customParts.find((p) => p.name === "Side panel R")!;
  check("custom slide offsets beyond 60mm keep explicit front edge on both sides",
    customL.drawerSlideFrontEdge === "bottom" && customR.drawerSlideFrontEdge === "top",
    `${customL.drawerSlideFrontEdge}/${customR.drawerSlideFrontEdge}`);
  check("custom left slide holes preserve distances from front",
    JSON.stringify(customL.holes.filter((hole) => hole.kind === "slide").map((hole) => Math.round(hole.y)).sort((a, b) => a - b)) === JSON.stringify([80, 160, 280, 420]));
  check("custom right slide holes preserve distances from mirrored front",
    JSON.stringify(customR.holes.filter((hole) => hole.kind === "slide").map((hole) => Math.round(customR.h - hole.y)).sort((a, b) => a - b)) === JSON.stringify([80, 160, 280, 420]));
}

/* 25 — span panels keep grain along the span (no auto-rotation); oak backs lock
   their grain and orient long-side-first so the nester never rotates them wrong */
{
  const c = makeCabinet("custom", 900, 720, 560, "SpanGrain");
  c.rows[0].columns = [c.rows[0].columns[0]];
  const parts = allParts([c], S);
  const top = parts.find((p) => p.name === "Top")!;
  check("Top keeps w=span (not rotated)", Math.abs(top.w - (900 - 2 * S.bodyThk)) < 0.01 && top.w > top.h, `${top.w}x${top.h}`);
  const shelf = parts.find((p) => p.name.startsWith("Shelf"))!;
  check("Shelf keeps w=span", shelf.w > shelf.h, `${shelf.w}x${shelf.h}`);
  const S2: Settings = { ...S, plyMaterials: [...(S.plyMaterials ?? []), { id: "ply-oak", name: "Oak", color: "#c9a06a", opacity: 1, solid: false }, { id: "ply-white", name: "White", color: "#f2f1ed", opacity: 1, solid: true }] };
  const oak = makeCabinet("custom", 600, 720, 560, "OakBack");
  oak.matId = "ply-oak";
  const backOak = allParts([oak], S2).find((p) => p.name === "Back")!;
  check("oak back: grain locked (follows the oak rule)", backOak.grain === true);
  check("oak back: long side along Length", backOak.w >= backOak.h, `${backOak.w}x${backOak.h}`);
  const wCab = makeCabinet("custom", 600, 720, 560, "WBack");
  wCab.matId = "ply-white";
  const backWhite = allParts([wCab], S2).find((p) => p.name === "Back")!;
  check("white back: grain free (unchanged)", backWhite.grain === false);
}

/* 25b — per-cabinet plywood back: material flips to the carcass board at full
   bodyThk, carcass depth deducts it, stacked boxes follow, veneer stays default */
{
  const S2: Settings = { ...S, bodyThk: 18, backThk: 5, plyMaterials: [...(S.plyMaterials ?? []), { id: "ply-oak", name: "Oak", color: "#c9a06a", opacity: 1, solid: false }] };
  // default: veneer (unchanged behavior)
  const ven = makeCabinet("custom", 600, 720, 560, "VenBack");
  const venBack = allParts([ven], S2).find((p) => p.name === "Back")!;
  check("veneer back (default): material 'back' @ backThk", venBack.material === "back" && venBack.thickness === 5, `${venBack.material}@${venBack.thickness}`);
  check("veneer back (default): carcass depth stays 560mm", Math.abs(carcassDepth(ven, S2) - 560) < 0.01, `${carcassDepth(ven, S2)}`);
  // plywood back override
  const c = makeCabinet("custom", 600, 720, 560, "PlyBack");
  c.backMaterial = "plywood";
  c.matId = "ply-oak";
  const back = allParts([c], S2).find((p) => p.name === "Back")!;
  check("plywood back: material flips to the carcass board", back.material === "plywood", back.material);
  check("plywood back: full carcass thickness (bodyThk)", back.thickness === 18, `${back.thickness}`);
  check("plywood back: follows the cabinet matId", back.matId === "ply-oak", `${back.matId}`);
  check("plywood back: grain locked (oak rule)", back.grain === true);
  check("plywood back: carcass depth stays 560mm", Math.abs(carcassDepth(c, S2) - 560) < 0.01, `${carcassDepth(c, S2)}`);
  // stacked boxes: every box back follows the override
  const st = makeCabinet("custom", 600, 720, 560, "PlyBackStack");
  st.backMaterial = "plywood";
  st.stack = [360, 360];
  const stackBacks = allParts([st], S2).filter((p) => p.name.startsWith("Back"));
  check("plywood back (stacked): both box backs flip to plywood @ 18mm",
    stackBacks.length === 2 && stackBacks.every((b) => b.material === "plywood" && b.thickness === 18),
    stackBacks.map((b) => `${b.name}:${b.material}@${b.thickness}`).join(" · "));
  // helper
  check("backThkOf: plywood override = bodyThk · veneer = backThk", backThkOf(c, S2) === 18 && backThkOf(ven, S2) === 5);
}

/* 25c — glass / aluminum front thickness is a real setting (glassThk, default 19):
   frontThk, doorMaterial and carcassDepth all follow it */
{
  const S2: Settings = { ...S, glassThk: 19 };
  const glass = { material: "glass" } as unknown as Parameters<typeof doorMaterial>[0];
  check("glass front: doorMaterial thickness = glassThk (19)", doorMaterial(glass, S2).thk === 19, `${doorMaterial(glass, S2).thk}`);
  const S3: Settings = { ...S, glassThk: 10 };
  check("glass front: doorMaterial thickness follows the setting (10)", doorMaterial(glass, S3).thk === 10, `${doorMaterial(glass, S3).thk}`);
  const c = makeCabinet("base", 600, 720, 560, "GlassThk");
  c.hasFronts = true;
  c.rows[0].columns[0].door = { id: "g1", type: "hinged", style: "overlay", swing: "left", material: "glass", hingeCount: 2 } as never;
  check("glass front: frontThk = glassThk", frontThk(c, S2) === 19, `${frontThk(c, S2)}`);
  check("glass front: carcass depth stays 560mm (no front/back deduction)", Math.abs(carcassDepth(c, S2) - 560) < 0.01, `${carcassDepth(c, S2)}`);
  check("glass front: default setting is 19mm", S.glassThk === 19);
}

/* 25d — raw panel part numbers + pack: "P5 · name" prefix, duplicate numbers
   auto-suffix (P5-A …), pack flows into qty */
{
  const panels: PanelItem[] = [
    { id: "pn1", name: "Shelf board", w: 600, h: 300, thk: 0, material: "plywood", number: 5, pack: 3 },
    { id: "pn2", name: "Other board", w: 400, h: 300, thk: 0, material: "plywood", number: 5 },
    { id: "pn3", name: "Third", w: 400, h: 300, thk: 0, material: "plywood", number: 5 },
    { id: "pn4", name: "NoNum", w: 400, h: 300, thk: 0, material: "mdf", finish: "white" },
  ];
  const parts = generatePanelParts(panels, S);
  check("panel number: P5 prefix", parts[0].name.startsWith("P5 · "), parts[0].name);
  check("panel duplicate number: P5-A suffix", parts[1].name.startsWith("P5-A · "), parts[1].name);
  check("panel duplicate number: P5-B suffix", parts[2].name.startsWith("P5-B · "), parts[2].name);
  check("panel pack: qty = 3", parts[0].qty === 3, `${parts[0].qty}`);
  check("panel pack: default qty = 1", parts[1].qty === 1, `${parts[1].qty}`);
  check("panel no number: name untouched", parts[3].name === "NoNum", parts[3].name);
  check("panel pack: size/edges untouched", parts[0].w === 600 && parts[0].h === 300 && parts[0].material === "plywood");
}

/* 26 — drawer box parts: NO edge markers in the DXF, but the BOM still counts
   every meter of their tape (band data stays on the part) */
{
  const c = makeCabinet("base", 600, 720, 560, "DrwBand");
  c.rows[0].columns[0].drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: false }];
  c.rows[0].columns[0].door = null;
  const parts = allParts([c], S);
  const side = parts.find((p) => p.name.startsWith("Drawer side"))!;
  check("drawer side still carries band data (BOM counts it)", !!(side.band.top || side.band.bottom || side.band.left || side.band.right), JSON.stringify(side.band));
  const onlyDrawer = { placed: [{ part: side, x: 0, y: 0, w: side.w, h: side.h, rotated: false }] } as unknown as import("../src/lib/nesting").Sheet;
  check("drawer side: zero BANDING markers in DXF", !buildDxfForSheet(onlyDrawer, false, { bandMarkers: true }).includes("BANDING"));
  const sideL = parts.find((p) => p.name === "Side panel L")!;
  const onlySide = { placed: [{ part: sideL, x: 0, y: 0, w: sideL.w, h: sideL.h, rotated: false }] } as unknown as import("../src/lib/nesting").Sheet;
  check("cabinet side: BANDING markers kept", buildDxfForSheet(onlySide, false, { bandMarkers: true }).includes("BANDING"));
}

/* 27 — MDF auto sheet: tall doors nest on 1220×3050 instead of going unplaced */
{
  const c = makeCabinet("tall", 600, 2500, 560, "AutoMdf");
  c.hasFronts = true;
  (c as unknown as { rows: unknown }).rows = [
    { id: "r1", h: 2500, columns: [{ id: "c1", width: 0, shelves: 0, fixed: false, drawers: [], door: { type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center" } }] },
  ];
  const SAuto: Settings = { ...S, mdfSheet: "auto" };
  const mdf = nestParts(allParts([c], SAuto), SAuto).filter((g) => g.material === "mdf");
  check("mdf auto: tall door nested (not unplaced)", mdf.length > 0 && mdf.every((g) => g.unplaced === 0), mdf.map((g) => g.unplaced).join(","));
  check("mdf auto: tall door lands on a 1220×3050 sheet", mdf.some((g) => g.sheets.some((s) => s.sheetW === 1220 && s.sheetH === 3050)), mdf.map((g) => g.sheets.map((s) => `${s.sheetW}×${s.sheetH}`).join("/")).join(" "));
}

// 3D mixed layouts must not stack auto cabinets inside manually placed ones.
{
  const placed = makeCabinet("base", 600, 720, 600, "Placed");
  placed.layout = { x: 0, y: 900 };
  placed.qty = 2;
  const auto = makeCabinet("base", 500, 720, 600, "Auto");
  const pos = layout3DCabs([auto, placed], true, 20);
  check("3D includes every quantity instance", pos.length === 3);
  check("3D auto row starts after ALL placed copies regardless of order", pos[0].x === 1240);
  check("3D preserves manual elevation and copy spacing", pos[1].y === 900 && pos[2].x === 620);
  const row = layout3DCabs([auto, placed], false, 20);
  check("3D auto mode lays out all copies side by side", row.map(p => p.x).join() === "0,520,1140" && row.every(p => p.y === 0));
  placed.layout = { x: NaN, y: 0 };
  check("3D invalid layout falls back to auto row", layout3DCabs([placed, auto], true)[2].x === 1200);
}

// Physical bounds must ignore dimension decorations, including hidden sprites.
{
  const root = new THREE.Group();
  root.scale.setScalar(0.001);
  root.position.x = 2;
  const board = new THREE.Mesh(new THREE.BoxGeometry(600, 720, 560));
  board.position.set(300, 360, -280);
  root.add(board);
  const labels = new THREE.Group();
  labels.visible = false;
  const label = new THREE.Sprite();
  label.position.set(-5000, 9000, 4000);
  label.scale.set(10000, 2000, 1);
  labels.add(label);
  root.add(labels);
  const size = modelBounds(root).getSize(new THREE.Vector3());
  check("3D measurements ignore labels and preserve world scale", Math.abs(size.x - 0.6) < 1e-9 && Math.abs(size.y - 0.72) < 1e-9 && Math.abs(size.z - 0.56) < 1e-9);
  const before = modelBounds(root);
  label.scale.multiplyScalar(100);
  board.visible = false;
  check("3D fit stays stable after label scaling and layer toggles", before.equals(modelBounds(root)));
  check("3D bounds include placement", Math.abs(before.min.x - 2) < 1e-9);
  check("empty 3D bounds remain empty", modelBounds(new THREE.Group()).isEmpty());
}

/* 21b — depth (side) view builds with true depth + height labels */
{
  const c = makeCabinet("base", 600, 720, 560, "SideTest");
  const svg = buildSideSvg([c], S);
  check("side view is an svg", svg.startsWith("<svg") && svg.includes("DEPTH (SIDE) VIEW"));
  check("side view shows depth + height", svg.includes("D 565 (560+5B) × H 720") && svg.includes(">560<"));
  const withPanels = buildSideSvg([c], S, [{ id: "p1", name: "Oak", side: "L", w: 1200, h: 600, thk: 0, material: "mdf", finish: "oak" } as any]);
  check("side view includes raw panels", withPanels.includes("Oak") && withPanels.includes("19 × 600"));
}

/* 27 — T/B cover panels span the cabinet + L/R covers and stay centered
   (growing the width extends BOTH sides equally — cut list + 3D agree) */
{
  const c = makeCabinet("base", 600, 720, 560, "Covers");
  c.covers = [
    { id: "cvL", side: "L", w: 540, h: 700, thk: 18, mat: "mdf" },
    { id: "cvR", side: "R", w: 540, h: 700, thk: 18, mat: "mdf" },
    { id: "cvT", side: "T", w: 400, h: 480, thk: 0, mat: "mdf" }, // thk 0 = auto mdf
    { id: "cvB", side: "B", w: 400, h: 490, thk: 19, mat: "mdf" },
  ] as any;
  const dimsT = coverPanelDims(c, S, c.covers[2], c.covers);
  check("T cover min width = cabinet + L/R cover thicknesses",
    dimsT.w === 636 && dimsT.h === 480 && dimsT.thk === S.mdfThk, `${dimsT.w}×${dimsT.h}×${dimsT.thk}`);
  check("T cover centered on the assembly (equal L/R)", coverCenterX(c, S, c.covers) === 300);
  c.covers[2].w = 800;
  const grown = coverPanelDims(c, S, c.covers[2], c.covers);
  check("raising T cover width grows BOTH sides (center unchanged)",
    grown.w === 800 && coverCenterX(c, S, c.covers) === 300, `${grown.w} @ ${coverCenterX(c, S, c.covers)}`);
  const parts = allParts([c], S);
  const top = parts.find((p) => p.name === "Cover panel Top")!;
  const bot = parts.find((p) => p.name === "Cover panel Bottom")!;
  check("cut list: T cover uses the span size + noRotate + depth as height",
    top.w === 800 && top.h === 480 && top.thickness === S.mdfThk && top.noRotate === true && top.w > top.h, `${top.w}×${top.h} rot=${top.noRotate}`);
  check("cut list: B cover spans too", bot.w === 636 && bot.h === 490 && bot.noRotate === true, `${bot.w}×${bot.h}`);
  const left = parts.find((p) => p.name === "Cover panel Left")!;
  check("cut list: L cover auto-rotates upright (keeps H×D, noRotate off)",
    left.w === 700 && left.h === 540 && !left.noRotate, `${left.w}×${left.h} rot=${left.noRotate}`);
  // nesting: on 1220×2440 sheet, grain runs along Y so a grain-locked plywood
  // T cover aligns its span (618mm) with sheet Y (rotated=true, 480×618)
  const cN = makeCabinet("base", 600, 720, 560, "CovNest");
  cN.matId = "ply-grain";
  cN.covers = [
    { id: "cvL", side: "L", w: 540, h: 700, thk: 18, mat: "plywood" },
    { id: "cvT", side: "T", w: 400, h: 480, thk: 0, mat: "plywood" },
  ] as any;
  const plyG = nestParts(allParts([cN], S), S).find((g) => g.material === "plywood" && g.matId === DEFAULT_PLY_ID);
  const coverPl = plyG?.sheets.flatMap((s) => s.placed).find((p) => p.part.name === "Cover panel Top");
  check("nesting: plywood T cover aligns span along sheet grain (Y on 1220×2440)",
    !!coverPl && coverPl.rotated && coverPl.w === 480 && coverPl.h === 618,
    coverPl ? `${coverPl.w}×${coverPl.h} rot=${coverPl.rotated}` : "unplaced");
  // legacy covers without explicit w/h still produce sensible defaults
  const legacy = makeCabinet("base", 600, 720, 560, "CovLegacy");
  legacy.covers = [{ id: "cvL2", side: "L", thk: 18, mat: "mdf" }, { id: "cvT2", side: "T", thk: 19, mat: "mdf" }] as any;
  const dL = coverPanelDims(legacy, S, legacy.covers[0], legacy.covers);
  const dT = coverPanelDims(legacy, S, legacy.covers[1], legacy.covers);
  check("legacy partial covers default sensibly (L depth×height, T width + L cover)",
    dL.w === 560 && dL.h === 720 && dT.w === 618 && dT.h === 560, `L ${dL.w}×${dL.h} · T ${dT.w}×${dT.h}`);
}

/* 28 — 3D: back panel follows the cabinet plywood material (colour + opacity +
   grain along its long side); drawer MDF front sits on the front face */
{
  // back — wide cabinet (BH ≤ w): grain stays horizontal even for a 90° material
  const wide = makeCabinet("base", 1000, 600, 560, "BackWide");
  wide.matId = "ply-grain";
  const bW = buildCabinetGroup(wide, S).group;
  bW.updateMatrixWorld(true);
  const backW = (() => {
    let hit: THREE.Mesh | null = null;
    bW.traverse((o) => { if ((o as THREE.Mesh).userData?.tag === "back") hit = o as THREE.Mesh; });
    return hit!;
  })();
  const plyOak = plyMaterialById(S, "ply-grain");
  check("3D back uses the cabinet plywood colour",
    !!backW.material && (backW.material as THREE.MeshStandardMaterial).color.equals(new THREE.Color(plyOak.color)));
  check("3D back is textured like non-solid plywood",
    !!(backW.material as THREE.MeshStandardMaterial).map);
  check("3D back (wide) keeps grain along the span (no 90° rotate)",
    Math.abs((backW.material as THREE.MeshStandardMaterial).map!.rotation) < 1e-6);

  // back — tall cabinet: grain runs vertically along the height
  const tall = makeCabinet("wall", 350, 1000, 300, "BackTall");
  tall.matId = "ply-grain";
  const bT = buildCabinetGroup(tall, S).group;
  const backT = (() => {
    let hit: THREE.Mesh | null = null;
    bT.traverse((o) => { if ((o as THREE.Mesh).userData?.tag === "back") hit = o as THREE.Mesh; });
    return hit!;
  })();
  check("3D back (tall) runs grain vertically",
    Math.abs((backT.material as THREE.MeshStandardMaterial).map!.rotation - Math.PI / 2) < 1e-6);

  // back — custom plywood opacity flows through
  const S3: Settings = { ...S, plyMaterials: [...(S.plyMaterials ?? []), { id: "ply-op", name: "Op", color: "#88aa66", opacity: 0.35, solid: false }] };
  const op = makeCabinet("base", 600, 720, 560, "BackOp");
  op.matId = "ply-op";
  const bO = buildCabinetGroup(op, S3).group;
  const backO = (() => {
    let hit: THREE.Mesh | null = null;
    bO.traverse((o) => { if ((o as THREE.Mesh).userData?.tag === "back") hit = o as THREE.Mesh; });
    return hit!;
  })();
  const mO = backO.material as THREE.MeshStandardMaterial;
  check("3D back uses the plywood opacity", mO.transparent === true && Math.abs(mO.opacity - 0.35) < 1e-6, `op=${mO.opacity} trans=${mO.transparent}`);

  // drawer MDF front — visible: flush on the overlay front plane
  const c = makeCabinet("base", 600, 720, 560, "Drw3D");
  c.hasFronts = true;
  c.rows[0].columns[0].drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  c.rows[0].columns[0].door = null;
  const bg = buildCabinetGroup(c, S).group;
  bg.updateMatrixWorld(true);
  const findMdfFront = (root: THREE.Object3D) => {
    let hit: THREE.Mesh | null = null;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.userData?.tag === "drawer" && m.geometry?.type === "BoxGeometry" &&
          Math.abs((m.geometry as THREE.BoxGeometry).parameters.depth - S.mdfThk) < 1e-6) hit = m;
    });
    return hit!;
  };
  const D = carcassDepth(c, S);
  // Pure-carcass depth rule: carcass spans [-c.depth .. -c.depth + D], so front overlay sits at -c.depth + D + mdfThk/2 + doorGap
  const frontWorldZ = -c.depth + D + S.mdfThk / 2 + S.doorGap;
  const vis = findMdfFront(bg);
  const visZ = vis.getWorldPosition(new THREE.Vector3()).z;
  check("3D visible drawer MDF front sits ON the front face",
    Math.abs(visZ - frontWorldZ) < 1e-6, `z=${visZ} expected=${frontWorldZ}`);
  check("3D visible drawer MDF front uses the MDF colour",
    (vis.material as THREE.MeshStandardMaterial).color.equals(new THREE.Color(S.colorMdf)));

  // drawer MDF front — hidden: inlaid INSIDE the carcass so a door closes over it
  const ch = makeCabinet("base", 600, 720, 560, "DrwHide");
  ch.hasFronts = true;
  ch.rows[0].columns[0].drawers = [{ id: "d1", hidden: true, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  ch.rows[0].columns[0].door = null;
  const bh = buildCabinetGroup(ch, S).group;
  bh.updateMatrixWorld(true);
  const hid = findMdfFront(bh);
  const hidZ = hid.getWorldPosition(new THREE.Vector3()).z;
  check("3D hidden drawer MDF front is recessed by hiddenFrontInset",
    Math.abs(hidZ - (frontWorldZ - (S.hiddenFrontInset || 30))) < 1e-6, `z=${hidZ}`);
}

/* 29 — 3D T cover: same span/centre rules as the cut list (grows both sides) */
{
  const c = makeCabinet("base", 600, 720, 560, "Cov3D");
  c.covers = [
    { id: "cvL", side: "L", w: 540, h: 700, thk: 18, mat: "mdf" },
    { id: "cvR", side: "R", w: 540, h: 700, thk: 18, mat: "mdf" },
    { id: "cvT", side: "T", w: 400, h: 480, thk: 0, mat: "mdf" },
  ] as any;
  const b = buildCabinetGroup(c, S).group;
  b.updateMatrixWorld(true);
  let tmesh: THREE.Mesh | null = null;
  b.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry?.type === "BoxGeometry") {
      const p = (m.geometry as THREE.BoxGeometry).parameters;
      if (Math.abs(p.width - 636) < 1e-6 && p.height === S.mdfThk && Math.abs(p.depth - 480) < 1e-6) tmesh = m;
    }
  });
  const pos = tmesh!.getWorldPosition(new THREE.Vector3());
  check("3D T cover spans cabinet + L/R covers (636 × 19 × 480)", !!tmesh);
  check("3D T cover centered on the assembly", Math.abs(pos.x - coverCenterX(c, S)) < 1e-6, `x=${pos.x}`);
  const half = 636 / 2;
  check("3D T cover covers BOTH left (−18) and right (618) cover faces",
    Math.abs(pos.x - half - (-18)) < 1e-6 && Math.abs(pos.x + half - 618) < 1e-6, `edges ${pos.x - half}..${pos.x + half}`);
  check("3D T cover sits on top of the cabinet", Math.abs(pos.y - (c.height + S.mdfThk / 2)) < 1e-6, `y=${pos.y}`);
}


/* ============ manual 90° cut-list rotation (cut list → nesting / DXF / drilling / BOM) ============ */
{
  const c = makeCabinet("base", 600, 720, 560, "Rot");
  const z = c.rows[0].columns[0];
  z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  z.door = null;
  const base = allParts([c], S);
  const sideL = base.find((p) => p.name === "Side panel L")!;
  // canonical id is rotation-invariant — the SAME piece keeps its key either way
  check("rotation: canonical id stable across manual 90°", canonicalPartId(sideL) === canonicalPartId(rotatePartManual(sideL)));
  // manual rotation swaps L/W, keeps every hole inside, remaps band Top→Right
  const man = rotatePartManual(sideL);
  check("rotation: manual 90° swaps W/H", man.w === sideL.h && man.h === sideL.w, `${sideL.w}×${sideL.h} → ${man.w}×${man.h}`);
  check("rotation: slide-hole front edge follows manual rotation", man.drawerSlideFrontEdge === "left", String(man.drawerSlideFrontEdge));
  check("rotation: hole count preserved", man.holes.length === sideL.holes.length);
  check("rotation: every hole stays inside the panel", man.holes.every((h) => h.x >= 0 && h.y >= 0 && h.x <= man.w && h.y <= man.h));
  check("rotation: note marks the manual pass", man.note.includes("manual 90°"), man.note);
  const topBand: Part = { ...sideL, w: 100, h: 200, band: { top: true }, holes: [], grooves: [], outline: [], note: "" };
  check("rotation: band Top→Right through the same map", rotatePartManual(topBand).band.right === true && !rotatePartManual(topBand).band.top);
  // end to end: the override flows through allParts → merge → drillOps
  const rot = { [canonicalPartId(sideL)]: true };
  const rotSide = allParts([c], S, {}, [], rot).find((p) => p.name === "Side panel L")!;
  check("rotation: allParts honors the override", rotSide.w === sideL.h && rotSide.h === sideL.w && rotSide.note.includes("manual 90°"));
  check("rotation: merged list keeps the rotated dims", allPartsMerged([c], S, {}, [], rot).find((p) => p.name === "Side panel L")!.w === sideL.h);
  const ops0 = drillOps([c], S).filter((o) => o.part === "Side panel L" && o.x >= 0);
  const ops1 = drillOps([c], S, {}, [], rot).filter((o) => o.part === "Side panel L" && o.x >= 0);
  check("rotation: drilling sees the same holes, rotated", ops0.length === ops1.length && ops1.every((o) => o.x >= 0 && o.y >= 0 && o.x <= sideL.h && o.y <= sideL.w), `${ops0.length}/${ops1.length}`);
  // nesting + DXF consume the rotated geometry
  const nestIn = allPartsMerged([c], S, {}, [], rot).find((p) => p.name === "Side panel L")!;
  const placed = nestParts([nestIn], S)[0]?.sheets[0]?.placed[0];
  check("rotation: nesting packs the rotated size", !!placed && ((placed.w === nestIn.w && placed.h === nestIn.h) || (placed.w === nestIn.h && placed.h === nestIn.w)), `${placed?.w}×${placed?.h}`);
  const dxf0 = buildDxf([c], S, "plywood", false, {}, S.defaultPlyId, []);
  const dxf1 = buildDxf([c], S, "plywood", false, {}, S.defaultPlyId, [], rot);
  check("rotation: DXF output reflects the override", dxf0.includes("LINE") && dxf0 !== dxf1);
  // empty overrides = byte-identical behaviour to before the feature
  check("rotation: no overrides → unchanged parts", JSON.stringify(allParts([c], S)) === JSON.stringify(applyManualRotation(allParts([c], S), {})));
}

/* ============ drawer bottom veneer follows the cabinet plywood ============ */
{
  const S2: Settings = {
    ...S,
    plyMaterials: [...(S.plyMaterials ?? []), { id: "ply-oak", name: "Oak", color: "#c9a06a", opacity: 1, solid: false }],
  };
  const c = makeCabinet("base", 600, 720, 560, "DrwMat");
  c.matId = "ply-oak";
  const z = c.rows[0].columns[0];
  z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  z.door = null;
  const bottom = allParts([c], S2).find((p) => p.name.includes("Drawer bottom"))!;
  check("drawer bottom: veneer material kept", bottom.material === "back", bottom.material);
  check("drawer bottom: follows the cabinet plywood (oak)", bottom.matId === "ply-oak", `${bottom.matId}`);
  check("drawer bottom: grain locks like the back panel", bottom.grain === true, `${bottom.grain}`);
  const group = nestParts(allParts([c], S2), S2).find((g) => g.material === "back");
  check("drawer bottom: nested with its plywood, not back@def", group?.matId === "ply-oak", `${group?.matId}`);
  const cW = makeCabinet("base", 600, 720, 560, "DrwWhite");
  cW.rows[0].columns[0].drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  cW.rows[0].columns[0].door = null;
  const wBot = allParts([cW], S2).find((p) => p.name.includes("Drawer bottom"))!;
  check("drawer bottom: no matId → project default plywood", wBot.matId === DEFAULT_PLY_ID, `${wBot.matId}`);
}

/* ============ exploded per-cabinet precision: maps drawn from true part geometry ============ */
{
  const c = makeCabinet("base", 600, 720, 560, "ExplPrec");
  const z = c.rows[0].columns[0];
  z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: 35, frontMdf: true }];
  z.door = null;
  c.slot = "both";
  const sideL = allPartsMerged([c], S).find((p) => p.name === "Side panel L")!;
  // the invariant that keeps every hole inside its panel: all features live in the part frame
  const inside = allPartsMerged([c], S).every(
    (p) => p.holes.every((h) => h.x >= -0.01 && h.y >= -0.01 && h.x <= p.w + 0.01 && h.y <= p.h + 0.01),
  );
  check("exploded: every hole of every part is inside its own W×H", inside);
  const html = explodedReportHtml([c], S, [], {}, null, null, {}, {});
  check("exploded: drilling map uses the TRUE cut size", html.includes(`Side panel L – ${sideL.w}×${sideL.h}`), `${sideL.w}×${sideL.h}`);
  check("exploded: drilling map shows the TRUE hole count", html.includes(`${sideL.holes.length} holes`), `${sideL.holes.length}`);
  check("exploded: banded (front) edge labeled for orientation", html.includes("FRONT (banded)"));
  check("exploded: per-part holes drawn on the layout", html.includes("amber/cyan/red dots"));
}

/* ============ automatic ISO / front / left captures degrade gracefully headless ============ */
const autoShotTest = captureCabinetShots(makeCabinet("custom", 900, 720, 560, "Custom-01"), S).then((shots) => {
  check("autoshots: headless (no window) → empty quad, no throw", shots.iso === "" && shots.front === "" && shots.left === "" && shots.exploded === "");
});

/* ============ Phase 15: interactive explode diagram, hinge consistency, tight elevation ============ */
{
  const tall = makeCabinet("tall", 600, 2200, 560, "TallHinge");
  tall.hasToeKick = true;
  tall.rows[0].columns[0] = { ...tall.rows[0].columns[0], drawers: [], shelves: 0, door: { type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true } as any };
  const short = makeCabinet("base", 600, 720, 560, "ShortHinge");
  short.hasToeKick = true;
  short.rows[0].columns[0] = { ...short.rows[0].columns[0], drawers: [], shelves: 0, door: { type: "single", style: "overlay", swing: "right", material: "glass", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center" } as any };
  const both = [tall, short];
  const html = explodedReportHtml(both, S, [], {}, null, null, {}, {});

  check("interactive: one xp-block per cabinet", (html.match(/class="xp-block"/g) || []).length === both.length);
  check("interactive: slider + Assembled/Exploded buttons", html.includes('class="xp-slider"') && html.includes('class="xp-assemble"') && html.includes('class="xp-explode"'));
  check("interactive: inline IIFE, no external assets", html.includes("(function () {") && !/<script\s+[^>]*src=/i.test(html));

  // data must parse; every part corner must stay inside its canvas at t ∈ {0,1}
  const C = 0.8660254, S3 = 0.5;
  const datas = [...html.matchAll(/<script type="application\/json" class="xp-data">([\s\S]*?)<\/script>/g)];
  const sizes = [...html.matchAll(/<svg class="xp-svg"[^>]*width="(\d+)" height="(\d+)"/g)];
  let nParts = 0, fit = true;
  datas.forEach((d, i) => {
    const data = JSON.parse(d[1].replace(/\\u003c/g, "<"));
    nParts += data.parts.length;
    const VW = +sizes[i][1], VH = +sizes[i][2];
    for (const t of [0, 1])
      for (const p of data.parts) {
        const x = p.x + p.ox * t, y = p.y + p.oy * t, z = p.z + p.oz * t;
        for (const q of [[x, y, z], [x + p.w, y, z], [x + p.w, y + p.h, z], [x, y + p.h, z], [x, y, z + p.d], [x + p.w, y, z + p.d], [x + p.w, y + p.h, z + p.d], [x, y + p.h, z + p.d]]) {
          const sx = data.o.x + (q[0] - q[2]) * C * data.s;
          const sy = data.o.y + ((q[0] + q[2]) * S3 - q[1]) * data.s;
          if (sx < -1 || sy < -1 || sx > VW + 1 || sy > VH + 1) fit = false;
        }
      }
  });
  check("interactive: JSON data parses + parts in canvas (assembled & exploded)", datas.length === both.length && nParts >= 20 && fit, `${datas.length} blocks / ${nParts} parts`);

  // open-door view: REAL hinge cup counts (tall 2094mm → 4, short 714mm → 2)
  const svgs = [...html.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => m[0]);
  const cupsOf = (name: string) => (svgs.find((s) => s.includes("Open Door View") && s.includes(name))?.match(/fill="#f87171"/g) || []).length;
  check("openDoor: tall full door shows 4 real cups", cupsOf("TallHinge") === 4, `${cupsOf("TallHinge")}`);
  check("openDoor: short glass door shows 2 real cups", cupsOf("ShortHinge") === 2, `${cupsOf("ShortHinge")}`);

  // hardware table must equal the generator's real hinge-cup holes
  const genCups = (cab: any) =>
    allPartsMerged([cab], S, {}, [], []).reduce((a, p) => a + p.holes.filter((h) => h.kind === "hinge").length * p.qty, 0) +
    glassDoorRefs([cab], S).reduce((a, p) => a + p.holes.filter((h) => h.kind === "hinge").length, 0);
  const markers = both.map((c) => `id="cab-${c.id}"`);
  both.forEach((cab, i) => {
    const seg = html.slice(html.indexOf(markers[i]), i + 1 < both.length ? html.indexOf(markers[i + 1]) : html.indexOf('id="overall-bom"'));
    const tableCups = Number(seg.match(/Hinges Universal 35mm<\/td><td class="num">(\d+)</)?.[1] ?? -1);
    check(`hardware: ${cab.name} table cups == generator cups`, tableCups === genCups(cab), `table=${tableCups} gen=${genCups(cab)}`);
  });

  // front elevation: TIGHT single mode (portrait allowed) vs fixed multi canvas
  const vb1 = frontElevationSvg([tall], []).match(/viewBox="0 0 (\d+) (\d+)"/)!;
  check("elevation: tight single canvas is portrait for a tall cabinet", +vb1[2] > 880, `${vb1[1]}×${vb1[2]}`);
  const vb2 = frontElevationSvg(both, []).match(/viewBox="0 0 (\d+) (\d+)"/)!;
  check("elevation: multi-cabinet canvas stays 1560×880", vb2[1] === "1560" && vb2[2] === "880", `${vb2[1]}×${vb2[2]}`);
}

/* ============ rail shelves: 60mm-first rule, extras only when the space is big ============ */
{
  const col = (railHeight: number) => ({ id: "c1", width: 0, shelves: 0, fixed: false, drawers: [] as import("../src/types").DrawerSpec[], door: null, rail: "suits" as const, railHeight, railShelf: true });
  check("railShelf 60-first: tiny space → no shelf", railShelfYs(col(1960), S, 2000).length === 0);
  const single = railShelfYs(col(1700), S, 2000);
  check("railShelf 60-first: small space → exactly the 60mm shelf + holes", single.length === 1 && Math.abs(single[0] - 1760) < 0.01, single.join(","));
  const S80: Settings = { ...S, railShelfGap: 80 };
  check("railShelf 60-first: custom offset honored", Math.abs(railShelfYs(col(1700), S80, 2000)[0] - 1780) < 0.01);
  // the first shelf's pin holes really are drilled into the side panels
  const c = makeCabinet("custom", 900, 2000, 560, "Rail60");
  const z = c.rows[0].columns[0];
  z.rail = "suits";
  z.railHeight = 1000;
  z.railShelf = true;
  const pins = allParts([c], S).find((p) => p.name === "Side panel L")!.holes.filter((h) => h.kind === "shelf");
  check("railShelf 60-first: first shelf brings pin holes", pins.length >= 4, `${pins.length}`);
}

/* ============ BOM waste: net + order quantities on every line ============ */
{
  check("waste: missing field → 10% default", wastePctOf({}) === 10 && wastePctOf(null) === 10);
  check("waste: explicit 0 honored, >100 clamped", wastePctOf({ bomWastePct: 0 }) === 0 && wastePctOf({ bomWastePct: 150 }) === 100);
  check("waste: sheets/pcs ceil to whole units", applyWaste(10, "sheets", 10) === 11 && applyWaste(2, "pcs", 10) === 3 && applyWaste(3, "pairs", 10) === 4);
  check("waste: meters ceil to 0.1", applyWaste(12.34, "m", 10) === 13.6, `${applyWaste(12.34, "m", 10)}`);
  check("waste: zero stays zero", applyWaste(0, "sheets", 10) === 0 && applyWaste(0, "m", 10) === 0);
  check("waste: old settings migrate to 10%", migrateSettings({}).bomWastePct === 10 && migrateSettings({ bomWastePct: 5 }).bomWastePct === 5);
  const c = makeCabinet("base", 600, 720, 560, "Waste");
  check("waste: BOM report has Net/Order columns", bomReportHtml([c], S).includes("Order (+10%)"));
  check("waste: exploded report has Net/Order columns", explodedReportHtml([c], S).includes("Order (+10%)"));
}

/* ============ BOM project costing: prices round-trip into reports ============ */
{
  const key = bomCostKey("Materials", "Plywood (1220×2440)", "sheets");
  check("BOM costing: item key normalizes multiplication signs", key === bomCostKey("Materials", "Plywood (1220x2440)", "sheets"));
  check("BOM costing: currency code normalizes or falls back", normalizeBomCurrency("jod") === "JOD" && normalizeBomCurrency("bad!") === "USD");
  check("BOM costing: invalid/negative saved prices are discarded", Object.keys(sanitizeBomUnitCosts({ good: 3.5, negative: -1, nan: NaN, text: "5" })).join() === "good");
  check("BOM costing: formatted amounts include currency and value", formatBomMoney(1234.5, "JOD").includes("JOD") && /1[,.]?234/.test(formatBomMoney(1234.5, "JOD")));
  const c = makeCabinet("base", 600, 720, 560, "Cost");
  const pricedProject = { name: "Cost estimate", type: "Kitchen", customerId: null, status: "draft" as const, notes: "", bomCurrency: "JOD", bomUnitCosts: { [key]: 25 } };
  const report = bomReportHtml([c], S, [], {}, pricedProject);
  check("BOM costing: full report includes priced rows and currency subtotal", report.includes("Unit cost") && report.includes("Extended cost") && report.includes("JOD") && report.includes("priced lines only") && report.includes("JOD 25.00"));
}

/* ============ Cabinet depth: 50mm minimum ============ */
{
  const cab = makeCabinet("custom", 600, 720, 50, "Shallow");
  check("cabinet depth: 50mm is accepted", !validateCabinet(cab, S).some((issue) => issue.msg.includes("depth must be at least 50mm")));
  cab.depth = 49;
  check("cabinet depth: below 50mm is blocked", validateCabinet(cab, S).some((issue) => issue.level === "err" && issue.msg.includes("depth must be at least 50mm")));
}

/* ============ BOM: waste applies ONLY to edge banding / shelf pins / hinges ============ */
{
  check("wasteItem: edge banding / shelf pins / hinges get waste", bomWasteItem("Edge banding - Oak") && bomWasteItem("Shelf pins (32mm)") && bomWasteItem("Hinges - Universal 35mm"));
  check("wasteItem: other items do NOT get waste", !bomWasteItem("Plywood (2440x1220)") && !bomWasteItem("Hanging rails") && !bomWasteItem("Drawer slides 500mm") && !bomWasteItem("Glass door"));
  check("orderQty: waste applied to hinges", bomOrderQty(8, "pcs", "Hinges - Universal 35mm", 10) === 9);
  // exact net for everything else — no +10% rounding up
  check("orderQty: exact net for sheets", bomOrderQty(5, "sheets", "Plywood (2440x1220)", 10) === 5);
  check("orderQty: exact net for hanging rails (meters)", bomOrderQty(0.6, "m", "Hanging rails", 10) === 0.6);
  check("orderQty: exact net for drawer slides", bomOrderQty(3, "pairs", "Drawer slides 500mm", 10) === 3);
}

/* ============ BOM: hanging rails are ordered PER METER, not per piece ============ */
{
  const c = makeCabinet("custom", 600, 2000, 560, "RailBom");
  const z = c.rows[0].columns[0];
  z.rail = "suits"; // single rail spanning the column's clear width
  c.rows[0].columns = [z];
  const html = bomReportHtml([c], S);
  // inner width = 600 - 2*bodyThk(16.5) = 567mm → 0.567 m → rounded to 0.6 m
  check("rail BOM: hanging rails shown in meters", html.includes("Hanging rails") && html.includes("0.6") && html.includes(">m<"), "");
  check("rail BOM: hanging rails order = net (no +10%)", html.includes("Hanging rails") && !/Hanging rails<\/td><td class="num">0.6<\/td><td class="num"><b>0.7<\/b>/.test(html), "");
  // double rail = 2 rails → 2 × 567mm = 1134mm → 1.1 m
  const d = makeCabinet("custom", 600, 2000, 560, "RailBomD");
  d.rows[0].columns[0].rail = "double";
  d.rows[0].columns = [d.rows[0].columns[0]];
  const htmlD = bomReportHtml([d], S);
  check("rail BOM: double rail counted as 2 rails in meters", htmlD.includes("Hanging rails") && htmlD.includes("1.1") && htmlD.includes(">m<"), "");
  // cabinet qty multiplies the rail length
  const q = makeCabinet("custom", 600, 2000, 560, "RailBomQ");
  q.qty = 3;
  q.rows[0].columns[0].rail = "suits";
  q.rows[0].columns = [q.rows[0].columns[0]];
  const htmlQ = bomReportHtml([q], S);
  check("rail BOM: cabinet qty multiplies rail meters", htmlQ.includes("Hanging rails") && htmlQ.includes("1.7") && htmlQ.includes(">m<"), "");
}
/* ============ kitchen drawers: the X holes follow the chosen slide depth ============ */
{
  const slideCoords = (isKitchen: boolean, cm: number) => {
    const c = makeCabinet("base", 600, 720, 560, isKitchen ? "K" + cm : "S" + cm);
    c.isKitchen = isKitchen;
    const z = c.rows[0].columns[0];
    z.drawers = [{ id: "d1", hidden: false, frontHeight: 220, slideDepthCm: cm, frontMdf: true }];
    z.door = null;
    // side-panel hole coords (panel-local, may be rotated): for slide holes one
    // axis holds the 4 distinct X offsets (from the front edge) and the other a
    // single Y — pick the axis with the most distinct values = the X offsets
    return allParts([c], S)
      .filter((p) => p.name.toLowerCase().includes("side"))
      .flatMap((p) => {
        const hs = p.holes.filter((h) => h.kind === "slide");
        if (!hs.length) return [];
        const xs = [...new Set(hs.map((h) => Math.round(h.x * 2) / 2))];
        const ys = [...new Set(hs.map((h) => Math.round(h.y * 2) / 2))];
        return (xs.length >= ys.length ? xs : ys).sort((a, b) => a - b);
      })
      .sort((a, b) => a - b);
  };
  const k35 = slideCoords(true, 35);
  const k50 = slideCoords(true, 50);
  const s35 = slideCoords(false, 35);
  // the fix: a kitchen drawer at 35cm drills the SAME holes as a standard 35cm drawer
  check("kitchen 35cm holes = standard 35cm holes (slider moves the holes)", JSON.stringify(k35) === JSON.stringify(s35));
  // and they are NOT the dedicated kitchen (50cm) pattern
  check("kitchen 35cm holes ≠ kitchen 50cm pattern", JSON.stringify(k35) !== JSON.stringify(k50));
}

const roundTripPanels = (async () => {
  const cabs = [makeCabinet("base", 600, 720, 560, "Saved-01")];
  const firstPart = allPartsMerged(cabs, S)[0];
  const cutListOverrides = { [partToggleId(firstPart)]: { number: 42, qty: 7 } };
  const project = {
    name: "RoundTrip",
    type: "kitchen",
    customerId: null,
    status: "draft",
    notes: "",
    panels: [
      { id: "p1", name: "Oak Panel", side: "L", w: 1200, h: 600, thk: 0, mat: "mdf", finish: "oak" },
    ],
  } as any;
  const backupSettings = { ...S, sheetMargin: 12 };
  const customers = [{ id: "customer-1", name: "Backup customer" }] as any;
  const library = [{ id: "library-1", name: "Backup cabinet", cabinet: cabs[0], builtin: false }] as any;
  const grain = { "backup-part": true };
  const rotation = { "backup-part": true };
  const skipNest = { "backup-part": true };
  const sizeOverride = { "backup-part": { w: 510, h: 310 } };
  const json = projectJson(cabs, backupSettings, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides);
  const data = JSON.parse(json);
  check("save json includes project.panels", Array.isArray(data.project?.panels) && data.project.panels.length === 1);
  const overridden = allPartsMerged(cabs, S, {}, [], {}, {}, {}, cutListOverrides).find((p) => partToggleId(p) === partToggleId(firstPart));
  check("cut-list number and quantity overrides reach merged part", overridden?.partNumber === 42 && overridden.qty === 7);
  const csvRow = cutListCsv(cabs, S, {}, [], {}, {}, cutListOverrides).split("\r\n").find((row) => row.startsWith('"42",'));
  check("cut-list CSV exports edited number and quantity", !!csvRow && csvRow.includes(',"7",'));
  const loaded = await readProjectFile(new File([json], "project.json", { type: "application/json" }));
  check("load returns project with panels", loaded.project?.panels?.length === 1 && loaded.project.panels[0].name === "Oak Panel");
  check("load still returns cabinets", loaded.cabinets.length === 1 && loaded.cabinets[0].id === cabs[0].id);
  check("backup restores settings and customers", loaded.settings?.sheetMargin === 12 && loaded.customers?.[0]?.id === "customer-1");
  check("backup restores custom library", loaded.library?.[0]?.id === "library-1");
  check("backup restores grain, rotation and nest overrides", loaded.grain?.["backup-part"] && loaded.rotation?.["backup-part"] && loaded.skipNest?.["backup-part"] && loaded.sizeOverride?.["backup-part"]?.w === 510);
  check("load preserves cut-list number and quantity", loaded.cutListOverrides?.[partToggleId(firstPart)]?.number === 42 && loaded.cutListOverrides?.[partToggleId(firstPart)]?.qty === 7);
})();

/* ============ BOM: hinges counted ONCE (no drillOps double-count) ============ */
{
  // 7 base cabinets × 2 single doors each (<900mm leaf → 2 hinges per door)
  // = 14 doors × 2 hinges = 28 — the BOM must show 28, not 56.
  const mkDoorCol = (id: string): Cabinet["rows"][number]["columns"][number] => ({
    id,
    width: 0,
    shelves: 0,
    fixed: false,
    drawers: [],
    door: { type: "single", style: "overlay", swing: "left", material: "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: false },
  });
  const mkDoorCab = (name: string): Cabinet => {
    const c = makeCabinet("base", 600, 720, 560, name);
    c.rows = [{ id: name + "-r1", h: 620, box: 0, columns: [mkDoorCol(name + "-c1"), mkDoorCol(name + "-c2")] }];
    return c;
  };
  const doorCabs = Array.from({ length: 7 }, (_, i) => mkDoorCab("DoorCab" + i));
  // single-source invariant: drillOps hinge cups == door-definition count
  doorCabs.forEach((c, i) => {
    const cups = drillOps([c], S).filter((o) => o.type === "hinge").length;
    check(`hinge single-source: cab ${i} drillOps cups == 4`, cups === 4, `${cups}`);
  });
  const html = bomReportHtml(doorCabs, S);
  const m = html.match(/<td>Hinges - Universal 35mm<\/td><td class="num">(\d+)<\/td>/);
  check("BOM hinges: 14 doors × 2 = 28 (not 56)", !!m && m[1] === "28", m?.[1] ?? "row missing");
  // qty multiplication: one cabinet ×2 with 2 doors (4 hinges each cab) → 8
  const qtyCab = mkDoorCab("QtyCab");
  qtyCab.qty = 2;
  const htmlQty = bomReportHtml([qtyCab], S);
  const mq = htmlQty.match(/<td>Hinges - Universal 35mm<\/td><td class="num">(\d+)<\/td>/);
  check("BOM hinges: qty 2 cabinet → 8", !!mq && mq[1] === "8", mq?.[1] ?? "row missing");
}

/* ==== drawer drilling regressions: override, sub-sections, persistence, validation ==== */
const drawerRegression = (async () => {
  const mkDr = (fh: number, o: Record<string, unknown> = {}) => ({
    id: "d" + Math.random().toString(36).slice(2, 8),
    hidden: false,
    frontHeight: fh,
    slideDepthCm: 35,
    frontMdf: false,
    ...o,
  });

  // 1 — shared resolver precedence
  check("resolver: per-drawer override wins", JSON.stringify(resolveSlidePatternX({ slideDepthCm: 35, holePatternX: [50, 120, 300] }, false, S)) === JSON.stringify([50, 120, 300]));
  check("resolver: kitchen@50cm uses the kitchen pattern (38 first)", resolveSlidePatternX({ slideDepthCm: 50 }, true, S)[0] === 38);
  check("resolver: kitchen drawer on OTHER depth follows the per-depth table", resolveSlidePatternX({ slideDepthCm: 40 }, true, S)[3] === 263);
  check("resolver: standard drawer follows the per-depth table", resolveSlidePatternX({ slideDepthCm: 40 }, false, S)[3] === 263);
  const expectedPatterns = [
    [39, 71, 167, 231],
    [39, 71, 167, 231],
    [39, 71, 167, 231],
    [39, 71, 167, 263],
    [39, 71, 167, 263],
    [39, 71, 263, 341],
  ];
  const actualPatterns = ["25", "30", "35", "40", "45", "50"].map((k) => S.slideHolePatterns[k]);
  check("per-depth patterns match drawer reference", JSON.stringify(actualPatterns) === JSON.stringify(expectedPatterns), JSON.stringify(actualPatterns));

  // 2 — per-drawer override reaches the drill operations (3 X × 2 sides)
  const c1 = makeCabinet("base", 600, 720, 560, "DrwOverride");
  c1.rows[0].columns[0].drawers = [mkDr(620, { holePatternX: [50, 120, 300] })] as any;
  const ops1 = drillOps([c1], S).filter((o) => o.type === "slide" && o.x >= 0);
  check("per-drawer override: 6 slide ops (3 per side)", ops1.length === 6, String(ops1.length));

  // 3 — sub-section drawers drill slide holes (4-hole pattern × 2 sides)
  const c2 = makeCabinet("base", 600, 720, 560, "DrwSub");
  c2.rows[0].columns[0].drawers = [];
  (c2.rows[0].columns[0] as any).sub = [
    { shelves: 0, drawers: [mkDr(300)] },
    { shelves: 0, drawers: [mkDr(300)] },
  ];
  const subSlide = drillOps([c2], S).filter((o) => o.type === "slide" && o.x >= 0);
  check("sub-section drawers drill slide holes (2 drawers × 4 × 2 sides = 16)", subSlide.length === 16, String(subSlide.length));
  check("sub-section slide X stays on the panel (≥0)", subSlide.every((o) => o.x >= 0));

  // 4 — per-drawer yOffset + holePatternX survive duplication / library save
  const c3 = makeCabinet("base", 600, 720, 560, "DrwDup");
  c3.rows[0].columns[0].drawers = [mkDr(620, { yOffset: 42, holePatternX: [45, 99] })] as any;
  const dup = duplicateCabinet(c3);
  const dd0: any = dup.rows[0].columns[0].drawers[0];
  check("duplicate keeps drawer yOffset", dd0.yOffset === 42, String(dd0.yOffset));
  check("duplicate keeps drawer holePatternX", JSON.stringify(dd0.holePatternX) === JSON.stringify([45, 99]), JSON.stringify(dd0.holePatternX ?? null));

  // 5 — validation flags holes that would miss the panel / invalid values
  const c4 = makeCabinet("base", 600, 720, 560, "DrwWarn1");
  c4.rows[0].columns[0].drawers = [mkDr(620, { holePatternX: [600, 700] })] as any;
  const w1 = validateCabinet(c4, S).map((v) => v.msg).join(" | ");
  check("validate flags slide-hole X beyond carcass depth", w1.includes("exceeds carcass depth"), w1);
  const c5 = makeCabinet("base", 600, 720, 560, "DrwWarn2");
  c5.rows[0].columns[0].drawers = [mkDr(620, { holePatternX: [-5, 100] })] as any;
  const w2 = validateCabinet(c5, S).map((v) => v.msg).join(" | ");
  check("validate flags invalid pattern values", w2.includes("invalid values"), w2);

  // 6 — stacked corner cabinet is an explicit ERROR (generator ignores stack there)
  const c6 = makeCabinet("cornerBase", 600, 720, 560, "StackedCorner");
  c6.stack = [400, 320];
  const w6 = validateCabinet(c6, S).find((v) => v.msg.includes("Stacked boxes are not supported on corner"));
  check("validate errors on stacked corner cabinets", !!w6, w6?.msg ?? "no error");
})();

/* ==== project file round-trip: cut-list overrides survive Save/Open ==== */
const overrideRoundTrip = (async () => {
  const c = makeCabinet("base", 600, 720, 560, "OvrRT");
  const skip = { [`${c.id}|Side panel L`]: true };
  const size = { [`${c.id}|Side panel L`]: { w: 560, h: 700 } };
  const json = projectJson([c], S, { name: "OvrRT" } as any, [], [], {}, {}, skip, size);
  const data = JSON.parse(json);
  check("save json includes skipNest overrides", !!data.skipNest && Object.keys(data.skipNest).length === 1);
  check("save json includes sizeOverride entries", !!data.sizeOverride && Object.keys(data.sizeOverride).length === 1);
  const loaded = await readProjectFile(new File([json], "project.json", { type: "application/json" }));
  check("load returns skipNest overrides", !!loaded.skipNest && Object.keys(loaded.skipNest).length === 1);
  check("load returns sizeOverride entries", !!loaded.sizeOverride && Object.keys(loaded.sizeOverride).length === 1);
  check("load sizeOverride value intact", JSON.stringify(Object.values(loaded.sizeOverride ?? {})[0]) === JSON.stringify({ w: 560, h: 700 }));
})();

/* ============ Approved plan regression checks ============ */
{
  // 1. Custom hidden drawer box (any count, height, depth) auto-generates walls + drawer parts + slide holes
  const cab = makeCabinet("tall", 800, 2200, 560, "CustomHidden");
  cab.rows = [{
    id: "r1",
    h: 2200,
    columns: [{
      id: "c1",
      width: 0,
      shelves: 0,
      fixed: false,
      drawers: [],
      door: null,
      hiddenDrawerBox: "custom",
      hiddenDrawerBoxCount: 4,
      hiddenDrawerBoxHeight: 900,
      hiddenDrawerBoxDepth: 450,
    }],
  }];
  const hbParts = generateCabinetParts(cab, S);
  const hbWalls = hbParts.filter((p) => p.name.includes("Hidden drawer box side"));
  const hbDrawerSidesQty = hbParts.filter((p) => /^Drawer side\b/i.test(p.name)).reduce((s, p) => s + p.qty, 0);
  const hbDrawerBacks = hbParts.filter((p) => /^Drawer box back\b/i.test(p.name));
  const hbDrawerFronts = hbParts.filter((p) => /^Drawer box front\b/i.test(p.name));
  const hbDrawerBottoms = hbParts.filter((p) => /^Drawer bottom\b/i.test(p.name));
  const hbDrawerMdfFronts = hbParts.filter((p) => /drawer front/i.test(p.name) && p.material === "mdf");
  const hbAux = hbParts.filter((p) => /Hidden drawer box aux strip/i.test(p.name));
  check("custom hidden box: 2 vertical inner walls (no top/bottom)", hbWalls.length === 2 && hbWalls.every((w) => w.w === 450 && w.h === 900), `${hbWalls.length}`);
  check("custom hidden box: 2 auxiliary 120mm × length parts in box material", hbAux.length === 2 && hbAux.every((a) => a.w === 120 && a.h === 900 && a.material === "plywood" && a.thickness === S.bodyThk), `${hbAux.length}`);
  check("custom hidden box: zero inner top/bottom parts", !hbParts.some((p) => /Hidden drawer box (top|bottom)/i.test(p.name)));
  check("custom hidden box: auto-generates 4 normal drawer boxes (no hidden -50mm, no MDF fronts)",
    hbDrawerSidesQty === 8 && hbDrawerBacks.length === 4 && hbDrawerFronts.length === 4 && hbDrawerBottoms.length === 4 && hbDrawerMdfFronts.length === 0,
    `s=${hbDrawerSidesQty} b=${hbDrawerBacks.length} f=${hbDrawerFronts.length} bot=${hbDrawerBottoms.length} mdf=${hbDrawerMdfFronts.length}`);
  check("custom hidden box: inner drawers skip extra hidden -50mm width deduction",
    hbDrawerBacks.every((b) => !b.note.includes("hidden")),
    hbDrawerBacks.map((b) => b.note).join(" | "));
  check("custom hidden box: inner walls drilled with slide holes", hbWalls.every((w) => w.holes.length >= 4), hbWalls.map((w) => w.holes.length).join(","));

  for (const [preset, expectedLen, expectedDrw] of [["4", 1000, 4], ["5", 1250, 5]] as const) {
    cab.rows = [{
      id: `r-${preset}`,
      h: 2200,
      columns: [{
        id: `c-${preset}`,
        width: 0,
        shelves: 0,
        fixed: false,
        drawers: [],
        door: null,
        hiddenDrawerBox: preset,
      }],
    }];
    const presetParts = generateCabinetParts(cab, S);
    const pAux = presetParts.filter((p) => /Hidden drawer box aux strip/i.test(p.name));
    const pWalls = presetParts.filter((p) => p.name.includes("Hidden drawer box side"));
    const pFronts = presetParts.filter((p) => /^Drawer box front\b/i.test(p.name));
    const pMdfFronts = presetParts.filter((p) => /drawer front/i.test(p.name) && p.material === "mdf");
    check(`hidden box ${preset}×: walls ${expectedLen}mm + 2 aux 120×${expectedLen}mm + ${expectedDrw} normal drawers (no MDF fronts)`,
      pWalls.length === 2 && pWalls.every((w) => w.h === expectedLen) &&
      pAux.length === 2 && pAux.every((a) => a.w === 120 && a.h === expectedLen && a.material === "plywood") &&
      pFronts.length === expectedDrw && pMdfFronts.length === 0,
      `walls=${pWalls.map((w) => w.h).join(",")} aux=${pAux.map((a) => `${a.w}x${a.h}`).join(",")} fronts=${pFronts.length} mdf=${pMdfFronts.length}`);
  }

  // 1b. Cut-list size override keeps slide groove at +2.5mm overhang each end and back holes anchored to edges
  const drwCab = makeCabinet("base", 600, 720, 560, "DrwOverride");
  drwCab.rows = [{
    id: "drw-r1",
    h: 720,
    columns: [{
      id: "drw-c1",
      width: 0,
      shelves: 0,
      fixed: false,
      drawers: [{ id: "d1", frontHeight: 180, hidden: false, slideDepthCm: 45, frontMdf: false, yOffset: 0 }],
      door: null,
    }],
  }];
  const drwBaseParts = allParts([drwCab], S);
  const baseSide = drwBaseParts.find((p) => /^Drawer side\b/i.test(p.name));
  const baseBack = drwBaseParts.find((p) => /^Drawer box back\b/i.test(p.name));
  if (baseSide && baseBack) {
    const sideCid = partToggleId(baseSide);
    const backCid = partToggleId(baseBack);
    const sideHoriz = baseSide.drawerSlideAxis === "x";
    const newSlideLen = (sideHoriz ? baseSide.w : baseSide.h) + 50;
    const nextSideSize = sideHoriz ? { w: newSlideLen, h: baseSide.h } : { w: baseSide.w, h: newSlideLen };

    const backHoriz = Math.max(...baseBack.holes.map((h) => h.x)) - Math.min(...baseBack.holes.map((h) => h.x)) > 10;
    const origBackLen = backHoriz ? baseBack.w : baseBack.h;
    const newBackLen = origBackLen + 80;
    const nextBackSize = backHoriz ? { w: newBackLen, h: baseBack.h } : { w: baseBack.w, h: newBackLen };
    const origCoords = baseBack.holes.map((h) => (backHoriz ? h.x : h.y));
    const origBackNear = Math.min(...origCoords);
    const origBackFarOffset = origBackLen - Math.max(...origCoords);

    const overridden = allParts([drwCab], S, {}, [], {}, {}, {
      [sideCid]: nextSideSize,
      [backCid]: nextBackSize,
    });
    const ovSide = overridden.find((p) => p.canonicalId === canonicalPartId(baseSide));
    const ovBack = overridden.find((p) => p.canonicalId === canonicalPartId(baseBack));
    const ovGroove = ovSide?.grooves.find((g) => g.kind !== "slot");
    const gStart = ovGroove ? (sideHoriz ? Math.min(ovGroove.x1, ovGroove.x2) : Math.min(ovGroove.y1, ovGroove.y2)) : NaN;
    const gEnd = ovGroove ? (sideHoriz ? Math.max(ovGroove.x1, ovGroove.x2) : Math.max(ovGroove.y1, ovGroove.y2)) : NaN;
    check("cut-list slide override: updates drawerSlideLengthMm and extends groove +3mm each end",
      !!ovSide && !!ovGroove && ovSide.drawerSlideLengthMm === newSlideLen &&
      Math.abs(gStart - (-3)) < 1e-6 && Math.abs(gEnd - (newSlideLen + 3)) < 1e-6,
      `axis=${baseSide.drawerSlideAxis} slide=${ovSide?.drawerSlideLengthMm}/${newSlideLen} g=[${gStart},${gEnd}]`);

    const ovCoords = ovBack ? ovBack.holes.map((h) => (backHoriz ? h.x : h.y)) : [];
    const ovNear = ovCoords.length ? Math.min(...ovCoords) : -1;
    const ovFarOffset = ovBack && ovCoords.length ? (backHoriz ? ovBack.w : ovBack.h) - Math.max(...ovCoords) : -1;
    check("cut-list drawer back override: keeps connector holes at fixed offset from each edge",
      !!ovBack && Math.abs(ovNear - origBackNear) < 1e-6 && Math.abs(ovFarOffset - origBackFarOffset) < 1e-6,
      `axis=${backHoriz ? "x" : "y"} near=${ovNear}/${origBackNear} farOffset=${ovFarOffset}/${origBackFarOffset}`);

    // 1c. Per-method drawer side sizing: محمد القرناوي = boxD (slide-7mm = 443mm), 5.85mm groove width,
    // stepped height rule (<250 => -80, >=250 => -100), +3mm/end groove overhang;
    // عزات ابو رياش = boxD (443mm), global groove width, +3mm/end overhang; slide holes stay unchanged.
    const S_qarnawi: Settings = { ...S, activeMethodId: QARNAWI_METHOD_ID };
    const S_izzat: Settings = { ...S, activeMethodId: IZZAT_METHOD_ID };
    const qParts = allParts([drwCab], S_qarnawi);
    const iParts = allParts([drwCab], S_izzat);
    const qSide = qParts.find((p) => /^Drawer side\b/i.test(p.name));
    const iSide = iParts.find((p) => /^Drawer side\b/i.test(p.name));
    const qBot = qParts.find((p) => /^Drawer bottom\b/i.test(p.name));
    const qCarcassL = qParts.find((p) => /^Side panel L/i.test(p.name));
    const iCarcassL = iParts.find((p) => /^Side panel L/i.test(p.name));
    const qSideHoriz = qSide?.drawerSlideAxis === "x";
    const qSideLen = qSide ? (qSideHoriz ? qSide.w : qSide.h) : -1;
    const iSideHoriz = iSide?.drawerSlideAxis === "x";
    const iSideLen = iSide ? (iSideHoriz ? iSide.w : iSide.h) : -1;
    const qBotDepth = qBot ? Math.max(qBot.w, qBot.h) : -1;
    const qBotShort = qBot ? Math.min(qBot.w, qBot.h) : -1;
    const qGrooveW = qSide?.grooves.find((g) => g.kind !== "slot")?.width ?? -1;
    check("محمد القرناوي: drawer side = slide-7mm (443mm), groove 5.85mm wide, +3.5mm/end overhang",
      qSideLen === 443 && qSide?.drawerSlideLengthMm === 443 && qSide?.drawerSlideGrooveOverhangMm === 3.5 && Math.abs(qGrooveW - 5.85) < 1e-6,
      `len=${qSideLen} ref=${qSide?.drawerSlideLengthMm} oh=${qSide?.drawerSlideGrooveOverhangMm} gw=${qGrooveW}`);
    const qSideH = qSide ? (qSideHoriz ? qSide.h : qSide.w) : -1;
    const iSideH = iSide ? (iSideHoriz ? iSide.h : iSide.w) : -1;
    const qBoxBack = qParts.find((p) => /^Drawer box back\b/i.test(p.name));
    const iBoxBack = iParts.find((p) => /^Drawer box back\b/i.test(p.name));
    const qBackH = qBoxBack ? Math.min(qBoxBack.w, qBoxBack.h) : -1;
    const iBackH = iBoxBack ? Math.min(iBoxBack.w, iBoxBack.h) : -1;
    check("محمد القرناوي: drawer box front/back height = sideH - 17.85mm",
      Math.abs(qBackH - Math.round((qSideH - 17.85) * 10) / 10) < 1e-3,
      `backH=${qBackH} sideH=${qSideH}`);
    check("عزات ابو رياش: drawer box front/back height stays sideH - 25mm",
      Math.abs(iBackH - Math.round((iSideH - 25) * 10) / 10) < 1e-3,
      `backH=${iBackH} sideH=${iSideH}`);
    const qCornerHoles = qBoxBack?.holes.filter((h) => h.kind === "fitting") ?? [];
    const qBackLen = qBoxBack ? Math.max(qBoxBack.w, qBoxBack.h) : -1;
    const qBackIsHoriz = qBoxBack ? qBoxBack.w >= qBoxBack.h : true;
    check("محمد القرناوي: drawer back corner blind holes are Ø6mm × 12mm deep @ 7mm inset",
      qCornerHoles.length === 2 && qCornerHoles.every((h) => {
        const bottomDist = qBackIsHoriz ? h.y : h.x;
        const sideDist = qBackIsHoriz ? h.x : h.y;
        return h.dia === 6 && h.depth === 12 && Math.abs(bottomDist - 7) < 1e-6 &&
          (Math.abs(sideDist - 7) < 1e-6 || Math.abs(sideDist - (qBackLen - 7)) < 1e-6);
      }),
      `holes=${JSON.stringify(qCornerHoles)}`);
    check("محمد القرناوي: drawer bottom depth matches 443mm drawer side",
      qBotDepth === 443 || qBotShort === 443,
      `bot=${qBot?.w}x${qBot?.h}`);
    for (const [fh, expH] of [[200, 120], [210, 130], [250, 150], [260, 160], [300, 200]] as const) {
      const hCab = makeCabinet("base", 600, 720, 560, `QH-${fh}`);
      hCab.rows = [{
        id: "r1",
        h: 720,
        columns: [{
          id: "c1",
          width: 0,
          shelves: 0,
          fixed: false,
          drawers: [{ id: "d1", frontHeight: fh, hidden: false, slideDepthCm: 45, frontMdf: false, yOffset: 0 }],
          door: null,
        }],
      }];
      const hs = allParts([hCab], S_qarnawi).find((p) => /^Drawer side\b/i.test(p.name));
      const hVal = hs ? (hs.drawerSlideAxis === "x" ? hs.h : hs.w) : -1;
      check(`محمد القرناوي: frontHeight ${fh} -> drawer side height ${expH}`, hVal === expH, `got=${hVal}`);
    }
    check("عزات ابو رياش: drawer side keeps boxD (443mm), 443mm groove ref, and 3mm/end overhang",
      iSideLen === 443 && iSide?.drawerSlideLengthMm === 443 && iSide?.drawerSlideGrooveOverhangMm === 3,
      `len=${iSideLen} ref=${iSide?.drawerSlideLengthMm} oh=${iSide?.drawerSlideGrooveOverhangMm}`);
    if (qSide && iSide) {
      const qGeom = drawerSlideGrooveGeometry(qSide);
      const iGeom = drawerSlideGrooveGeometry(iSide);
      check("nesting groove geometry: Mohammed overhangs 3.5mm/end, Izzat stays 3mm/end",
        !!qGeom && Math.abs(qGeom.overhang - 3.5) < 1e-6 && !!iGeom && Math.abs(iGeom.overhang - 3) < 1e-6,
        `q=${qGeom?.overhang} i=${iGeom?.overhang}`);
      const qNewLen = qSideLen + 50;
      const qOv = allParts([drwCab], S_qarnawi, {}, [], {}, {}, {
        [partToggleId(qSide)]: qSideHoriz ? { w: qNewLen, h: qSide.h } : { w: qSide.w, h: qNewLen },
      }).find((p) => p.canonicalId === canonicalPartId(qSide));
      const qg = qOv?.grooves.find((g) => g.kind !== "slot");
      const qgStart = qg ? (qSideHoriz ? Math.min(qg.x1, qg.x2) : Math.min(qg.y1, qg.y2)) : NaN;
      const qgEnd = qg ? (qSideHoriz ? Math.max(qg.x1, qg.x2) : Math.max(qg.y1, qg.y2)) : NaN;
      check("محمد القرناوي cut-list slide override: extends groove ±3.5mm past each end",
        !!qg && Math.abs(qgStart - (-3.5)) < 1e-6 && Math.abs(qgEnd - (qNewLen + 3.5)) < 1e-6,
        `g=[${qgStart},${qgEnd}]`);
      const qSlideHoles = qCarcassL?.holes.filter((h) => h.kind === "slide") ?? [];
      const iSlideHoles = iCarcassL?.holes.filter((h) => h.kind === "slide") ?? [];
      check("slide mounting holes stay untouched by drawer side rule",
        !!qCarcassL && !!iCarcassL && qSlideHoles.length > 0 && qSlideHoles.length === iSlideHoles.length,
        `q=${qSlideHoles.length} i=${iSlideHoles.length}`);
    }

    // 1d. Row section R1/R2 matches shelf dimensions in محمد القرناوي only
    const rowCab = makeCabinet("tall", 600, 1800, 560, "RowShelfMatch");
    rowCab.rows = [
      { id: "rr1", h: 900, columns: [{ id: "rc1", width: 0, shelves: 1, fixed: false, drawers: [], door: null }] },
      { id: "rr2", h: 900, columns: [{ id: "rc2", width: 0, shelves: 0, fixed: false, drawers: [], door: null }] },
    ];
    const qRowParts = generateCabinetParts(rowCab, S_qarnawi);
    const iRowParts = generateCabinetParts(rowCab, S_izzat);
    const qRowSec = qRowParts.find((p) => p.name === "Row section R1/R2");
    const qShelf = qRowParts.find((p) => p.name.startsWith("Shelf"));
    const iRowSec = iRowParts.find((p) => p.name === "Row section R1/R2");
    const iTop = iRowParts.find((p) => p.panelKey === "top");
    check("محمد القرناوي: Row section R1/R2 matches shelf dimensions",
      !!qRowSec && !!qShelf && qRowSec.w === qShelf.w && qRowSec.h === qShelf.h && qRowSec.grain === true,
      `row=${qRowSec?.w}x${qRowSec?.h} shelf=${qShelf?.w}x${qShelf?.h}`);
    check("عزات ابو رياش: Row section R1/R2 stays full carcass depth",
      !!iRowSec && !!iTop && iRowSec.w === iTop.w && iRowSec.h === iTop.h,
      `row=${iRowSec?.w}x${iRowSec?.h} top=${iTop?.w}x${iTop?.h}`);
  } else {
    check("cut-list drawer override fixture found side and back parts", false);
  }

  // 2. Same-name plywood extra panels with different IDs merge into 1 sheet group
  const Sdup: Settings = {
    ...S,
    plyMaterials: [
      { id: "ply-a", name: "Polyboard WHITE", color: "#f2f1ed", opacity: 1, solid: true },
      { id: "ply-b", name: "  polyboard white ", color: "#f2f1ed", opacity: 1, solid: true },
    ],
    defaultPlyId: "ply-a",
  };
  const baseCab = makeCabinet("base", 600, 720, 560, "MergeA");
  baseCab.matId = "ply-a";
  const extraPanel: PanelItem = { id: "ep1", name: "Extra Shelf", material: "plywood", matId: "ply-b", w: 500, h: 350, thk: 0, pack: 1 };
  const mergedGroups = nestParts(allParts([baseCab], Sdup, {}, [extraPanel]), Sdup).filter((g) => g.material === "plywood" && g.thickness === Sdup.bodyThk);
  check("extra panel: same-name different-ID merges into 1 plywood sheet group", mergedGroups.length === 1 && mergedGroups[0].sheets.flatMap((s) => s.placed).some((p) => p.part.name.includes("Extra Shelf")), `groups=${mergedGroups.length}`);

  // 3. Default 3 main materials: Plywood (wood grain), MDF, Back (veneer) + Safe Z 70 + router speeds >= 9000 / 5000
  check("default finish: single Plywood starter material (wood grain)", S.plyMaterials.length === 1 && S.plyMaterials[0]?.name === "Plywood" && S.plyMaterials[0]?.solid === false);
  check("CNC defaults: safeZ is 70mm", S.cncSimulation.safeZ === 70, `${S.cncSimulation.safeZ}`);
  const rack12All = createIzzat12ToolPreset().tools.filter((t) => t.enabled && t.diameter > 0);
  const rack20All = createQarnawi20ToolPreset().tools.filter((t) => t.enabled && t.diameter > 0);
  check("CNC defaults: all ATC tools meet default feed (>=6000 Ø3/Ø4/Ø4.9mm / >=9000 others) & >=9000 plunge",
    [...rack12All, ...rack20All].every((t) => {
      const minFeed =
        Math.abs(t.diameter - 3) <= 0.15 ||
        Math.abs(t.diameter - 4) <= 0.1 ||
        Math.abs(t.diameter - 4.9) <= 0.15
          ? 6000
          : 9000;
      return t.feedRate >= minFeed && t.plungeRate >= 9000;
    }),
    [...rack12All, ...rack20All].map((t) => `T${t.toolNumber}:${t.feedRate}/${t.plungeRate}`).join(","));

  // 4. CNC re-nest preserves rotation, zero overlaps, strict in-sheet bounds
  const sampleSheet = nestParts(allParts([baseCab], S), S).find((g) => g.material === "plywood")!.sheets[0];
  const reNested = reNestUnlockedPartsOnSheet(sampleSheet, new Set([0]), S.partClearance, S.sheetMargin, "bottom-left", "X");
  check("re-nest: zero unplaced & strictly valid inside sheet", reNested.unplacedIndices.length === 0 && layoutIsValid([reNested.sheet], sampleSheet.sheetW - S.sheetMargin * 2, sampleSheet.sheetH - S.sheetMargin * 2), `unplaced=${reNested.unplacedIndices.length}`);

  // 5. Short-side (1220mm) outer profile start point on portrait AND landscape sheets
  const dummyPart: Part = {
    cabId: "t", cabName: "T", name: "P", w: 400, h: 600, qty: 1, material: "plywood", thickness: 16.5,
    band: {}, holes: [], grooves: [], shape: "rect", outline: [], grain: false, note: "",
  };
  const portraitSheet = { index: 0, key: "p", material: "plywood" as const, matId: null, thickness: 16.5, sheetW: 1220, sheetH: 2440, placed: [{ part: dummyPart, x: 50, y: 50, w: 400, h: 600, rotated: false }], offcuts: [], util: 0.1, usedArea: 240000, strategy: "t" };
  const landscapeSheet = { ...portraitSheet, sheetW: 3050, sheetH: 1220 };
  const prof = S.machineProfiles[0];
  check("profile start: portrait 1220×2440 uses bottom short edge (node 1)", cncSheetDefaultStartNodes(portraitSheet, prof, 10, [0])[0] === 1);
  check("profile start: landscape 3050×1220 uses left short edge (node 7)", cncSheetDefaultStartNodes(landscapeSheet, prof, 10, [0])[0] === 7);

  // 6. محمد القرناوي Bottom Kitchen (overpass: H-33, Y-16.5) vs Top Kitchen (underpass: W-33, Y-0)
  const qS = { ...S, activeMethodId: QARNAWI_METHOD_ID, bodyThk: 16.5 };
  const mkQKitchen = (override?: Cabinet["structureOverride"], width = 600): Cabinet => {
    const c = makeCabinet("base", width, 720, 560, "Q Kitchen", qS, { hasToeKick: false });
    c.width = width;
    c.height = 720;
    c.depth = 560;
    c.kick = false;
    c.isKitchen = true;
    c.hasBack = true;
    c.methodId = QARNAWI_METHOD_ID;
    c.structureOverride = override ?? null;
    c.rows = [
      {
        id: "rq",
        h: 720,
        columns: [
          {
            id: "cq",
            width: 0,
            shelves: 0,
            shelfMode: "auto",
            rail: "off",
            door: null,
            drawers: [
              { id: "d1", frontHeight: 140, hidden: false, slideDepthCm: 50 },
              { id: "d2", frontHeight: 280, hidden: false, slideDepthCm: 50 },
              { id: "d3", frontHeight: 300, hidden: false, slideDepthCm: 50 },
            ],
            fixed: false,
            sub: [],
          },
        ],
      },
    ];
    return c;
  };
  const qBotParts = generateCabinetParts(mkQKitchen({ topPriority: "overpass", bottomPriority: "overpass" }), qS);
  const qBotSide = qBotParts.find((p) => p.name === "Side panel L")!;
  const qBotTop = qBotParts.find((p) => p.name === "Top")!;
  const qBotYs = [...new Set(qBotSide.holes.filter((h) => h.kind === "slide").map((h) => Number(h.y.toFixed(1))))].sort((a, b) => a - b);
  check("Bottom Kitchen: Top = W (600) & Side H = H-33 (687)", qBotTop.w === 600 && qBotSide.h === 687, `top=${qBotTop.w} sideH=${qBotSide.h}`);
  check("Bottom Kitchen: kitchen slide-hole Y = [58.5, 198.5, 448.5] (single -16.5mm, last offset 45mm)", JSON.stringify(qBotYs) === JSON.stringify([58.5, 198.5, 448.5]), JSON.stringify(qBotYs));

  const qTopParts = generateCabinetParts(mkQKitchen({ topPriority: "underpass", bottomPriority: "underpass" }), qS);
  const qTopSide = qTopParts.find((p) => p.name === "Side panel L")!;
  const qTopTop = qTopParts.find((p) => p.name === "Top")!;
  const qTopYs = [...new Set(qTopSide.holes.filter((h) => h.kind === "slide").map((h) => Number(h.y.toFixed(1))))].sort((a, b) => a - b);
  check("Top Kitchen: Top = W-33 (567) & Side H = H (720)", qTopTop.w === 567 && qTopSide.h === 720, `top=${qTopTop.w} sideH=${qTopSide.h}`);
  check("Top Kitchen: kitchen slide-hole Y = [75, 215, 465] (0mm offset, last offset 45mm)", JSON.stringify(qTopYs) === JSON.stringify([75, 215, 465]), JSON.stringify(qTopYs));

  // 7. Narrow cabinet (< 200mm): auto-empty and backless; >= 200mm restores normal parts
  const mkNarrowTest = (width: number): Cabinet => {
    const c = makeCabinet("base", width, 720, 560, "Narrow Test", qS, { hasToeKick: false });
    c.width = width;
    c.height = 720;
    c.depth = 560;
    c.kick = false;
    c.hasBack = true;
    c.methodId = QARNAWI_METHOD_ID;
    c.rows = [
      {
        id: "rn",
        h: 720,
        columns: [
          { id: "cn", width: 0, shelves: 2, shelfMode: "auto", rail: "suits", door: null, drawers: [], fixed: false, sub: [] },
        ],
      },
    ];
    return c;
  };
  const parts199 = generateCabinetParts(mkNarrowTest(199), qS);
  const side199 = parts199.find((p) => p.name === "Side panel L")!;
  check("Narrow 199mm: no back, no shelves, no rail holes", !parts199.some((p) => /back|shelf/i.test(p.name)) && side199.holes.length === 0, parts199.map((p) => p.name).join(","));
  const parts200 = generateCabinetParts(mkNarrowTest(200), qS);
  check("Width 200mm: restores back and shelves", parts200.some((p) => p.name === "Back") && parts200.some((p) => p.name.startsWith("Shelf")), parts200.map((p) => p.name).join(","));

  // 8. Kitchen hidden drawers: Normal (0) vs HALF HIDDEN (-25mm) vs FULL HIDDEN (-50mm)
  const qHiddenCab = mkQKitchen({ topPriority: "overpass", bottomPriority: "overpass" }, 600);
  qHiddenCab.rows[0].columns[0].drawers = [
    { id: "hn", frontHeight: 180, hidden: false, slideDepthCm: 50 },
    { id: "hh", frontHeight: 180, hidden: true, hiddenDeductMode: "half", slideDepthCm: 50 },
    { id: "hf", frontHeight: 180, hidden: true, hiddenDeductMode: "full", slideDepthCm: 50 },
  ];
  const qHiddenParts = generateCabinetParts(qHiddenCab, qS);
  const nBot = qHiddenParts.find((p) => p.name.includes("Kitchen drawer bottom") && p.name.includes("#1"))!;
  const nBack = qHiddenParts.find((p) => p.name.includes("Kitchen drawer back") && p.name.includes("#1"))!;
  const hBot = qHiddenParts.find((p) => p.name.includes("Half hidden kitchen drawer bottom") && p.name.includes("#2"))!;
  const hBack = qHiddenParts.find((p) => p.name.includes("Half hidden kitchen drawer back") && p.name.includes("#2"))!;
  const fBot = qHiddenParts.find((p) => p.name.includes("Full hidden kitchen drawer bottom") && p.name.includes("#3"))!;
  const fBack = qHiddenParts.find((p) => p.name.includes("Full hidden kitchen drawer back") && p.name.includes("#3"))!;
  check("Kitchen Normal drawer (faceW=600): bottom=492 back=480", !!nBot && !!nBack && nBot.w === 492 && nBack.w === 480, `${nBot?.w}/${nBack?.w}`);
  check("Kitchen HALF HIDDEN (-25mm): bottom=467 back=455", !!hBot && !!hBack && hBot.w === 467 && hBack.w === 455, `${hBot?.w}/${hBack?.w}`);
  check("Kitchen FULL HIDDEN (-50mm): bottom=442 back=430", !!fBot && !!fBack && fBot.w === 442 && fBack.w === 430, `${fBot?.w}/${fBack?.w}`);

  // 9. Cut List custom part (PanelItem) flows through allProjectPartsMerged
  const customPanel: PanelItem = { id: "cut-custom-1", name: "Filler Strip", w: 720, h: 90, thk: 19, material: "mdf", finish: "oak", grain: true, pack: 2 };
  const mergedWithCustom = allProjectPartsMerged([], qS, null, {}, [customPanel]);
  const foundCustom = mergedWithCustom.find((p) => p.cabId === "panel:cut-custom-1");
  check("Cut List custom part flows with exact size, material, qty & grain", !!foundCustom && Math.min(foundCustom.w, foundCustom.h) === 90 && Math.max(foundCustom.w, foundCustom.h) === 720 && foundCustom.thickness === 19 && foundCustom.material === "mdf" && foundCustom.qty === 2 && foundCustom.grain === true, JSON.stringify(foundCustom));

  // 10. Width < 100mm (e.g. 80mm) stays 80mm and is not clamped to 100/120
  const narrow80 = makeCabinet("base", 80, 720, 560, "Spice 80", qS);
  check("Width 80mm preserved in makeCabinet", narrow80.width === 80, `got ${narrow80.width}`);

  // 11. Front MDF default is OFF on both new cabinet and new drawer
  check("makeCabinet defaults hasFronts=false", narrow80.hasFronts === false, `got ${narrow80.hasFronts}`);
  const freshDrawer = mkDrawer(180);
  check("mkDrawer defaults frontMdf=false", freshDrawer.frontMdf === false, `got ${freshDrawer.frontMdf}`);

  // 12. Depth < 200mm (199mm) suppresses back, shelves, and rail holes; 200mm restores them
  const mkDepthTest = (d: number): Cabinet => {
    const c = makeCabinet("wall", 600, 720, d, `Depth ${d}`, qS);
    c.hasBack = true;
    c.rows = [{ id: "rd", h: 720, columns: [{ id: "cd", width: 0, shelves: 2, shelfMode: "auto", rail: "suits", door: null, drawers: [], fixed: false, sub: [] }] }];
    return c;
  };
  const partsD199 = generateCabinetParts(mkDepthTest(199), qS);
  const sideD199 = partsD199.find((p) => p.name === "Side panel L")!;
  check("Depth 199mm: no back, no shelves, no rail holes", !partsD199.some((p) => /back|shelf/i.test(p.name)) && sideD199.holes.length === 0, partsD199.map((p) => p.name).join(","));
  const partsD200 = generateCabinetParts(mkDepthTest(200), qS);
  check("Depth 200mm: restores back and shelves", partsD200.some((p) => p.name === "Back") && partsD200.some((p) => p.name.startsWith("Shelf")), partsD200.map((p) => p.name).join(","));

  // 13. Independent Top & Bottom 2-Rail Stretchers (e.g. 800×100×2 top, 800×120×2 bottom)
  const railCab = mkQKitchen({ topPriority: "overpass", bottomPriority: "overpass" }, 800);
  railCab.height = 720;
  railCab.kickHeight = 0;
  railCab.hasToeKick = false;
  railCab.depth = 530;
  railCab.hasBack = false;
  railCab.hasFronts = false;
  railCab.topPanelMode = "rails";
  railCab.topRailDepth = 100;
  railCab.bottomPanelMode = "rails";
  railCab.bottomRailDepth = 120;
  const railParts = generateCabinetParts(railCab, qS);
  const topRails = railParts.find((p) => p.name === "Top rail");
  const botRails = railParts.find((p) => p.name === "Bottom rail");
  check("2-Rail Top emits qty=2, 800×100", !!topRails && topRails.qty === 2 && topRails.w === 800 && topRails.h === 100, JSON.stringify(topRails));
  check("2-Rail Bottom emits qty=2, 800×120", !!botRails && botRails.qty === 2 && botRails.w === 800 && botRails.h === 120, JSON.stringify(botRails));

  // 14. Kitchen Sink cabinet: Bottom = W (800×530), Sides = H−16.5 (703.5×530), Top = 3× (W−33)×80 (767×80)
  const sinkCab = mkQKitchen({ topPriority: "underpass", bottomPriority: "overpass" }, 800);
  sinkCab.boxType = "sink";
  sinkCab.height = 720;
  sinkCab.kickHeight = 0;
  sinkCab.hasToeKick = false;
  sinkCab.depth = 530;
  sinkCab.hasBack = false;
  sinkCab.hasFronts = false;
  const sinkParts = generateCabinetParts(sinkCab, qS);
  const sinkBot = sinkParts.find((p) => p.name === "Bottom");
  const sinkSideL = sinkParts.find((p) => p.name === "Side panel L");
  const sinkTopRails = sinkParts.find((p) => p.name === "Top sink rail");
  check("Kitchen Sink Bottom = 800×530", !!sinkBot && sinkBot.w === 800 && sinkBot.h === 530, JSON.stringify(sinkBot));
  check("Kitchen Sink Side = 703.5×530", !!sinkSideL && sinkSideL.h === 703.5 && sinkSideL.w === 530, JSON.stringify(sinkSideL));
  check("Kitchen Sink Top = 3× 767×80", !!sinkTopRails && sinkTopRails.qty === 3 && sinkTopRails.w === 767 && sinkTopRails.h === 80, JSON.stringify(sinkTopRails));

  // 14b. Izzat Kitchen Sink (800×760×575): full-height Sides = 760×575, Bottom = W−33 (767×575), Top = 3× (W−33)×80 (767×80)
  const izzatSinkS: Settings = {
    ...DEFAULT_SETTINGS,
    bodyThk: 16.5,
    mdfThk: 19,
    backThk: 5,
    activeMethodId: IZZAT_METHOD_ID,
    manufacturingMethods: defaultManufacturingMethods(),
  };
  const izzatSinkCab = makeCabinet("base", 800, 760, 575, "Izzat Sink", izzatSinkS);
  izzatSinkCab.boxType = "sink";
  izzatSinkCab.kickHeight = 0;
  izzatSinkCab.hasToeKick = false;
  izzatSinkCab.hasBack = false;
  izzatSinkCab.hasFronts = false;
  // Even if stale overpass bottom override exists (e.g. imported from Mohammad), Izzat Sink stays W-33 bottom + full height sides
  izzatSinkCab.structureOverride = { topPriority: "underpass", bottomPriority: "overpass" };
  const izzatSinkParts = generateCabinetParts(izzatSinkCab, izzatSinkS);
  const izSinkBot = izzatSinkParts.find((p) => p.name === "Bottom");
  const izSinkSideL = izzatSinkParts.find((p) => p.name === "Side panel L");
  const izSinkSideR = izzatSinkParts.find((p) => p.name === "Side panel R");
  const izSinkTopRails = izzatSinkParts.find((p) => p.name === "Top sink rail");
  check("Izzat Sink Bottom = W−33 (767×575)", !!izSinkBot && izSinkBot.w === 767 && izSinkBot.h === 575, JSON.stringify(izSinkBot));
  check("Izzat Sink Side L = full H (760×575)", !!izSinkSideL && izSinkSideL.h === 760 && izSinkSideL.w === 575, JSON.stringify(izSinkSideL));
  check("Izzat Sink Side R = full H (760×575)", !!izSinkSideR && izSinkSideR.h === 760 && izSinkSideR.w === 575, JSON.stringify(izSinkSideR));
  check("Izzat Sink Top = 3× (W−33)×80 (767×80)", !!izSinkTopRails && izSinkTopRails.qty === 3 && izSinkTopRails.w === 767 && izSinkTopRails.h === 80, JSON.stringify(izSinkTopRails));

  // 15. 2D Front & Side SVGs include inter-cabinet gap badge and sink rail annotation
  const cabA = makeCabinet("base", 600, 720, 560, "A", qS);
  cabA.layout = { x: 0, y: 0 };
  const cabB = makeCabinet("base", 600, 720, 560, "B", qS);
  cabB.layout = { x: 650, y: 0 };
  const frontWithGap = buildFrontSvg([cabA, cabB], qS);
  check("2D Front SVG draws inter-cabinet gap dimension (gap 50)", frontWithGap.includes("gap 50"), "missing gap 50 label");
  const sideWithSink = buildSideSvg([sinkCab], qS);
  check("2D Side SVG shows SINK 3×80 annotation", sideWithSink.includes("SINK 3×80"), "missing SINK 3×80");
}

// 16. 4.01/6.01mm cut-bit margins & +10mm X/Y shift headroom (never adds a new sheet)
{
  check("safeMarginForCutBit(4) === 4.01", safeMarginForCutBit(4) === 4.01, String(safeMarginForCutBit(4)));
  check("safeMarginForCutBit(6) === 6.01", safeMarginForCutBit(6) === 6.01, String(safeMarginForCutBit(6)));
  check("DEFAULT_SETTINGS.sheetMargin === 4.01", DEFAULT_SETTINGS.sheetMargin === 4.01, String(DEFAULT_SETTINGS.sheetMargin));
  check("DEFAULT_SETTINGS.partClearance === 4.01", DEFAULT_SETTINGS.partClearance === 4.01, String(DEFAULT_SETTINGS.partClearance));

  const roomyS: Settings = {
    ...DEFAULT_SETTINGS,
    sheetW: 1220,
    sheetH: 2440,
    bitDiameter: 4,
    sheetMargin: 4.01,
    partClearance: 4.01,
    grainLock: false,
    spareKickFillEnabled: false,
  };
  const roomyParts: Part[] = [
    { id: "rm-1", cabId: "cab-rm", cabName: "T", name: "Side", material: "plywood", thickness: 18, w: 560, h: 720, qty: 2, band: [0, 0, 0, 0], holes: [], grooves: [] },
  ];
  const roomyNest = nestParts(roomyParts, roomyS)[0];
  check("Roomy nest stays on 1 sheet", roomyNest.sheets.length === 1, `got ${roomyNest.sheets.length}`);
  const roomySlack = computeSheetShiftSlack(roomyNest.sheets[0], roomyS);
  check("Roomy nest reserves +10mm X & Y shift headroom", roomySlack.canShiftBoth10, JSON.stringify(roomySlack));
  const roomyShift = computeSafeWholeSheetShift(roomyNest.sheets[0], roomyS, NEST_SHIFT_HEADROOM_MM, NEST_SHIFT_HEADROOM_MM);
  check("Roomy safe shift returns full dx=10, dy=10", roomyShift.dx === 10 && roomyShift.dy === 10, JSON.stringify(roomyShift));
  const allInsideAfterShift = roomyNest.sheets[0].placed.every((p) => {
    const l = roomyS.sheetMargin + p.x + roomyShift.dx;
    const b = roomyS.sheetMargin + p.y + roomyShift.dy;
    return (
      l >= roomySlack.minEdge - 1e-4 &&
      b >= roomySlack.minEdge - 1e-4 &&
      l + p.w <= 1220 - roomySlack.minEdge + 1e-4 &&
      b + p.h <= 2440 - roomySlack.minEdge + 1e-4
    );
  });
  check("Roomy sheet parts stay inside 4.01mm safe bounds after +10X/+10Y shift", allInsideAfterShift, "part exceeded safe edge");

  const tightS: Settings = {
    ...DEFAULT_SETTINGS,
    sheetW: 1220,
    sheetH: 2440,
    bitDiameter: 6,
    sheetMargin: 6.01,
    partClearance: 6.01,
    grainLock: false,
  };
  const tightParts: Part[] = [
    { id: "tg-1", cabId: "cab-tg", cabName: "T", name: "Full panel", material: "plywood", thickness: 18, w: 1207.9, h: 2427.9, qty: 1, band: [0, 0, 0, 0], holes: [], grooves: [], grain: false },
  ];
  const tightNest = nestParts(tightParts, tightS)[0];
  check("Tight 6mm sheet never adds a new sheet", tightNest.sheets.length === 1 && tightNest.unplaced === 0, JSON.stringify({ sheets: tightNest.sheets.length, unplaced: tightNest.unplaced }));
  const tightShift = computeSafeWholeSheetShift(tightNest.sheets[0], tightS, NEST_SHIFT_HEADROOM_MM, NEST_SHIFT_HEADROOM_MM);
  check("Tight 6mm sheet clamps shift to available slack (< 1mm)", tightShift.dx < 1 && tightShift.dy < 1, JSON.stringify(tightShift));
}

// 17. Plan 2 precision enhancements: CAM calibration offsets, edge-band deduction, oversized back split, CNC overhang warning
{
  // (a) Per-machine kerf & hole Ø offsets (CAM-only, nominal part untouched)
  const testPart: Part = {
    id: "cal-1",
    cabId: "cab-cal",
    cabName: "Cal",
    name: "Cal Side",
    material: "plywood",
    thickness: 18,
    w: 500,
    h: 700,
    qty: 1,
    band: [0, 0, 0, 0],
    holes: [{ x: 50, y: 50, dia: 7, depth: 12, kind: "shelf" }],
    grooves: [],
  };
  const baseProf = createIzzat12ToolPreset();
  const calProf = { ...baseProf, kerfOffsetMm: 0.25, holeDiameterOffsetMm: 0.2 };
  const baseTp = generateToolpaths(testPart, baseProf);
  const calTp = generateToolpaths(testPart, calProf);
  const baseOuter = baseTp.find((t) => t.kind === "profile")?.points ?? [];
  const calOuter = calTp.find((t) => t.kind === "profile")?.points ?? [];
  const baseMinX = Math.min(...baseOuter.map((p) => p[0]));
  const calMinX = Math.min(...calOuter.map((p) => p[0]));
  check("CAM kerfOffsetMm shifts profile toolpath by -0.25mm without mutating part", Math.abs(calMinX - (baseMinX - 0.25)) < 1e-3 && testPart.w === 500, `base=${baseMinX} cal=${calMinX}`);
  const baseHole = baseTp.find((t) => t.kind === "hole");
  const calHole = calTp.find((t) => t.kind === "hole");
  check("CAM holeDiameterOffsetMm widens hole pocket radius by +0.1mm", !!baseHole && !!calHole && Math.abs((calHole.radius ?? 0) - ((baseHole.radius ?? 0) + 0.1)) < 1e-3, `base=${baseHole?.radius} cal=${calHole?.radius}`);

  // (b) Opt-in edge-band cut deduction
  const bandCab = makeCabinet("base", 600, 720, 560, "BandTest");
  const nomParts = allParts([bandCab], { ...DEFAULT_SETTINGS, edgeBandDeductionEnabled: false });
  const dedParts = allParts([bandCab], { ...DEFAULT_SETTINGS, edgeBandDeductionEnabled: true, edgeBandThicknessMm: 1 });
  const nomShelf = nomParts.find((p) => p.band && (p.band.left || p.band.right || p.band.top || p.band.bottom));
  const dedShelf = dedParts.find((p) => p.name === nomShelf?.name);
  if (nomShelf && dedShelf) {
    const expW = nomShelf.w - ((nomShelf.band.left ? 1 : 0) + (nomShelf.band.right ? 1 : 0));
    const expH = nomShelf.h - ((nomShelf.band.top ? 1 : 0) + (nomShelf.band.bottom ? 1 : 0));
    check("Edge-band deduction trims only banded cut edges", Math.abs(dedShelf.w - expW) < 1e-3 && Math.abs(dedShelf.h - expH) < 1e-3, `nom=${nomShelf.w}x${nomShelf.h} ded=${dedShelf.w}x${dedShelf.h}`);
  }

  // (c) Oversized back auto-split ON vs OFF warning
  const tallCab = makeCabinet("tall", 1400, 2600, 560, "BigBack");
  tallCab.hasBack = true;
  tallCab.splitBack = true;
  const splitParts = allParts([tallCab], DEFAULT_SETTINGS);
  const splitBacks = splitParts.filter((p) => p.material === "back");
  check("Oversized back auto-splits into Back A and Back B", splitBacks.length >= 2 && splitBacks.some((p) => p.name.includes("Back A")) && splitBacks.some((p) => p.name.includes("Back B")), splitBacks.map((p) => p.name).join(", "));
  const noSplitCab = { ...tallCab, splitBack: false };
  const warnList = validateCabinet(noSplitCab, DEFAULT_SETTINGS);
  check("Oversized back emits warning when splitBack is false", warnList.some((m) => m.msg.toLowerCase().includes("auto-split")), warnList.map((m) => m.msg).join(" | "));

  // (d) CNC overhang collision warning on sheet edge + neighbor
  const slotPart: Part = {
    id: "oh-1",
    cabId: "cab-oh",
    cabName: "OH",
    name: "Slotted Side",
    material: "plywood",
    thickness: 18,
    w: 500,
    h: 700,
    qty: 1,
    band: [0, 0, 0, 0],
    holes: [],
    grooves: [{ x1: 80, y1: -3, x2: 80, y2: 703, width: 18, depth: 9, kind: "slot" }],
  };
  const edgeSheet = {
    index: 0,
    key: "plywood@18",
    material: "plywood" as const,
    matId: null,
    thickness: 18,
    sheetW: 1220,
    sheetH: 2440,
    placed: [
      { part: slotPart, x: 0, y: 0, w: 500, h: 700, rotated: false },
    ],
    offcuts: [],
    util: 0.1,
    usedArea: 500 * 700,
    strategy: "test",
    effectiveMarginMm: 1.5,
  };
  const ohReport = runCncValidation({
    mode: "nesting",
    profile: baseProf,
    controller: baseProf.controller,
    parts: [slotPart],
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: edgeSheet,
    unplacedCount: 0,
    safeZ: 30,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    sheetMargin: 1.5,
  });
  check("CNC validation warns when +3mm slot overhang exits sheet edge", ohReport.warnings.some((w) => w.code === "GROOVE_OVERHANG_CLEARANCE"), ohReport.warnings.map((w) => w.code).join(", "));

  const neighborSheet = {
    ...edgeSheet,
    effectiveMarginMm: 10,
    placed: [
      { part: slotPart, x: 0, y: 0, w: 500, h: 700, rotated: false },
      { part: { ...slotPart, id: "oh-2", name: "Neighbor", grooves: [] }, x: 0, y: 701, w: 500, h: 400, rotated: false },
    ],
  };
  const nbReport = runCncValidation({
    mode: "nesting",
    profile: baseProf,
    controller: baseProf.controller,
    parts: neighborSheet.placed.map((p) => p.part),
    selectedPartKeys: new Set(),
    operationsByPart: new Map(),
    activeSheet: neighborSheet,
    unplacedCount: 0,
    safeZ: 30,
    hasGeneratedToolpaths: true,
    hasSimulated: true,
    sheetMargin: 10,
  });
  check("CNC validation warns when +3mm slot overhang overlaps neighbor part", nbReport.warnings.some((w) => w.code === "GROOVE_OVERHANG_CLEARANCE" && w.message.includes("Neighbor")), nbReport.warnings.map((w) => w.message).join(" | "));
}

Promise.all([autoShotTest, roundTripPanels, drawerRegression, overrideRoundTrip]).then(() => {
  if (failures) {
    console.log(`\n${failures} test(s) FAILED`);
    process.exit(1);
  } else {
    console.log("\nAll tests passed.");
  }
});