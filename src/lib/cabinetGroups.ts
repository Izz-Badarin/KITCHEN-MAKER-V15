import type { Cabinet, CabinetGroup, Part, ProjectInfo } from "../types";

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
  return part.groupName ? `[${part.groupName}] ${part.cabName}` : part.cabName;
}
