import type {
  AssemblyDepthAlign,
  AssemblyShape,
  AssemblyWallId,
  Cabinet,
  CabinetGridCell,
  CabinetGroup,
  CabinetRun,
  ColumnSpec,
  DepthAlignReference,
  GridColumnAlign,
  Settings,
  StudioPresentationElement,
} from "../types";
import {
  appliedBackThickness,
  appliedFrontThickness,
  backThkOf,
  columnLayoutIn,
  doorDims,
  doorMaterial,
  drawerBank,
  drawerBoxDims,
  frontThk,
  generateCabinetParts,
  kickH,
  railShelfYs,
  resolveCabinetBackPlan,
} from "./model";
import { resolveCabinetMethod, solveCarcassJoints } from "./polyboard";
import { resolveCabinetConstructionRoles, type ConstructionRoleSummary } from "./constructionViz";
import { getRowGapMm } from "./cabinetGrid";

/* ============================================================================
 * 1. TYPES
 * ============================================================================ */

export interface NormalizedAssemblyCell {
  cabinetId: string;
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
  wall?: AssemblyWallId;
}

export interface AssemblyNeighbors {
  left: string[];
  right: string[];
  above: string[];
  below: string[];
}

export interface ExtractedDivider {
  x: number;
  y0: number;
  y1: number;
  thickness: number;
  depth: number;
  label: string;
}

export interface ExtractedShelf {
  x: number;
  y: number;
  w: number;
  depth: number;
  thickness: number;
  frontSetback: number;
  kind: "shelf" | "row-divider" | "splitter";
}

export interface ExtractedDrawer {
  x: number;
  y: number;
  frontW: number;
  frontH: number;
  boxW: number;
  boxH: number;
  boxD: number;
  frontThk: number;
  hidden: boolean;
  slideDepthCm: number;
}

export interface ExtractedDoor {
  x: number;
  y: number;
  w: number;
  h: number;
  thickness: number;
  type: "single" | "double" | "sliding";
  style: "overlay" | "inset";
  swing: "left" | "right";
  material: "poly" | "mdf" | "glass";
  full: boolean;
}

export interface ExtractedCabinetGeometry {
  cabinetId: string;
  bodyThk: number;
  backThk: number;
  frontThk: number;
  carcassDepth: number;
  totalDepth: number;
  kickHeight: number;
  kickSetback: number;
  backMode: string;
  backInsetFromRear: number;
  hasBack: boolean;
  topOver: boolean;
  bottomOver: boolean;
  innerLeftX: number;
  innerRightX: number;
  innerBottomY: number;
  innerTopY: number;
  bodyHeight: number;
  sideH: number;
  rowDividers: ExtractedShelf[];
  verticalDividers: ExtractedDivider[];
  shelves: ExtractedShelf[];
  drawers: ExtractedDrawer[];
  doors: ExtractedDoor[];
  partCount: number;
  uniqueThicknesses: number[];
}

export interface SolvedAssemblyUnit {
  /** 1-based display number (left→right, bottom→top) */
  index: number;
  /** Display tag (custom override or "C1", "C2", ..., or "C1-1".."C1-N" when qty > 1) */
  tag: string;
  /** Real source cabinet ID (never duplicated in manufacturing data). */
  cabinetId: string;
  /** Unique display key: equals cabinetId when qty === 1, or `${cabinetId}#${instanceIndex}` when qty > 1. */
  instanceKey: string;
  /** 0-based instance index for cabinets with qty > 1. */
  instanceIndex: number;
  /** Total displayed instances (mirrors cabinet.qty when expanded). */
  instanceCount: number;
  cabinet: Cabinet;
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
  /** Left wall X coordinate (mm) */
  x: number;
  /** Bottom elevation Y coordinate from finished floor (mm) */
  y: number;
  /** Depth offset Z from rear wall datum (mm; 0 = flush back) */
  z: number;
  width: number;
  height: number;
  depth: number;
  /** Span envelope width/height allocated on the grid */
  slotWidth: number;
  slotHeight: number;
  neighbors: AssemblyNeighbors;
  geometry: ExtractedCabinetGeometry;
  construction: ConstructionRoleSummary;
}

export interface SolvedAssembly {
  runId: string;
  runName: string;
  cells: NormalizedAssemblyCell[];
  units: SolvedAssemblyUnit[];
  unitById: Map<string, SolvedAssemblyUnit>;
  rowCount: number;
  colCount: number;
  colWidths: number[];
  colStarts: number[];
  rowHeights: number[];
  rowStarts: number[];
  colGapMm: number;
  /** Resolved per-boundary horizontal gaps (length = max(0, colCount - 1)). */
  colGapsResolved: number[];
  /** Independent left wall end clearance outside the occupied cabinet span (mm). */
  leftEndClearanceMm: number;
  /** Independent right wall end clearance outside the occupied cabinet span (mm). */
  rightEndClearanceMm: number;
  /** Sum of placed cabinet widths along the wall excluding gaps (mm). */
  totalCabinetWidthsMm: number;
  /** Sum of internal gaps between placed cabinets along the wall (mm). */
  totalInternalGapsMm: number;
  /** Occupied cabinet span = totalCabinetWidths + totalInternalGaps (maxX - minX) (mm). */
  occupiedSpanMm: number;
  /** Required or explicit installation opening width (mm). */
  installationOpeningMm: number;
  /** True when user entered an explicit opening narrower than occupiedSpanMm. */
  hasOpeningCollision: boolean;
  /** Deficit in mm when explicit opening is narrower than occupiedSpanMm (0 when valid). */
  openingDeficitMm: number;
  defaultRowGapMm: number;
  columnAlign: GridColumnAlign;
  depthAlign: AssemblyDepthAlign;
  depthAlignRef: DepthAlignReference;
  depthAlignRefCabinetId?: string;
  customDepthOffsetMm: number;
  preserveEmptyCells: boolean;
  emptySlots: Array<{ row: number; col: number; x: number; y: number; w: number; h: number }>;
  bounds: {
    totalW: number;
    totalH: number;
    totalD: number;
    totalCarcassD: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
  thicknessSummary: {
    bodyThk: number;
    backThk: number;
    mdfThk: number;
    glassThk: number;
    allUsed: number[];
  };
  relationshipLines: string[];
}

/* ============================================================================
 * 2. NORMALIZATION, COLLISION & SPANNING HELPERS
 * ============================================================================ */

function clampSpan(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.floor(n) : 1;
  return Math.max(1, Math.min(12, v));
}

function cellFootprintKeys(row: number, col: number, rowSpan: number, colSpan: number): string[] {
  const keys: string[] = [];
  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      keys.push(`${r}:${c}`);
    }
  }
  return keys;
}

/**
 * Normalize grid cells into non-overlapping spanning entries.
 * Preserves rowSpan/colSpan when valid and falls back to legacy cabinetIds on row 0.
 */
export function normalizeAssemblyCells(
  run: Pick<CabinetRun, "cabinetIds" | "gridCells">,
  cabinets: Cabinet[],
): NormalizedAssemblyCell[] {
  const validIds = new Set(cabinets.map((c) => c.id));
  const usedCabs = new Set<string>();
  const occupied = new Set<string>();
  const out: NormalizedAssemblyCell[] = [];

  const pushCell = (cabinetId: string, row: number, col: number, rowSpan = 1, colSpan = 1, wall?: AssemblyWallId) => {
    if (!validIds.has(cabinetId) || usedCabs.has(cabinetId)) return;
    const r = Math.max(0, Math.floor(row));
    const c = Math.max(0, Math.floor(col));
    const rs = clampSpan(rowSpan);
    const cs = clampSpan(colSpan);
    const w: AssemblyWallId = wall === "left" || wall === "right" ? wall : "back";
    const keys = cellFootprintKeys(r, c, rs, cs).map((k) => `${w}:${k}`);
    if (keys.some((k) => occupied.has(k))) return;
    usedCabs.add(cabinetId);
    keys.forEach((k) => occupied.add(k));
    out.push({ cabinetId, row: r, col: c, rowSpan: rs, colSpan: cs, ...(w !== "back" ? { wall: w } : {}) });
  };

  if (Array.isArray(run.gridCells) && run.gridCells.length > 0) {
    for (const cell of run.gridCells) {
      if (cell && typeof cell.cabinetId === "string" && Number.isFinite(cell.row) && Number.isFinite(cell.col)) {
        pushCell(cell.cabinetId, cell.row, cell.col, cell.rowSpan ?? 1, cell.colSpan ?? 1, cell.wall);
      }
    }
    return out;
  }

  let col = 0;
  for (const id of run.cabinetIds ?? []) {
    if (!validIds.has(id) || usedCabs.has(id)) continue;
    pushCell(id, 0, col++, 1, 1, "back");
  }
  return out;
}

/** Check if placing/resizing `cabinetId` at `(row, col, rowSpan, colSpan)` avoids colliding with other units. */
export function canPlaceAssemblyCell(
  cells: NormalizedAssemblyCell[],
  cabinetId: string,
  row: number,
  col: number,
  rowSpan = 1,
  colSpan = 1,
): boolean {
  if (row < 0 || col < 0 || rowSpan < 1 || colSpan < 1) return false;
  const targetKeys = new Set(cellFootprintKeys(row, col, rowSpan, colSpan));
  for (const c of cells) {
    if (c.cabinetId === cabinetId) continue;
    for (const k of cellFootprintKeys(c.row, c.col, c.rowSpan, c.colSpan)) {
      if (targetKeys.has(k)) return false;
    }
  }
  return true;
}

/** Return the cell occupying `(row, col)` (including spanning footprints), or null if empty. */
export function findCellAtSlot(
  cells: NormalizedAssemblyCell[],
  row: number,
  col: number,
): NormalizedAssemblyCell | null {
  for (const c of cells) {
    if (row >= c.row && row < c.row + c.rowSpan && col >= c.col && col < c.col + c.colSpan) {
      return c;
    }
  }
  return null;
}

/**
 * Place, move, or swap a cabinet into `(row, col)`:
 * - Swaps cleanly when moving a placed 1×1 unit onto another 1×1 unit.
 * - Evicts/replaces when dropping an unplaced 1×1 unit onto a 1×1 cell.
 * - Preserves span when moving to a free region; rejects overlapping spanning moves with an error message.
 */
export function placeOrSwapAssemblyCell(
  cells: NormalizedAssemblyCell[],
  cabinetId: string,
  row: number,
  col: number,
): { cells: NormalizedAssemblyCell[]; error?: string } {
  const r = Math.max(0, Math.floor(row));
  const c = Math.max(0, Math.floor(col));
  const source = cells.find((x) => x.cabinetId === cabinetId) ?? null;
  const occupant = findCellAtSlot(cells, r, c);

  if (source && occupant && source.cabinetId === occupant.cabinetId && source.row === r && source.col === c) {
    return { cells };
  }

  const rs = source?.rowSpan ?? 1;
  const cs = source?.colSpan ?? 1;

  // Case 1: direct free placement (respects source span)
  const others = cells.filter((x) => x.cabinetId !== cabinetId);
  if (canPlaceAssemblyCell(others, cabinetId, r, c, rs, cs)) {
    return {
      cells: [...others, { cabinetId, row: r, col: c, rowSpan: rs, colSpan: cs }],
    };
  }

  // Case 2: exact 1×1 swap or replace
  if (rs === 1 && cs === 1 && occupant && occupant.rowSpan === 1 && occupant.colSpan === 1) {
    if (source) {
      return {
        cells: [
          ...cells.filter((x) => x.cabinetId !== cabinetId && x.cabinetId !== occupant.cabinetId),
          { cabinetId: occupant.cabinetId, row: source.row, col: source.col, rowSpan: 1, colSpan: 1 },
          { cabinetId, row: occupant.row, col: occupant.col, rowSpan: 1, colSpan: 1 },
        ],
      };
    }
    return {
      cells: [
        ...cells.filter((x) => x.cabinetId !== occupant.cabinetId),
        { cabinetId, row: occupant.row, col: occupant.col, rowSpan: 1, colSpan: 1 },
      ],
    };
  }

  return {
    cells,
    error: `Cannot place ${rs}×${cs} unit here — target cells are occupied.`,
  };
}

/** Update a placed cabinet's `rowSpan` / `colSpan` safely with overlap protection. */
export function updateAssemblyCellSpan(
  cells: NormalizedAssemblyCell[],
  cabinetId: string,
  rowSpan: number,
  colSpan: number,
): { cells: NormalizedAssemblyCell[]; error?: string } {
  const source = cells.find((x) => x.cabinetId === cabinetId);
  if (!source) return { cells, error: "Cabinet is not placed in this assembly." };
  const rs = clampSpan(rowSpan);
  const cs = clampSpan(colSpan);
  if (!canPlaceAssemblyCell(cells, cabinetId, source.row, source.col, rs, cs)) {
    return {
      cells,
      error: `Cannot expand to ${cs} col × ${rs} row — another cabinet occupies that cell.`,
    };
  }
  return {
    cells: cells.map((x) =>
      x.cabinetId === cabinetId ? { ...x, rowSpan: rs, colSpan: cs } : x,
    ),
  };
}

/** Strip runtime defaults before persisting back to `CabinetRun.gridCells`. */
export function toPersistedGridCells(cells: NormalizedAssemblyCell[]): CabinetGridCell[] {
  return cells.map((c) => {
    const out: CabinetGridCell = { cabinetId: c.cabinetId, row: c.row, col: c.col };
    if (c.rowSpan > 1) out.rowSpan = c.rowSpan;
    if (c.colSpan > 1) out.colSpan = c.colSpan;
    if (c.wall && c.wall !== "back") out.wall = c.wall;
    return out;
  });
}

/** Quick helper to arrange up to 6 cabinets into a 3-col × 2-row wardrobe (C1–C3 bottom, C4–C6 top). */
export function autoArrangeGridCells(
  cabinets: Cabinet[],
  cols = 3,
  wall: AssemblyWallId = "back",
): NormalizedAssemblyCell[] {
  const safeCols = Math.max(1, Math.floor(cols));
  return cabinets.map((cab, idx) => ({
    cabinetId: cab.id,
    row: Math.floor(idx / safeCols),
    col: idx % safeCols,
    rowSpan: 1,
    colSpan: 1,
    ...(wall !== "back" ? { wall } : {}),
  }));
}

/**
 * Smart Cabinet Group auto-arrangement: places floor/base/tall units on Row 0
 * and wall/upper units on Row 1 above them; wraps cleanly when all units share a category.
 */
export function autoArrangeGroupIntoCells(
  cabinets: Cabinet[],
  wall: AssemblyWallId = "back",
): NormalizedAssemblyCell[] {
  if (cabinets.length === 0) return [];
  const wallTypes = new Set(["wall", "openWall", "cornerWall"]);
  const uppers = cabinets.filter((c) => wallTypes.has(c.type));
  const lowers = cabinets.filter((c) => !wallTypes.has(c.type));
  const wOpt = wall !== "back" ? { wall } : {};
  if (lowers.length > 0 && uppers.length > 0) {
    return [
      ...lowers.map((c, idx) => ({ cabinetId: c.id, row: 0, col: idx, rowSpan: 1, colSpan: 1, ...wOpt })),
      ...uppers.map((c, idx) => ({ cabinetId: c.id, row: 1, col: idx, rowSpan: 1, colSpan: 1, ...wOpt })),
    ];
  }
  const cols = cabinets.length >= 6 ? 3 : cabinets.length;
  return autoArrangeGridCells(cabinets, cols, wall);
}

/* ============================================================================
 * 3. REAL PARAMETRIC GEOMETRY EXTRACTOR
 * ============================================================================ */

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function collectColumnInternals(
  cab: Cabinet,
  S: Settings,
  col: ColumnSpec,
  absX: number, // left inner face of this column (cabinet-local X from 0)
  absY: number, // bottom of this column section (cabinet-local Y from carcass bottom 0)
  innerW: number,
  rowH: number,
  faceW: number,
  faceX: number,
  carcassD: number,
  T: number,
  depthSetback: number,
  labelPrefix: string,
  suppressDoor: boolean,
  out: {
    rowDividers: ExtractedShelf[];
    verticalDividers: ExtractedDivider[];
    shelves: ExtractedShelf[];
    drawers: ExtractedDrawer[];
    doors: ExtractedDoor[];
  },
) {
  const shelfDepth = Math.max(40, carcassD - depthSetback);

  // Nested column → rows split
  if (col.rows && col.rows.length > 0) {
    let subY = absY;
    col.rows.forEach((sr, sri) => {
      if (sri > 0) {
        out.rowDividers.push({
          x: round1(absX),
          y: round1(subY),
          w: round1(innerW),
          depth: round1(shelfDepth),
          thickness: T,
          frontSetback: depthSetback,
          kind: "row-divider",
        });
      }
      const subCols = sr.columns ?? [];
      const subLays = columnLayoutIn(innerW, subCols, S);
      subLays.forEach((sl, sci) => {
        if (!sl.last) {
          out.verticalDividers.push({
            x: round1(absX + sl.x + sl.w),
            y0: round1(subY),
            y1: round1(subY + Math.max(20, sr.h - S.dividerDeduct)),
            thickness: T,
            depth: round1(carcassD),
            label: `${labelPrefix}.R${sri + 1}D${sci + 1}`,
          });
        }
        const subFaceW = sl.w + (sl.first ? T : T / 2) + (sl.last ? T : T / 2);
        const subFaceX = absX + sl.x - (sl.first ? T : T / 2);
        collectColumnInternals(
          cab,
          S,
          sl.col,
          absX + sl.x,
          subY,
          sl.w,
          sr.h,
          subFaceW,
          subFaceX,
          carcassD,
          T,
          depthSetback,
          `${labelPrefix}.R${sri + 1}C${sci + 1}`,
          suppressDoor,
          out,
        );
      });
      subY += sr.h;
    });
    return;
  }

  // Nested sub-columns
  if (col.sub && col.sub.length > 0) {
    const subLays = columnLayoutIn(innerW, col.sub, S);
    subLays.forEach((sl, sci) => {
      if (!sl.last) {
        out.verticalDividers.push({
          x: round1(absX + sl.x + sl.w),
          y0: round1(absY),
          y1: round1(absY + Math.max(20, rowH - S.dividerDeduct)),
          thickness: T,
          depth: round1(carcassD),
          label: `${labelPrefix}.S${sci + 1}`,
        });
      }
      const subFaceW = sl.w + (sl.first ? T : T / 2) + (sl.last ? T : T / 2);
      const subFaceX = absX + sl.x - (sl.first ? T : T / 2);
      collectColumnInternals(
        cab,
        S,
        sl.col,
        absX + sl.x,
        absY,
        sl.w,
        rowH,
        subFaceW,
        subFaceX,
        carcassD,
        T,
        depthSetback,
        `${labelPrefix}.S${sci + 1}`,
        suppressDoor,
        out,
      );
    });
    return;
  }

  // Drawers
  const hasDrawers = col.drawers && col.drawers.length > 0;
  if (hasDrawers) {
    const bank = drawerBank(col, rowH, S);
    let dy = absY + bank.y;
    col.drawers.forEach((dr) => {
      const fH = Math.max(40, dr.frontHeight);
      const box = drawerBoxDims(faceW, dr, S, cab);
      const frontT = dr.frontMdf ? S.mdfThk : T;
      out.drawers.push({
        x: round1(absX),
        y: round1(dy),
        frontW: round1(Math.max(40, faceW - 2 * S.doorGap)),
        frontH: round1(Math.max(30, fH - 2 * S.doorGap)),
        boxW: round1(Math.max(20, box.boxW)),
        boxH: round1(Math.max(20, box.sideH)),
        boxD: round1(Math.max(40, box.boxD)),
        frontThk: frontT,
        hidden: Boolean(dr.hidden),
        slideDepthCm: dr.slideDepthCm,
      });
      dy += fH;
    });

    // Optional splitter + shelves above drawer bank
    if (col.splitter && bank.y + bank.h + T < rowH - 40) {
      const splitY = absY + bank.y + bank.h;
      out.shelves.push({
        x: round1(absX),
        y: round1(splitY),
        w: round1(innerW),
        depth: round1(shelfDepth),
        thickness: T,
        frontSetback: depthSetback,
        kind: "splitter",
      });
      const nSp = Math.max(0, col.splitterShelves ?? 0);
      if (nSp > 0) {
        const freeH = rowH - (bank.y + bank.h + T);
        const step = freeH / (nSp + 1);
        for (let si = 1; si <= nSp; si++) {
          out.shelves.push({
            x: round1(absX),
            y: round1(splitY + T + si * step - T / 2),
            w: round1(innerW),
            depth: round1(shelfDepth),
            thickness: T,
            frontSetback: depthSetback,
            kind: "shelf",
          });
        }
      }
    }
  } else {
    // Free shelves or rail-clearance shelves
    const railYs = railShelfYs(col, S, rowH);
    if (railYs.length > 0) {
      for (const ry of railYs) {
        out.shelves.push({
          x: round1(absX),
          y: round1(absY + ry - T / 2),
          w: round1(innerW),
          depth: round1(shelfDepth),
          thickness: T,
          frontSetback: depthSetback,
          kind: "shelf",
        });
      }
    } else if (col.shelves > 0) {
      const nShelves = Math.max(0, Math.floor(col.shelves));
      const customYs = col.shelfMode === "manual" && Array.isArray(col.shelfPositions) && col.shelfPositions.length === nShelves
        ? col.shelfPositions
        : null;
      const step = rowH / (nShelves + 1);
      for (let si = 0; si < nShelves; si++) {
        const sy = customYs ? customYs[si] : (si + 1) * step;
        out.shelves.push({
          x: round1(absX),
          y: round1(absY + sy - T / 2),
          w: round1(innerW),
          depth: round1(shelfDepth),
          thickness: T,
          frontSetback: depthSetback,
          kind: "shelf",
        });
      }
    }
  }

  // Door
  if (col.door && !suppressDoor) {
    const dd = doorDims(faceW, rowH, col.door, S);
    const dm = doorMaterial(col.door, S);
    const insetOff = col.door.style === "inset" ? T + S.doorGap : S.doorGap;
    out.doors.push({
      x: round1(faceX + insetOff),
      y: round1(absY + insetOff),
      w: round1(dd.w * dd.count),
      h: round1(dd.h),
      thickness: dm.thk,
      type: col.door.type,
      style: col.door.style,
      swing: col.door.swing,
      material: col.door.material,
      full: Boolean(col.door.full),
    });
  }
}

/**
 * Extract millimeter-accurate internal & external geometry directly from the app's
 * parametric cabinet model (`generateCabinetParts`, `solveCarcassJoints`, `columnLayoutIn`,
 * `drawerBank`, `drawerBoxDims`, `doorDims`).
 */
export function extractCabinetAssemblyGeometry(cab: Cabinet, S: Settings): ExtractedCabinetGeometry {
  const T = S.bodyThk;
  const kick = kickH(cab, S);
  const BH = Math.max(40, cab.height - kick);
  const method = resolveCabinetMethod(cab, S);
  const backT = backThkOf(cab, S);
  const fT = frontThk(cab, S);
  const joint = solveCarcassJoints(cab, S, method, BH, fT, backT);
  const carcassD = joint.depthMm;
  const totalD = cab.depth;
  const backPlan = resolveCabinetBackPlan(cab, S, { boxIndex: 0, boxRows: cab.rows, boxH: BH });

  const shelfSetback = S.shelfFrontSetback ?? 0;
  const out = {
    rowDividers: [] as ExtractedShelf[],
    verticalDividers: [] as ExtractedDivider[],
    shelves: [] as ExtractedShelf[],
    drawers: [] as ExtractedDrawer[],
    doors: [] as ExtractedDoor[],
  };

  const innerLeftX = T;
  const innerRightX = Math.max(T, cab.width - T);
  const innerW = Math.max(40, innerRightX - innerLeftX);
  const innerBottomY = kick + T;
  const innerTopY = Math.max(innerBottomY, cab.height - T);

  // Full-height doors span the entire carcass height
  const fullDoorCols = new Set<number>();
  cab.rows.forEach((row) => {
    row.columns.forEach((col, ci) => {
      if (col.door?.full) {
        fullDoorCols.add(ci);
        const dm = doorMaterial(col.door, S);
        const layCount = row.columns.length;
        const lays = columnLayoutIn(innerW, row.columns, S);
        const lay = lays[ci];
        if (lay) {
          const fw = layCount === 1 ? cab.width : lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
          const fx = layCount === 1 ? 0 : T + lay.x - (lay.first ? T : T / 2);
          const dd = doorDims(fw, BH, col.door, S);
          const insetOff = col.door.style === "inset" ? T + S.doorGap : S.doorGap;
          out.doors.push({
            x: round1(fx + insetOff),
            y: round1(kick + insetOff),
            w: round1(dd.w * dd.count),
            h: round1(dd.h),
            thickness: dm.thk,
            type: col.door.type,
            style: col.door.style,
            swing: col.door.swing,
            material: col.door.material,
            full: true,
          });
        }
      }
    });
  });

  // Walk actual rows bottom → top (offset from finished floor `kick + T`)
  const rowsSum = cab.rows.reduce((sum, r) => sum + Math.max(20, r.h), 0);
  const availInnerH = Math.max(40, BH - 2 * T);
  const rowScale = rowsSum > 0 && Math.abs(rowsSum - availInnerH) > 1 ? availInnerH / rowsSum : 1;

  let yCursor = innerBottomY;
  cab.rows.forEach((row, ri) => {
    const rH = Math.max(20, row.h * rowScale);
    if (ri > 0) {
      out.rowDividers.push({
        x: round1(innerLeftX),
        y: round1(yCursor - T / 2),
        w: round1(innerW),
        depth: round1(carcassD),
        thickness: T,
        frontSetback: 0,
        kind: "row-divider",
      });
    }

    const lays = columnLayoutIn(innerW, row.columns ?? [], S);
    lays.forEach((lay, ci) => {
      if (!lay.last) {
        out.verticalDividers.push({
          x: round1(innerLeftX + lay.x + lay.w),
          y0: round1(yCursor),
          y1: round1(yCursor + Math.max(20, rH - S.dividerDeduct)),
          thickness: T,
          depth: round1(carcassD),
          label: `R${ri + 1}D${ci + 1}`,
        });
      }
      const faceW = lays.length === 1 ? cab.width : lay.w + (lay.first ? T : T / 2) + (lay.last ? T : T / 2);
      const faceX = lays.length === 1 ? 0 : innerLeftX + lay.x - (lay.first ? T : T / 2);
      collectColumnInternals(
        cab,
        S,
        lay.col,
        innerLeftX + lay.x,
        yCursor,
        lay.w,
        rH,
        faceW,
        faceX,
        carcassD,
        T,
        shelfSetback,
        `R${ri + 1}C${ci + 1}`,
        fullDoorCols.has(ci),
        out,
      );
    });

    yCursor += rH;
  });

  // Sort shelves by elevation for predictable dimensioning
  out.shelves.sort((a, b) => a.y - b.y || a.x - b.x);
  out.rowDividers.sort((a, b) => a.y - b.y);
  out.verticalDividers.sort((a, b) => a.x - b.x || a.y0 - b.y0);

  // Pull real cut-part count & unique material thicknesses from the true part generator
  let partCount = 0;
  const thkSet = new Set<number>([T]);
  try {
    const parts = generateCabinetParts(cab, S);
    partCount = parts.reduce((sum, p) => sum + (p.qty || 1), 0);
    parts.forEach((p) => {
      if (Number.isFinite(p.thickness) && p.thickness > 0) thkSet.add(round1(p.thickness));
    });
  } catch {
    if (backPlan.mode !== "none") thkSet.add(round1(backT));
    if (fT > 0) thkSet.add(round1(fT));
  }

  return {
    cabinetId: cab.id,
    bodyThk: T,
    backThk: backPlan.mode !== "none" ? backT : 0,
    frontThk: fT,
    carcassDepth: round1(carcassD),
    totalDepth: round1(totalD),
    kickHeight: round1(kick),
    kickSetback: kick > 0 ? 75 : 0,
    backMode: backPlan.mode === "none" ? "none" : joint.backMode,
    backInsetFromRear: backPlan.mode === "none" ? 0 : round1(joint.backInsetFromRear),
    hasBack: backPlan.mode !== "none",
    topOver: joint.topOver,
    bottomOver: joint.bottomOver,
    innerLeftX: round1(innerLeftX),
    innerRightX: round1(innerRightX),
    innerBottomY: round1(innerBottomY),
    innerTopY: round1(innerTopY),
    bodyHeight: round1(BH),
    sideH: round1(joint.sideH),
    rowDividers: out.rowDividers,
    verticalDividers: out.verticalDividers,
    shelves: out.shelves,
    drawers: out.drawers,
    doors: out.doors,
    partCount,
    uniqueThicknesses: [...thkSet].sort((a, b) => a - b),
  };
}

/* ============================================================================
 * 4. FULL ASSEMBLY SOLVER (SPANNING, EMPTY CELLS, ALIGNMENT, NEIGHBORS)
 * ============================================================================ */

export function getColGapMm(run: Pick<CabinetRun, "colGapMm" | "colGapsMm">, leftColIndex: number): number {
  const override = run.colGapsMm?.[leftColIndex];
  if (typeof override === "number" && Number.isFinite(override)) return Math.max(0, Math.round(override));
  const def = typeof run.colGapMm === "number" && Number.isFinite(run.colGapMm) ? run.colGapMm : 0;
  return Math.max(0, Math.round(def));
}

export function solveAssembly(
  run: CabinetRun,
  cabinets: Cabinet[],
  S: Settings,
): SolvedAssembly {
  const cabById = new Map(cabinets.map((c) => [c.id, c]));
  const cells = normalizeAssemblyCells(run, cabinets);
  const colGap = typeof run.colGapMm === "number" && Number.isFinite(run.colGapMm)
    ? Math.max(0, Math.round(run.colGapMm))
    : 0;
  const leftEndClearanceMm = typeof run.leftEndClearanceMm === "number" && Number.isFinite(run.leftEndClearanceMm)
    ? Math.max(0, Math.round(run.leftEndClearanceMm))
    : 0;
  const rightEndClearanceMm = typeof run.rightEndClearanceMm === "number" && Number.isFinite(run.rightEndClearanceMm)
    ? Math.max(0, Math.round(run.rightEndClearanceMm))
    : 0;
  const explicitOpening =
    typeof run.installationOpeningMm === "number" && Number.isFinite(run.installationOpeningMm) && run.installationOpeningMm > 0
      ? Math.round(run.installationOpeningMm)
      : undefined;
  const defRowGap = typeof run.defaultRowGapMm === "number" && Number.isFinite(run.defaultRowGapMm)
    ? Math.max(0, Math.round(run.defaultRowGapMm))
    : 0;
  const colAlign: GridColumnAlign = run.columnAlign ?? "left";
  const depthAlign: AssemblyDepthAlign = run.depthAlign ?? "back";
  const depthAlignRef: DepthAlignReference =
    run.depthAlignRef ?? (depthAlign === "front" || depthAlign === "door-front" ? "assembly-front" : "assembly-back");
  const expandQty = run.expandQuantities !== false;
  const qtyGap = typeof run.quantitySpacingMm === "number" && Number.isFinite(run.quantitySpacingMm)
    ? Math.max(0, Math.round(run.quantitySpacingMm))
    : colGap;
  const preserveEmpty = run.preserveEmptyCells ?? true;
  const emptyColW = typeof run.emptyColWidthMm === "number" && Number.isFinite(run.emptyColWidthMm) && run.emptyColWidthMm > 0
    ? Math.round(run.emptyColWidthMm)
    : 600;
  const emptyRowH = typeof run.emptyRowHeightMm === "number" && Number.isFinite(run.emptyRowHeightMm) && run.emptyRowHeightMm > 0
    ? Math.round(run.emptyRowHeightMm)
    : 600;

  if (cells.length === 0) {
    return {
      runId: run.id,
      runName: run.name,
      cells: [],
      units: [],
      unitById: new Map(),
      rowCount: 0,
      colCount: 0,
      colWidths: [],
      colStarts: [],
      rowHeights: [],
      rowStarts: [],
      colGapMm: colGap,
      colGapsResolved: [],
      leftEndClearanceMm,
      rightEndClearanceMm,
      totalCabinetWidthsMm: 0,
      totalInternalGapsMm: 0,
      occupiedSpanMm: 0,
      installationOpeningMm: explicitOpening ?? leftEndClearanceMm + rightEndClearanceMm,
      hasOpeningCollision: false,
      openingDeficitMm: 0,
      defaultRowGapMm: defRowGap,
      columnAlign: colAlign,
      depthAlign,
      depthAlignRef,
      customDepthOffsetMm: run.customDepthOffsetMm ?? 0,
      preserveEmptyCells: preserveEmpty,
      emptySlots: [],
      bounds: {
        totalW: 0, totalH: 0, totalD: 0, totalCarcassD: 0,
        minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0,
      },
      thicknessSummary: {
        bodyThk: S.bodyThk, backThk: S.backThk, mdfThk: S.mdfThk, glassThk: S.glassThk,
        allUsed: [S.bodyThk],
      },
      relationshipLines: [],
    };
  }

  // Expand cabinets with qty > 1 into adjacent visual instances [A1][A2][A3]
  // WITHOUT modifying source cabinet.qty or duplicating manufacturing records!
  interface ExpandedCell extends NormalizedAssemblyCell {
    instanceKey: string;
    instanceIndex: number;
    instanceCount: number;
    groupStartCol: number;
  }
  const expandedCells: ExpandedCell[] = [];
  const rowCursorShift = new Map<number, number>();
  const cellsByRow = [...cells].sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  for (const cell of cellsByRow) {
    const cab = cabById.get(cell.cabinetId);
    const count = expandQty && cab ? Math.max(1, Math.min(20, Math.floor(cab.qty || 1))) : 1;
    const shift = rowCursorShift.get(cell.row) ?? 0;
    const startCol = cell.col + shift;
    if (count === 1) {
      expandedCells.push({
        ...cell,
        col: startCol,
        instanceKey: cell.cabinetId,
        instanceIndex: 0,
        instanceCount: 1,
        groupStartCol: startCol,
      });
    } else {
      for (let k = 0; k < count; k++) {
        expandedCells.push({
          ...cell,
          col: startCol + k * cell.colSpan,
          instanceKey: `${cell.cabinetId}#${k}`,
          instanceIndex: k,
          instanceCount: count,
          groupStartCol: startCol,
        });
      }
      rowCursorShift.set(cell.row, shift + (count - 1) * cell.colSpan);
    }
  }

  const maxRow = Math.max(...expandedCells.map((c) => c.row + c.rowSpan - 1));
  const maxCol = Math.max(...expandedCells.map((c) => c.col + c.colSpan - 1));
  const rowCount = maxRow + 1;
  const colCount = maxCol + 1;

  // Step 1: Seed column widths from single-column cabinets first
  const colHasCab = Array.from({ length: colCount }, () => false);
  const colWidths = Array.from({ length: colCount }, () => 0);
  for (const cell of expandedCells) {
    const cab = cabById.get(cell.cabinetId);
    if (!cab) continue;
    for (let c = cell.col; c < cell.col + cell.colSpan; c++) colHasCab[c] = true;
    if (cell.colSpan === 1) {
      colWidths[cell.col] = Math.max(colWidths[cell.col], Math.max(1, Math.round(cab.width)));
    }
  }
  // Reserve width for empty columns when preserveEmptyCells is enabled
  for (let c = 0; c < colCount; c++) {
    if (!colHasCab[c] && preserveEmpty) colWidths[c] = emptyColW;
  }
  // Expand spanned columns fairly if a multi-column cabinet is wider than its spanned envelope
  for (const cell of expandedCells) {
    if (cell.colSpan <= 1) continue;
    const cab = cabById.get(cell.cabinetId);
    if (!cab) continue;
    const cabW = Math.max(1, Math.round(cab.width));
    let internalGaps = 0;
    for (let c = cell.col; c < cell.col + cell.colSpan - 1; c++) {
      internalGaps += getColGapMm(run, c);
    }
    let sum = 0;
    for (let c = cell.col; c < cell.col + cell.colSpan; c++) sum += colWidths[c];
    const targetSum = Math.max(0, cabW - internalGaps);
    if (sum < targetSum) {
      const deficit = targetSum - sum;
      const zeroCols: number[] = [];
      for (let c = cell.col; c < cell.col + cell.colSpan; c++) {
        if (colWidths[c] === 0) zeroCols.push(c);
      }
      if (zeroCols.length > 0) {
        const share = Math.round(deficit / zeroCols.length);
        zeroCols.forEach((zc, i) => {
          colWidths[zc] = i === zeroCols.length - 1 ? deficit - share * (zeroCols.length - 1) : share;
        });
      } else {
        const baseAdd = Math.floor(deficit / cell.colSpan);
        for (let i = 0; i < cell.colSpan; i++) {
          const c = cell.col + i;
          colWidths[c] += i === cell.colSpan - 1 ? deficit - baseAdd * (cell.colSpan - 1) : baseAdd;
        }
      }
    }
  }

  // Compute column X starts (honoring uneven per-boundary colGapsMm and quantitySpacingMm!)
  const isSiblingQtyBoundary = (colIdx: number): boolean => {
    const a = expandedCells.find((c) => c.col + c.colSpan - 1 === colIdx && c.instanceCount > 1);
    if (!a) return false;
    return expandedCells.some(
      (b) => b.cabinetId === a.cabinetId && b.row === a.row && b.col === colIdx + 1 && b.instanceIndex === a.instanceIndex + 1,
    );
  };
  const colGapsResolved: number[] = [];
  const colStarts = Array.from({ length: colCount }, () => 0);
  let cursorX = 0;
  for (let c = 0; c < colCount; c++) {
    colStarts[c] = cursorX;
    if (colWidths[c] > 0) {
      const hasMoreVisibleCols = c < colCount - 1 && colWidths.slice(c + 1).some((w) => w > 0);
      const gapAfter = hasMoreVisibleCols ? (isSiblingQtyBoundary(c) ? qtyGap : getColGapMm(run, c)) : 0;
      if (c < colCount - 1) colGapsResolved.push(gapAfter);
      cursorX += colWidths[c] + gapAfter;
    } else if (c < colCount - 1) {
      colGapsResolved.push(0);
    }
  }

  // Step 2: Seed row heights from single-row cabinets
  const rowHasCab = Array.from({ length: rowCount }, () => false);
  const rowHeights = Array.from({ length: rowCount }, () => 0);
  for (const cell of expandedCells) {
    const cab = cabById.get(cell.cabinetId);
    if (!cab) continue;
    for (let r = cell.row; r < cell.row + cell.rowSpan; r++) rowHasCab[r] = true;
    if (cell.rowSpan === 1) {
      rowHeights[cell.row] = Math.max(rowHeights[cell.row], Math.max(1, Math.round(cab.height)));
    }
  }
  for (let r = 0; r < rowCount; r++) {
    if (!rowHasCab[r] && preserveEmpty) rowHeights[r] = emptyRowH;
  }
  // Expand spanned rows if a multi-row cabinet is taller than its spanned row envelope
  for (const cell of expandedCells) {
    if (cell.rowSpan <= 1) continue;
    const cab = cabById.get(cell.cabinetId);
    if (!cab) continue;
    const cabH = Math.max(1, Math.round(cab.height));
    let internalGaps = 0;
    for (let r = cell.row + 1; r < cell.row + cell.rowSpan; r++) internalGaps += getRowGapMm(run, r);
    let sum = 0;
    for (let r = cell.row; r < cell.row + cell.rowSpan; r++) sum += rowHeights[r];
    const targetSum = Math.max(0, cabH - internalGaps);
    if (sum < targetSum) {
      const deficit = targetSum - sum;
      const zeroRows: number[] = [];
      for (let r = cell.row; r < cell.row + cell.rowSpan; r++) {
        if (rowHeights[r] === 0) zeroRows.push(r);
      }
      if (zeroRows.length > 0) {
        const share = Math.floor(deficit / zeroRows.length);
        zeroRows.forEach((zr, i) => {
          rowHeights[zr] = i === zeroRows.length - 1 ? deficit - share * (zeroRows.length - 1) : share;
        });
      } else {
        const baseAdd = Math.floor(deficit / cell.rowSpan);
        for (let i = 0; i < cell.rowSpan; i++) {
          const r = cell.row + i;
          rowHeights[r] += i === cell.rowSpan - 1 ? deficit - baseAdd * (cell.rowSpan - 1) : baseAdd;
        }
      }
    }
  }

  // Compute row Y starts
  const rowStarts = Array.from({ length: rowCount }, () => 0);
  let cursorY = 0;
  for (let r = 0; r < rowCount; r++) {
    if (r > 0 && (rowHeights[r - 1] > 0 || preserveEmpty)) {
      cursorY += getRowGapMm(run, r);
    }
    rowStarts[r] = cursorY;
    cursorY += rowHeights[r];
  }

  // Compute max depth across placed units for Flush-Front alignment
  const maxDepth = expandedCells.reduce((m, cell) => {
    const cab = cabById.get(cell.cabinetId);
    return cab ? Math.max(m, Math.max(1, Math.round(cab.depth))) : m;
  }, 0);

  // Order units deterministically: floor row first, left to right
  const orderedCells = [...expandedCells].sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  // Build slot→instanceKey lookup for neighbor naming
  const slotToCabId = new Map<string, string>();
  const slotToCell = new Map<string, ExpandedCell>();
  orderedCells.forEach((cell) => {
    cellFootprintKeys(cell.row, cell.col, cell.rowSpan, cell.colSpan).forEach((k) => {
      slotToCabId.set(k, cell.cabinetId);
      slotToCell.set(k, cell);
    });
  });

  const indexByKey = new Map<string, number>();
  const tagByKey = new Map<string, string>();
  const baseNumByCabId = new Map<string, number>();
  let nextBaseNum = 1;
  orderedCells.forEach((cell, idx) => {
    indexByKey.set(cell.instanceKey, idx + 1);
    if (!baseNumByCabId.has(cell.cabinetId)) {
      baseNumByCabId.set(cell.cabinetId, nextBaseNum++);
    }
    const baseNum = baseNumByCabId.get(cell.cabinetId)!;
    const custom = run.labelsByCabinetId?.[cell.cabinetId]?.trim();
    const baseTag = custom || `C${baseNum}`;
    tagByKey.set(cell.instanceKey, cell.instanceCount > 1 ? `${baseTag}${cell.instanceIndex + 1}` : baseTag);
  });

  // Pre-extract geometry once so door-front alignment knows exact door thickness & overlay gap
  const geomByCabId = new Map<string, ExtractedCabinetGeometry>();
  for (const cell of orderedCells) {
    if (!geomByCabId.has(cell.cabinetId)) {
      const cab = cabById.get(cell.cabinetId);
      if (cab) geomByCabId.set(cell.cabinetId, extractCabinetAssemblyGeometry(cab, S));
    }
  }
  const defaultDoorGapMm = Number.isFinite(S.doorGap) ? Math.max(0, S.doorGap) : 2;
  const doorFrontProjectionOf = (cab: Cabinet): number => {
    // Check if an active Studio door overrides front thickness/gap for this cabinet
    const activeStudioDoor = (run.studioElements ?? []).find(
      (el) =>
        el.visible !== false &&
        (el.kind === "hinged-door" || el.kind === "sliding-door" || el.kind === "black-frame-glass") &&
        (el.targetCabinetIds.length === 0 || el.targetCabinetIds.includes(cab.id)),
    );
    if (activeStudioDoor) {
      const sThk = Math.max(4, Math.min(60, activeStudioDoor.thicknessMm ?? 18));
      const sGap = Number.isFinite(activeStudioDoor.doorGapMm) ? Math.max(0, activeStudioDoor.doorGapMm!) : defaultDoorGapMm;
      const fitMode = activeStudioDoor.fitMode ?? "overlay";
      const slidingExtra = activeStudioDoor.kind === "sliding-door" ? sThk + 8 : 0;
      return fitMode === "inset" ? 0 : sGap + sThk + slidingExtra;
    }
    const g = geomByCabId.get(cab.id);
    const hasFront = Boolean(g && (g.doors.length > 0 || g.drawers.length > 0));
    if (!hasFront) return 0;
    const fThk = appliedFrontThickness(cab, S) || g?.frontThk || 0;
    return fThk > 0 ? defaultDoorGapMm + fThk : 0;
  };
  const maxDoorFrontExtent = orderedCells.reduce((m, cell) => {
    const cab = cabById.get(cell.cabinetId);
    if (!cab) return m;
    return Math.max(m, Math.max(1, Math.round(cab.depth)) + doorFrontProjectionOf(cab));
  }, 0);

  // Pre-compute Z offsets honoring ALL 4 depthAlign modes & ALL 5 depthAlignRef references!
  const zByKey = new Map<string, number>();
  const resolveBaseRef = (cell: ExpandedCell): { refZ: number; refD: number; refDoorFrontAbs: number } => {
    if (depthAlignRef === "column-bottom") {
      let bottomCell: ExpandedCell | null = null;
      for (const cand of orderedCells) {
        if (cand.col < cell.col + cell.colSpan && cand.col + cand.colSpan > cell.col) {
          if (!bottomCell || cand.row < bottomCell.row) bottomCell = cand;
        }
      }
      if (bottomCell) {
        const bCab = cabById.get(bottomCell.cabinetId)!;
        const bD = Math.max(1, Math.round(bCab.depth));
        const bZ = zByKey.get(bottomCell.instanceKey) ?? 0;
        return { refZ: bZ, refD: bD, refDoorFrontAbs: bZ + bD + doorFrontProjectionOf(bCab) };
      }
    }
    if (depthAlignRef === "adjacent" || depthAlignRef === "selected-ref") {
      const targetId = run.depthAlignRefCabinetId;
      const adj =
        (targetId ? orderedCells.find((c) => c.cabinetId === targetId) : null) ??
        (depthAlignRef === "adjacent"
          ? slotToCell.get(`${cell.row}:${cell.col - 1}`) ?? slotToCell.get(`${cell.row}:${cell.col + cell.colSpan}`) ?? null
          : null);
      if (adj && adj.instanceKey !== cell.instanceKey) {
        const aCab = cabById.get(adj.cabinetId)!;
        const aD = Math.max(1, Math.round(aCab.depth));
        const aZ = zByKey.get(adj.instanceKey) ?? 0;
        return { refZ: aZ, refD: aD, refDoorFrontAbs: aZ + aD + doorFrontProjectionOf(aCab) };
      }
    }
    return { refZ: 0, refD: maxDepth, refDoorFrontAbs: maxDoorFrontExtent };
  };

  // Pass 1: anchor row 0 and reference cabinet first so stacked/adjacent units align deterministically
  const depthOrder = [...orderedCells].sort((a, b) => {
    const aIsRef = run.depthAlignRefCabinetId && a.cabinetId === run.depthAlignRefCabinetId ? -1 : 0;
    const bIsRef = run.depthAlignRefCabinetId && b.cabinetId === run.depthAlignRefCabinetId ? -1 : 0;
    if (aIsRef !== bIsRef) return aIsRef - bIsRef;
    return a.row !== b.row ? a.row - b.row : a.col - b.col;
  });
  for (const cell of depthOrder) {
    const cab = cabById.get(cell.cabinetId)!;
    const cabD = Math.max(1, Math.round(cab.depth));
    const doorProj = doorFrontProjectionOf(cab);
    const customZ = run.depthOffsetsByCabinetId?.[cell.cabinetId] ?? run.customDepthOffsetMm ?? 0;
    const isBottomInCol = depthAlignRef === "column-bottom" && !orderedCells.some(
      (c) => c.row < cell.row && c.col < cell.col + cell.colSpan && c.col + c.colSpan > cell.col,
    );
    const isExplicitRef =
      (depthAlignRef === "adjacent" || depthAlignRef === "selected-ref") &&
      Boolean(run.depthAlignRefCabinetId && cell.cabinetId === run.depthAlignRefCabinetId);
    const selfOverrideZ = run.depthOffsetsByCabinetId?.[cell.cabinetId];
    if (depthAlign === "offset") {
      if (isBottomInCol || isExplicitRef) {
        zByKey.set(cell.instanceKey, selfOverrideZ ?? 0);
      } else if (depthAlignRef === "assembly-back" || depthAlignRef === "assembly-front") {
        zByKey.set(cell.instanceKey, customZ);
      } else {
        const { refZ } = resolveBaseRef(cell);
        zByKey.set(cell.instanceKey, refZ + customZ);
      }
    } else if (depthAlign === "door-front") {
      if (isBottomInCol || isExplicitRef) {
        zByKey.set(cell.instanceKey, 0);
      } else {
        const { refDoorFrontAbs } = resolveBaseRef(cell);
        // Align visible outer door faces within <= 0.1 mm (keep exact floating-point precision)
        zByKey.set(cell.instanceKey, Math.round((refDoorFrontAbs - (cabD + doorProj)) * 100) / 100);
      }
    } else if (depthAlign === "front") {
      const { refZ, refD } =
        isBottomInCol || isExplicitRef
          ? { refZ: 0, refD: cabD }
          : resolveBaseRef(cell);
      zByKey.set(cell.instanceKey, Math.round(refZ + refD - cabD));
    } else {
      // Flush Back (default for stacked cabinets)
      const { refZ } = isBottomInCol || isExplicitRef ? { refZ: 0 } : resolveBaseRef(cell);
      zByKey.set(cell.instanceKey, Math.round(refZ));
    }
  }
  // Normalize minZ so rear-most unit sits at Z >= 0 cleanly
  const rawMinZ = Math.min(...[...zByKey.values()], 0);
  if (rawMinZ < 0) {
    for (const [k, v] of zByKey.entries()) zByKey.set(k, Math.round((v - rawMinZ) * 100) / 100);
  }

  // Compute solved units
  const allThk = new Set<number>([S.bodyThk]);
  const units: SolvedAssemblyUnit[] = orderedCells.map((cell) => {
    const cab = cabById.get(cell.cabinetId)!;
    const cabW = Math.max(1, Math.round(cab.width));
    const cabH = Math.max(1, Math.round(cab.height));
    const cabD = Math.max(1, Math.round(cab.depth));

    let slotW = 0;
    for (let c = cell.col; c < cell.col + cell.colSpan; c++) {
      slotW += colWidths[c];
      if (c > cell.col) slotW += colGapsResolved[c - 1] ?? getColGapMm(run, c - 1);
    }
    let slotH = 0;
    for (let r = cell.row; r < cell.row + cell.rowSpan; r++) {
      slotH += rowHeights[r];
      if (r > cell.row) slotH += getRowGapMm(run, r);
    }

    const xOffset =
      colAlign === "center"
        ? Math.round((slotW - cabW) / 2)
        : colAlign === "right"
          ? slotW - cabW
          : 0;

    const x = Math.round(colStarts[cell.col] + xOffset);
    const y = Math.round(rowStarts[cell.row]);
    const z = zByKey.get(cell.instanceKey) ?? 0;

    // Perimeter neighbor discovery (handles spanning footprints cleanly)
    const leftIds = new Set<string>();
    const rightIds = new Set<string>();
    const aboveIds = new Set<string>();
    const belowIds = new Set<string>();

    for (let r = cell.row; r < cell.row + cell.rowSpan; r++) {
      const l = slotToCabId.get(`${r}:${cell.col - 1}`);
      if (l && l !== cell.cabinetId) leftIds.add(l);
      const ri = slotToCabId.get(`${r}:${cell.col + cell.colSpan}`);
      if (ri && ri !== cell.cabinetId) rightIds.add(ri);
    }
    for (let c = cell.col; c < cell.col + cell.colSpan; c++) {
      const b = slotToCabId.get(`${cell.row - 1}:${c}`);
      if (b && b !== cell.cabinetId) belowIds.add(b);
      const a = slotToCabId.get(`${cell.row + cell.rowSpan}:${c}`);
      if (a && a !== cell.cabinetId) aboveIds.add(a);
    }

    const geometry = extractCabinetAssemblyGeometry(cab, S);
    geometry.uniqueThicknesses.forEach((t) => allThk.add(t));

    return {
      index: indexByKey.get(cell.instanceKey)!,
      tag: tagByKey.get(cell.instanceKey)!,
      cabinetId: cell.cabinetId,
      instanceKey: cell.instanceKey,
      instanceIndex: cell.instanceIndex,
      instanceCount: cell.instanceCount,
      cabinet: cab,
      row: cell.row,
      col: cell.col,
      rowSpan: cell.rowSpan,
      colSpan: cell.colSpan,
      x,
      y,
      z,
      width: cabW,
      height: cabH,
      depth: cabD,
      slotWidth: Math.round(slotW),
      slotHeight: Math.round(slotH),
      neighbors: {
        left: [...leftIds],
        right: [...rightIds],
        above: [...aboveIds],
        below: [...belowIds],
      },
      geometry,
      construction: resolveCabinetConstructionRoles(cab, S),
    };
  });

  const unitById = new Map<string, SolvedAssemblyUnit>();
  for (const u of units) {
    if (!unitById.has(u.cabinetId)) unitById.set(u.cabinetId, u);
    unitById.set(u.instanceKey, u);
  }

  // Empty grid slots for visual drafting cues
  const emptySlots: SolvedAssembly["emptySlots"] = [];
  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < colCount; c++) {
      if (!slotToCabId.has(`${r}:${c}`)) {
        emptySlots.push({
          row: r,
          col: c,
          x: colStarts[c],
          y: rowStarts[r],
          w: colWidths[c],
          h: rowHeights[r],
        });
      }
    }
  }

  // Overall bounds & distinct gap/clearance/opening summary
  const minX = Math.min(...units.map((u) => u.x), 0);
  const maxX = Math.max(...units.map((u) => u.x + u.width), cursorX);
  const minY = Math.min(...units.map((u) => u.y), 0);
  const maxY = Math.max(...units.map((u) => u.y + u.height), cursorY);
  const minZ = Math.min(...units.map((u) => u.z), 0);
  const maxZ = Math.max(...units.map((u) => u.z + u.depth), maxDepth);
  const totalCarcassD = Math.max(...units.map((u) => u.z + u.geometry.carcassDepth), 0);
  const occupiedSpanMm = Math.round(maxX - minX);
  const totalCabinetWidthsMm = colWidths.reduce((s, w) => s + w, 0);
  const totalInternalGapsMm = Math.max(0, occupiedSpanMm - totalCabinetWidthsMm);
  const requiredOpeningMm = leftEndClearanceMm + occupiedSpanMm + rightEndClearanceMm;
  const installationOpeningMm = explicitOpening ?? requiredOpeningMm;
  const openingDeficitMm = Math.max(0, occupiedSpanMm - installationOpeningMm);
  const hasOpeningCollision = explicitOpening !== undefined && explicitOpening < occupiedSpanMm;

  // Human-readable spatial relationships
  const relationshipLines: string[] = [];
  for (const u of units) {
    u.neighbors.right.forEach((rid) => {
      const rUnit = unitById.get(rid);
      if (rUnit) relationshipLines.push(`${rUnit.tag} is right of ${u.tag}`);
    });
    u.neighbors.above.forEach((aid) => {
      const aUnit = unitById.get(aid);
      if (aUnit) relationshipLines.push(`${aUnit.tag} is above ${u.tag}`);
    });
  }

  return {
    runId: run.id,
    runName: run.name,
    cells: orderedCells,
    units,
    unitById,
    rowCount,
    colCount,
    colWidths,
    colStarts,
    rowHeights,
    rowStarts,
    colGapMm: colGap,
    colGapsResolved,
    leftEndClearanceMm,
    rightEndClearanceMm,
    totalCabinetWidthsMm,
    totalInternalGapsMm,
    occupiedSpanMm,
    installationOpeningMm,
    hasOpeningCollision,
    openingDeficitMm,
    defaultRowGapMm: defRowGap,
    columnAlign: colAlign,
    depthAlign,
    depthAlignRef,
    depthAlignRefCabinetId: run.depthAlignRefCabinetId,
    customDepthOffsetMm: run.customDepthOffsetMm ?? 0,
    preserveEmptyCells: preserveEmpty,
    emptySlots,
    bounds: {
      totalW: Math.round(maxX - minX),
      totalH: Math.round(maxY - minY),
      totalD: Math.round(maxZ - minZ),
      totalCarcassD: round1(totalCarcassD),
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
    },
    thicknessSummary: {
      bodyThk: S.bodyThk,
      backThk: S.backThk,
      mdfThk: S.mdfThk,
      glassThk: S.glassThk,
      allUsed: [...allThk].sort((a, b) => a - b),
    },
    relationshipLines,
  };
}

/**
 * Produce display-only cloned cabinets with solved `{ layout: { x, y }, plan: { x, z } }`
 * coordinates so the existing 3D renderer places each unit/instance independently without
 * duplicating manufacturing quantities in source `cabinets[]`.
 */
export function buildPositionedAssemblyCabinets(assembly: SolvedAssembly): Cabinet[] {
  return assembly.units.map((u) => ({
    ...u.cabinet,
    id: u.instanceKey,
    qty: 1,
    layout: { x: u.x, y: u.y },
    plan: {
      ...(u.cabinet.plan ?? {}),
      x: u.x,
      z: u.z,
      rotDeg: 0,
    },
  }));
}

/* ============================================================================
 * 5. MULTI-WALL L-SHAPE & U-SHAPE 90° SOLVER
 * ============================================================================ */

export function getActiveWallsForShape(shape: AssemblyShape = "straight"): AssemblyWallId[] {
  switch (shape) {
    case "l-left":
      return ["back", "left"];
    case "l-right":
      return ["back", "right"];
    case "u-shape":
      return ["back", "left", "right"];
    default:
      return ["back"];
  }
}

export interface SolvedWorldAssemblyUnit extends SolvedAssemblyUnit {
  wall: AssemblyWallId;
  worldX: number;
  worldY: number;
  worldZ: number;
  /** Y-axis rotation in degrees for CabinetViewer (0 = back facing +Z, -90 = left facing +X, +90 = right facing -X) */
  rotDeg: number;
}

export interface SolvedMultiWallAssembly {
  runId: string;
  runName: string;
  shape: AssemblyShape;
  activeWalls: AssemblyWallId[];
  cornerGapMm: number;
  walls: Record<AssemblyWallId, SolvedAssembly>;
  worldUnits: SolvedWorldAssemblyUnit[];
  roomBounds: {
    totalW: number;
    totalH: number;
    totalD: number;
    backLen: number;
    leftLen: number;
    rightLen: number;
    backDepth: number;
    leftDepth: number;
    rightDepth: number;
    backStartX: number;
    leftWallX: number;
    rightWallX: number;
    leftStartZ: number;
    rightStartZ: number;
  };
  allRelationshipLines: string[];
  thicknessSummary: SolvedAssembly["thicknessSummary"];
}

export function solveMultiWallAssembly(
  run: CabinetRun,
  cabinets: Cabinet[],
  S: Settings,
): SolvedMultiWallAssembly {
  const shape: AssemblyShape = run.shape ?? "straight";
  const activeWalls = getActiveWallsForShape(shape);
  const cornerGap = typeof run.cornerGapMm === "number" && Number.isFinite(run.cornerGapMm)
    ? Math.max(0, Math.round(run.cornerGapMm))
    : 0;

  const allNorm = normalizeAssemblyCells(run, cabinets);
  const cellsByWall: Record<AssemblyWallId, NormalizedAssemblyCell[]> = {
    back: [],
    left: [],
    right: [],
  };
  for (const c of allNorm) {
    const w: AssemblyWallId = c.wall === "left" || c.wall === "right" ? c.wall : "back";
    cellsByWall[w].push({ ...c, wall: undefined });
  }

  const solveOne = (w: AssemblyWallId): SolvedAssembly => {
    const wallCells = toPersistedGridCells(cellsByWall[w]);
    return solveAssembly(
      {
        ...run,
        gridCells: wallCells,
        cabinetIds: wallCells.map((c) => c.cabinetId),
      },
      cabinets,
      S,
    );
  };

  const walls: Record<AssemblyWallId, SolvedAssembly> = {
    back: solveOne("back"),
    left: solveOne("left"),
    right: solveOne("right"),
  };

  const hasLeft = activeWalls.includes("left");
  const hasRight = activeWalls.includes("right");
  const backLen = walls.back.bounds.totalW;
  const leftLen = hasLeft ? walls.left.bounds.totalW : 0;
  const rightLen = hasRight ? walls.right.bounds.totalW : 0;
  const backDepth = walls.back.units.length > 0 ? walls.back.bounds.totalD : 0;
  const leftDepth = hasLeft && walls.left.units.length > 0 ? walls.left.bounds.totalD : 0;
  const rightDepth = hasRight && walls.right.units.length > 0 ? walls.right.bounds.totalD : 0;

  const backStartX = hasLeft && leftDepth > 0 ? leftDepth + cornerGap : 0;
  const leftStartZ = backDepth > 0 ? backDepth + cornerGap : 0;
  const rightStartZ = backDepth > 0 ? backDepth + cornerGap : 0;
  const innerSpan = Math.max(backLen, (hasLeft && hasRight && backLen === 0) ? 1200 : 0);
  const rightWallX = backStartX + innerSpan + (hasRight && rightDepth > 0 ? cornerGap + rightDepth : 0);

  const worldUnits: SolvedWorldAssemblyUnit[] = [];
  const allThk = new Set<number>([S.bodyThk]);

  // Assign continuous global tags across walls for L/U assemblies without custom labels
  let globalIdx = 1;
  const assignTag = (u: SolvedAssemblyUnit, wall: AssemblyWallId): string => {
    const custom = run.labelsByCabinetId?.[u.cabinetId]?.trim();
    if (custom) return custom;
    if (shape === "straight") return u.tag;
    const prefix = wall === "back" ? "B" : wall === "left" ? "L" : "R";
    return `${prefix}${u.index}`;
  };

  for (const w of activeWalls) {
    const wa = walls[w];
    wa.thicknessSummary.allUsed.forEach((t) => allThk.add(t));
    for (const u of wa.units) {
      let worldX = u.x;
      let worldY = u.y;
      let worldZ = u.z;
      let rotDeg = 0;

      if (w === "back") {
        worldX = backStartX + u.x;
        worldZ = u.z;
        rotDeg = 0;
      } else if (w === "left") {
        // Left wall runs along X = 0 facing +X; grid left-to-right runs from front (+Z) toward back corner
        worldX = u.z;
        worldZ = leftStartZ + leftLen - u.x;
        rotDeg = -90;
      } else {
        // Right wall runs along X = rightWallX facing -X; grid left-to-right runs from back corner toward front (+Z)
        worldX = rightWallX - u.z;
        worldZ = rightStartZ + u.x;
        rotDeg = 90;
      }

      worldUnits.push({
        ...u,
        index: shape === "straight" ? u.index : globalIdx++,
        tag: assignTag(u, w),
        wall: w,
        worldX: Math.round(worldX),
        worldY: Math.round(worldY),
        worldZ: Math.round(worldZ),
        rotDeg,
      });
    }
  }

  const totalW = hasRight ? rightWallX : Math.max(backStartX + backLen, leftDepth);
  const totalD = Math.max(backDepth, hasLeft ? leftStartZ + leftLen : 0, hasRight ? rightStartZ + rightLen : 0);
  const totalH = Math.max(
    walls.back.bounds.totalH,
    hasLeft ? walls.left.bounds.totalH : 0,
    hasRight ? walls.right.bounds.totalH : 0,
  );

  const allRelationshipLines: string[] = [];
  if (shape === "straight") {
    allRelationshipLines.push(...walls.back.relationshipLines);
  } else {
    for (const w of activeWalls) {
      const label = w === "back" ? "Back" : w === "left" ? "Left" : "Right";
      if (walls[w].relationshipLines.length > 0) {
        allRelationshipLines.push(`${label} Wall: ${walls[w].relationshipLines.join(" · ")}`);
      }
    }
    if (hasLeft && walls.left.units.length > 0 && walls.back.units.length > 0) {
      allRelationshipLines.push(`Left Wall meets Back Wall at 90° corner (${cornerGap > 0 ? `${cornerGap}mm filler` : "flush"})`);
    }
    if (hasRight && walls.right.units.length > 0 && walls.back.units.length > 0) {
      allRelationshipLines.push(`Right Wall meets Back Wall at 90° corner (${cornerGap > 0 ? `${cornerGap}mm filler` : "flush"})`);
    }
  }

  return {
    runId: run.id,
    runName: run.name,
    shape,
    activeWalls,
    cornerGapMm: cornerGap,
    walls,
    worldUnits,
    roomBounds: {
      totalW: Math.round(totalW),
      totalH: Math.round(totalH),
      totalD: Math.round(totalD),
      backLen: Math.round(backLen),
      leftLen: Math.round(leftLen),
      rightLen: Math.round(rightLen),
      backDepth: Math.round(backDepth),
      leftDepth: Math.round(leftDepth),
      rightDepth: Math.round(rightDepth),
      backStartX: Math.round(backStartX),
      leftWallX: 0,
      rightWallX: Math.round(rightWallX),
      leftStartZ: Math.round(leftStartZ),
      rightStartZ: Math.round(rightStartZ),
    },
    allRelationshipLines,
    thicknessSummary: {
      bodyThk: S.bodyThk,
      backThk: S.backThk,
      mdfThk: S.mdfThk,
      glassThk: S.glassThk,
      allUsed: [...allThk].sort((a, b) => a - b),
    },
  };
}

/** Build independent rotated/positioned clones for all walls of a Straight, L-Shape, or U-Shape assembly. */
export function buildPositionedMultiWallCabinets(multi: SolvedMultiWallAssembly): Cabinet[] {
  return multi.worldUnits.map((u) => ({
    ...u.cabinet,
    id: u.instanceKey,
    qty: 1,
    layout: { x: u.worldX, y: u.worldY },
    plan: {
      ...(u.cabinet.plan ?? {}),
      x: u.worldX,
      z: u.worldZ,
      rotDeg: u.rotDeg,
    },
  }));
}

/* ============================================================================
 * 5. SPATIAL ARROW-KEY NAVIGATION (Strictly Scoped to Active Cabinet Group)
 * ============================================================================ */

export type SpatialNavDirection = "left" | "right" | "up" | "down";

/**
 * Find the spatially nearest cabinet inside the active cabinet group in the given
 * arrow-key direction. Never crosses into another group.
 */
export function findSpatialNeighborCabinet(
  cabinets: Cabinet[],
  activeCabId: string,
  activeGroupId: string | null | undefined,
  direction: SpatialNavDirection,
  solvedAssembly?: SolvedAssembly | null,
): string | null {
  const scopeId = activeGroupId ?? null;
  const groupCabs = cabinets.filter((c) => (c.groupId ?? null) === scopeId);
  if (groupCabs.length <= 1) return null;
  const groupSet = new Set(groupCabs.map((c) => c.id));
  if (!groupSet.has(activeCabId)) return null;

  // Prefer real solved grid positions when available inside this group
  if (solvedAssembly && solvedAssembly.units.length > 0) {
    const cur = solvedAssembly.units.find((u) => u.cabinetId === activeCabId);
    if (cur) {
      const cx = cur.x + cur.width / 2;
      const cy = cur.y + cur.height / 2;
      const candidates = solvedAssembly.units
        .filter((u) => u.cabinetId !== activeCabId && groupSet.has(u.cabinetId))
        .filter((u) => {
          const ux = u.x + u.width / 2;
          const uy = u.y + u.height / 2;
          if (direction === "right") return ux > cx + 10 && Math.abs(uy - cy) <= Math.max(cur.height, u.height) * 0.75;
          if (direction === "left") return ux < cx - 10 && Math.abs(uy - cy) <= Math.max(cur.height, u.height) * 0.75;
          if (direction === "up") return uy > cy + 10 && Math.abs(ux - cx) <= Math.max(cur.width, u.width) * 0.75;
          return uy < cy - 10 && Math.abs(ux - cx) <= Math.max(cur.width, u.width) * 0.75;
        })
        .sort((a, b) => {
          const ax = a.x + a.width / 2;
          const ay = a.y + a.height / 2;
          const bx = b.x + b.width / 2;
          const by = b.y + b.height / 2;
          const da = direction === "left" || direction === "right"
            ? Math.abs(ax - cx) + Math.abs(ay - cy) * 2
            : Math.abs(ay - cy) + Math.abs(ax - cx) * 2;
          const db = direction === "left" || direction === "right"
            ? Math.abs(bx - cx) + Math.abs(by - cy) * 2
            : Math.abs(by - cy) + Math.abs(bx - cx) * 2;
          return da - db;
        });
      if (candidates.length > 0) return candidates[0].cabinetId;
      return null; // Never wrap across rows or leave group when spatial grid exists
    }
  }

  // Fallback inside the active group using layout coordinates (or row-major order)
  const hasLayout = groupCabs.some((c) => c.layout && (c.layout.x !== 0 || c.layout.y !== 0));
  if (hasLayout) {
    const cur = groupCabs.find((c) => c.id === activeCabId)!;
    const cx = (cur.layout?.x ?? 0) + cur.width / 2;
    const cy = (cur.layout?.y ?? 0) + cur.height / 2;
    const candidates = groupCabs
      .filter((c) => c.id !== activeCabId)
      .filter((c) => {
        const ux = (c.layout?.x ?? 0) + c.width / 2;
        const uy = (c.layout?.y ?? 0) + c.height / 2;
        if (direction === "right") return ux > cx + 10;
        if (direction === "left") return ux < cx - 10;
        if (direction === "up") return uy > cy + 10;
        return uy < cy - 10;
      })
      .sort((a, b) => {
        const dA = Math.hypot(((a.layout?.x ?? 0) + a.width / 2) - cx, ((a.layout?.y ?? 0) + a.height / 2) - cy);
        const dB = Math.hypot(((b.layout?.x ?? 0) + b.width / 2) - cx, ((b.layout?.y ?? 0) + b.height / 2) - cy);
        return dA - dB;
      });
    return candidates[0]?.id ?? null;
  }

  const idx = groupCabs.findIndex((c) => c.id === activeCabId);
  if (direction === "right" || direction === "down") {
    return idx < groupCabs.length - 1 ? groupCabs[idx + 1].id : null;
  }
  return idx > 0 ? groupCabs[idx - 1].id : null;
}

/* ============================================================================
 * 6. MOVE CABINET BETWEEN WALLS (With Smart Snapping & Collision Check)
 * ============================================================================ */

export function moveCabinetToWall(
  allCells: CabinetGridCell[],
  cabinetId: string,
  targetWall: AssemblyWallId,
  targetRow?: number,
  targetCol?: number,
): { cells: CabinetGridCell[]; placedRow: number; placedCol: number; collision?: string } {
  const existing = allCells.find((c) => c.cabinetId === cabinetId);
  const rowSpan = clampSpan(existing?.rowSpan ?? 1);
  const colSpan = clampSpan(existing?.colSpan ?? 1);

  const destCells = allCells
    .filter((c) => c.cabinetId !== cabinetId && (c.wall ?? "back") === targetWall)
    .map((c) => ({
      cabinetId: c.cabinetId,
      row: Math.max(0, Math.floor(c.row)),
      col: Math.max(0, Math.floor(c.col)),
      rowSpan: clampSpan(c.rowSpan),
      colSpan: clampSpan(c.colSpan),
      wall: targetWall,
    }));

  const wantRow = typeof targetRow === "number" && Number.isFinite(targetRow) ? Math.max(0, Math.floor(targetRow)) : Math.max(0, existing?.row ?? 0);
  const wantCol = typeof targetCol === "number" && Number.isFinite(targetCol)
    ? Math.max(0, Math.floor(targetCol))
    : destCells.length > 0
      ? Math.max(...destCells.filter((c) => c.row === wantRow).map((c) => c.col + c.colSpan), 0)
      : 0;

  let collision: string | undefined;
  let placedRow = wantRow;
  let placedCol = wantCol;

  if (!canPlaceAssemblyCell(destCells, cabinetId, wantRow, wantCol, rowSpan, colSpan)) {
    collision = `Slot (R${wantRow + 1}, C${wantCol + 1}) on ${targetWall} wall is occupied.`;
    // Smart-snap to next free column on that row
    const maxCol = destCells.length > 0 ? Math.max(...destCells.map((c) => c.col + c.colSpan)) : 0;
    for (let c = 0; c <= maxCol + 1; c++) {
      if (canPlaceAssemblyCell(destCells, cabinetId, wantRow, c, rowSpan, colSpan)) {
        placedCol = c;
        break;
      }
    }
  }

  const movedCell: CabinetGridCell = {
    cabinetId,
    row: placedRow,
    col: placedCol,
    rowSpan,
    colSpan,
    wall: targetWall,
  };
  const nextCells = allCells.map((c) => (c.cabinetId === cabinetId ? movedCell : c));
  if (!existing) nextCells.push(movedCell);
  return { cells: nextCells, placedRow, placedCol, collision };
}

/* ============================================================================
 * 7. MULTI-ASSEMBLY GROUP ASSIGNMENT HELPERS
 * ============================================================================ */

export function computeGroupAssignmentMap(runs: CabinetRun[]): Map<string, { runId: string; runName: string }> {
  const map = new Map<string, { runId: string; runName: string }>();
  for (const r of runs) {
    for (const gid of r.assignedGroupIds ?? []) {
      if (!map.has(gid)) map.set(gid, { runId: r.id, runName: r.name });
    }
  }
  return map;
}

export function getAvailableGroupsForRun(
  groups: CabinetGroup[],
  runs: CabinetRun[],
  activeRunId: string | null,
  showUsedGroups: boolean,
): Array<{ group: CabinetGroup; usedBy?: { runId: string; runName: string }; inActiveRun: boolean }> {
  const assigned = computeGroupAssignmentMap(runs);
  const activeRun = runs.find((r) => r.id === activeRunId);
  const activeSet = new Set(activeRun?.assignedGroupIds ?? []);
  return groups
    .map((group) => {
      const owner = assigned.get(group.id);
      const inActiveRun = activeSet.has(group.id);
      const usedBy = owner && owner.runId !== activeRunId ? owner : undefined;
      return { group, usedBy, inActiveRun };
    })
    .filter((entry) => showUsedGroups || !entry.usedBy || entry.inActiveRun);
}

/* ============================================================================
 * 8. STUDIO PRESENTATION ELEMENT PARAMETRIC BOUNDS SOLVER
 * ============================================================================ */

export interface SolvedStudioElement {
  element: StudioPresentationElement;
  wall: AssemblyWallId;
  /** Wall-local origin & dimensions (mm) matching Three.js cabinet group coords (carcass front = u.z). */
  localX: number;
  localY: number;
  localZ: number;
  width: number;
  height: number;
  depth: number;
  /** Auto-calculated parametric dimensions prior to user overrides (mm). */
  autoWidth: number;
  autoHeight: number;
  autoDepth: number;
  /** True when user has manually locked custom W/H/D overrides. */
  isCustomDimensions: boolean;
  thickness: number;
  isDoor: boolean;
  /** Resolved unified presentation style for Studio doors. */
  doorStyle: StudioPresentationElement["doorStyle"];
  /** Resolved fit mode for Studio doors (overlay / inset). */
  fitMode: NonNullable<StudioPresentationElement["fitMode"]>;
  /** Resolved perimeter / reveal gap in mm. */
  doorGapMm: number;
  /** Resolved door panel / leaf count. */
  panelCount: number;
  /** Resolved cover depth alignment rule. */
  coverAlign: NonNullable<StudioPresentationElement["coverAlign"]>;
  /** Resolved cover width sizing mode (default "cabinet-span"). */
  coverWidthMode: NonNullable<StudioPresentationElement["coverWidthMode"]>;
  /** Resolved front reveal setback (mm) and independent overhangs (mm). */
  revealMm: number;
  overhangMm: number;
  leftOverhangMm: number;
  rightOverhangMm: number;
  frontOverhangMm: number;
  backOverhangMm: number;
  /** Parent cabinet IDs / instance keys attached to this Studio element. */
  attachedParentIds: string[];
  attachedParentInstanceKeys: string[];
  /** Per-leaf parent mapping so spanning Studio doors split onto their parent cabinets in Assembly Explode. */
  leafParentInstanceKeys: string[];
  /** Unselected cabinets located horizontally between non-adjacent selected targets. */
  unselectedIntermediateIds: string[];
  unselectedIntermediateTags: string[];
  /** Overhang vs end-clearance collision metadata. */
  clearanceCollision: {
    hasCollision: boolean;
    leftExceedMm: number;
    rightExceedMm: number;
    allowed: boolean;
  };
  /** Reference Z planes (mm) in wall-local coords for diagnostics & reports. */
  carcassFrontZ: number;
  rearFlushZ: number;
  doorFrontZ: number;
  /** Cabinet IDs and instance keys whose original doors should be visually hidden/replaced while this Studio door is active. */
  replacedCabinetIds: string[];
  replacedInstanceKeys: string[];
  /** Concise live fit readout string for UI & reports. */
  fitReadout: string;
}

export function solveStudioElements(
  run: CabinetRun,
  multi: SolvedMultiWallAssembly,
  S?: Settings,
): SolvedStudioElement[] {
  const list = run.studioElements ?? [];
  if (list.length === 0) return [];
  const out: SolvedStudioElement[] = [];

  const defaultGap = Number.isFinite(S?.doorGap) ? Math.max(0, S!.doorGap) : 2;
  const isDoorKind = (kind: StudioPresentationElement["kind"]) =>
    kind === "hinged-door" || kind === "sliding-door" || kind === "black-frame-glass";

  // Helper to compute exact rear, carcass-front, and outer door-front Z planes in wall-local coords.
  // solveAssembly stores u.z as REAR offset from wall datum; normalizing against wall maxCarcassD
  // keeps deepest carcass front at Z = 0 and rear at Z = -maxCarcassD for BOTH Flush Back and Flush Front.
  const unitZPlanes = (u: SolvedAssemblyUnit, wallMaxCarcassD: number) => {
    const carcassD = u.geometry.carcassDepth > 0 ? u.geometry.carcassDepth : u.depth;
    const appliedBack = S
      ? appliedBackThickness(u.cabinet, S)
      : u.geometry.backMode === "applied" || u.geometry.backMode === "outside"
        ? u.geometry.backThk
        : 0;
    const hasFrontPanel = u.geometry.doors.length > 0 || u.geometry.drawers.length > 0;
    const appliedFront = hasFrontPanel
      ? S
        ? appliedFrontThickness(u.cabinet, S)
        : u.geometry.frontThk
      : 0;
    const carcassFrontZ = u.z - wallMaxCarcassD + carcassD;
    const rearZ = u.z - wallMaxCarcassD - appliedBack;
    const existingDoorFrontZ = hasFrontPanel ? carcassFrontZ + defaultGap + appliedFront : carcassFrontZ;
    return { carcassD, appliedBack, appliedFront, hasFrontPanel, carcassFrontZ, rearZ, existingDoorFrontZ };
  };

  const wallMaxCarcassD = (wa: SolvedAssembly) =>
    Math.max(0, ...wa.units.map((u) => (u.geometry.carcassDepth > 0 ? u.geometry.carcassDepth : u.depth)));

  // Pre-pass: compute front plane of visible Studio doors per wall+unit so covers auto-flush to Studio doors too.
  const studioDoorFrontByInstance = new Map<string, number>();
  for (const el of list) {
    if (el.visible === false || !isDoorKind(el.kind)) continue;
    const wall: AssemblyWallId = el.wall ?? "back";
    const wa = multi.walls[wall];
    const matched = el.targetCabinetIds.length > 0
      ? wa.units.filter((u) => el.targetCabinetIds.includes(u.cabinetId) || el.targetCabinetIds.includes(u.instanceKey))
      : wa.units;
    if (matched.length === 0) continue;
    const thk = Math.max(6, Math.min(60, el.thicknessMm ?? 18));
    const fitMode = el.fitMode ?? "overlay";
    const gap = Number.isFinite(el.doorGapMm) ? Math.max(0, el.doorGapMm!) : defaultGap;
    const offsetZ = el.offsetZMm ?? 0;
    const maxD = wallMaxCarcassD(wa);
    const carcassFrontZ = Math.max(...matched.map((u) => unitZPlanes(u, maxD).carcassFrontZ));
    const slidingExtra = el.kind === "sliding-door" ? thk + 8 : 0;
    const frontZ = fitMode === "inset" ? carcassFrontZ - 2 + offsetZ : carcassFrontZ + gap + thk + slidingExtra + offsetZ;
    for (const u of matched) {
      const prev = studioDoorFrontByInstance.get(u.instanceKey) ?? -Infinity;
      if (frontZ > prev) studioDoorFrontByInstance.set(u.instanceKey, frontZ);
    }
  }

  for (const el of list) {
    if (el.visible === false) continue;
    const wall: AssemblyWallId = el.wall ?? "back";
    const wa = multi.walls[wall];
    const matched = el.targetCabinetIds.length > 0
      ? wa.units.filter((u) => el.targetCabinetIds.includes(u.cabinetId) || el.targetCabinetIds.includes(u.instanceKey))
      : wa.units;
    if (matched.length === 0) continue;

    const minX = Math.min(...matched.map((u) => u.x));
    const maxX = Math.max(...matched.map((u) => u.x + u.width));
    const minY = Math.min(...matched.map((u) => u.y));
    const maxY = Math.max(...matched.map((u) => u.y + u.height));
    const maxD = wallMaxCarcassD(wa);
    const planes = matched.map((u) => unitZPlanes(u, maxD));
    const carcassFrontZ = Math.max(...planes.map((p) => p.carcassFrontZ));
    const rearFlushZ = Math.min(...planes.map((p) => p.rearZ));
    const existingDoorFrontZ = Math.max(...planes.map((p) => p.existingDoorFrontZ));
    const maxStudioDoorFrontZ = Math.max(
      -Infinity,
      ...matched.map((u) => studioDoorFrontByInstance.get(u.instanceKey) ?? -Infinity),
    );
    const outerDoorFrontZ = Number.isFinite(maxStudioDoorFrontZ)
      ? Math.max(existingDoorFrontZ, maxStudioDoorFrontZ)
      : existingDoorFrontZ;

    // Detect unselected intermediate cabinets horizontally inside the selected outer span (TC-31)
    const matchedKeySet = new Set(matched.map((u) => u.instanceKey));
    const intermediateUnits = wa.units.filter(
      (u) => !matchedKeySet.has(u.instanceKey) && u.x + u.width > minX + 0.1 && u.x < maxX - 0.1,
    );
    const unselectedIntermediateIds = [...new Set(intermediateUnits.map((u) => u.cabinetId))];
    const unselectedIntermediateTags = intermediateUnits.map((u) => u.tag);

    const attachedParentIds = [...new Set(matched.map((u) => u.cabinetId))];
    const attachedParentInstanceKeys = [...new Set(matched.map((u) => u.instanceKey))];

    const spanW = Math.max(20, maxX - minX);
    const spanH = Math.max(20, maxY - minY);
    const thk = Math.max(4, Math.min(60, el.thicknessMm ?? 18));
    const isDoor = isDoorKind(el.kind);
    const fitMode: NonNullable<StudioPresentationElement["fitMode"]> = el.fitMode ?? "overlay";
    const doorGapMm = Number.isFinite(el.doorGapMm) ? Math.max(0, el.doorGapMm!) : defaultGap;
    const panelCount = Math.max(1, el.doorCount ?? Math.max(1, Math.round(spanW / 500)));
    const doorStyle = el.doorStyle ?? (el.kind === "black-frame-glass" ? "black-frame-glass" : "finger-pull-mdf");
    const coverAlign: NonNullable<StudioPresentationElement["coverAlign"]> = el.coverAlign ?? "flush-back-to-door";
    const coverWidthMode: NonNullable<StudioPresentationElement["coverWidthMode"]> =
      el.coverWidthMode ?? (el.customDimensions && el.widthOverrideMm !== undefined ? "custom" : "cabinet-span");
    const revealMm = Number.isFinite(el.revealMm) ? Math.max(0, el.revealMm!) : 0;
    const frontOverhangMm = Number.isFinite(el.frontOverhangMm)
      ? Math.max(0, el.frontOverhangMm!)
      : Number.isFinite(el.overhangMm)
        ? Math.max(0, el.overhangMm!)
        : 0;
    const backOverhangMm = Number.isFinite(el.backOverhangMm) ? Math.max(0, el.backOverhangMm!) : 0;
    const leftOverhangMm = Number.isFinite(el.leftOverhangMm) ? Math.max(0, el.leftOverhangMm!) : 0;
    const rightOverhangMm = Number.isFinite(el.rightOverhangMm) ? Math.max(0, el.rightOverhangMm!) : 0;
    const overhangMm = frontOverhangMm;
    const offsetX = el.offsetXMm ?? 0;
    const offsetY = el.offsetYMm ?? 0;
    const offsetZ = el.offsetZMm ?? 0;
    const hasCustomDims = Boolean(
      el.customDimensions ||
      coverWidthMode === "custom" ||
      el.widthOverrideMm !== undefined ||
      el.heightOverrideMm !== undefined ||
      el.depthOverrideMm !== undefined,
    );

    // Resolve overhang-vs-end-clearance collision against wall end clearances
    const leftClearance = wa.leftEndClearanceMm ?? 0;
    const rightClearance = wa.rightEndClearanceMm ?? 0;
    const isHorizontalCover = el.kind === "top-cover" || el.kind === "bottom-cover" || el.kind === "back-cover";
    const leftExceedMm =
      isHorizontalCover && coverWidthMode === "cabinet-span" && (leftClearance > 0 || (run.leftEndClearanceMm ?? 0) > 0)
        ? Math.max(0, leftOverhangMm - leftClearance)
        : 0;
    const rightExceedMm =
      isHorizontalCover && coverWidthMode === "cabinet-span" && (rightClearance > 0 || (run.rightEndClearanceMm ?? 0) > 0)
        ? Math.max(0, rightOverhangMm - rightClearance)
        : 0;
    const clearanceCollision = {
      hasCollision: leftExceedMm > 0.1 || rightExceedMm > 0.1,
      leftExceedMm: round1(leftExceedMm),
      rightExceedMm: round1(rightExceedMm),
      allowed: Boolean(el.allowExceedOpening),
    };

    // Map each door leaf center X to the actual parent cabinet covering it (for split Assembly Explode)
    const leafParentInstanceKeys: string[] = [];
    if (isDoor) {
      const sortedMatched = [...matched].sort((a, b) => a.x - b.x);
      const lw = spanW / panelCount;
      for (let i = 0; i < panelCount; i++) {
        const cx = minX + lw * i + lw / 2;
        const hit =
          sortedMatched.find((u) => cx >= u.x && cx <= u.x + u.width) ??
          sortedMatched.reduce((best, cand) => {
            const bestDist = Math.abs(best.x + best.width / 2 - cx);
            const candDist = Math.abs(cand.x + cand.width / 2 - cx);
            return candDist < bestDist ? cand : best;
          }, sortedMatched[0]);
        leafParentInstanceKeys.push(hit.instanceKey);
      }
    }

    // Resolve cover panel Z origin and depth according to coverAlign rule + independent F/B overhangs
    const resolveCoverDepth = () => {
      const targetFrontZ =
        coverAlign === "flush-back-to-carcass" || coverAlign === "flush-back"
          ? carcassFrontZ + frontOverhangMm - revealMm
          : outerDoorFrontZ + frontOverhangMm - revealMm;
      const targetRearZ = rearFlushZ - backOverhangMm;
      const autoDepth = Math.max(4, targetFrontZ - targetRearZ);
      const depth =
        el.depthOverrideMm !== undefined && Number.isFinite(el.depthOverrideMm)
          ? Math.max(4, el.depthOverrideMm)
          : autoDepth;
      if (coverAlign === "flush-front") {
        return { localZ: targetFrontZ - depth + offsetZ, depth, autoDepth, frontZ: targetFrontZ + offsetZ };
      }
      // flush-back, flush-back-to-door (default), flush-back-to-carcass: anchor rear to targetRearZ
      return { localZ: targetRearZ + offsetZ, depth, autoDepth, frontZ: targetRearZ + depth + offsetZ };
    };

    const resolveSpanWidth = () => {
      if (coverWidthMode === "installation-opening") {
        const openW = Math.max(20, wa.installationOpeningMm || wa.occupiedSpanMm || spanW);
        const autoW = openW + leftOverhangMm + rightOverhangMm;
        const effW = el.widthOverrideMm !== undefined && coverWidthMode !== "installation-opening" ? el.widthOverrideMm : autoW;
        const baseLeft = -leftClearance - leftOverhangMm + offsetX;
        return { autoW, effW, localX: el.alignEdge === "right" ? wa.occupiedSpanMm + rightClearance + rightOverhangMm - effW + offsetX : baseLeft };
      }
      const autoW = Math.max(20, spanW + leftOverhangMm + rightOverhangMm);
      const effW =
        (coverWidthMode === "custom" || el.widthOverrideMm !== undefined) && el.widthOverrideMm !== undefined
          ? Math.max(20, el.widthOverrideMm)
          : autoW;
      const lx =
        el.alignEdge === "right"
          ? maxX + rightOverhangMm - effW + offsetX
          : minX - leftOverhangMm + offsetX;
      return { autoW, effW, localX: lx };
    };

    const replaceDoors = isDoor && el.replaceExistingDoors !== false;
    const replacedCabinetIds = replaceDoors ? [...new Set(matched.map((u) => u.cabinetId))] : [];
    const replacedInstanceKeys = replaceDoors ? [...new Set(matched.map((u) => u.instanceKey))] : [];

    const alignLabel =
      coverAlign === "flush-back-to-door"
        ? "Back→Door Front"
        : coverAlign === "flush-back-to-carcass"
          ? "Back→Carcass Front"
          : coverAlign === "flush-front"
            ? "Flush Front"
            : "Flush Back";
    const lockTag = hasCustomDims ? " · Custom" : "";
    const commonMeta = {
      attachedParentIds,
      attachedParentInstanceKeys,
      leafParentInstanceKeys,
      unselectedIntermediateIds,
      unselectedIntermediateTags,
      clearanceCollision,
      coverWidthMode,
      leftOverhangMm,
      rightOverhangMm,
      frontOverhangMm,
      backOverhangMm,
    };

    switch (el.kind) {
      case "side-cover-l": {
        const cv = resolveCoverDepth();
        const effW = el.widthOverrideMm !== undefined ? Math.max(4, el.widthOverrideMm) : thk;
        const effH = el.heightOverrideMm !== undefined ? Math.max(20, el.heightOverrideMm) : spanH;
        const ly = el.alignEdge === "top" ? maxY - effH + offsetY : minY + offsetY;
        out.push({
          element: el, wall, ...commonMeta,
          localX: minX - effW + offsetX, localY: ly, localZ: cv.localZ,
          width: effW, height: effH, depth: cv.depth,
          autoWidth: thk, autoHeight: spanH, autoDepth: cv.autoDepth,
          isCustomDimensions: hasCustomDims, thickness: effW, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: cv.frontZ,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(cv.depth)}×${round1(effH)}×${round1(effW)}mm · ${alignLabel}${revealMm ? ` · -${revealMm}mm rev` : ""}${frontOverhangMm ? ` · +${frontOverhangMm}mm ovh` : ""}${lockTag}`,
        });
        break;
      }
      case "side-cover-r":
      case "end-panel": {
        const cv = resolveCoverDepth();
        const effW = el.widthOverrideMm !== undefined ? Math.max(4, el.widthOverrideMm) : thk;
        const effH = el.heightOverrideMm !== undefined ? Math.max(20, el.heightOverrideMm) : spanH;
        const ly = el.alignEdge === "top" ? maxY - effH + offsetY : minY + offsetY;
        out.push({
          element: el, wall, ...commonMeta,
          localX: maxX + offsetX, localY: ly, localZ: cv.localZ,
          width: effW, height: effH, depth: cv.depth,
          autoWidth: thk, autoHeight: spanH, autoDepth: cv.autoDepth,
          isCustomDimensions: hasCustomDims, thickness: effW, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: cv.frontZ,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(cv.depth)}×${round1(effH)}×${round1(effW)}mm · ${alignLabel}${revealMm ? ` · -${revealMm}mm rev` : ""}${frontOverhangMm ? ` · +${frontOverhangMm}mm ovh` : ""}${lockTag}`,
        });
        break;
      }
      case "top-cover": {
        const cv = resolveCoverDepth();
        const sp = resolveSpanWidth();
        const effH = el.heightOverrideMm !== undefined ? Math.max(4, el.heightOverrideMm) : thk;
        const modeLabel =
          coverWidthMode === "installation-opening"
            ? "Opening"
            : coverWidthMode === "custom"
              ? "Custom"
              : "Cab Span";
        const interTag = unselectedIntermediateTags.length > 0 ? ` · Spans ${unselectedIntermediateTags.join(",")}` : "";
        out.push({
          element: el, wall, ...commonMeta,
          localX: sp.localX, localY: maxY + offsetY, localZ: cv.localZ,
          width: sp.effW, height: effH, depth: cv.depth,
          autoWidth: sp.autoW, autoHeight: thk, autoDepth: cv.autoDepth,
          isCustomDimensions: hasCustomDims, thickness: effH, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: cv.frontZ,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(sp.effW)}×${round1(cv.depth)}×${round1(effH)}mm · ${modeLabel} · ${alignLabel}${leftOverhangMm || rightOverhangMm ? ` · L${leftOverhangMm}/R${rightOverhangMm}` : ""}${frontOverhangMm || backOverhangMm ? ` · F${frontOverhangMm}/B${backOverhangMm}` : ""}${interTag}${lockTag}`,
        });
        break;
      }
      case "bottom-cover": {
        const cv = resolveCoverDepth();
        const sp = resolveSpanWidth();
        const effH = el.heightOverrideMm !== undefined ? Math.max(4, el.heightOverrideMm) : thk;
        out.push({
          element: el, wall, ...commonMeta,
          localX: sp.localX, localY: Math.max(0, minY - effH) + offsetY, localZ: cv.localZ,
          width: sp.effW, height: effH, depth: cv.depth,
          autoWidth: sp.autoW, autoHeight: thk, autoDepth: cv.autoDepth,
          isCustomDimensions: hasCustomDims, thickness: effH, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: cv.frontZ,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(sp.effW)}×${round1(cv.depth)}×${round1(effH)}mm · ${alignLabel}${leftOverhangMm || rightOverhangMm ? ` · L${leftOverhangMm}/R${rightOverhangMm}` : ""}${lockTag}`,
        });
        break;
      }
      case "back-cover": {
        const sp = resolveSpanWidth();
        const effH = el.heightOverrideMm !== undefined ? Math.max(20, el.heightOverrideMm) : spanH;
        const effD = el.depthOverrideMm !== undefined ? Math.max(4, el.depthOverrideMm) : thk;
        const ly = el.alignEdge === "top" ? maxY - effH + offsetY : minY + offsetY;
        const lz = rearFlushZ - effD + offsetZ;
        out.push({
          element: el, wall, ...commonMeta,
          localX: sp.localX, localY: ly, localZ: lz,
          width: sp.effW, height: effH, depth: effD,
          autoWidth: sp.autoW, autoHeight: spanH, autoDepth: thk,
          isCustomDimensions: hasCustomDims, thickness: effD, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign: "flush-back", revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: lz + effD,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(sp.effW)}×${round1(effH)}×${round1(effD)}mm · Back Flush${lockTag}`,
        });
        break;
      }
      case "filler": {
        const fw = Math.max(20, el.widthOverrideMm ?? 50);
        const fh = el.heightOverrideMm !== undefined ? Math.max(20, el.heightOverrideMm) : spanH;
        const side = el.fillerSide ?? (el.alignEdge === "left" ? "left" : "right");
        const targetFrontZ =
          coverAlign === "flush-back-to-carcass" || coverAlign === "flush-back"
            ? carcassFrontZ + frontOverhangMm - revealMm
            : outerDoorFrontZ + frontOverhangMm - revealMm;
        const fDepth = Math.max(4, el.depthOverrideMm ?? thk);
        const fx = side === "left" ? minX - fw + offsetX : maxX + offsetX;
        const fy = el.alignEdge === "top" ? maxY - fh + offsetY : minY + offsetY;
        const fz = coverAlign === "flush-back" ? rearFlushZ + offsetZ : targetFrontZ - fDepth + offsetZ;
        out.push({
          element: el, wall, ...commonMeta,
          localX: fx, localY: fy, localZ: fz,
          width: fw, height: fh, depth: fDepth,
          autoWidth: 50, autoHeight: spanH, autoDepth: thk,
          isCustomDimensions: hasCustomDims, thickness: thk, isDoor: false,
          doorStyle, fitMode, doorGapMm, panelCount: 1, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: fz + fDepth,
          replacedCabinetIds: [], replacedInstanceKeys: [],
          fitReadout: `${round1(fw)}×${round1(fh)}×${round1(fDepth)}mm · ${side === "left" ? "Left" : "Right"} · ${alignLabel}${lockTag}`,
        });
        break;
      }
      default: {
        const autoW = fitMode === "inset" ? Math.max(20, spanW - doorGapMm * 2) : spanW;
        const autoH = fitMode === "inset" ? Math.max(20, spanH - doorGapMm * 2) : spanH;
        const dw = el.widthOverrideMm !== undefined ? Math.max(20, el.widthOverrideMm) : autoW;
        const dh = el.heightOverrideMm !== undefined ? Math.max(20, el.heightOverrideMm) : autoH;
        const dd = el.depthOverrideMm !== undefined ? Math.max(4, el.depthOverrideMm) : thk;
        const dx = fitMode === "inset" ? minX + doorGapMm + offsetX : minX + offsetX;
        const dy = fitMode === "inset" ? minY + doorGapMm + offsetY : minY + offsetY;
        const dz =
          fitMode === "inset"
            ? carcassFrontZ - dd - 2 + offsetZ
            : carcassFrontZ + doorGapMm + offsetZ;
        const styleText =
          doorStyle === "black-frame-glass"
            ? "Black Glass"
            : doorStyle === "engraved-mdf"
              ? "Engraved MDF"
              : doorStyle === "finger-pull-mdf"
                ? "Finger Pull"
                : "Standard MDF";
        out.push({
          element: el, wall, ...commonMeta,
          localX: dx, localY: dy, localZ: dz,
          width: dw, height: dh, depth: dd,
          autoWidth: autoW, autoHeight: autoH, autoDepth: thk,
          isCustomDimensions: hasCustomDims, thickness: dd, isDoor,
          doorStyle, fitMode, doorGapMm, panelCount, coverAlign, revealMm, overhangMm,
          carcassFrontZ, rearFlushZ, doorFrontZ: dz + dd,
          replacedCabinetIds, replacedInstanceKeys,
          fitReadout: `${round1(dw)}×${round1(dh)}×${round1(dd)}mm · ${panelCount} panel${panelCount === 1 ? "" : "s"} · ${fitMode} · ${doorGapMm}mm gap · ${styleText}${lockTag}`,
        });
        break;
      }
    }
  }
  return out;
}

/**
 * Pure coordinate transformer: maps a wall-local point (mm) into world/room coordinates (mm)
 * matching Three.js `setStudioElements` and `buildPositionedMultiWallCabinets`.
 */
export function wallLocalToRoomPointMm(
  wall: AssemblyWallId,
  localX: number,
  localY: number,
  localZ: number,
  roomBounds: { backStartX: number; leftStartZ: number; leftLen?: number; rightWallX: number; rightStartZ: number },
): { x: number; y: number; z: number; rotYRad: number } {
  if (wall === "left") {
    return {
      x: localZ,
      y: localY,
      z: roomBounds.leftStartZ + (roomBounds.leftLen ?? 0) - localX,
      rotYRad: Math.PI / 2,
    };
  }
  if (wall === "right") {
    return {
      x: roomBounds.rightWallX - localZ,
      y: localY,
      z: roomBounds.rightStartZ + localX,
      rotYRad: -Math.PI / 2,
    };
  }
  return {
    x: roomBounds.backStartX + localX,
    y: localY,
    z: localZ,
    rotYRad: 0,
  };
}

