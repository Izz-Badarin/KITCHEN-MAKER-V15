import type { Cabinet, CabinetRun, ColumnSpec, RowSpec, Settings } from "../types";
import { columnHasDrawers, drawerBank, isNarrowEmptyCabinet, kickH, railShelfYs, stackOn, stackedHeights } from "./model";

export type DatumAnchorSource = "drawer-top" | "rail-shelf" | "row-divider" | "free-shelf";

export interface ShelfZoneDescriptor {
  zoneId: string;
  cabId: string;
  cabName: string;
  colId: string;
  rowId: string;
  label: string;
  kind: "shelf" | "rail-shelf";
  /** Finished floor elevation (mm) of the owning row/sub-row bottom */
  sectionBottomFloorY: number;
  /** Finished floor elevation (mm) of the usable shelf zone bottom & top */
  zoneBottomFloorY: number;
  zoneTopFloorY: number;
  /** Safe floor Y bounds for shelves inside this zone */
  minAllowedFloorY: number;
  maxAllowedFloorY: number;
  /** Current shelf count in this zone */
  existingCount: number;
  /** Current floor Y positions in this zone (for before/after comparison) */
  existingFloorYs: number[];
  /** Hard anchor floor Y inside this zone (e.g. rail clearance first shelf) */
  protectedFloorY?: number;
}

export interface ProtectedZoneBand {
  cabId: string;
  colId: string;
  kind: "drawers" | "rail";
  label: string;
  bottomFloorY: number;
  topFloorY: number;
}

export interface CabinetAlignmentLayout {
  cabId: string;
  cabName: string;
  width: number;
  height: number;
  kickMm: number;
  floorLiftMm: number;
  innerBottomFloorY: number;
  innerTopFloorY: number;
  zones: ShelfZoneDescriptor[];
  protectedBands: ProtectedZoneBand[];
}

export interface SharedDatumLine {
  floorY: number;
  source: DatumAnchorSource;
  label: string;
  cabIds: string[];
  alignedZoneCount: number;
}

export interface ZoneAlignmentAssignment {
  zone: ShelfZoneDescriptor;
  floorYs: number[];
  localYs: number[];
  alignedCount: number;
  skippedNote?: string;
}

export interface RunAlignmentPlan {
  runId: string;
  runName: string;
  toleranceMm: number;
  lockAnchors: boolean;
  cabinets: CabinetAlignmentLayout[];
  datums: SharedDatumLine[];
  assignments: ZoneAlignmentAssignment[];
  summary: {
    totalShelves: number;
    alignedShelves: number;
    protectedZones: number;
    sharedDatumCount: number;
  };
}

const ANCHOR_PRIORITY: Record<DatumAnchorSource, number> = {
  "drawer-top": 100,
  "rail-shelf": 85,
  "row-divider": 70,
  "free-shelf": 40,
};

const MIN_SHELF_EDGE_GAP = 60;
const MIN_SHELF_BETWEEN_GAP = 120;

interface RawAnchor {
  floorY: number;
  source: DatumAnchorSource;
  cabId: string;
  label: string;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), Math.max(lo, hi));
}

function floorLiftOf(cab: Cabinet): number {
  return cab.layout && Number.isFinite(cab.layout.y) && cab.layout.y > 0 ? cab.layout.y : 0;
}

/** Collect every shelfable zone, protected zone, and candidate anchor in finished-floor Y coordinates (mm). */
export function extractCabAlignmentLayout(
  cab: Cabinet,
  S: Settings,
): { layout: CabinetAlignmentLayout; anchors: RawAnchor[] } {
  const T = S.bodyThk;
  const kick = kickH(cab, S);
  const lift = floorLiftOf(cab);
  const narrow = isNarrowEmptyCabinet(cab);
  const zones: ShelfZoneDescriptor[] = [];
  const protectedBands: ProtectedZoneBand[] = [];
  const anchors: RawAnchor[] = [];

  const walkRows = (
    rows: RowSpec[],
    baseFloorY: number,
    innerSpanH: number,
    boxPrefix: string,
  ) => {
    const sumH = rows.reduce((s, r) => s + r.h, 0);
    let y0 = 0;
    rows.forEach((row, ri) => {
      const rh = sumH > 0 && innerSpanH > 0 ? (row.h / sumH) * innerSpanH : row.h;
      const rowFloorY = baseFloorY + y0;
      if (ri > 0) {
        anchors.push({
          floorY: round1(rowFloorY + T / 2),
          source: "row-divider",
          cabId: cab.id,
          label: `${cab.name} divider R${ri}/R${ri + 1}`,
        });
      }
      walkCols(row.columns, row.id, rowFloorY, rh, `${boxPrefix}R${ri + 1}`);
      y0 += rh;
    });
  };

  const walkCols = (
    cols: ColumnSpec[],
    rowId: string,
    sectionBottomFloorY: number,
    sectionH: number,
    prefix: string,
  ) => {
    cols.forEach((col, ci) => {
      const colLabel = cols.length > 1 ? `${prefix}C${ci + 1}` : prefix;
      const nestedRows = col.rows ?? [];
      if (nestedRows.length > 0) {
        const total = nestedRows.reduce((s, r) => s + r.h, 0) || 1;
        let sy = sectionBottomFloorY;
        nestedRows.forEach((sub, si) => {
          const subH = (sub.h / total) * sectionH;
          if (si > 0) {
            anchors.push({
              floorY: round1(sy + T / 2),
              source: "row-divider",
              cabId: cab.id,
              label: `${cab.name} sub-divider ${colLabel}.${si}`,
            });
          }
          walkCols(sub.columns, sub.id, sy, subH, `${colLabel}.${si + 1}`);
          sy += subH;
        });
        return;
      }

      if (narrow) return;

      const hasDr = columnHasDrawers(col);
      const rail = col.rail ?? "off";

      if (hasDr) {
        const bank = drawerBank(col, sectionH, S);
        const bankBotFloorY = sectionBottomFloorY + bank.y;
        const bankTopFloorY = bankBotFloorY + bank.h;
        protectedBands.push({
          cabId: cab.id,
          colId: col.id,
          kind: "drawers",
          label: `${col.drawers.length} drawer${col.drawers.length === 1 ? "" : "s"}`,
          bottomFloorY: round1(bankBotFloorY),
          topFloorY: round1(bankTopFloorY),
        });
        anchors.push({
          floorY: round1(bankTopFloorY + (col.splitter ? T : 0)),
          source: "drawer-top",
          cabId: cab.id,
          label: `${cab.name} ${colLabel} drawer top`,
        });

        const aboveBank = col.drawerAlign !== "top";
        const shelfZoneBottom = sectionBottomFloorY + (aboveBank ? bank.y + bank.h : 0);
        const shelfZoneH = Math.max(0, aboveBank ? sectionH - bank.y - bank.h : bank.y);
        const shelfCount = col.shelves > 0 ? col.shelves : 0;
        if (shelfCount > 0 && shelfZoneH > MIN_SHELF_EDGE_GAP * 2) {
          const existingLocal =
            col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0
              ? (col.shelfPositions ?? []).slice(0, shelfCount).map((y) => clampNum(y, 4, shelfZoneH - 4))
              : Array.from({ length: shelfCount }, (_, k) => (shelfZoneH * (k + 1)) / (shelfCount + 1));
          const existingFloorYs = existingLocal.map((y) => round1(shelfZoneBottom + y));
          existingFloorYs.forEach((fy) => {
            anchors.push({
              floorY: fy,
              source: "free-shelf",
              cabId: cab.id,
              label: `${cab.name} ${colLabel} shelf`,
            });
          });
          zones.push({
            zoneId: `${cab.id}:${col.id}:shelf`,
            cabId: cab.id,
            cabName: cab.name,
            colId: col.id,
            rowId,
            label: colLabel,
            kind: "shelf",
            sectionBottomFloorY: round1(shelfZoneBottom),
            zoneBottomFloorY: round1(shelfZoneBottom),
            zoneTopFloorY: round1(shelfZoneBottom + shelfZoneH),
            minAllowedFloorY: round1(shelfZoneBottom + MIN_SHELF_EDGE_GAP),
            maxAllowedFloorY: round1(shelfZoneBottom + shelfZoneH - MIN_SHELF_EDGE_GAP),
            existingCount: shelfCount,
            existingFloorYs,
          });
        }
        return;
      }

      if (rail !== "off") {
        const rh = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
        const railFloorY = sectionBottomFloorY + Math.min(sectionH, rh);
        protectedBands.push({
          cabId: cab.id,
          colId: col.id,
          kind: "rail",
          label: `${rail} rail`,
          bottomFloorY: round1(sectionBottomFloorY),
          topFloorY: round1(railFloorY),
        });
        if (col.railShelf) {
          const firstGap = Math.max(10, Math.min(150, S.railShelfGap || 60));
          const railFirstLocalY = Math.min(rh + firstGap, Math.max(rh + 10, sectionH - 10));
          const railFirstFloorY = round1(sectionBottomFloorY + railFirstLocalY);
          const curLocal = railShelfYs(col, S, sectionH);
          const curFloor = curLocal.map((y) => round1(sectionBottomFloorY + y));
          if (sectionH - rh >= firstGap + 40) {
            anchors.push({
              floorY: railFirstFloorY,
              source: "rail-shelf",
              cabId: cab.id,
              label: `${cab.name} ${colLabel} rail shelf`,
            });
            zones.push({
              zoneId: `${cab.id}:${col.id}:rail-shelf`,
              cabId: cab.id,
              cabName: cab.name,
              colId: col.id,
              rowId,
              label: `${colLabel} (above rail)`,
              kind: "rail-shelf",
              sectionBottomFloorY: round1(sectionBottomFloorY),
              zoneBottomFloorY: round1(railFloorY),
              zoneTopFloorY: round1(sectionBottomFloorY + sectionH),
              minAllowedFloorY: railFirstFloorY,
              maxAllowedFloorY: round1(sectionBottomFloorY + Math.max(railFirstLocalY, sectionH - MIN_SHELF_EDGE_GAP)),
              existingCount: Math.max(1, curLocal.length),
              existingFloorYs: curFloor,
              protectedFloorY: railFirstFloorY,
            });
          }
        }
        return;
      }

      if (col.shelves > 0 && sectionH > MIN_SHELF_EDGE_GAP * 2) {
        const existingLocal =
          col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0
            ? (col.shelfPositions ?? []).slice(0, col.shelves).map((y) => clampNum(y, 4, sectionH - 4))
            : Array.from({ length: col.shelves }, (_, k) => (sectionH * (k + 1)) / (col.shelves + 1));
        const existingFloorYs = existingLocal.map((y) => round1(sectionBottomFloorY + y));
        existingFloorYs.forEach((fy) => {
          anchors.push({
            floorY: fy,
            source: "free-shelf",
            cabId: cab.id,
            label: `${cab.name} ${colLabel} shelf`,
          });
        });
        zones.push({
          zoneId: `${cab.id}:${col.id}:shelf`,
          cabId: cab.id,
          cabName: cab.name,
          colId: col.id,
          rowId,
          label: colLabel,
          kind: "shelf",
          sectionBottomFloorY: round1(sectionBottomFloorY),
          zoneBottomFloorY: round1(sectionBottomFloorY),
          zoneTopFloorY: round1(sectionBottomFloorY + sectionH),
          minAllowedFloorY: round1(sectionBottomFloorY + MIN_SHELF_EDGE_GAP),
          maxAllowedFloorY: round1(sectionBottomFloorY + sectionH - MIN_SHELF_EDGE_GAP),
          existingCount: col.shelves,
          existingFloorYs,
        });
      }
    });
  };

  if (stackOn(cab)) {
    const heights = stackedHeights(cab);
    let boxBase = lift;
    heights.forEach((bh, bi) => {
      const boxKick = bi === 0 ? kick : 0;
      const boxRows = cab.rows.filter((r) => (r.box ?? 0) === bi);
      const innerH = Math.max(0, bh - boxKick - 2 * T);
      walkRows(boxRows, boxBase + boxKick + T, innerH, `B${bi + 1} `);
      boxBase += bh;
    });
  } else {
    const innerH = Math.max(0, cab.height - kick - 2 * T);
    walkRows(cab.rows, lift + kick + T, innerH, "");
  }

  return {
    layout: {
      cabId: cab.id,
      cabName: cab.name,
      width: cab.width,
      height: cab.height,
      kickMm: kick,
      floorLiftMm: lift,
      innerBottomFloorY: lift + kick + T,
      innerTopFloorY: lift + cab.height - T,
      zones,
      protectedBands,
    },
    anchors,
  };
}

/**
 * Compute shared floor-datum shelf heights across a named side-by-side cabinet run.
 * Priority: drawer-top (100) > rail-shelf (85) > row-divider (70) > free-shelf (40).
 */
export function computeRunShelfAlignment(
  run: CabinetRun,
  cabinets: Cabinet[],
  S: Settings,
): RunAlignmentPlan {
  const toleranceMm = Math.max(5, Math.min(200, run.toleranceMm ?? 40));
  const lockAnchors = run.lockAnchors !== false;
  const cabById = new Map(cabinets.map((c) => [c.id, c]));
  const orderedCabs = run.cabinetIds
    .map((id) => cabById.get(id))
    .filter((c): c is Cabinet => Boolean(c));

  const cabLayouts: CabinetAlignmentLayout[] = [];
  const rawAnchors: RawAnchor[] = [];
  for (const cab of orderedCabs) {
    const { layout, anchors } = extractCabAlignmentLayout(cab, S);
    cabLayouts.push(layout);
    rawAnchors.push(...anchors);
  }

  // Cluster anchors within tolerance, keeping highest-priority anchor Y as the shared datum
  const sortedAnchors = [...rawAnchors].sort((a, b) => a.floorY - b.floorY);
  type Cluster = { items: RawAnchor[]; best: RawAnchor };
  const clusters: Cluster[] = [];
  for (const item of sortedAnchors) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(item.floorY - last.best.floorY) <= toleranceMm) {
      last.items.push(item);
      const curPri = lockAnchors ? ANCHOR_PRIORITY[item.source] : 1;
      const bestPri = lockAnchors ? ANCHOR_PRIORITY[last.best.source] : 1;
      if (curPri > bestPri) {
        last.best = item;
      } else if (curPri === bestPri && item.source === "free-shelf") {
        // Average tied free-shelf candidates so neighboring boxes meet halfway
        const freeItems = last.items.filter((x) => x.source === "free-shelf");
        const avg = round1(freeItems.reduce((s, x) => s + x.floorY, 0) / freeItems.length);
        last.best = { ...last.best, floorY: avg };
      }
    } else {
      clusters.push({ items: [item], best: item });
    }
  }

  // Deduplicate any adjacent datums that became too close to hold shelves (< MIN_SHELF_BETWEEN_GAP)
  // while keeping structural anchors (drawer-top, rail-shelf, row-divider) intact.
  const candidateDatums: SharedDatumLine[] = clusters.map((cl) => ({
    floorY: round1(cl.best.floorY),
    source: cl.best.source,
    label: cl.best.label,
    cabIds: [...new Set(cl.items.map((x) => x.cabId))],
    alignedZoneCount: 0,
  }));

  const structuralOnly = candidateDatums.filter((d) => d.source !== "free-shelf");
  const mergedDatums: SharedDatumLine[] = [];
  for (const d of candidateDatums) {
    const prev = mergedDatums[mergedDatums.length - 1];
    if (!prev) {
      mergedDatums.push(d);
      continue;
    }
    if (Math.abs(d.floorY - prev.floorY) < toleranceMm) {
      if (ANCHOR_PRIORITY[d.source] > ANCHOR_PRIORITY[prev.source]) {
        mergedDatums[mergedDatums.length - 1] = {
          ...d,
          cabIds: [...new Set([...prev.cabIds, ...d.cabIds])],
        };
      } else {
        prev.cabIds = [...new Set([...prev.cabIds, ...d.cabIds])];
      }
    } else {
      mergedDatums.push(d);
    }
  }

  // Project shared datums onto every eligible shelf zone across the run
  const assignments: ZoneAlignmentAssignment[] = [];
  const datumZoneHits = new Map<number, { count: number; cabIds: Set<string> }>();
  mergedDatums.forEach((_, idx) => datumZoneHits.set(idx, { count: 0, cabIds: new Set() }));

  const datumIsCloseToAny = (fy: number, list: number[]) =>
    list.some((existing) => Math.abs(existing - fy) < MIN_SHELF_BETWEEN_GAP);

  let totalShelves = 0;
  let alignedShelves = 0;

  for (const lay of cabLayouts) {
    for (const zone of lay.zones) {
      const pickedFloorYs: number[] = [];
      let alignedCount = 0;
      let skippedNote: string | undefined;

      if (zone.kind === "rail-shelf" && zone.protectedFloorY !== undefined) {
        // First shelf above rail always stays at its clearance height (or snapped datum >= rail clearance)
        const baseIdx = mergedDatums.findIndex((d) => Math.abs(d.floorY - zone.protectedFloorY!) <= toleranceMm && d.floorY >= zone.minAllowedFloorY - 0.5);
        const firstY = baseIdx >= 0 ? mergedDatums[baseIdx].floorY : zone.protectedFloorY;
        pickedFloorYs.push(round1(firstY));
        if (baseIdx >= 0) {
          alignedCount += 1;
          const hit = datumZoneHits.get(baseIdx)!;
          hit.count += 1;
          hit.cabIds.add(zone.cabId);
        }
        // Additional shared datums strictly above firstY with safe spacing
        mergedDatums.forEach((d, idx) => {
          if (d.source === "row-divider") return;
          if (d.floorY <= firstY + MIN_SHELF_BETWEEN_GAP) return;
          if (d.floorY > zone.maxAllowedFloorY) return;
          if (datumIsCloseToAny(d.floorY, pickedFloorYs)) return;
          if (pickedFloorYs.length >= Math.max(zone.existingCount, 1)) {
            // Only add an extra shelf above the rail if it meaningfully matches a structural/shared line
            if (d.source === "free-shelf" && d.cabIds.length < 2) return;
          }
          pickedFloorYs.push(round1(d.floorY));
          alignedCount += 1;
          const hit = datumZoneHits.get(idx)!;
          hit.count += 1;
          hit.cabIds.add(zone.cabId);
        });
        skippedNote = "Protected hanging rail zone below";
      } else {
        // Regular shelf zone (either full cabinet or shelf space above/below a drawer bank)
        // Prefer structural anchors & multi-cabinet datums, avoiding row-dividers themselves
        const eligible = mergedDatums
          .map((d, idx) => ({ d, idx }))
          .filter(({ d }) => d.source !== "row-divider" && d.floorY >= zone.minAllowedFloorY && d.floorY <= zone.maxAllowedFloorY);

        // Keep at most the zone's existing count when candidates exceed it, choosing best priority/multi-cab hits first
        let chosen = eligible.filter((item, i, arr) => {
          if (i === 0) return true;
          const prev = arr[i - 1];
          return Math.abs(item.d.floorY - prev.d.floorY) >= MIN_SHELF_BETWEEN_GAP;
        });
        if (chosen.length > zone.existingCount && zone.existingCount > 0) {
          // Prioritize structural anchors (drawer-top, rail-shelf), then shared count, then closeness to existing positions
          const score = (d: SharedDatumLine) => {
            const closest = zone.existingFloorYs.reduce((best, ey) => Math.min(best, Math.abs(ey - d.floorY)), Infinity);
            return ANCHOR_PRIORITY[d.source] * 10 + d.cabIds.length * 100 - closest;
          };
          chosen = [...chosen]
            .sort((a, b) => score(b.d) - score(a.d))
            .slice(0, zone.existingCount)
            .sort((a, b) => a.d.floorY - b.d.floorY);
        }

        if (chosen.length > 0) {
          for (const { d, idx } of chosen) {
            if (datumIsCloseToAny(d.floorY, pickedFloorYs)) continue;
            pickedFloorYs.push(round1(d.floorY));
            alignedCount += 1;
            const hit = datumZoneHits.get(idx)!;
            hit.count += 1;
            hit.cabIds.add(zone.cabId);
          }
          // If a zone had more shelves than matching shared datums, fill remaining shelves evenly in the biggest gaps
          while (pickedFloorYs.length < zone.existingCount) {
            const bounds = [zone.zoneBottomFloorY, ...pickedFloorYs.sort((a, b) => a - b), zone.zoneTopFloorY];
            let bestGap = 0;
            let bestMid = 0;
            for (let i = 0; i < bounds.length - 1; i++) {
              const g = bounds[i + 1] - bounds[i];
              if (g > bestGap) {
                bestGap = g;
                bestMid = (bounds[i] + bounds[i + 1]) / 2;
              }
            }
            if (bestGap < MIN_SHELF_BETWEEN_GAP * 2) break;
            pickedFloorYs.push(round1(bestMid));
          }
          pickedFloorYs.sort((a, b) => a - b);
        } else {
          // Keep existing shelf positions cleanly if no shared datum fits
          pickedFloorYs.push(...zone.existingFloorYs);
          skippedNote = "No shared datum fits inside this zone";
        }
      }

      const localYs = pickedFloorYs.map((fy) => round1(fy - zone.sectionBottomFloorY));
      totalShelves += pickedFloorYs.length;
      alignedShelves += alignedCount;

      assignments.push({
        zone,
        floorYs: pickedFloorYs,
        localYs,
        alignedCount,
        skippedNote,
      });
    }
  }

  // Finalize datum stats — show structural anchors + datums that hit 2+ cabinets (or any matched shelf)
  const finalDatums: SharedDatumLine[] = mergedDatums
    .map((d, idx) => {
      const hit = datumZoneHits.get(idx)!;
      return {
        ...d,
        alignedZoneCount: hit.count,
        cabIds: [...new Set([...d.cabIds, ...hit.cabIds])],
      };
    })
    .filter((d) => d.alignedZoneCount >= 2 || d.source === "drawer-top" || d.source === "rail-shelf" || structuralOnly.includes(d));

  return {
    runId: run.id,
    runName: run.name,
    toleranceMm,
    lockAnchors,
    cabinets: cabLayouts,
    datums: finalDatums,
    assignments,
    summary: {
      totalShelves,
      alignedShelves,
      protectedZones: cabLayouts.reduce((s, c) => s + c.protectedBands.length, 0),
      sharedDatumCount: finalDatums.filter((d) => d.cabIds.length >= 2 || d.alignedZoneCount >= 2).length,
    },
  };
}

function patchColumnsRecursive(
  cols: ColumnSpec[],
  updater: (col: ColumnSpec) => ColumnSpec,
): ColumnSpec[] {
  return cols.map((col) => {
    const nextRows = col.rows
      ? col.rows.map((r) => ({ ...r, columns: patchColumnsRecursive(r.columns, updater) }))
      : undefined;
    const nextSub = col.sub
      ? col.sub.map((s) => {
          if (s.shelfMode !== "manual" && !(s.shelfPositions && s.shelfPositions.length > 0)) return s;
          return { ...s, shelfMode: "auto" as const, shelfPositions: undefined };
        })
      : undefined;
    let next = col;
    if (nextRows) next = { ...next, rows: nextRows };
    if (nextSub) next = { ...next, sub: nextSub };
    return updater(next);
  });
}

/** Apply a computed RunAlignmentPlan to cabinets as explicit manual shelf positions (undoable in one step). */
export function applyRunShelfAlignment(cabinets: Cabinet[], plan: RunAlignmentPlan): Cabinet[] {
  const byCabCol = new Map<string, ZoneAlignmentAssignment>();
  for (const a of plan.assignments) {
    byCabCol.set(`${a.zone.cabId}:${a.zone.colId}`, a);
  }
  return cabinets.map((cab) => {
    const hasMatch = plan.assignments.some((a) => a.zone.cabId === cab.id);
    if (!hasMatch) return cab;
    return {
      ...cab,
      rows: cab.rows.map((row) => ({
        ...row,
        columns: patchColumnsRecursive(row.columns, (col) => {
          const assignment = byCabCol.get(`${cab.id}:${col.id}`);
          if (!assignment || assignment.localYs.length === 0) return col;
          if (assignment.zone.kind === "rail-shelf") {
            return {
              ...col,
              railShelfMode: "manual",
              railShelfCount: assignment.localYs.length,
              shelfPositions: assignment.localYs,
            };
          }
          return {
            ...col,
            shelfMode: "manual",
            shelves: assignment.localYs.length,
            shelfPositions: assignment.localYs,
          };
        }),
      })),
    };
  });
}

/** Reset manual shelf alignments back to automatic distribution for the specified cabinet IDs. */
export function resetRunShelfAlignment(cabinets: Cabinet[], cabinetIds: string[]): Cabinet[] {
  const idSet = new Set(cabinetIds);
  if (idSet.size === 0) return cabinets;
  return cabinets.map((cab) => {
    if (!idSet.has(cab.id)) return cab;
    return {
      ...cab,
      rows: cab.rows.map((row) => ({
        ...row,
        columns: patchColumnsRecursive(row.columns, (col) => {
          const hasStalePositions = Array.isArray(col.shelfPositions) && col.shelfPositions.length > 0;
          if (
            col.shelfMode !== "manual" &&
            col.railShelfMode !== "manual" &&
            !hasStalePositions
          ) {
            return col;
          }
          return {
            ...col,
            shelfMode: col.shelfMode === "manual" ? "auto" : col.shelfMode,
            railShelfMode: col.railShelfMode === "manual" ? "auto" : col.railShelfMode,
            shelfPositions: undefined,
            railShelfCount: undefined,
          };
        }),
      })),
    };
  });
}

/** Collect all unique cabinet IDs referenced by a run's grid cells or flat cabinet list. */
export function collectRunCabinetIds(run?: Pick<CabinetRun, "cabinetIds" | "gridCells"> | null): string[] {
  if (!run) return [];
  const ids = new Set<string>();
  for (const id of run.cabinetIds ?? []) {
    if (id) ids.add(id);
  }
  for (const cell of run.gridCells ?? []) {
    if (cell?.cabinetId) ids.add(cell.cabinetId);
  }
  return [...ids];
}
