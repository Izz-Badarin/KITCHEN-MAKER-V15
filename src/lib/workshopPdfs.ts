import type { Cabinet, ProjectInfo, RoomConfig, RoomOpening, Settings, WallSegment } from "../types";
import type { EdgeBandRollPlanRow } from "./workshopSpeed";

function esc(raw: string | number | undefined | null): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Automatic Edge-Banding Roll Purchase List PDF (print-ready HTML).
 * Groups active edge-banding requirements, includes waste allowance,
 * whole-roll rounding, leftover meters, estimated roll cost, and receiving checkboxes.
 */
export function edgeBandingPurchaseListHtml(
  rows: EdgeBandRollPlanRow[],
  project: ProjectInfo,
  wastePct: number,
  options?: {
    unitCostPerRoll?: Record<string, number>;
    currency?: string;
    supplierNote?: string;
  },
): string {
  const currency = options?.currency || project.bomCurrency || "USD";
  const costMap = options?.unitCostPerRoll ?? {};

  const totalRolls = rows.reduce((s, r) => s + r.rollsNeeded, 0);
  const totalOrderM = rows.reduce((s, r) => s + r.orderMeters, 0);
  const totalPurchasedM = rows.reduce((s, r) => s + r.totalPurchasedM, 0);
  const totalLeftoverM = rows.reduce((s, r) => s + r.leftoverM, 0);
  const totalEstCost = rows.reduce((s, r) => s + r.rollsNeeded * (costMap[r.material] ?? 0), 0);

  const tableRows = rows.length
    ? rows
        .map((r, idx) => {
          const unit = costMap[r.material] ?? 0;
          const lineCost = r.rollsNeeded * unit;
          return `
            <tr>
              <td class="num">${idx + 1}</td>
              <td><strong>${esc(r.material)}</strong></td>
              <td class="num">${r.mm.toFixed(1)} mm</td>
              <td class="num">${r.netMeters.toFixed(1)} m</td>
              <td class="num">${r.orderMeters.toFixed(1)} m</td>
              <td class="num">${r.rollLengthM.toFixed(0)} m</td>
              <td class="num qty">${r.rollsNeeded}</td>
              <td class="num">${r.totalPurchasedM.toFixed(1)} m</td>
              <td class="num">${r.leftoverM.toFixed(1)} m</td>
              <td class="num">${unit > 0 ? `${esc(currency)} ${lineCost.toFixed(2)}` : "—"}</td>
              <td class="chk">☐</td>
            </tr>`;
        })
        .join("")
    : `<tr><td colspan="11" style="text-align:center;color:#64748b;padding:18px;">No edge-banding edges enabled in current cut list.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Edge-Banding Purchase List — ${esc(project.name)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 14px; }
    h1 { margin: 0; font-size: 18px; letter-spacing: -0.01em; }
    .meta { font-family: ui-monospace, Menlo, monospace; font-size: 10px; color: #475569; text-align: right; }
    .kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi div { border: 1px solid #cbd5e1; border-radius: 3px; padding: 8px 10px; }
    .kpi label { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 2px; }
    .kpi strong { font-family: ui-monospace, Menlo, monospace; font-size: 15px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; }
    .num { text-align: right; font-family: ui-monospace, Menlo, monospace; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .qty { font-weight: 700; font-size: 12px; color: #0f172a; background: #f8fafc; }
    .chk { text-align: center; font-size: 14px; width: 34px; }
    tfoot td { background: #f1f5f9; font-weight: 700; border-top: 2px solid #0f172a; }
    footer { margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px; color: #475569; }
    .sig { border-top: 1px solid #64748b; width: 180px; padding-top: 4px; text-align: center; }
    @media print { .no-print { display: none; } }
    .no-print { position: fixed; top: 10px; right: 12px; background: #0f172a; color: #fff; border: 0; border-radius: 4px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Print / Save PDF</button>
  <header>
    <div>
      <h1>Edge-Banding Roll Purchase List</h1>
      <div style="font-size:11px;color:#475569;margin-top:2px;">Project: <strong>${esc(project.name || "Untitled Project")}</strong> · Allowance: +${wastePct}% trim waste</div>
    </div>
    <div class="meta">
      DATE: ${todayIso()}<br/>
      PO REF: EB-${esc((project.name || "JOB").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase() || "JOB")}-${todayIso().replace(/-/g, "")}
    </div>
  </header>

  <div class="kpi">
    <div><label>Total Rolls to Order</label><strong>${totalRolls}</strong></div>
    <div><label>Order Requirement</label><strong>${totalOrderM.toFixed(1)} m</strong></div>
    <div><label>Total Purchased</label><strong>${totalPurchasedM.toFixed(1)} m</strong></div>
    <div><label>Projected Leftover</label><strong>${totalLeftoverM.toFixed(1)} m</strong></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Finish / Edge-Banding</th>
        <th class="num">Thickness</th>
        <th class="num">Net (m)</th>
        <th class="num">Req (+${wastePct}%)</th>
        <th class="num">Roll Len</th>
        <th class="num">Rolls Qty</th>
        <th class="num">Total (m)</th>
        <th class="num">Leftover</th>
        <th class="num">Est. Cost</th>
        <th class="chk">Rec'd</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
    <tfoot>
      <tr>
        <td colspan="4">TOTAL (${rows.length} line${rows.length === 1 ? "" : "s"})</td>
        <td class="num">${totalOrderM.toFixed(1)} m</td>
        <td></td>
        <td class="num qty">${totalRolls}</td>
        <td class="num">${totalPurchasedM.toFixed(1)} m</td>
        <td class="num">${totalLeftoverM.toFixed(1)} m</td>
        <td class="num">${totalEstCost > 0 ? `${esc(currency)} ${totalEstCost.toFixed(2)}` : "—"}</td>
        <td></td>
      </tr>
    </tfoot>
  </table>

  ${options?.supplierNote ? `<p style="margin-top:12px;color:#334155;"><strong>Notes:</strong> ${esc(options.supplierNote)}</p>` : ""}

  <footer>
    <div>Verify color batch &amp; tape thickness before slitting or loading edge-bander.</div>
    <div class="sig">Ordered / Verified By</div>
  </footer>
</body>
</html>`;
}

function wallLengthMm(w: WallSegment): number {
  return Math.max(100, Math.round(Math.hypot(w.x2 - w.x1, w.y2 - w.y1)));
}

function projectCabinetToWall(
  cab: Cabinet,
  wall: WallSegment,
): { offsetMm: number; widthMm: number; baseZ: number; heightMm: number; perpDist: number } | null {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const len = Math.hypot(dx, dy);
  if (len < 10) return null;
  const ux = dx / len;
  const uy = dy / len;

  const cx = cab.plan?.x ?? cab.layout?.x ?? 0;
  const cz = cab.plan?.z ?? 0;
  const t = (cx - wall.x1) * ux + (cz - wall.y1) * uy;
  const px = wall.x1 + t * ux;
  const py = wall.y1 + t * uy;
  const perpDist = Math.hypot(cx - px, cz - py);

  const halfW = cab.width / 2;
  const offsetMm = Math.round(t - halfW);
  const explicitWall = cab.plan?.wallId === wall.id;
  if (!explicitWall) {
    if (offsetMm + cab.width < -150 || offsetMm > len + 150) return null;
    if (perpDist > Math.max(1200, (cab.depth || 600) + 450)) return null;
  }

  const baseZ = Math.round(cab.layout?.y ?? (cab.type === "wall" ? 1450 : 0));
  return { offsetMm: Math.max(0, Math.min(len - 50, offsetMm)), widthMm: cab.width, baseZ, heightMm: cab.height, perpDist };
}

function renderWallElevationSvg(
  wall: WallSegment,
  wallIdx: number,
  cabinets: Cabinet[],
  openings: RoomOpening[],
  kickHeight: number,
): string {
  const len = wallLengthMm(wall);
  const wh = Math.max(2000, Math.round(wall.height || 2600));
  const padL = 70;
  const padR = 50;
  const padT = 64;
  const padB = 72;
  const drawW = 860;
  const scale = drawW / len;
  const drawH = wh * scale;
  const svgW = drawW + padL + padR;
  const svgH = drawH + padT + padB;

  const yFloor = padT + drawH;
  const tx = (mm: number) => padL + mm * scale;
  const ty = (mm: number) => yFloor - mm * scale;

  // Match cabinets to this wall by proximity & projection
  const placed = cabinets
    .map((cab) => {
      const p = projectCabinetToWall(cab, wall);
      return p ? { cab, ...p } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => a.offsetMm - b.offsetMm);

  const wallOpenings = openings.filter((o) => o.wallId === wall.id);

  // Build horizontal base/tall width chain (avoid double-counting stacked wall cabinets)
  const floorRow = placed.filter((p) => p.baseZ < 1000).sort((a, b) => a.offsetMm - b.offsetMm);
  const dimItems: Array<{ start: number; end: number; label: string }> = [];
  let cursor = 0;
  for (const item of floorRow) {
    const start = Math.max(0, item.offsetMm);
    const end = Math.min(len, item.offsetMm + item.widthMm);
    if (start - cursor >= 20) {
      dimItems.push({ start: cursor, end: start, label: `${Math.round(start - cursor)}` });
    }
    if (end > start) {
      dimItems.push({ start, end, label: `${Math.round(item.widthMm)}` });
      cursor = Math.max(cursor, end);
    }
  }
  if (len - cursor >= 20) {
    dimItems.push({ start: cursor, end: len, label: `${Math.round(len - cursor)}` });
  }

  const openingSvg = wallOpenings
    .map((o) => {
      const ox = tx(o.offsetMm);
      const oy = ty(o.sillMm + o.heightMm);
      const ow = o.widthMm * scale;
      const oh = o.heightMm * scale;
      return `
        <g>
          <rect x="${ox}" y="${oy}" width="${ow}" height="${oh}" fill="#f1f5f9" stroke="#64748b" stroke-width="1.2" stroke-dasharray="5 3" />
          <line x1="${ox}" y1="${oy}" x2="${ox + ow}" y2="${oy + oh}" stroke="#94a3b8" stroke-width="0.7" />
          <line x1="${ox + ow}" y1="${oy}" x2="${ox}" y2="${oy + oh}" stroke="#94a3b8" stroke-width="0.7" />
          <text x="${ox + ow / 2}" y="${oy + oh / 2}" text-anchor="middle" dominant-baseline="middle" font-size="9.5" fill="#475569" font-family="ui-monospace, monospace">${esc(o.label || o.kind.toUpperCase())} ${o.widthMm}×${o.heightMm}</text>
        </g>`;
    })
    .join("");

  const cabSvg = placed
    .map((p) => {
      const x = tx(p.offsetMm);
      const w = p.widthMm * scale;
      const h = p.heightMm * scale;
      const y = ty(p.baseZ + p.heightMm);
      const fill = p.cab.type === "wall" ? "#eef6ff" : p.cab.type === "tall" ? "#f8fafc" : "#fffbeb";
      const stroke = "#0f172a";
      const tag = p.cab.name || p.cab.type;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
          <line x1="${x + 4}" y1="${y + 4}" x2="${x + w - 4}" y2="${y + 4}" stroke="#cbd5e1" stroke-width="0.7" />
          ${
            p.cab.type !== "wall" && kickHeight > 0
              ? `<line x1="${x}" y1="${yFloor - kickHeight * scale}" x2="${x + w}" y2="${yFloor - kickHeight * scale}" stroke="#475569" stroke-width="0.8" stroke-dasharray="3 2" />`
              : ""
          }
          <text x="${x + w / 2}" y="${y + h / 2 - 6}" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">${esc(tag)}</text>
          <text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" font-size="8.5" font-family="ui-monospace, monospace" fill="#334155">${p.widthMm}×${p.heightMm}</text>
        </g>`;
    })
    .join("");

  const dimLineY = yFloor + 26;
  const totalDimY = yFloor + 50;
  const dimChainSvg = dimItems
    .map((d) => {
      const x1 = tx(d.start);
      const x2 = tx(d.end);
      return `
        <line x1="${x1}" y1="${yFloor + 2}" x2="${x1}" y2="${dimLineY + 6}" stroke="#64748b" stroke-width="0.7" />
        <line x1="${x2}" y1="${yFloor + 2}" x2="${x2}" y2="${dimLineY + 6}" stroke="#64748b" stroke-width="0.7" />
        <line x1="${x1}" y1="${dimLineY}" x2="${x2}" y2="${dimLineY}" stroke="#0f172a" stroke-width="0.9" />
        <text x="${(x1 + x2) / 2}" y="${dimLineY - 4}" text-anchor="middle" font-size="9" font-family="ui-monospace, monospace" fill="#0f172a">${d.label}</text>`;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-height:142mm;display:block;" xmlns="http://www.w3.org/2000/svg">
      <!-- Wall envelope -->
      <rect x="${padL}" y="${padT}" width="${drawW}" height="${drawH}" fill="#ffffff" stroke="#0f172a" stroke-width="1.8" />
      <!-- Floor baseline -->
      <line x1="${padL - 20}" y1="${yFloor}" x2="${padL + drawW + 20}" y2="${yFloor}" stroke="#0f172a" stroke-width="2.2" />
      <!-- Vertical wall height dimension -->
      <line x1="${padL - 32}" y1="${padT}" x2="${padL - 32}" y2="${yFloor}" stroke="#0f172a" stroke-width="0.9" />
      <line x1="${padL - 38}" y1="${padT}" x2="${padL - 26}" y2="${padT}" stroke="#0f172a" stroke-width="0.9" />
      <line x1="${padL - 38}" y1="${yFloor}" x2="${padL - 26}" y2="${yFloor}" stroke="#0f172a" stroke-width="0.9" />
      <text x="${padL - 40}" y="${padT + drawH / 2}" text-anchor="middle" transform="rotate(-90 ${padL - 40} ${padT + drawH / 2})" font-size="9.5" font-family="ui-monospace, monospace" fill="#0f172a">H ${wh} mm</text>
      <!-- Toe kick datum callout -->
      ${
        kickHeight > 0
          ? `<text x="${padL + drawW + 6}" y="${yFloor - kickHeight * scale + 3}" font-size="8.5" font-family="ui-monospace, monospace" fill="#475569">K:${kickHeight}</text>`
          : ""
      }
      ${openingSvg}
      ${cabSvg}
      <!-- Segment dimension chain -->
      ${dimChainSvg}
      <!-- Overall wall span -->
      <line x1="${padL}" y1="${totalDimY}" x2="${padL + drawW}" y2="${totalDimY}" stroke="#0f172a" stroke-width="1.2" />
      <line x1="${padL}" y1="${totalDimY - 5}" x2="${padL}" y2="${totalDimY + 5}" stroke="#0f172a" stroke-width="1.2" />
      <line x1="${padL + drawW}" y1="${totalDimY - 5}" x2="${padL + drawW}" y2="${totalDimY + 5}" stroke="#0f172a" stroke-width="1.2" />
      <text x="${padL + drawW / 2}" y="${totalDimY + 13}" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="#0f172a">WALL ${esc(wall.label || String.fromCharCode(65 + wallIdx))} TOTAL: ${len} mm · ${placed.length} CABINET${placed.length === 1 ? "" : "S"}</text>
    </svg>`;
}

/**
 * Scaled Architectural Wall Elevation PDF (one crisp page per wall).
 * Includes total wall span, individual cabinet/gap dimension chains, vertical height datum,
 * toe-kick height, openings, and project title block.
 */
export function wallElevationPdfHtml(
  room: RoomConfig,
  cabinets: Cabinet[],
  settings: Settings,
  project: ProjectInfo,
): string {
  const walls = room.walls.length > 0 ? room.walls : [];
  const openings = room.openings ?? [];
  const pages = walls.length
    ? walls
        .map((wall, idx) => {
          const title = wall.label || `Wall ${String.fromCharCode(65 + idx)}`;
          return `
            <section class="page">
              <header>
                <div>
                  <h1>${esc(title)} — Elevation Drawing</h1>
                  <div class="sub">Project: <strong>${esc(project.name || "Untitled Project")}</strong> · Preset: ${esc(room.preset)}</div>
                </div>
                <div class="meta">
                  WALL ${idx + 1} / ${walls.length}<br/>
                  LENGTH: ${wallLengthMm(wall)} mm · HEIGHT: ${Math.round(wall.height || 2600)} mm<br/>
                  DATE: ${todayIso()}
                </div>
              </header>
              <div class="drawing">
                ${renderWallElevationSvg(wall, idx, cabinets, openings, settings.kickHeight ?? 100)}
              </div>
              <footer>
                <span>All dimensions in millimeters (mm). Verify site walls plumb &amp; level prior to installation.</span>
                <span>Sheet E-${idx + 1} · CNC Cabinet Designer Pro</span>
              </footer>
            </section>`;
        })
        .join("")
    : `<section class="page"><h1>No walls defined in Room Planner</h1><p>Add walls inside Layout → Room Planner to generate dimensioned wall elevation sheets.</p></section>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Wall Elevations — ${esc(project.name)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; background: #fff; }
    .page { page-break-after: always; display: flex; flex-direction: column; min-height: 185mm; padding: 4mm; }
    .page:last-child { page-break-after: auto; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 10px; }
    h1 { margin: 0; font-size: 16px; }
    .sub { font-size: 10.5px; color: #475569; margin-top: 2px; }
    .meta { text-align: right; font-family: ui-monospace, Menlo, monospace; font-size: 9.5px; color: #334155; }
    .drawing { flex: 1; display: flex; align-items: center; justify-content: center; border: 1px solid #cbd5e1; padding: 8px; }
    footer { display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 6px; margin-top: 10px; font-size: 9.5px; color: #475569; font-family: ui-monospace, Menlo, monospace; }
    @media print { .no-print { display: none; } }
    .no-print { position: fixed; top: 10px; right: 12px; background: #0f172a; color: #fff; border: 0; border-radius: 4px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Print / Save PDF</button>
  ${pages}
</body>
</html>`;
}
