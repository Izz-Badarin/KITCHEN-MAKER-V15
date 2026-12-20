/**
 * Unified non-overlapping cabinet spatial solver.
 *
 * Enforces physical cabinet separation across 2D Front Elevation, Floor Plan,
 * Room Planner, and 3D layouts:
 * - Touching flush at 0 mm gap is ALLOWED and magnetically snapped (L/R/top/bottom).
 * - Overlapping/merging into another cabinet in the same plane/height band is NEVER allowed.
 * - Dragging into a neighbor pushes adjacent cabinets aside cleanly (chained cascade).
 * - If pushing hits a hard boundary (floor y=0 or room walls), the mover stops flush (hard block).
 */

export interface Box2D {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Depth/Z plane for 2D front elevation (same plane if |zA - zB| < 50 mm). */
  z?: number;
  /** Immovable obstacle (e.g. fixed wall/panel). */
  fixed?: boolean;
}

export interface ElevationMoveResult {
  x: number;
  y: number;
  /** Updated coordinates for any neighbors pushed aside. */
  pushed: Record<string, { x: number; y: number }>;
  /** True if the move hit a hard boundary or immovable box and had to clamp flush. */
  blocked: boolean;
}

export interface PlanBox {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  /** Vertical elevation band in mm so wall units can hang above base units cleanly. */
  yMin: number;
  yMax: number;
  fixed?: boolean;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlanMoveResult {
  x: number;
  z: number;
  pushed: Record<string, { x: number; z: number }>;
  blocked: boolean;
}

const EPS = 0.5;
const SAME_Z_BAND = 50;

export function rangesOverlap(a0: number, a1: number, b0: number, b1: number, eps = EPS): boolean {
  return Math.min(a1, b1) - Math.max(a0, b0) > eps;
}

export function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  eps = EPS,
): boolean {
  return rangesOverlap(a.x, a.x + a.w, b.x, b.x + b.w, eps) && rangesOverlap(a.y, a.y + a.h, b.y, b.y + b.h, eps);
}

function sameZPlane(a: Box2D, b: Box2D): boolean {
  const za = typeof a.z === "number" && Number.isFinite(a.z) ? a.z : 0;
  const zb = typeof b.z === "number" && Number.isFinite(b.z) ? b.z : 0;
  return Math.abs(za - zb) < SAME_Z_BAND;
}

function hasAnyElevationOverlap(items: Box2D[], eps = EPS): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (sameZPlane(items[i], items[j]) && boxesOverlap(items[i], items[j], eps)) return true;
    }
  }
  return false;
}

function hasAnyPlanOverlap(items: PlanBox[], eps = EPS): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (!rangesOverlap(a.yMin, a.yMax, b.yMin, b.yMax, eps)) continue;
      if (rangesOverlap(a.x, a.x + a.w, b.x, b.x + b.w, eps) && rangesOverlap(a.z, a.z + a.d, b.z, b.z + b.d, eps)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Push-axis choice: prefer the axis of motion so dragging right pushes right
 * instead of randomly popping a neighbor vertically.
 */
function pickPushDirection(
  ox: number,
  oy: number,
  nx: number,
  ny: number,
  moverW: number,
  moverH: number,
  nb: { x: number; y: number; w: number; h: number },
): { axis: "x" | "y"; dir: 1 | -1 } {
  const dx = nx - ox;
  const dy = ny - oy;
  const penLeft = nx + moverW - nb.x; // push neighbor +X
  const penRight = nb.x + nb.w - nx; // push neighbor -X
  const penBottom = ny + moverH - nb.y; // push neighbor +Y
  const penTop = nb.y + nb.h - ny; // push neighbor -Y

  const minPenX = Math.min(penLeft, penRight);
  const minPenY = Math.min(penBottom, penTop);

  if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 0.5) {
    return { axis: "x", dir: dx >= 0 ? 1 : -1 };
  }
  if (Math.abs(dy) > Math.abs(dx) * 1.15 && Math.abs(dy) > 0.5) {
    return { axis: "y", dir: dy >= 0 ? 1 : -1 };
  }
  if (minPenX <= minPenY) {
    return { axis: "x", dir: penLeft <= penRight ? 1 : -1 };
  }
  return { axis: "y", dir: penBottom <= penTop ? 1 : -1 };
}

/**
 * Clamp a moving box flush against the nearest blocking edge of `nb` along the
 * chosen axis so the mover stops touching at 0 mm gap instead of overlapping.
 */
function hardBlockAlongAxis(
  mover: { x: number; y: number; w: number; h: number },
  nb: { x: number; y: number; w: number; h: number },
  axis: "x" | "y",
  dir: 1 | -1,
  minY: number,
): boolean {
  if (axis === "x") {
    mover.x = dir > 0 ? nb.x - mover.w : nb.x + nb.w;
    return true;
  }
  const cand = dir > 0 ? nb.y - mover.h : nb.y + nb.h;
  if (cand < minY) return false;
  mover.y = cand;
  return true;
}

/**
 * Resolve a move in the 2D Front Elevation plane (X, Y) with push-aside cascading
 * and hard-block fallback at floor (y = 0) or fixed obstacles.
 */
export function resolveElevationMove(
  moverInit: Box2D,
  desiredX: number,
  desiredY: number,
  others: Box2D[],
  opts: { minY?: number; allowPush?: boolean; maxIterations?: number } = {},
): ElevationMoveResult {
  const minY = opts.minY ?? 0;
  const allowPush = opts.allowPush ?? false;
  const maxIter = opts.maxIterations ?? 16;

  const targetX = Number.isFinite(desiredX) ? desiredX : moverInit.x;
  const targetY = Number.isFinite(desiredY) ? Math.max(minY, desiredY) : Math.max(minY, moverInit.y);

  const items: Box2D[] = [
    { ...moverInit, x: targetX, y: targetY },
    ...others.filter((o) => o.id !== moverInit.id).map((o) => ({ ...o })),
  ];
  const origById = new Map<string, { x: number; y: number }>(
    others.filter((o) => o.id !== moverInit.id).map((o) => [o.id, { x: o.x, y: o.y }]),
  );

  let blocked = false;
  const mover = items[0];

  if (allowPush) {
    // Cascade push neighbors outward from the mover first
    for (let iter = 0; iter < maxIter; iter++) {
      let anyPushed = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (!sameZPlane(a, b) || !boxesOverlap(a, b)) continue;

          // Decide who stays and who moves: mover (index 0) drives the push;
          // otherwise fixed items never move.
          const pushTarget = b.fixed ? (a.fixed ? null : a) : b;
          const pusher = pushTarget === b ? a : b;
          if (!pushTarget) {
            blocked = true;
            continue;
          }
          if (pusher.fixed) {
            blocked = true;
          }

          if (pusher.id === mover.id) {
            const { axis, dir } = pickPushDirection(moverInit.x, moverInit.y, mover.x, mover.y, mover.w, mover.h, pushTarget);
            if (axis === "x") {
              pushTarget.x = dir > 0 ? pusher.x + pusher.w : pusher.x - pushTarget.w;
            } else {
              const candY = dir > 0 ? pusher.y + pusher.h : pusher.y - pushTarget.h;
              if (candY < minY) {
                // Hit floor: cannot push neighbor below y=0 -> block mover above it
                pushTarget.y = minY;
                mover.y = pushTarget.y + pushTarget.h;
                blocked = true;
              } else {
                pushTarget.y = candY;
              }
            }
          } else {
            // Secondary cascade between two neighbors: continue outward away from mover center
            const { axis, dir } = pickPushDirection(
              moverInit.x,
              moverInit.y,
              mover.x,
              mover.y,
              pusher.w,
              pusher.h,
              pushTarget,
            );
            if (axis === "x") {
              pushTarget.x = dir > 0 ? pusher.x + pusher.w : pusher.x - pushTarget.w;
            } else {
              const candY = dir > 0 ? pusher.y + pusher.h : pusher.y - pushTarget.h;
              if (candY < minY) {
                blocked = true;
              } else {
                pushTarget.y = candY;
              }
            }
          }
          anyPushed = true;
        }
      }
      if (!anyPushed) break;
    }
  }

  // If pushing was disabled OR hit a fixed/floor obstacle leaving any overlap,
  // revert pushed neighbors and hard-block mover flush against the nearest blocker.
  if (!allowPush || blocked || hasAnyElevationOverlap(items)) {
    const cleanMover: Box2D = { ...moverInit, x: targetX, y: targetY };
    const staticOthers = others.filter((o) => o.id !== moverInit.id).map((o) => ({ ...o }));
    let anyHard = false;

    for (const nb of staticOthers) {
      if (!sameZPlane(cleanMover, nb) || !boxesOverlap(cleanMover, nb)) continue;
      anyHard = true;
      const { axis, dir } = pickPushDirection(moverInit.x, moverInit.y, targetX, targetY, cleanMover.w, cleanMover.h, nb);
      const ok = hardBlockAlongAxis(cleanMover, nb, axis, dir, minY);
      if (!ok) {
        // Try alternate horizontal axis if Y hit floor
        hardBlockAlongAxis(cleanMover, nb, "x", moverInit.x <= nb.x ? 1 : -1, minY);
      }
    }

    const stillOverlapping = staticOthers.some((nb) => sameZPlane(cleanMover, nb) && boxesOverlap(cleanMover, nb));
    if (!stillOverlapping) {
      return {
        x: Math.round(cleanMover.x),
        y: Math.max(minY, Math.round(cleanMover.y)),
        pushed: {},
        blocked: anyHard || blocked,
      };
    }

    // Fully trapped: check if pushed result is overlap-free before falling back to origin
    if (!hasAnyElevationOverlap(items)) {
      const pushed: Record<string, { x: number; y: number }> = {};
      for (let i = 1; i < items.length; i++) {
        const it = items[i];
        const orig = origById.get(it.id);
        if (orig && (Math.abs(it.x - orig.x) > EPS || Math.abs(it.y - orig.y) > EPS)) {
          pushed[it.id] = { x: Math.round(it.x), y: Math.max(minY, Math.round(it.y)) };
        }
      }
      return {
        x: Math.round(mover.x),
        y: Math.max(minY, Math.round(mover.y)),
        pushed,
        blocked,
      };
    }

    return {
      x: Math.round(moverInit.x),
      y: Math.max(minY, Math.round(moverInit.y)),
      pushed: {},
      blocked: true,
    };
  }

  const pushed: Record<string, { x: number; y: number }> = {};
  for (let i = 1; i < items.length; i++) {
    const it = items[i];
    const orig = origById.get(it.id);
    if (orig && (Math.abs(it.x - orig.x) > EPS || Math.abs(it.y - orig.y) > EPS)) {
      pushed[it.id] = { x: Math.round(it.x), y: Math.max(minY, Math.round(it.y)) };
    }
  }
  return {
    x: Math.round(mover.x),
    y: Math.max(minY, Math.round(mover.y)),
    pushed,
    blocked: false,
  };
}

function clampToRoom(box: PlanBox, bounds?: RoomBounds): boolean {
  if (!bounds) return false;
  let clamped = false;
  const maxX = Math.max(bounds.minX, bounds.maxX - box.w);
  const maxZ = Math.max(bounds.minZ, bounds.maxZ - box.d);
  if (box.x < bounds.minX) {
    box.x = bounds.minX;
    clamped = true;
  } else if (box.x > maxX) {
    box.x = maxX;
    clamped = true;
  }
  if (box.z < bounds.minZ) {
    box.z = bounds.minZ;
    clamped = true;
  } else if (box.z > maxZ) {
    box.z = maxZ;
    clamped = true;
  }
  return clamped;
}

/**
 * Resolve a move in the XZ Floor Plan / Room Planner plane.
 * Respects vertical bands so upper/wall cabinets can sit cleanly above base units.
 * Pushes adjacent cabinets aside on contact and hard-blocks flush against room walls.
 */
export function resolvePlanMove(
  moverInit: PlanBox,
  desiredX: number,
  desiredZ: number,
  others: PlanBox[],
  opts: { roomBounds?: RoomBounds; allowPush?: boolean; maxIterations?: number } = {},
): PlanMoveResult {
  const bounds = opts.roomBounds;
  const allowPush = opts.allowPush ?? false;
  const maxIter = opts.maxIterations ?? 16;

  const mover: PlanBox = {
    ...moverInit,
    x: Number.isFinite(desiredX) ? desiredX : moverInit.x,
    z: Number.isFinite(desiredZ) ? desiredZ : moverInit.z,
  };
  let blocked = clampToRoom(mover, bounds);

  const items: PlanBox[] = [
    mover,
    ...others.filter((o) => o.id !== moverInit.id).map((o) => ({ ...o })),
  ];
  const origById = new Map<string, { x: number; z: number }>(
    others.filter((o) => o.id !== moverInit.id).map((o) => [o.id, { x: o.x, z: o.z }]),
  );

  if (allowPush) {
    for (let iter = 0; iter < maxIter; iter++) {
      let anyPushed = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (!rangesOverlap(a.yMin, a.yMax, b.yMin, b.yMax)) continue;
          const overlaps =
            rangesOverlap(a.x, a.x + a.w, b.x, b.x + b.w) &&
            rangesOverlap(a.z, a.z + a.d, b.z, b.z + b.d);
          if (!overlaps) continue;

          const pushTarget = b.fixed ? (a.fixed ? null : a) : b;
          const pusher = pushTarget === b ? a : b;
          if (!pushTarget) {
            blocked = true;
            continue;
          }
          if (pusher.fixed) {
            blocked = true;
          }

          const { axis, dir } = pickPushDirection(
            moverInit.x,
            moverInit.z,
            mover.x,
            mover.z,
            pusher.w,
            pusher.d,
            { x: pushTarget.x, y: pushTarget.z, w: pushTarget.w, h: pushTarget.d },
          );
          if (axis === "x") {
            pushTarget.x = dir > 0 ? pusher.x + pusher.w : pusher.x - pushTarget.w;
          } else {
            pushTarget.z = dir > 0 ? pusher.z + pusher.d : pusher.z - pushTarget.d;
          }
          if (clampToRoom(pushTarget, bounds)) {
            blocked = true;
          }
          anyPushed = true;
        }
      }
      if (!anyPushed) break;
    }
  }

  if (!allowPush || blocked || hasAnyPlanOverlap(items)) {
    // Try pushing first if it resolved cleanly without overlapping (e.g. just touched a wall cleanly)
    if (allowPush && !hasAnyPlanOverlap(items)) {
      const pushed: Record<string, { x: number; z: number }> = {};
      for (let i = 1; i < items.length; i++) {
        const it = items[i];
        const orig = origById.get(it.id);
        if (orig && (Math.abs(it.x - orig.x) > EPS || Math.abs(it.z - orig.z) > EPS)) {
          pushed[it.id] = { x: Math.round(it.x), z: Math.round(it.z) };
        }
      }
      return {
        x: Math.round(mover.x),
        z: Math.round(mover.z),
        pushed,
        blocked,
      };
    }

    // Hard-block mover flush against blocking neighbors with no neighbor moved
    const cleanMover: PlanBox = { ...moverInit, x: mover.x, z: mover.z };
    const staticOthers = others.filter((o) => o.id !== moverInit.id);
    let anyHard = blocked;

    for (const nb of staticOthers) {
      if (!rangesOverlap(cleanMover.yMin, cleanMover.yMax, nb.yMin, nb.yMax)) continue;
      if (
        !rangesOverlap(cleanMover.x, cleanMover.x + cleanMover.w, nb.x, nb.x + nb.w) ||
        !rangesOverlap(cleanMover.z, cleanMover.z + cleanMover.d, nb.z, nb.z + nb.d)
      ) {
        continue;
      }
      anyHard = true;
      const { axis, dir } = pickPushDirection(
        moverInit.x,
        moverInit.z,
        mover.x,
        mover.z,
        cleanMover.w,
        cleanMover.d,
        { x: nb.x, y: nb.z, w: nb.w, h: nb.d },
      );
      if (axis === "x") cleanMover.x = dir > 0 ? nb.x - cleanMover.w : nb.x + nb.w;
      else cleanMover.z = dir > 0 ? nb.z - cleanMover.d : nb.z + nb.d;
      clampToRoom(cleanMover, bounds);
    }

    const stillOverlaps = staticOthers.some(
      (nb) =>
        rangesOverlap(cleanMover.yMin, cleanMover.yMax, nb.yMin, nb.yMax) &&
        rangesOverlap(cleanMover.x, cleanMover.x + cleanMover.w, nb.x, nb.x + nb.w) &&
        rangesOverlap(cleanMover.z, cleanMover.z + cleanMover.d, nb.z, nb.z + nb.d),
    );
    if (!stillOverlaps) {
      return {
        x: Math.round(cleanMover.x),
        z: Math.round(cleanMover.z),
        pushed: {},
        blocked: anyHard,
      };
    }

    return {
      x: Math.round(moverInit.x),
      z: Math.round(moverInit.z),
      pushed: {},
      blocked: true,
    };
  }

  const pushed: Record<string, { x: number; z: number }> = {};
  for (let i = 1; i < items.length; i++) {
    const it = items[i];
    const orig = origById.get(it.id);
    if (orig && (Math.abs(it.x - orig.x) > EPS || Math.abs(it.z - orig.z) > EPS)) {
      pushed[it.id] = { x: Math.round(it.x), z: Math.round(it.z) };
    }
  }
  return {
    x: Math.round(mover.x),
    z: Math.round(mover.z),
    pushed,
    blocked: false,
  };
}

/**
 * Find the next clear X coordinate directly flush to the right of existing
 * same-band items so newly added cabinets never overlap existing ones.
 */
export function findFlushRunX(others: { x: number; w: number }[]): number {
  if (!others.length) return 0;
  return Math.max(...others.map((o) => o.x + o.w), 0);
}
