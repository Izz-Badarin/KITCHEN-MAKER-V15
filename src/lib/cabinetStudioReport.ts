import type { Cabinet, CabinetRun, DimensionVisibilityConfig, Part, ProjectInfo, Settings } from "../types";
import { isCuttablePart } from "../types";
import { generateCabinetParts, hingeCupYs, effectiveHingeCount, kickH, boxHeight, doorDims, effectiveDrawerHoleY, columnLayout } from "./model";
import { solveAssembly } from "./assemblyModel";
import {
  buildFrontElevationSheetSvg,
  buildSideElevationSheetSvg,
  buildTopPlanSheetSvg,
} from "./assemblyDrawings";
import {
  CONSTRUCTION_COLORS,
  cabinetHasMdfDoors,
  constructionRoleColor,
  describeDoorStyle,
  resolveCabinetConstructionRoles,
  resolveDimVisibility,
  resolveVisualDoorHandle,
  cabinetDoorFloorDatumMm,
} from "./constructionViz";
import { downloadRaw, nextExportFilename, openPrintWindow, sanitizeExportFilename } from "./export";

export interface CabinetStudioCaptures {
  isoPng?: string;
  frontPng?: string;
  frontNoDoorsPng?: string;
  sidePng?: string;
  topPng?: string;
  xrayPng?: string;
  explodedPng?: string;
}

export interface CabinetStudioReportOptions {
  project: ProjectInfo;
  settings: Settings;
  captures?: CabinetStudioCaptures;
  constructionColorMode?: boolean;
  dimVisibility?: Partial<DimensionVisibilityConfig>;
  dateStr?: string;
  notes?: string;
  /** Optional Cabinet Group name used for PDF title and HTML filename export. */
  groupName?: string;
}

function esc(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmtMm(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function edgeBandSummary(p: Part): string {
  const b = p.band;
  if (!b) return "—";
  const parts: string[] = [];
  if (b.top) parts.push("T");
  if (b.bottom) parts.push("B");
  if (b.left) parts.push("L");
  if (b.right) parts.push("R");
  return parts.length === 4 ? "ALL (TBLR)" : parts.length ? parts.join(" · ") : "None";
}

function buildSingleCabAssembly(cab: Cabinet, S: Settings, constructionColorMode: boolean) {
  const run: CabinetRun = {
    id: `single-${cab.id}`,
    name: cab.name,
    cabinetIds: [cab.id],
    gridCells: [{ cabinetId: cab.id, row: 0, col: 0, rowSpan: 1, colSpan: 1 }],
    depthAlign: "back",
    columnAlign: "left",
    preserveEmptyCells: false,
    constructionColorMode,
  };
  return solveAssembly(run, [cab], S);
}

function paginate<T>(items: T[], pageSize: number): T[][] {
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += pageSize) {
    pages.push(items.slice(i, i + pageSize));
  }
  return pages;
}

/**
 * Generate a complete 6+ page professional Cabinet Studio PDF/HTML technical report.
 * Page 1: Overview, project info, construction rule badge, 3D Iso view.
 * Page 2: Dimensioned Front, Side, Top elevations (+ MDF WITH / WITHOUT doors views).
 * Page 3: Internal construction view (shelves, dividers, drawers, compartments, kick, thicknesses).
 * Page 4: Exploded assembly view + numbered panel identification + legend.
 * Page 5+: Complete paginated cut list table (W×H×thk, material, qty, edge banding, grain).
 * Page 6+: Assembly info, construction breakdown, drawer slide Y positions, hinge positions, notes.
 */
export function buildCabinetStudioReportHtml(
  cab: Cabinet,
  opts: CabinetStudioReportOptions,
): string {
  const S = opts.settings;
  const constructionColorMode = opts.constructionColorMode ?? Boolean(S.constructionColorMode);
  const dimVis = resolveDimVisibility(opts.dimVisibility);
  const dateStr = opts.dateStr ?? new Date().toISOString().slice(0, 10);
  const caps = opts.captures ?? {};
  const hasMdf = cabinetHasMdfDoors(cab);
  const roles = resolveCabinetConstructionRoles(cab, S);
  const allParts = generateCabinetParts(cab, S);
  const cutParts = allParts.filter((p) => isCuttablePart(p));
  const assembly = buildSingleCabAssembly(cab, S, constructionColorMode);
  const unit = assembly.units[0];
  const bh = Math.round(boxHeight(cab, S) * 10) / 10;
  const kh = Math.round(kickH(cab, S) * 10) / 10;

  const frontWithDoors = buildFrontElevationSheetSvg(assembly, {
    projectName: opts.project.name || "Cabinet Project",
    dateStr,
    constructionColorMode,
    hideMdfDoors: false,
    dimVisibility: dimVis,
  });
  const frontNoDoors = buildFrontElevationSheetSvg(assembly, {
    projectName: opts.project.name || "Cabinet Project",
    dateStr,
    constructionColorMode,
    hideMdfDoors: true,
    dimVisibility: { ...dimVis, shelves: true, dividers: true, compartments: true, drawers: true, thicknesses: true, toeKick: true },
  });
  const sideSheet = buildSideElevationSheetSvg(assembly, {
    projectName: opts.project.name || "Cabinet Project",
    dateStr,
    constructionColorMode,
    dimVisibility: dimVis,
  });
  const topSheet = buildTopPlanSheetSvg(assembly, {
    projectName: opts.project.name || "Cabinet Project",
    dateStr,
    constructionColorMode,
    dimVisibility: dimVis,
  });

  // Panel ID rows for Page 4 (Exploded Panel Identification)
  const panelIdRows = cutParts
    .map((p, idx) => {
      const role = roles.roleOfPart(p);
      const rc = constructionRoleColor(role);
      return `<tr>
        <td class="mono tag">P${String(idx + 1).padStart(2, "0")}</td>
        <td><strong>${esc(p.name)}</strong></td>
        <td class="mono">${fmtMm(p.w)} × ${fmtMm(p.h)} × ${fmtMm(p.thickness)} mm</td>
        <td class="mono">${p.qty}</td>
        <td><span class="role-chip" style="background:${rc.fill};border-color:${rc.hex};color:${rc.stroke}">${esc(rc.label)}</span></td>
      </tr>`;
    })
    .join("\n");

  // Paginated Cut List & dedicated A4 portrait elevation pages
  const cutPages = paginate(cutParts, 24);
  const elevPageCount = hasMdf ? 4 : 3;
  const totalPages = 1 + elevPageCount + 2 + cutPages.length + 1;
  const internalPageNum = 1 + elevPageCount + 1;
  const explodedPageNum = internalPageNum + 1;
  const cutStartPage = explodedPageNum + 1;

  const cutListPageHtml = cutPages
    .map((rows, pi) => {
      const offset = pi * 20;
      const body = rows
        .map((p, idx) => {
          const role = roles.roleOfPart(p);
          const rc = constructionRoleColor(role);
          return `<tr>
            <td class="mono tag">P${String(offset + idx + 1).padStart(2, "0")}</td>
            <td><strong>${esc(p.name)}</strong></td>
            <td class="mono"><strong>${fmtMm(p.w)}</strong></td>
            <td class="mono"><strong>${fmtMm(p.h)}</strong></td>
            <td class="mono">${fmtMm(p.thickness)}</td>
            <td class="mono">${esc(p.material.toUpperCase())}</td>
            <td class="mono"><strong>${p.qty}</strong></td>
            <td class="mono">${esc(edgeBandSummary(p))}</td>
            <td class="mono">${p.grain ? "Locked" : "Free"}</td>
            <td><span class="role-chip" style="background:${rc.fill};border-color:${rc.hex};color:${rc.stroke}">${esc(role === "overpass" ? "Overpass" : role === "inner" ? "Inner" : role === "back" ? "Back" : role === "front" ? "Front" : "Other")}</span></td>
          </tr>`;
        })
        .join("\n");
      return `<section class="page">
        <div class="page-head">
          <div>
            <div class="kicker">Cabinet Studio Technical Report · Page ${cutStartPage + pi} of ${totalPages}</div>
            <h2>Complete Cut List${cutPages.length > 1 ? ` (Part ${pi + 1}/${cutPages.length})` : ""}</h2>
          </div>
          <div class="mono meta">${esc(cab.name)} · ${cutParts.length} lines · Total ${cutParts.reduce((s, p) => s + p.qty, 0)} pcs</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th><th>PART NAME</th><th>W (MM)</th><th>H (MM)</th><th>THK</th><th>MAT</th><th>QTY</th><th>EDGE BANDING</th><th>GRAIN</th><th>ROLE</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </section>`;
    })
    .join("\n");

  // Drawer slide Y positions & door hinge details for Page 6+
  const hardwareDetails: string[] = [];
  const floorDatum = cabinetDoorFloorDatumMm(cab, S);
  for (const row of cab.rows ?? []) {
    const lays = columnLayout(cab, row, S);
    for (const lay of lays) {
      const col = lay.col;
      if (col.drawers && col.drawers.length > 0) {
        const yList = col.drawers.map((d, di) => {
          const hy = effectiveDrawerHoleY(d, col.drawers, Boolean(cab.isKitchen), di, S, cab);
          return `D${di + 1}: H=${Math.round(d.frontHeight)}mm → Slide Y=${fmtMm(hy)}mm${d.hidden ? " (inner)" : ""}`;
        });
        hardwareDetails.push(`<li><strong>Drawer Bank (${esc(col.drawers.length)} drawers):</strong> ${esc(yList.join(" · "))}</li>`);
      }
      if (col.door) {
        const { w: dw, h: dh, count } = doorDims(lay.w, row.h || bh, col.door, S);
        const hCount = effectiveHingeCount(col.door, dh);
        const cupYs = hingeCupYs(dh, hCount).map((y) => Math.round(y));
        const styleSummary = describeDoorStyle(col.door, S);
        const vh = col.door.material === "mdf" ? resolveVisualDoorHandle(col.door, S, dh, floorDatum) : null;
        hardwareDetails.push(
          `<li><strong>Door (${esc(styleSummary)} · ${esc(col.door.type)} ×${count}):</strong> ${Math.round(dw)}×${Math.round(dh)}mm · ${hCount} hinges @ Y=[${cupYs.join(", ")}]mm${
            vh && vh.visible
              ? ` · Visual Handle (NOT in CNC): ${esc(vh.config.style === "engraved" ? `CNC-style engraved ${vh.config.bitDiaMm}mm groove @ ${vh.insetFromEdgeMm}mm offset` : `Recessed ${vh.effectiveLengthMm}mm @ ${Math.round(vh.floorY0Mm)}–${Math.round(vh.floorY1Mm)}mm`)}`
              : ""
          }</li>`,
        );
      }
    }
  }

  const legendBar = `<div class="legend">
    <span><span class="sw" style="background:${CONSTRUCTION_COLORS.overpassFill};border:2px solid ${CONSTRUCTION_COLORS.overpass}"></span>Overpass (Amber): ${esc(roles.overpassLabel)}</span>
    <span><span class="sw" style="background:${CONSTRUCTION_COLORS.innerFill};border:2px solid ${CONSTRUCTION_COLORS.inner}"></span>Inner / Underpass (Slate): ${esc(roles.innerLabel)}</span>
  </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(sanitizeExportFilename(opts.groupName || cab.name, "Report", "pdf").replace(/\.pdf$/i, ""))}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 18px; background: #e2e8f0; color: #0f172a; font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.4; }
    .toolbar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; }
    .toolbar button { background: #0284c7; color: #fff; border: 0; border-radius: 6px; padding: 9px 16px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .page { max-width: 820px; margin: 0 auto 20px; background: #fff; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 18px 20px; box-shadow: 0 2px 10px rgba(15,23,42,.06); page-break-after: always; break-after: page; }
    .page:last-child { page-break-after: auto; break-after: auto; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-bottom: 2.5px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
    .page-head h1, .page-head h2 { margin: 2px 0 0; letter-spacing: -0.02em; }
    .page-head h1 { font-size: 24px; }
    .page-head h2 { font-size: 18px; }
    .kicker { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .09em; color: #0284c7; }
    .meta { font-size: 12px; font-weight: 700; color: #334155; text-align: right; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-variant-numeric: tabular-nums; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
    .stat { border: 1.2px solid #cbd5e1; border-radius: 5px; padding: 8px 10px; background: #f8fafc; }
    .stat label { display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
    .stat strong { font-family: ui-monospace, monospace; font-size: 15px; font-weight: 800; color: #0f172a; }
    .badge-amber { display: inline-block; background: ${CONSTRUCTION_COLORS.overpassFill}; border: 1.5px solid ${CONSTRUCTION_COLORS.overpass}; color: ${CONSTRUCTION_COLORS.overpassStroke}; padding: 3px 9px; border-radius: 4px; font-size: 11px; font-weight: 700; }
    .img-box { border: 1px solid #cbd5e1; border-radius: 5px; background: #fff; overflow: hidden; text-align: center; }
    .img-box img { width: 100%; max-height: 410px; object-fit: contain; display: block; }
    .img-box.sm img { max-height: 230px; }
    .img-empty { height: 220px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 12.5px; background: #f8fafc; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .svg-box { border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; background: #fff; }
    .svg-box svg { width: 100%; height: auto; display: block; }
    .svg-cap { font-size: 10.5px; font-weight: 700; text-transform: uppercase; padding: 5px 8px; background: #0f172a; color: #fff; letter-spacing: .05em; }
    .legend { display: flex; flex-wrap: wrap; gap: 16px; margin: 10px 0; font-size: 11.5px; font-weight: 600; }
    .legend .sw { display: inline-block; width: 13px; height: 13px; border-radius: 2px; vertical-align: middle; margin-right: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th { text-align: left; background: #0f172a; color: #fff; padding: 6px 8px; font-family: ui-monospace, monospace; font-size: 10px; }
    td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .tag { font-weight: 800; color: #0284c7; }
    .role-chip { display: inline-block; border: 1px solid; border-radius: 3px; padding: 1px 6px; font-size: 9.5px; font-weight: 700; }
    ul.details { margin: 8px 0 0; padding-left: 18px; font-size: 12.5px; }
    ul.details li { margin-bottom: 6px; }
    .note-box { margin-top: 12px; padding: 10px 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; font-size: 12px; }
    .svg-box.full svg { width: 100%; height: auto; display: block; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .page { box-shadow: none; border-radius: 0; border: 0; margin: 0; padding: 0; max-width: none; width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div style="font-size:13px;color:#334155"><strong>${esc(cab.name)}</strong> · ${totalPages}-Page Professional Cabinet Studio PDF Report</div>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <!-- PAGE 1: CABINET OVERVIEW, PROJECT DETAILS & 3D VIEW -->
  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page 1 of ${totalPages}</div>
        <h1>${esc(cab.name)}</h1>
        <div style="margin-top:4px;font-size:12.5px;color:#475569">${esc(opts.project.name || "Untitled Project")}${opts.project.type ? ` · ${esc(opts.project.type)}` : ""}</div>
      </div>
      <div class="meta">
        <div class="badge-amber">${esc(roles.shortLabel)}</div>
        <div class="mono" style="margin-top:4px">${esc(dateStr)}</div>
      </div>
    </div>
    <div class="stats">
      <div class="stat"><label>Overall Size (W × H × D)</label><strong>${Math.round(cab.width)} × ${Math.round(cab.height)} × ${Math.round(cab.depth)} mm</strong></div>
      <div class="stat"><label>Box / Toe-Kick Height</label><strong>${bh} / ${kh} mm</strong></div>
      <div class="stat"><label>Board / Back / MDF</label><strong>${S.bodyThk} / ${S.backThk} / ${S.mdfThk} mm</strong></div>
      <div class="stat"><label>Construction Method</label><strong>${esc(roles.methodName)}</strong></div>
    </div>
    <div class="img-box">
      ${caps.isoPng ? `<img src="${caps.isoPng}" alt="3D Isometric View"/>` : `<div class="img-empty">3D Isometric capture — run PDF Report from Cabinet Studio with 3D preview active.</div>`}
    </div>
    ${legendBar}
  </section>

  <!-- DEDICATED FULL-WIDTH A4 PORTRAIT ELEVATIONS -->
  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page 2 of ${totalPages}</div>
        <h2>Front Elevation${hasMdf ? " — WITH MDF Doors" : ""}</h2>
      </div>
      <div class="mono meta">${Math.round(cab.width)} × ${Math.round(cab.height)} × ${Math.round(cab.depth)} mm · Units: mm</div>
    </div>
    <div class="svg-box full">
      <div class="svg-cap">Front Elevation${hasMdf ? " — WITH Doors &amp; Presentation Style" : ""}</div>
      ${frontWithDoors.svg}
    </div>
    ${caps.frontPng ? `<div class="img-box" style="margin-top:12px"><img src="${caps.frontPng}" alt="Front 3D Capture" style="max-height:360px"/></div>` : ""}
  </section>

  ${
    hasMdf
      ? `<section class="page">
          <div class="page-head">
            <div>
              <div class="kicker">Cabinet Studio Technical Report · Page 3 of ${totalPages}</div>
              <h2>Front Elevation — WITHOUT MDF Doors (Internal Structure)</h2>
            </div>
            <div class="mono meta">Shelves: ${unit?.geometry.shelves.length ?? 0} · Dividers: ${unit?.geometry.verticalDividers.length ?? 0} · Drawers: ${unit?.geometry.drawers.length ?? 0}</div>
          </div>
          <div class="svg-box full">
            <div class="svg-cap">Front Elevation — WITHOUT MDF Doors</div>
            ${frontNoDoors.svg}
          </div>
          ${caps.frontNoDoorsPng ? `<div class="img-box" style="margin-top:12px"><img src="${caps.frontNoDoorsPng}" alt="Doorless Front 3D Capture" style="max-height:360px"/></div>` : ""}
        </section>`
      : ""
  }

  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page ${hasMdf ? 4 : 3} of ${totalPages}</div>
        <h2>Side Elevation / Section</h2>
      </div>
      <div class="mono meta">Depth ${Math.round(cab.depth)} mm · Height ${Math.round(cab.height)} mm</div>
    </div>
    <div class="svg-box full">
      <div class="svg-cap">Side Elevation / Cross Section</div>
      ${sideSheet.svg}
    </div>
    ${caps.sidePng ? `<div class="img-box" style="margin-top:12px"><img src="${caps.sidePng}" alt="Side 3D Capture" style="max-height:360px"/></div>` : ""}
  </section>

  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page ${hasMdf ? 5 : 4} of ${totalPages}</div>
        <h2>Top Plan View</h2>
      </div>
      <div class="mono meta">Width ${Math.round(cab.width)} mm × Depth ${Math.round(cab.depth)} mm</div>
    </div>
    <div class="svg-box full">
      <div class="svg-cap">Top Plan View</div>
      ${topSheet.svg}
    </div>
    ${caps.topPng ? `<div class="img-box" style="margin-top:12px"><img src="${caps.topPng}" alt="Top 3D Capture" style="max-height:360px"/></div>` : ""}
  </section>

  <!-- INTERNAL CONSTRUCTION & SPACING DIMENSIONS -->
  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page ${internalPageNum} of ${totalPages}</div>
        <h2>Internal Construction — Shelves, Dividers, Drawers &amp; Clearances</h2>
      </div>
      <div class="mono meta">Shelves: ${unit?.geometry.shelves.length ?? 0} · Dividers: ${unit?.geometry.verticalDividers.length ?? 0} · Drawers: ${unit?.geometry.drawers.length ?? 0}</div>
    </div>
    <div class="svg-box full" style="margin-bottom:12px">
      <div class="svg-cap">Internal Structure (Doorless CAD Elevation)</div>
      ${frontNoDoors.svg}
    </div>
    <div class="img-box sm" style="margin-bottom:10px">
      ${caps.frontNoDoorsPng || caps.xrayPng ? `<img src="${caps.frontNoDoorsPng || caps.xrayPng}" alt="Internal View" style="max-height:280px"/>` : `<div class="img-empty">Internal X-Ray / doorless view</div>`}
    </div>
    <div class="note-box">
      <strong>Construction Summary:</strong><br/>
      ${esc(roles.description)}<br/>
      <span class="mono">Body ${S.bodyThk}mm · Back ${S.backThk}mm · MDF ${S.mdfThk}mm · Door gap ${S.doorGap}mm · Kick ${kh}mm</span>
    </div>
  </section>

  <!-- EXPLODED ASSEMBLY VIEW & PANEL IDENTIFICATION -->
  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page ${explodedPageNum} of ${totalPages}</div>
        <h2>Exploded Assembly View &amp; Panel Identification</h2>
      </div>
      <div class="mono meta">${cutParts.length} unique panel rows · Construction Coding</div>
    </div>
    ${legendBar}
    <div class="img-box" style="margin-bottom:12px">
      ${caps.explodedPng ? `<img src="${caps.explodedPng}" alt="Exploded Assembly View" style="max-height:360px"/>` : `<div class="img-empty">Exploded 3D view</div>`}
    </div>
    <table>
      <thead><tr><th>ID</th><th>PANEL</th><th>DIMENSIONS</th><th>QTY</th><th>ROLE</th></tr></thead>
      <tbody>${panelIdRows}</tbody>
    </table>
  </section>

  <!-- PAGE 5+: COMPLETE CUT LIST (PAGINATED) -->
  ${cutListPageHtml}

  <!-- PAGE 6+: ASSEMBLY INFORMATION & CONSTRUCTION DETAILS -->
  <section class="page">
    <div class="page-head">
      <div>
        <div class="kicker">Cabinet Studio Technical Report · Page ${totalPages} of ${totalPages}</div>
        <h2>Assembly Information &amp; Construction Details</h2>
      </div>
      <div class="mono meta">${esc(roles.methodName)}</div>
    </div>
    <div class="stats">
      <div class="stat"><label>Rule Kind</label><strong>${esc(roles.ruleKind)}</strong></div>
      <div class="stat"><label>Top Priority</label><strong>${esc(roles.topPriority.toUpperCase())}</strong></div>
      <div class="stat"><label>Bottom Priority</label><strong>${esc(roles.bottomPriority.toUpperCase())}</strong></div>
      <div class="stat"><label>Total Panels (qty)</label><strong>${cutParts.reduce((s, p) => s + p.qty, 0)} pcs</strong></div>
    </div>
    <div class="note-box">
      <strong>Construction Logic:</strong> ${esc(roles.description)}
    </div>
    <h3 style="margin:16px 0 6px;font-size:14px">Hardware, Drawer Slide Y Positions &amp; Door Hinges</h3>
    <ul class="details">
      ${hardwareDetails.length ? hardwareDetails.join("\n") : "<li>Open carcass — no doors or drawers configured.</li>"}
    </ul>
    <div class="note-box" style="margin-top:14px;background:#fffbeb;border-color:#fcd34d">
      <strong>Presentation Handle Note:</strong> Integrated recessed and CNC-style engraved MDF door handles are <strong>visualization-only</strong> and never appear in CNC toolpaths, DXF exports, drilling programs, nesting, or cut lists.
    </div>
    ${opts.notes?.trim() ? `<div class="note-box"><strong>Project Notes:</strong> ${esc(opts.notes.trim())}</div>` : ""}
  </section>
</body>
</html>`;
}

export function printCabinetStudioPdf(html: string) {
  openPrintWindow(html);
}

export function downloadCabinetStudioHtml(html: string, groupOrCabName: string) {
  const filename = nextExportFilename(groupOrCabName, "Report", "html");
  downloadRaw(filename, html, "text/html;charset=utf-8");
  return filename;
}

export function getCabinetStudioPdfFilename(groupOrCabName: string): string {
  return nextExportFilename(groupOrCabName, "Report", "pdf");
}
