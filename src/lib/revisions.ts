import type { Cabinet, PanelItem, ProjectInfo, Settings } from "../types";
import { idbGet, idbRemove, idbSet, safeParse } from "./storage";
import { allParts } from "./model";

export interface ProjectRevisionMeta {
  id: string;
  label: string;
  note?: string;
  createdAt: number;
  cabinetCount: number;
  partCount: number;
  cabinetSummary: Array<{ id: string; name: string; width: number; height: number; depth: number; qty: number }>;
}

export interface ProjectRevisionSnapshot {
  meta: ProjectRevisionMeta;
  project: ProjectInfo;
  cabinets: Cabinet[];
  panels: PanelItem[];
  settings: Settings;
}

export interface RevisionDiff {
  added: Array<{ name: string; dims: string }>;
  removed: Array<{ name: string; dims: string }>;
  changed: Array<{ name: string; from: string; to: string }>;
  partDelta: number;
}

const MAX_REVISIONS = 25;
const indexKeyFor = (scope: string) => `cnc-rev-idx:${scope}`;
const itemKeyFor = (scope: string, revId: string) => `cnc-rev-item:${scope}:${revId}`;

export async function listRevisions(scope: string): Promise<ProjectRevisionMeta[]> {
  const raw = await idbGet(indexKeyFor(scope));
  const parsed = safeParse<ProjectRevisionMeta[]>(raw);
  return Array.isArray(parsed) ? parsed : [];
}

export async function saveRevision(
  scope: string,
  label: string,
  data: { project: ProjectInfo; cabinets: Cabinet[]; panels: PanelItem[]; settings: Settings },
  note?: string,
): Promise<ProjectRevisionMeta> {
  const cleanLabel = label.trim() || `Rev ${new Date().toLocaleDateString()}`;
  const revId = `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const partCount = allParts(data.cabinets, data.settings).reduce((sum, p) => sum + p.qty, 0);
  const meta: ProjectRevisionMeta = {
    id: revId,
    label: cleanLabel.slice(0, 80),
    note: note?.trim().slice(0, 240) || undefined,
    createdAt: Date.now(),
    cabinetCount: data.cabinets.length,
    partCount,
    cabinetSummary: data.cabinets.map((c) => ({
      id: c.id,
      name: c.name,
      width: c.width,
      height: c.height,
      depth: c.depth,
      qty: c.qty ?? 1,
    })),
  };
  const snapshot: ProjectRevisionSnapshot = {
    meta,
    project: data.project,
    cabinets: data.cabinets,
    panels: data.panels,
    settings: data.settings,
  };
  await idbSet(itemKeyFor(scope, revId), JSON.stringify(snapshot));
  const existing = await listRevisions(scope);
  const next = [meta, ...existing];
  const kept = next.slice(0, MAX_REVISIONS);
  const dropped = next.slice(MAX_REVISIONS);
  await idbSet(indexKeyFor(scope), JSON.stringify(kept));
  for (const d of dropped) {
    await idbRemove(itemKeyFor(scope, d.id));
  }
  return meta;
}

export async function loadRevision(scope: string, revId: string): Promise<ProjectRevisionSnapshot | null> {
  const raw = await idbGet(itemKeyFor(scope, revId));
  return safeParse<ProjectRevisionSnapshot>(raw);
}

export async function deleteRevision(scope: string, revId: string): Promise<ProjectRevisionMeta[]> {
  await idbRemove(itemKeyFor(scope, revId));
  const next = (await listRevisions(scope)).filter((r) => r.id !== revId);
  await idbSet(indexKeyFor(scope), JSON.stringify(next));
  return next;
}

export function computeRevisionDiff(
  baseline: ProjectRevisionMeta,
  currentCabinets: Cabinet[],
  currentSettings: Settings,
): RevisionDiff {
  const baseById = new Map(baseline.cabinetSummary.map((c) => [c.id, c]));
  const currById = new Map(currentCabinets.map((c) => [c.id, c]));
  const fmt = (w: number, h: number, d: number, q: number) => `${w}×${h}×${d} mm${q > 1 ? ` (×${q})` : ""}`;

  const added: RevisionDiff["added"] = [];
  const removed: RevisionDiff["removed"] = [];
  const changed: RevisionDiff["changed"] = [];

  for (const c of currentCabinets) {
    const prev = baseById.get(c.id);
    const currQty = c.qty ?? 1;
    if (!prev) {
      added.push({ name: c.name, dims: fmt(c.width, c.height, c.depth, currQty) });
    } else if (prev.width !== c.width || prev.height !== c.height || prev.depth !== c.depth || prev.qty !== currQty || prev.name !== c.name) {
      changed.push({
        name: c.name,
        from: fmt(prev.width, prev.height, prev.depth, prev.qty),
        to: fmt(c.width, c.height, c.depth, currQty),
      });
    }
  }
  for (const prev of baseline.cabinetSummary) {
    if (!currById.has(prev.id)) {
      removed.push({ name: prev.name, dims: fmt(prev.width, prev.height, prev.depth, prev.qty) });
    }
  }
  const currentPartCount = allParts(currentCabinets, currentSettings).reduce((sum, p) => sum + p.qty, 0);
  return {
    added,
    removed,
    changed,
    partDelta: currentPartCount - baseline.partCount,
  };
}
