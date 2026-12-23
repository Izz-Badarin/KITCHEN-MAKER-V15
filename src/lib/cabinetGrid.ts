import type {
  Cabinet,
  CabinetGridCell,
  CabinetRun,
  GridColumnAlign,
  Settings,
} from "../types";
import {
  applyRunShelfAlignment,
  computeRunShelfAlignment,
  type RunAlignmentPlan,
} from "./shelfAlignment";

export interface HorizontalGridLink {
  row: number;
  leftCol: number;
  rightCol: number;
  leftId: string;
  rightId: string;
}

export interface VerticalGridLink {
  col: number;
  bottomRow: number;
  topRow: number;
  bottomId: string;
  topId: string;
}

export interface GridLinkGraph {
  horizontal: HorizontalGridLink[];
  vertical: VerticalGridLink[];
}

export interface SolvedGridPlacement {
  cabinetId: string;
  row: number;
  col: number;
  /** Wall X coordinate (mm, left edge of cabinet) */
  x: number;
  /** Elevation Y coordinate (mm, bottom of cabinet incl. toe kick above finished floor 0) */
  y: number;
  width: number;
  height: number;
}

export interface GridRowAlignmentPlan {
  row: number;
  cabinetIds: string[];
  plan: RunAlignmentPlan;
}

export interface SolvedGridRun {
  cells: CabinetGridCell[];
  placements: SolvedGridPlacement[];
  placementById: Map<string, SolvedGridPlacement>;
  links: GridLinkGraph;
  rowPlans: GridRowAlignmentPlan[];
  projectedCabinets: Cabinet[];
  colCount: number;
  rowCount: number;
  colWidths: number[];
  colStarts: number[];
  summary: {
    placedCount: number;
    horizontalLinks: number;
    verticalLinks: number;
    alignedRows: number;
    alignedShelves: number;
    totalShelves: number;
    sharedDatumCount: number;
    protectedZones: number;
  };
}

/**
 * Normalize a run's grid cells:
 * - If `gridCells` exists, drop unknown/deleted cabinets and deduplicate (first occurrence wins per cab and per slot).
 * - Otherwise, migrate legacy flat `cabinetIds` into Row 0 left-to-right (col = 0, 1, 2...).
 */
export function normalizeRunGridCells(
  run: Pick<CabinetRun, "cabinetIds" | "gridCells">,
  cabinets: Cabinet[],
): CabinetGridCell[] {
  const validIds = new Set(cabinets.map((c) => c.id));
  const usedCabs = new Set<string>();
  const usedSlots = new Set<string>();
  const out: CabinetGridCell[] = [];

  const pushCell = (cabinetId: string, row: number, col: number) => {
    if (!validIds.has(cabinetId) || usedCabs.has(cabinetId)) return;
    const r = Math.max(0, Math.floor(row));
    const c = Math.max(0, Math.floor(col));
    const key = `${r}:${c}`;
    if (usedSlots.has(key)) return;
    usedCabs.add(cabinetId);
    usedSlots.add(key);
    out.push({ cabinetId, row: r, col: c });
  };

  if (Array.isArray(run.gridCells) && run.gridCells.length > 0) {
    for (const cell of run.gridCells) {
      if (cell && typeof cell.cabinetId === "string" && Number.isFinite(cell.row) && Number.isFinite(cell.col)) {
        pushCell(cell.cabinetId, cell.row, cell.col);
      }
    }
    return out;
  }

  let col = 0;
  for (const id of run.cabinetIds ?? []) {
    if (!validIds.has(id) || usedCabs.has(id)) continue;
    pushCell(id, 0, col++);
  }
  return out;
}

/** Sort grid cells in row-major order (floor row first, left to right) to keep legacy `cabinetIds` in sync. */
export function syncRunCabinetIdsFromCells(cells: CabinetGridCell[]): string[] {
  return [...cells]
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col))
    .map((c) => c.cabinetId);
}

/** Add a cabinet into the next open slot on Row 0 (used when assigning from Edit tab dropdown). */
export function addCabinetToRunCells(
  cells: CabinetGridCell[],
  cabinetId: string,
): CabinetGridCell[] {
  if (cells.some((c) => c.cabinetId === cabinetId)) return cells;
  const row0Cols = new Set(cells.filter((c) => c.row === 0).map((c) => c.col));
  let col = 0;
  while (row0Cols.has(col)) col++;
  return [...cells, { cabinetId, row: 0, col }];
}

/** Remove a cabinet from grid cells cleanly. */
export function removeCabinetFromRunCells(
  cells: CabinetGridCell[],
  cabinetId: string,
): CabinetGridCell[] {
  return cells.filter((c) => c.cabinetId !== cabinetId);
}

/**
 * Place or swap a cabinet into `(row, col)`:
 * - Moving a placed cabinet into an occupied slot swaps their slots.
 * - Dropping an unplaced cabinet onto an occupied slot replaces it (evicting the previous occupant to unplaced).
 */
export function placeOrSwapCabinetInGrid(
  cells: CabinetGridCell[],
  cabinetId: string,
  row: number,
  col: number,
): CabinetGridCell[] {
  const targetRow = Math.max(0, Math.floor(row));
  const targetCol = Math.max(0, Math.floor(col));
  const source = cells.find((c) => c.cabinetId === cabinetId) ?? null;
  const occupant = cells.find((c) => c.row === targetRow && c.col === targetCol) ?? null;

  if (source && occupant && source.cabinetId === occupant.cabinetId) {
    return cells;
  }

  return [
    ...cells.filter(
      (c) =>
        c.cabinetId !== cabinetId &&
        !(c.row === targetRow && c.col === targetCol),
    ),
    ...(source && occupant
      ? [{ cabinetId: occupant.cabinetId, row: source.row, col: source.col }]
      : []),
    { cabinetId, row: targetRow, col: targetCol },
  ];
}

/** Compute automatic neighbor links: horizontal (left↔right in same row) and vertical (bottom↔top in same col). */
export function computeGridLinks(cells: CabinetGridCell[]): GridLinkGraph {
  const bySlot = new Map<string, CabinetGridCell>();
  for (const c of cells) bySlot.set(`${c.row}:${c.col}`, c);

  const horizontal: HorizontalGridLink[] = [];
  const vertical: VerticalGridLink[] = [];

  for (const c of cells) {
    const right = bySlot.get(`${c.row}:${c.col + 1}`);
    if (right) {
      horizontal.push({
        row: c.row,
        leftCol: c.col,
        rightCol: right.col,
        leftId: c.cabinetId,
        rightId: right.cabinetId,
      });
    }
    const above = bySlot.get(`${c.row + 1}:${c.col}`);
    if (above) {
      vertical.push({
        col: c.col,
        bottomRow: c.row,
        topRow: above.row,
        bottomId: c.cabinetId,
        topId: above.cabinetId,
      });
    }
  }

  return { horizontal, vertical };
}

/** Resolve the vertical gap (mm) below a given upper row `row > 0`. */
export function getRowGapMm(run: Pick<CabinetRun, "defaultRowGapMm" | "rowGapsMm">, row: number): number {
  if (row <= 0) return 0;
  const override = run.rowGapsMm?.[row];
  if (typeof override === "number" && Number.isFinite(override)) {
    return Math.max(0, Math.round(override));
  }
  const def = run.defaultRowGapMm;
  return typeof def === "number" && Number.isFinite(def) ? Math.max(0, Math.round(def)) : 0;
}

/**
 * Solve exact 2D wall elevation coordinates (`x, y` in mm from 0 mm finished floor)
 * for every cabinet placed on the run grid.
 * - Columns compact smoothly ignoring fully empty columns while preserving left-to-right order.
 * - Each column's width equals the widest cabinet in that column; cabinets snap Left / Center / Right.
 * - Row 0 sits at `y = 0`. Upper rows stack flush above the cabinet immediately below in the same column
 *   plus that row's vertical gap (falling back to the lower row's max top if no direct support sits below).
 */
export function solveGridElevationLayout(
  run: Pick<CabinetRun, "cabinetIds" | "gridCells" | "colGapMm" | "defaultRowGapMm" | "rowGapsMm" | "columnAlign">,
  cabinets: Cabinet[],
): {
  cells: CabinetGridCell[];
  placements: SolvedGridPlacement[];
  placementById: Map<string, SolvedGridPlacement>;
  colCount: number;
  rowCount: number;
  colWidths: number[];
  colStarts: number[];
} {
  const cells = normalizeRunGridCells(run, cabinets);
  const cabById = new Map(cabinets.map((c) => [c.id, c]));
  const colGap = typeof run.colGapMm === "number" && Number.isFinite(run.colGapMm)
    ? Math.max(0, Math.round(run.colGapMm))
    : 0;
  const colAlign: GridColumnAlign = run.columnAlign ?? "left";

  if (cells.length === 0) {
    return {
      cells,
      placements: [],
      placementById: new Map(),
      colCount: 0,
      rowCount: 0,
      colWidths: [],
      colStarts: [],
    };
  }

  const maxRow = Math.max(...cells.map((c) => c.row));
  const maxCol = Math.max(...cells.map((c) => c.col));

  // Column widths (skip totally empty columns in the physical wall X span so there are no phantom gaps)
  const colWidths = Array.from({ length: maxCol + 1 }, () => 0);
  for (const cell of cells) {
    const cab = cabById.get(cell.cabinetId);
    if (!cab) continue;
    colWidths[cell.col] = Math.max(colWidths[cell.col], Math.max(1, Math.round(cab.width)));
  }
  const colStarts = Array.from({ length: maxCol + 1 }, () => 0);
  let cursorX = 0;
  for (let c = 0; c <= maxCol; c++) {
    colStarts[c] = cursorX;
    if (colWidths[c] > 0) {
      cursorX += colWidths[c] + colGap;
    }
  }

  // Place rows bottom → top
  const placements: SolvedGridPlacement[] = [];
  const placementBySlot = new Map<string, SolvedGridPlacement>();
  const placementById = new Map<string, SolvedGridPlacement>();
  const rowMaxTop = Array.from({ length: maxRow + 1 }, () => 0);

  for (let r = 0; r <= maxRow; r++) {
    const rowCells = cells.filter((c) => c.row === r).sort((a, b) => a.col - b.col);
    const gapBelow = getRowGapMm(run, r);
    // Fallback baseline if a cabinet has no direct support cabinet in row r-1
    let prevRowTop = 0;
    for (let pr = 0; pr < r; pr++) {
      prevRowTop = Math.max(prevRowTop, rowMaxTop[pr]);
    }
    const fallbackY = r === 0 ? 0 : prevRowTop + gapBelow;

    for (const cell of rowCells) {
      const cab = cabById.get(cell.cabinetId);
      if (!cab) continue;
      const cabW = Math.max(1, Math.round(cab.width));
      const cabH = Math.max(1, Math.round(cab.height));
      const slotW = colWidths[cell.col] || cabW;
      const xOffset =
        colAlign === "center"
          ? Math.round((slotW - cabW) / 2)
          : colAlign === "right"
            ? slotW - cabW
            : 0;
      const x = Math.round(colStarts[cell.col] + xOffset);

      // Find nearest cabinet directly below in the same column
      let support: SolvedGridPlacement | undefined;
      for (let pr = r - 1; pr >= 0; pr--) {
        const hit = placementBySlot.get(`${pr}:${cell.col}`);
        if (hit) {
          support = hit;
          break;
        }
      }
      const y = r === 0
        ? 0
        : support
          ? Math.round(support.y + support.height + gapBelow)
          : Math.round(fallbackY);

      const placement: SolvedGridPlacement = {
        cabinetId: cab.id,
        row: r,
        col: cell.col,
        x,
        y,
        width: cabW,
        height: cabH,
      };
      placements.push(placement);
      placementBySlot.set(`${r}:${cell.col}`, placement);
      placementById.set(cab.id, placement);
      rowMaxTop[r] = Math.max(rowMaxTop[r], y + cabH);
    }
  }

  return {
    cells,
    placements,
    placementById,
    colCount: maxCol + 1,
    rowCount: maxRow + 1,
    colWidths,
    colStarts,
  };
}

/** Write solved `{ x, y }` grid coordinates onto placed cabinets' `layout` field (unplaced cabinets stay untouched). */
export function applyGridLayoutToCabinets(
  cabinets: Cabinet[],
  placements: SolvedGridPlacement[],
): Cabinet[] {
  const byId = new Map(placements.map((p) => [p.cabinetId, p]));
  return cabinets.map((cab) => {
    const p = byId.get(cab.id);
    if (!p) return cab;
    return { ...cab, layout: { x: p.x, y: p.y } };
  });
}

/**
 * Full grid solve:
 * 1. Normalizes cells & derives horizontal (left↔right) and vertical (bottom↔top) links.
 * 2. Computes exact wall elevation `{ x, y }` coordinates per cabinet.
 * 3. Projects those coordinates onto temporary cabinets and runs the floor-datum shelf solver
 *    independently for each grid row containing 2+ cabinets.
 */
export function computeGridRunShelfAlignment(
  run: CabinetRun,
  cabinets: Cabinet[],
  S: Settings,
): SolvedGridRun {
  const solved = solveGridElevationLayout(run, cabinets);
  const links = computeGridLinks(solved.cells);
  const projectedCabinets = applyGridLayoutToCabinets(cabinets, solved.placements);

  // Group cells by row and solve shelf alignment independently per row
  const rowMap = new Map<number, CabinetGridCell[]>();
  for (const cell of solved.cells) {
    const list = rowMap.get(cell.row) ?? [];
    list.push(cell);
    rowMap.set(cell.row, list);
  }

  const rowPlans: GridRowAlignmentPlan[] = [];
  const sortedRows = [...rowMap.keys()].sort((a, b) => a - b);
  for (const r of sortedRows) {
    const rowCells = [...(rowMap.get(r) ?? [])].sort((a, b) => a.col - b.col);
    const cabIds = rowCells.map((c) => c.cabinetId);
    if (cabIds.length === 0) continue;
    const rowRun: CabinetRun = {
      id: `${run.id}:r${r}`,
      name: `${run.name} · Row ${r + 1}`,
      cabinetIds: cabIds,
      toleranceMm: run.toleranceMm ?? 40,
      lockAnchors: run.lockAnchors !== false,
    };
    const plan = computeRunShelfAlignment(rowRun, projectedCabinets, S);
    rowPlans.push({ row: r, cabinetIds: cabIds, plan });
  }

  return {
    cells: solved.cells,
    placements: solved.placements,
    placementById: solved.placementById,
    links,
    rowPlans,
    projectedCabinets,
    colCount: solved.colCount,
    rowCount: solved.rowCount,
    colWidths: solved.colWidths,
    colStarts: solved.colStarts,
    summary: {
      placedCount: solved.placements.length,
      horizontalLinks: links.horizontal.length,
      verticalLinks: links.vertical.length,
      alignedRows: rowPlans.filter((rp) => rp.cabinetIds.length >= 2).length,
      alignedShelves: rowPlans.reduce((s, rp) => s + rp.plan.summary.alignedShelves, 0),
      totalShelves: rowPlans.reduce((s, rp) => s + rp.plan.summary.totalShelves, 0),
      sharedDatumCount: rowPlans.reduce((s, rp) => s + rp.plan.summary.sharedDatumCount, 0),
      protectedZones: rowPlans.reduce((s, rp) => s + rp.plan.summary.protectedZones, 0),
    },
  };
}

/** Atomically apply both grid 2D Elevation coordinates and per-row aligned shelf positions (one undoable step). */
export function applyGridAndAlignShelves(
  cabinets: Cabinet[],
  solved: SolvedGridRun,
): Cabinet[] {
  let next = applyGridLayoutToCabinets(cabinets, solved.placements);
  for (const rp of solved.rowPlans) {
    if (rp.cabinetIds.length < 2) continue;
    next = applyRunShelfAlignment(next, rp.plan);
  }
  return next;
}
