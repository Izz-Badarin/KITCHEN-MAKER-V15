import type { Cabinet, CabinetGroup, CabinetType, Part, ProjectInfo } from "../types";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function groupCabinetTypeLabel(type: CabinetType): string {
  switch (type) {
    case "custom":
      return "Custom Cab";
    case "base":
      return "Base";
    case "wall":
      return "Wall";
    case "tall":
      return "Tall";
    case "cornerBase":
      return "Corner Base";
    case "cornerWall":
      return "Corner Wall";
    case "baseDoorFixed":
      return "Base Door";
    case "doorBase":
      return "Door Base";
    case "sinkBase":
      return "Sink Base";
    case "cooktopBase":
      return "Cooktop Base";
    case "openWall":
      return "Open Wall";
    case "fridgeHousing":
      return "Fridge Housing";
    case "L":
      return "L-Shape";
    case "C":
      return "C-Shape";
    default:
      return "Cabinet";
  }
}

export function hasGroupNamePrefix(name: string, groupName: string): boolean {
  const g = groupName.trim();
  if (!g) return false;
  return new RegExp(`^${escapeRegExp(g)}\\s*-\\s*`, "i").test(name.trim());
}

export function stripGroupPrefix(
  name: string,
  groups?: CabinetGroup[] | null,
  extraGroupName?: string,
): string {
  const trimmed = name.trim();
  const candidates: string[] = [];
  if (extraGroupName?.trim()) candidates.push(extraGroupName.trim());
  if (groups) {
    for (const g of groups) {
      if (g?.name?.trim()) candidates.push(g.name.trim());
    }
  }
  candidates.sort((a, b) => b.length - a.length);
  for (const gName of candidates) {
    const rx = new RegExp(`^${escapeRegExp(gName)}\\s*-\\s*`, "i");
    if (rx.test(trimmed)) {
      const stripped = trimmed.replace(rx, "").trim();
      return stripped || trimmed;
    }
  }
  return trimmed;
}

export function nextGroupCabinetName(
  groupName: string,
  cabType: CabinetType,
  existingInGroup: Pick<Cabinet, "id" | "name">[],
  excludeIds?: Set<string>,
): string {
  const g = groupName.trim();
  const label = groupCabinetTypeLabel(cabType);
  const rx = new RegExp(`^${escapeRegExp(g)}\\s*-\\s*${escapeRegExp(label)}\\s+(\\d+)$`, "i");
  const used = new Set<number>();
  for (const cab of existingInGroup) {
    if (excludeIds?.has(cab.id)) continue;
    const match = cab.name.trim().match(rx);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n >= 1) used.add(n);
    }
  }
  let n = 1;
  while (used.has(n)) n++;
  return `${g} - ${label} ${n}`;
}

export function assignCabinetsToGroupWithNames(
  cabinets: Cabinet[],
  targetIds: string[],
  groupId: string | null,
  groups?: CabinetGroup[] | null,
): Cabinet[] {
  const idSet = new Set(targetIds);
  if (idSet.size === 0) return cabinets;
  if (!groupId) {
    return cabinets.map((c) => {
      if (!idSet.has(c.id)) return c;
      const prevGrp = c.groupId ? groups?.find((g) => g.id === c.groupId)?.name : undefined;
      return {
        ...c,
        groupId: null,
        name: stripGroupPrefix(c.name, groups, prevGrp),
      };
    });
  }
  const targetGroup = groups?.find((g) => g.id === groupId);
  if (!targetGroup) {
    return cabinets.map((c) => (idSet.has(c.id) ? { ...c, groupId } : c));
  }
  // Track names already held by stationary cabinets in the destination group
  const occupied: Pick<Cabinet, "id" | "name">[] = cabinets
    .filter((c) => c.groupId === groupId && !idSet.has(c.id))
    .map((c) => ({ id: c.id, name: c.name }));
  return cabinets.map((c) => {
    if (!idSet.has(c.id)) return c;
    // Keep existing name if it already belongs to this same group
    if (c.groupId === groupId && hasGroupNamePrefix(c.name, targetGroup.name)) {
      occupied.push({ id: c.id, name: c.name });
      return c;
    }
    const nextName = nextGroupCabinetName(targetGroup.name, c.type, occupied);
    occupied.push({ id: c.id, name: nextName });
    return { ...c, groupId, name: nextName };
  });
}

export function renameGroupPrefixOnCabinets(
  cabinets: Cabinet[],
  groupId: string,
  oldGroupName: string,
  newGroupName: string,
): Cabinet[] {
  const oldTrim = oldGroupName.trim();
  const newTrim = newGroupName.trim();
  if (!oldTrim || !newTrim || oldTrim === newTrim) return cabinets;
  const rx = new RegExp(`^${escapeRegExp(oldTrim)}(\\s*-\\s*)`, "i");
  return cabinets.map((c) => {
    if (c.groupId !== groupId) return c;
    if (!rx.test(c.name.trim())) return c;
    return { ...c, name: c.name.trim().replace(rx, `${newTrim} - `) };
  });
}

export function renumberCabinetsInGroup(
  cabinets: Cabinet[],
  groupId: string,
  groups?: CabinetGroup[] | null,
): { cabinets: Cabinet[]; count: number } {
  const group = groups?.find((g) => g.id === groupId);
  if (!group) return { cabinets, count: 0 };
  const counters = new Map<string, number>();
  let count = 0;
  const next = cabinets.map((c) => {
    if (c.groupId !== groupId) return c;
    const label = groupCabinetTypeLabel(c.type);
    const n = (counters.get(label) ?? 0) + 1;
    counters.set(label, n);
    count++;
    const nextName = `${group.name.trim()} - ${label} ${n}`;
    return nextName === c.name ? c : { ...c, name: nextName };
  });
  return { cabinets: next, count };
}

export function getCabinetGroups(project?: ProjectInfo | null): CabinetGroup[] {
  const raw = project?.cabinetGroups;
  if (!Array.isArray(raw)) return [];
  return [...raw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function buildGroupByIdMap(groups?: CabinetGroup[] | null): Map<string, CabinetGroup> {
  const map = new Map<string, CabinetGroup>();
  if (!groups) return map;
  for (const g of groups) {
    if (g && g.id) map.set(g.id, g);
  }
  return map;
}

export function buildGroupNameByCabId(
  cabs: Cabinet[],
  groups?: CabinetGroup[] | null,
): Map<string, { groupId: string; groupName: string }> {
  const out = new Map<string, { groupId: string; groupName: string }>();
  if (!groups || groups.length === 0) return out;
  const byId = buildGroupByIdMap(groups);
  for (const cab of cabs) {
    if (!cab.groupId) continue;
    const grp = byId.get(cab.groupId);
    if (grp) {
      out.set(cab.id, { groupId: grp.id, groupName: grp.name });
    }
  }
  return out;
}

export function stampPartGroups(
  parts: Part[],
  cabs: Cabinet[],
  groups?: CabinetGroup[] | null,
): Part[] {
  if (!groups || groups.length === 0) return parts;
  const byCab = buildGroupNameByCabId(cabs, groups);
  if (byCab.size === 0) return parts;
  return parts.map((p) => {
    const info = byCab.get(p.cabId);
    if (!info) return p;
    return { ...p, groupId: info.groupId, groupName: info.groupName };
  });
}

export function isCabinetVisibleInViews(
  cab: Cabinet,
  groups?: CabinetGroup[] | null,
): boolean {
  if (!cab.groupId || !groups || groups.length === 0) return true;
  const grp = groups.find((g) => g.id === cab.groupId);
  if (!grp) return true;
  return grp.visible !== false;
}

export function filterVisibleCabinets(
  cabs: Cabinet[],
  groups?: CabinetGroup[] | null,
): Cabinet[] {
  if (!groups || groups.length === 0) return cabs;
  const hiddenIds = new Set(groups.filter((g) => g.visible === false).map((g) => g.id));
  if (hiddenIds.size === 0) return cabs;
  return cabs.filter((c) => !c.groupId || !hiddenIds.has(c.groupId));
}

export function nextGroupName(existing: CabinetGroup[]): string {
  const names = new Set(existing.map((g) => g.name.trim().toLowerCase()));
  let n = existing.length + 1;
  while (names.has(`group ${n}`)) n++;
  return `Group ${n}`;
}

export function resolveCabinetGroupName(
  cabId: string,
  cabs: Cabinet[],
  groups?: CabinetGroup[] | null,
): string {
  if (!groups || groups.length === 0) return "";
  const cab = cabs.find((c) => c.id === cabId);
  if (!cab?.groupId) return "";
  return groups.find((g) => g.id === cab.groupId)?.name ?? "";
}

export function formatPartCabLabel(part: Pick<Part, "cabName" | "groupName">): string {
  if (!part.groupName) return part.cabName;
  if (hasGroupNamePrefix(part.cabName, part.groupName)) return part.cabName;
  return `[${part.groupName}] ${part.cabName}`;
}

export type ViewGroupFilter = "all" | "__ungrouped__" | string;

export function matchesViewGroupFilter(cab: Cabinet, viewFilter: ViewGroupFilter): boolean {
  if (!viewFilter || viewFilter === "all") return true;
  if (viewFilter === "__ungrouped__") return !cab.groupId;
  return cab.groupId === viewFilter;
}

/**
 * Filter cabinets for visual layout/2D/3D/Room views without mutating saved group visibility flags
 * or affecting manufacturing exports (Cut List, BOM, Nesting, DXF, CNC).
 */
export function filterCabinetsForView(
  cabs: Cabinet[],
  groups?: CabinetGroup[] | null,
  viewFilter: ViewGroupFilter = "all",
): Cabinet[] {
  if (!viewFilter || viewFilter === "all") {
    return filterVisibleCabinets(cabs, groups);
  }
  return cabs.filter((c) => matchesViewGroupFilter(c, viewFilter));
}

export interface GridArrangeOptions {
  columns: number | "auto";
  gapXMm: number;
  gapYMm: number;
  startX?: number;
  startZ?: number;
}

function rotatedCabinetFootprint(cab: Cabinet): { w: number; d: number } {
  const rotDeg = ((cab.plan?.rotDeg ?? 0) % 360 + 360) % 360;
  const swapped = Math.round(rotDeg / 90) % 2 !== 0;
  return {
    w: Math.max(50, swapped ? cab.depth : cab.width),
    d: Math.max(50, swapped ? cab.width : cab.depth),
  };
}

export function resolveGridColumns(count: number, columns: number | "auto"): number {
  if (count <= 0) return 1;
  if (columns === "auto") return Math.max(1, Math.ceil(Math.sqrt(count)));
  return Math.max(1, Math.min(count, Math.round(columns)));
}

/**
 * Arrange only the target cabinet IDs into a non-overlapping rows-and-columns grid
 * while preserving each cabinet's rotation and leaving non-target cabinets untouched.
 */
export function applyGridArrangeToCabinets(
  allCabinets: Cabinet[],
  targetIds: Set<string>,
  options: GridArrangeOptions,
): { cabinets: Cabinet[]; rows: number; cols: number; count: number } {
  const targets = allCabinets.filter((c) => targetIds.has(c.id));
  if (targets.length === 0) {
    return { cabinets: allCabinets, rows: 0, cols: 0, count: 0 };
  }
  const cols = resolveGridColumns(targets.length, options.columns);
  const gapX = Math.max(0, Number.isFinite(options.gapXMm) ? options.gapXMm : 120);
  const gapY = Math.max(0, Number.isFinite(options.gapYMm) ? options.gapYMm : 250);
  const startX = Number.isFinite(options.startX) ? Math.round(options.startX!) : 100;
  const startZ = Number.isFinite(options.startZ) ? Math.round(options.startZ!) : 100;

  const placements = new Map<string, { x: number; z: number }>();
  const rows = Math.ceil(targets.length / cols);
  let cursorZ = startZ;

  for (let r = 0; r < rows; r++) {
    const rowItems = targets.slice(r * cols, (r + 1) * cols);
    let cursorX = startX;
    let maxRowD = 0;
    for (const cab of rowItems) {
      const fp = rotatedCabinetFootprint(cab);
      placements.set(cab.id, { x: Math.round(cursorX), z: Math.round(cursorZ) });
      cursorX += fp.w + gapX;
      if (fp.d > maxRowD) maxRowD = fp.d;
    }
    cursorZ += maxRowD + gapY;
  }

  const nextCabinets = allCabinets.map((c) => {
    const pos = placements.get(c.id);
    if (!pos) return c;
    const { rotDeg: _keepRot, ...restPlan } = c.plan ?? {};
    return {
      ...c,
      plan: {
        ...restPlan,
        x: pos.x,
        z: pos.z,
        ...(c.plan?.rotDeg ? { rotDeg: c.plan.rotDeg } : {}),
      },
      layout: {
        x: pos.x,
        y: c.layout?.y ?? 0,
      },
    };
  });

  return { cabinets: nextCabinets, rows, cols, count: targets.length };
}

