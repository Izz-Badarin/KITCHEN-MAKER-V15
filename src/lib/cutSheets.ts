import type {
  Cabinet,
  CutPartImpactWarning,
  CutSheetState,
  FrozenCutPartEntry,
  FrozenCutSheet,
  ManualSheetPlacementMap,
  PanelItem,
  Part,
  Settings,
} from "../types";
import { canonicalNestableParts, isSpareToeKickPart, type NestGroup, type PlacedPart, type Sheet, usableSheetSize } from "./nesting";

export function sheetKeyOf(groupKey: string, sheetIndex: number): string {
  return `${groupKey}#${sheetIndex}`;
}

export function emptyCutSheetState(): CutSheetState {
  return {
    frozenSheets: [],
    stagedCutKeys: [],
    impactWarnings: [],
    replacementKeys: [],
  };
}

export function normalizeCutSheetState(state?: CutSheetState | null): CutSheetState {
  if (!state) return emptyCutSheetState();
  const frozenSheets = Array.isArray(state.frozenSheets) ? state.frozenSheets : [];
  const stagedCutKeys = Array.isArray(state.stagedCutKeys)
    ? Array.from(new Set(state.stagedCutKeys))
    : frozenSheets.map((s) => s.sheetKey);
  return {
    frozenSheets,
    stagedCutKeys,
    impactWarnings: Array.isArray(state.impactWarnings) ? state.impactWarnings : [],
    replacementKeys: Array.isArray(state.replacementKeys) ? state.replacementKeys : [],
    lastRenestAt: state.lastRenestAt,
  };
}

/** Deterministic geometry + machining signature for a single part (ignoring qty). */
export function partMachiningSignature(part: Part): string {
  const bandBits = part.band
    ? (part.band.top ? 1 : 0) +
      (part.band.bottom ? 2 : 0) +
      (part.band.left ? 4 : 0) +
      (part.band.right ? 8 : 0)
    : 0;
  let s = [
    Math.round(part.w * 100) / 100,
    Math.round(part.h * 100) / 100,
    Math.round((part.thickness ?? 0) * 100) / 100,
    part.material,
    part.matId ?? "",
    part.grain ? 1 : 0,
    part.noRotate ? 1 : 0,
    bandBits,
    part.drawerSlideLengthMm ?? "",
    part.drawerSlideAxis ?? "",
    part.drawerSlideGrooveOverhangMm ?? "",
  ].join("|");
  if (part.sizeOverride) {
    s += `|ov:${Math.round(part.sizeOverride.w * 100)}x${Math.round(part.sizeOverride.h * 100)}`;
  }
  if (part.holes?.length) {
    const hs = [...part.holes]
      .map((h) => `${Math.round(h.x * 100)},${Math.round(h.y * 100)},${Math.round(h.dia * 100)},${Math.round((h.depth ?? 0) * 100)},${h.kind ?? ""}`)
      .sort()
      .join(";");
    s += `|h:${hs}`;
  }
  if (part.grooves?.length) {
    const gs = [...part.grooves]
      .map((g) => `${Math.round(g.x1 * 100)},${Math.round(g.y1 * 100)},${Math.round(g.x2 * 100)},${Math.round(g.y2 * 100)},${Math.round(g.width * 100)},${g.kind ?? ""}`)
      .sort()
      .join(";");
    s += `|g:${gs}`;
  }
  if (part.cutouts?.length) {
    const cs = [...part.cutouts]
      .map((c) => `${c.shape},${Math.round(c.x * 100)},${Math.round(c.y * 100)},${Math.round((c.width ?? 0) * 100)},${Math.round((c.height ?? 0) * 100)},${Math.round((c.diameter ?? 0) * 100)}`)
      .sort()
      .join(";");
    s += `|c:${cs}`;
  }
  return s;
}

/** Key identifying a modified part queued as a replacement on uncut sheets. */
export function replacementPartKey(part: Pick<Part, "cabId" | "name"> & Part): string {
  return `${part.cabId}||${part.name}||${partMachiningSignature(part)}`;
}

export function isReplacementPart(part: Part, replacementKeys?: string[]): boolean {
  if (!replacementKeys?.length) return false;
  return replacementKeys.includes(replacementPartKey(part));
}

/** Returns true if a sheet key is marked cut (staged or frozen). */
export function isSheetKeyCut(state: CutSheetState | undefined | null, sheetKey: string): boolean {
  if (!state) return false;
  if (Array.isArray(state.stagedCutKeys)) {
    return state.stagedCutKeys.includes(sheetKey);
  }
  return state.frozenSheets.some((f) => f.sheetKey === sheetKey);
}

/** Returns true if a sheet key has already been frozen during a Re-nest run. */
export function isSheetKeyFrozen(state: CutSheetState | undefined | null, sheetKey: string): boolean {
  if (!state) return false;
  return state.frozenSheets.some((f) => f.sheetKey === sheetKey);
}

/**
 * Toggle a sheet's staged cut mark ONLY.
 * Does NOT touch frozenSheets and does NOT trigger any re-nest.
 */
export function toggleStagedCutSheet(state: CutSheetState | undefined | null, sheetKey: string): CutSheetState {
  const cur = normalizeCutSheetState(state);
  const exists = cur.stagedCutKeys.includes(sheetKey);
  const nextStaged = exists
    ? cur.stagedCutKeys.filter((k) => k !== sheetKey)
    : [...cur.stagedCutKeys, sheetKey];
  return {
    ...cur,
    stagedCutKeys: nextStaged,
  };
}

/** True when the user toggled cut marks that have not yet been applied via Re-nest Uncut Parts. */
export function hasPendingCutStageChanges(state: CutSheetState | undefined | null): boolean {
  if (!state) return false;
  const cur = normalizeCutSheetState(state);
  const frozenSet = new Set(cur.frozenSheets.map((f) => f.sheetKey));
  const stagedSet = new Set(cur.stagedCutKeys);
  if (frozenSet.size !== stagedSet.size) return true;
  for (const k of stagedSet) {
    if (!frozenSet.has(k)) return true;
  }
  return false;
}

export function defaultSheetLabel(group: Pick<NestGroup, "material" | "thickness" | "matId">, sheetIndex: number): string {
  const mat = group.material === "plywood" ? "PLY" : group.material === "mdf" ? "MDF" : "BACK";
  const thk = Math.round((group.thickness ?? 0) * 10) / 10;
  return `${mat} ${thk}mm · Sheet ${sheetIndex}`;
}

export function freezeSheetSnapshot(
  group: NestGroup,
  sheet: Sheet,
  sheetKey: string,
  label?: string,
  cutAt = Date.now(),
): FrozenCutSheet {
  const parts: FrozenCutPartEntry[] = sheet.placed.map((pp, idx) => {
    const partUnit: Part = { ...pp.part, qty: 1 };
    const instanceKey = pp.instanceKey || `${sheetKey}#${idx}`;
    return {
      instanceKey,
      cabId: pp.part.cabId,
      cabName: pp.part.cabName,
      partName: pp.part.name,
      material: pp.part.material,
      matId: pp.part.matId ?? null,
      thickness: pp.part.thickness,
      w: pp.part.w,
      h: pp.part.h,
      signature: partMachiningSignature(partUnit),
      x: pp.x,
      y: pp.y,
      placedW: pp.w,
      placedH: pp.h,
      rotated: pp.rotated,
      ...(pp.rotDeg !== undefined ? { rotDeg: pp.rotDeg } : {}),
      ...(pp.mirrorX ? { mirrorX: true } : {}),
      ...(pp.mirrorY ? { mirrorY: true } : {}),
      partSnapshot: partUnit,
    };
  });

  return {
    sheetKey,
    groupKey: group.key,
    sheetIndex: sheet.index,
    label: label || defaultSheetLabel(group, sheet.index),
    material: sheet.material,
    matId: sheet.matId ?? null,
    thickness: sheet.thickness,
    sheetW: sheet.sheetW,
    sheetH: sheet.sheetH,
    util: sheet.util,
    cutAt,
    parts,
  };
}

interface PartOccurrence {
  part: Part;
  cabId: string;
  cabName: string;
  partName: string;
  signature: string;
  matched: boolean;
}

export interface CutSheetDiffResult {
  /** Uncut occurrences grouped back into Part[] ready for nesting */
  uncutParts: Part[];
  /** Count of unit part occurrences already satisfied by frozen cut sheets */
  matchedCutCount: number;
  /** Count of unit part occurrences that remain to be nested on uncut sheets */
  uncutCount: number;
  /** Impact warnings for parts on frozen cut sheets that were modified or deleted */
  warnings: CutPartImpactWarning[];
  /** Keys of revised parts queued as replacements onto uncut sheets */
  replacementKeys: string[];
}

function fmtSize(w: number, h: number): string {
  return `${Math.round(w)}×${Math.round(h)}`;
}

/**
 * Compare current project parts against frozen cut sheets.
 * - Exact match (same cabId + partName + signature) -> already cut, excluded from uncut nest.
 * - Modified match (same cabId + partName, different signature) -> emit warning + queue replacement in uncutParts.
 * - Frozen entry missing from current parts -> emit deleted warning.
 * - New / previously uncut parts -> included in uncutParts.
 */
/** Canonical deterministic signature of parts marked Cut (skipNest). */
export function skipNestSignature(skip: Record<string, boolean | undefined> | undefined | null): string {
  if (!skip) return "";
  return Object.keys(skip)
    .filter((k) => Boolean(skip[k]))
    .sort()
    .join("|");
}

function buildIntentionallyCutPool(currentParts: Part[]): Map<string, number> {
  const pool = new Map<string, number>();
  for (const p of canonicalNestableParts(currentParts)) {
    if (!p.skipNest || p.qty <= 0) continue;
    const k = `${p.cabId}||${p.name}`;
    pool.set(k, (pool.get(k) ?? 0) + p.qty);
  }
  return pool;
}

function consumeIntentionallyCut(pool: Map<string, number>, cabId: string, partName: string): boolean {
  const k = `${cabId}||${partName}`;
  const avail = pool.get(k) ?? 0;
  if (avail <= 0) return false;
  pool.set(k, avail - 1);
  return true;
}

export function computeCutSheetDiff(
  currentParts: Part[],
  frozenSheets: FrozenCutSheet[],
): CutSheetDiffResult {
  const nestable = canonicalNestableParts(currentParts).filter((p) => !p.skipNest && p.qty > 0);
  if (!frozenSheets.length) {
    const uncutCount = nestable.reduce((sum, p) => sum + p.qty, 0);
    return {
      uncutParts: nestable,
      matchedCutCount: 0,
      uncutCount,
      warnings: [],
      replacementKeys: [],
    };
  }
  const intentionallyCutPool = buildIntentionallyCutPool(currentParts);

  const occs: PartOccurrence[] = [];
  for (const p of nestable) {
    const unit: Part = { ...p, qty: 1 };
    const sig = partMachiningSignature(unit);
    for (let i = 0; i < p.qty; i++) {
      occs.push({
        part: unit,
        cabId: p.cabId,
        cabName: p.cabName,
        partName: p.name,
        signature: sig,
        matched: false,
      });
    }
  }

  const frozenEntries: Array<{ sheet: FrozenCutSheet; entry: FrozenCutPartEntry; matched: boolean }> = [];
  for (const sheet of frozenSheets) {
    for (const entry of sheet.parts) {
      if (isSpareToeKickPart({ cabId: entry.cabId })) continue;
      frozenEntries.push({ sheet, entry, matched: false });
    }
  }

  // Pass 1: exact match (cabId + partName + signature)
  let matchedCutCount = 0;
  for (const fe of frozenEntries) {
    const idx = occs.findIndex(
      (o) =>
        !o.matched &&
        o.cabId === fe.entry.cabId &&
        o.partName === fe.entry.partName &&
        o.signature === fe.entry.signature,
    );
    if (idx >= 0) {
      occs[idx].matched = true;
      fe.matched = true;
      matchedCutCount++;
    }
  }

  const warnings: CutPartImpactWarning[] = [];
  const replacementKeySet = new Set<string>();

  // Pass 2: modified match (same cabId + partName, different signature)
  for (const fe of frozenEntries) {
    if (fe.matched) continue;
    const idx = occs.findIndex(
      (o) => !o.matched && o.cabId === fe.entry.cabId && o.partName === fe.entry.partName,
    );
    if (idx >= 0) {
      const target = occs[idx];
      fe.matched = true;
      // Do NOT mark target.matched = true — it must be queued as a replacement on uncut sheets!
      replacementKeySet.add(replacementPartKey(target.part));
      warnings.push({
        id: `mod:${fe.sheet.sheetKey}:${fe.entry.instanceKey}`,
        kind: "modified",
        cabId: fe.entry.cabId,
        cabName: target.cabName || fe.entry.cabName,
        partName: fe.entry.partName,
        sheetKey: fe.sheet.sheetKey,
        sheetLabel: fe.sheet.label,
        oldSize: fmtSize(fe.entry.w, fe.entry.h),
        newSize: fmtSize(target.part.w, target.part.h),
        replacementQueued: true,
      });
    }
  }

  // Pass 3: deleted parts that were already cut (skip warnings for parts intentionally marked Cut)
  for (const fe of frozenEntries) {
    if (fe.matched) continue;
    if (consumeIntentionallyCut(intentionallyCutPool, fe.entry.cabId, fe.entry.partName)) {
      fe.matched = true;
      matchedCutCount++;
      continue;
    }
    warnings.push({
      id: `del:${fe.sheet.sheetKey}:${fe.entry.instanceKey}`,
      kind: "deleted",
      cabId: fe.entry.cabId,
      cabName: fe.entry.cabName,
      partName: fe.entry.partName,
      sheetKey: fe.sheet.sheetKey,
      sheetLabel: fe.sheet.label,
      oldSize: fmtSize(fe.entry.w, fe.entry.h),
      replacementQueued: false,
    });
  }

  // Pass 4: compact remaining unmatched current occurrences into Part[]
  const grouped = new Map<string, Part>();
  let uncutCount = 0;
  for (const o of occs) {
    if (o.matched) continue;
    uncutCount++;
    const key = `${o.cabId}||${o.partName}||${o.signature}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.qty += 1;
    } else {
      grouped.set(key, { ...o.part, qty: 1 });
    }
  }

  return {
    uncutParts: Array.from(grouped.values()),
    matchedCutCount,
    uncutCount,
    warnings,
    replacementKeys: Array.from(replacementKeySet),
  };
}

export interface RenestPlan {
  nextFrozenSheets: FrozenCutSheet[];
  nextCutState: CutSheetState;
  partsToNest: Part[];
  warnings: CutPartImpactWarning[];
  replacementKeys: string[];
  frozenPartCount: number;
  uncutPartCount: number;
  newlyFrozenCount: number;
  unfrozenCount: number;
}

/**
 * Commit staged cut marks and compute the exact uncut part list to feed into the nester.
 * Called ONLY when the user explicitly clicks "Re-nest Uncut Parts".
 */
export function buildRenestPlan(args: {
  currentParts: Part[];
  currentGroups: NestGroup[];
  cutState?: CutSheetState | null;
  labelForSheet?: (group: NestGroup, sheet: Sheet) => string;
  now?: number;
}): RenestPlan {
  const { currentParts, currentGroups, cutState, labelForSheet, now = Date.now() } = args;
  const cur = normalizeCutSheetState(cutState);
  const stagedSet = new Set(cur.stagedCutKeys);

  const prevFrozenByKey = new Map<string, FrozenCutSheet>();
  for (const fs of cur.frozenSheets) prevFrozenByKey.set(fs.sheetKey, fs);

  const nextFrozenSheets: FrozenCutSheet[] = [];
  const addedKeys = new Set<string>();
  let newlyFrozenCount = 0;
  let unfrozenCount = 0;

  // Keep already-frozen sheets that remain staged
  for (const fs of cur.frozenSheets) {
    if (stagedSet.has(fs.sheetKey)) {
      nextFrozenSheets.push(fs);
      addedKeys.add(fs.sheetKey);
    } else {
      unfrozenCount++;
    }
  }

  // Freeze newly staged sheets from currentGroups
  for (const group of currentGroups) {
    for (const sheet of group.sheets) {
      const sk = sheetKeyOf(group.key, sheet.index);
      if (stagedSet.has(sk) && !addedKeys.has(sk)) {
        const label = labelForSheet ? labelForSheet(group, sheet) : defaultSheetLabel(group, sheet.index);
        nextFrozenSheets.push(freezeSheetSnapshot(group, sheet, sk, label, now));
        addedKeys.add(sk);
        newlyFrozenCount++;
      }
    }
  }

  const diff = computeCutSheetDiff(currentParts, nextFrozenSheets);
  const nextCutState: CutSheetState = {
    frozenSheets: nextFrozenSheets,
    stagedCutKeys: nextFrozenSheets.map((s) => s.sheetKey),
    impactWarnings: diff.warnings,
    replacementKeys: diff.replacementKeys,
    lastRenestAt: now,
  };

  return {
    nextFrozenSheets,
    nextCutState,
    partsToNest: diff.uncutParts,
    warnings: diff.warnings,
    replacementKeys: diff.replacementKeys,
    frozenPartCount: diff.matchedCutCount,
    uncutPartCount: diff.uncutCount,
    newlyFrozenCount,
    unfrozenCount,
  };
}

/** Rebuild a displayable/exportable Sheet from a FrozenCutSheet snapshot. */
export function reconstructFrozenSheet(frozen: FrozenCutSheet, settings: Settings): Sheet {
  const placed: PlacedPart[] = frozen.parts.map((entry) => ({
    part: { ...entry.partSnapshot, qty: 1 },
    x: entry.x,
    y: entry.y,
    w: entry.placedW,
    h: entry.placedH,
    rotated: entry.rotated,
    ...(entry.rotDeg !== undefined ? { rotDeg: entry.rotDeg } : {}),
    ...(entry.mirrorX ? { mirrorX: true } : {}),
    ...(entry.mirrorY ? { mirrorY: true } : {}),
    instanceKey: entry.instanceKey,
  }));
  const usedArea = placed.reduce((sum, p) => sum + p.w * p.h, 0);
  const usable = usableSheetSize(frozen.sheetW || settings.sheetW, frozen.sheetH || settings.sheetH, settings);
  const util = Number.isFinite(frozen.util) && frozen.util > 0
    ? frozen.util
    : usedArea / Math.max(1, usable.width * usable.height);

  return {
    index: frozen.sheetIndex,
    key: frozen.groupKey,
    material: frozen.material,
    matId: frozen.matId ?? null,
    thickness: frozen.thickness,
    sheetW: frozen.sheetW,
    sheetH: frozen.sheetH,
    placed,
    offcuts: [],
    util,
    usedArea,
    strategy: "CUT (Frozen)",
  };
}

/**
 * Merge frozen cut sheets with freshly nested uncut groups.
 * - Frozen sheets keep their exact original sheet index, layout, and part placements.
 * - Uncut sheets in the same group are assigned indices strictly after the highest frozen index
 *   (skipping any index already claimed by a frozen sheet).
 */
export function mergeFrozenWithUncutGroups(
  frozenSheets: FrozenCutSheet[],
  uncutGroups: NestGroup[],
  settings: Settings,
): NestGroup[] {
  if (!frozenSheets.length) return uncutGroups;

  const byKey = new Map<string, { frozen: FrozenCutSheet[]; uncut: NestGroup | null }>();
  for (const fs of frozenSheets) {
    const entry = byKey.get(fs.groupKey) ?? { frozen: [], uncut: null };
    entry.frozen.push(fs);
    byKey.set(fs.groupKey, entry);
  }
  for (const ug of uncutGroups) {
    const entry = byKey.get(ug.key) ?? { frozen: [], uncut: null };
    entry.uncut = ug;
    byKey.set(ug.key, entry);
  }

  const out: NestGroup[] = [];
  for (const [key, entry] of byKey.entries()) {
    const frozenRebuilt = entry.frozen
      .slice()
      .sort((a, b) => a.sheetIndex - b.sheetIndex)
      .map((fs) => reconstructFrozenSheet(fs, settings));
    const usedIndices = new Set(frozenRebuilt.map((s) => s.index));
    let nextIdx = frozenRebuilt.reduce((m, s) => Math.max(m, s.index), 0) + 1;

    const uncutReindexed: Sheet[] = [];
    if (entry.uncut) {
      for (const s of entry.uncut.sheets) {
        let idx = nextIdx;
        while (usedIndices.has(idx)) idx++;
        usedIndices.add(idx);
        nextIdx = idx + 1;
        uncutReindexed.push({ ...s, index: idx });
      }
    }

    const sheets = [...frozenRebuilt, ...uncutReindexed].sort((a, b) => a.index - b.index);
    const sample = entry.uncut ?? {
      material: entry.frozen[0].material,
      matId: entry.frozen[0].matId,
      thickness: entry.frozen[0].thickness,
      unplaced: 0,
      unplacedParts: [],
      strategy: "CUT (Frozen)",
    };
    const partCount = sheets.reduce((sum, s) => sum + s.placed.length, 0);
    const totalArea = sheets.reduce((sum, s) => sum + s.usedArea, 0);
    const avgUtil = sheets.length ? sheets.reduce((sum, s) => sum + s.util, 0) / sheets.length : 0;

    out.push({
      key,
      material: sample.material,
      clampAxis: entry.uncut?.clampAxis,
      matId: sample.matId ?? null,
      thickness: sample.thickness,
      sheets,
      partCount,
      totalArea,
      avgUtil,
      unplaced: entry.uncut?.unplaced ?? 0,
      unplacedParts: entry.uncut?.unplacedParts ?? [],
      deferredParts: entry.uncut?.deferredParts,
      kickCapSheetsSaved: entry.uncut?.kickCapSheetsSaved,
      spareKickCount: entry.uncut?.spareKickCount,
      strategy: entry.uncut ? entry.uncut.strategy : "CUT (Frozen)",
    });
  }

  return out;
}

/** Count sheets and parts that are new/modified relative to the current saved/frozen nest. */
export function countPartsChangedSinceRenest(
  currentParts: Part[],
  savedPartsSig: string | null | undefined,
  currentPartsSig: string,
): boolean {
  if (!currentParts.length) return false;
  if (!savedPartsSig) return false;
  return savedPartsSig !== currentPartsSig;
}

/** True if a specific placed-part instanceKey belongs to any frozen cut sheet. */
export function isFrozenPlacedPartKey(
  frozenSheets: FrozenCutSheet[] | undefined | null,
  instanceKey: string | undefined | null,
): boolean {
  if (!frozenSheets?.length || !instanceKey) return false;
  for (const sheet of frozenSheets) {
    if (sheet.parts.some((p) => p.instanceKey === instanceKey)) return true;
  }
  return false;
}

/** True if a sheet (by group key and index) is currently frozen as cut. */
export function isSheetFrozen(
  cutState: CutSheetState | undefined | null,
  groupKey: string,
  sheetIndex: number,
): boolean {
  if (!cutState?.frozenSheets?.length) return false;
  const sk = sheetKeyOf(groupKey, sheetIndex);
  return cutState.frozenSheets.some((f) => f.sheetKey === sk);
}

/**
 * Remove manual placement overrides that target parts on frozen cut sheets
 * so drag/swap/nudge history can never mutate an already-cut board.
 */
export function filterManualPlacementsForFrozenSheets(
  placements: ManualSheetPlacementMap | undefined | null,
  frozenSheets: FrozenCutSheet[] | undefined | null,
): ManualSheetPlacementMap {
  if (!placements) return {};
  if (!frozenSheets?.length) return placements;
  const frozenKeys = new Set<string>();
  for (const sheet of frozenSheets) {
    for (const p of sheet.parts) {
      if (p.instanceKey) frozenKeys.add(p.instanceKey);
    }
  }
  if (!frozenKeys.size) return placements;
  let changed = false;
  const next: ManualSheetPlacementMap = {};
  for (const [key, val] of Object.entries(placements)) {
    if (frozenKeys.has(key)) {
      changed = true;
      continue;
    }
    next[key] = val;
  }
  return changed ? next : placements;
}

export type PartCutStatus = "cut" | "modified-replacement" | "deleted-after-cut" | "uncut";

export interface PartCutStatusItem {
  key: string;
  partName: string;
  status: PartCutStatus;
  qty: number;
  material: Part["material"];
  thickness: number;
  w: number;
  h: number;
  sheetLabel?: string;
  oldSize?: string;
  newSize?: string;
}

export interface CabinetCutStatusSummary {
  cabId: string;
  cabName: string;
  kindLabel: string;
  isLoosePanel: boolean;
  dimsLabel: string;
  cutCount: number;
  uncutCount: number;
  replacedCount: number;
  deletedCount: number;
  parts: PartCutStatusItem[];
}

/**
 * Build a deterministic per-cabinet (and loose panel) Cut / Uncut / Replaced / Deleted
 * summary matching the exact 4-pass logic of computeCutSheetDiff.
 */
export function buildCabinetCutStatusSummaries(
  cabinets: Cabinet[],
  panels: PanelItem[],
  currentParts: Part[],
  frozenSheets: FrozenCutSheet[] | undefined | null,
): CabinetCutStatusSummary[] {
  const nestable = canonicalNestableParts(currentParts).filter((p) => !p.skipNest && p.qty > 0);
  const intentionallyCutPool = buildIntentionallyCutPool(currentParts);
  const frozen = frozenSheets ?? [];

  const occs: Array<{
    part: Part;
    cabId: string;
    cabName: string;
    partName: string;
    signature: string;
    matched: boolean;
    status: PartCutStatus;
    sheetLabel?: string;
    oldSize?: string;
    newSize?: string;
  }> = [];

  for (const p of nestable) {
    const unit: Part = { ...p, qty: 1 };
    const sig = partMachiningSignature(unit);
    for (let i = 0; i < p.qty; i++) {
      occs.push({
        part: unit,
        cabId: p.cabId,
        cabName: p.cabName,
        partName: p.name,
        signature: sig,
        matched: false,
        status: "uncut",
      });
    }
  }

  const frozenEntries: Array<{ sheet: FrozenCutSheet; entry: FrozenCutPartEntry; matched: boolean }> = [];
  for (const sheet of frozen) {
    for (const entry of sheet.parts) {
      if (isSpareToeKickPart({ cabId: entry.cabId })) continue;
      frozenEntries.push({ sheet, entry, matched: false });
    }
  }

  // Pass 1: exact cut matches
  for (const fe of frozenEntries) {
    const idx = occs.findIndex(
      (o) =>
        !o.matched &&
        o.cabId === fe.entry.cabId &&
        o.partName === fe.entry.partName &&
        o.signature === fe.entry.signature,
    );
    if (idx >= 0) {
      occs[idx].matched = true;
      occs[idx].status = "cut";
      occs[idx].sheetLabel = fe.sheet.label;
      fe.matched = true;
    }
  }

  // Pass 2: modified cut matches -> queued as replacement on uncut sheets
  for (const fe of frozenEntries) {
    if (fe.matched) continue;
    const idx = occs.findIndex(
      (o) => !o.matched && o.cabId === fe.entry.cabId && o.partName === fe.entry.partName,
    );
    if (idx >= 0) {
      const target = occs[idx];
      fe.matched = true;
      target.matched = true;
      target.status = "modified-replacement";
      target.sheetLabel = fe.sheet.label;
      target.oldSize = fmtSize(fe.entry.w, fe.entry.h);
      target.newSize = fmtSize(target.part.w, target.part.h);
    }
  }

  const cabMap = new Map<string, Cabinet>();
  for (const c of cabinets) cabMap.set(c.id, c);

  const byCab = new Map<
    string,
    {
      cabId: string;
      cabName: string;
      kindLabel: string;
      isLoosePanel: boolean;
      dimsLabel: string;
      cutCount: number;
      uncutCount: number;
      replacedCount: number;
      deletedCount: number;
      grouped: Map<string, PartCutStatusItem>;
    }
  >();

  const ensureCab = (cabId: string, fallbackName: string) => {
    const existing = byCab.get(cabId);
    if (existing) return existing;
    const cab = cabMap.get(cabId);
    const isLoosePanel = cabId.startsWith("panel:");
    const panel = isLoosePanel ? panels.find((pl) => `panel:${pl.id}` === cabId) : undefined;
    const created = {
      cabId,
      cabName: cab?.name || panel?.name || fallbackName || cabId,
      kindLabel: cab ? cab.type : isLoosePanel ? "Loose Panel" : "Removed Cabinet",
      isLoosePanel,
      dimsLabel: cab
        ? `${Math.round(cab.width)} × ${Math.round(cab.height)} × ${Math.round(cab.depth)} mm${(cab.qty ?? 1) > 1 ? ` ×${cab.qty}` : ""}`
        : panel
          ? `${Math.round(panel.w)} × ${Math.round(panel.h)} × ${Math.round(panel.thk)} mm${(panel.pack ?? 1) > 1 ? ` ×${panel.pack}` : ""}`
          : "Removed from project",
      cutCount: 0,
      uncutCount: 0,
      replacedCount: 0,
      deletedCount: 0,
      grouped: new Map<string, PartCutStatusItem>(),
    };
    byCab.set(cabId, created);
    return created;
  };

  for (const c of cabinets) ensureCab(c.id, c.name);

  for (const o of occs) {
    const bucket = ensureCab(o.cabId, o.cabName);
    if (o.status === "cut") bucket.cutCount++;
    else if (o.status === "modified-replacement") bucket.replacedCount++;
    else bucket.uncutCount++;

    const pKey = `${o.status}|${o.partName}|${o.signature}|${o.sheetLabel ?? ""}|${o.oldSize ?? ""}|${o.newSize ?? ""}`;
    const existing = bucket.grouped.get(pKey);
    if (existing) {
      existing.qty += 1;
    } else {
      bucket.grouped.set(pKey, {
        key: pKey,
        partName: o.partName,
        status: o.status,
        qty: 1,
        material: o.part.material,
        thickness: o.part.thickness,
        w: o.part.w,
        h: o.part.h,
        sheetLabel: o.sheetLabel,
        oldSize: o.oldSize,
        newSize: o.newSize,
      });
    }
  }

  // Pass 3: deleted parts that remain on frozen cut sheets (skip intentionally marked Cut parts)
  for (const fe of frozenEntries) {
    if (fe.matched) continue;
    const isIntentionallyCut = consumeIntentionallyCut(intentionallyCutPool, fe.entry.cabId, fe.entry.partName);
    const bucket = ensureCab(fe.entry.cabId, fe.entry.cabName);
    if (isIntentionallyCut) {
      bucket.cutCount++;
      const pKey = `cut|${fe.entry.partName}|${fe.entry.signature}|${fe.sheet.label}`;
      const existing = bucket.grouped.get(pKey);
      if (existing) {
        existing.qty += 1;
      } else {
        bucket.grouped.set(pKey, {
          key: pKey,
          partName: fe.entry.partName,
          status: "cut",
          qty: 1,
          material: fe.entry.material,
          thickness: fe.entry.thickness,
          w: fe.entry.w,
          h: fe.entry.h,
          sheetLabel: fe.sheet.label,
        });
      }
      continue;
    }
    bucket.deletedCount++;
    const pKey = `deleted-after-cut|${fe.entry.partName}|${fe.entry.signature}|${fe.sheet.label}`;
    const existing = bucket.grouped.get(pKey);
    if (existing) {
      existing.qty += 1;
    } else {
      bucket.grouped.set(pKey, {
        key: pKey,
        partName: fe.entry.partName,
        status: "deleted-after-cut",
        qty: 1,
        material: fe.entry.material,
        thickness: fe.entry.thickness,
        w: fe.entry.w,
        h: fe.entry.h,
        sheetLabel: fe.sheet.label,
        oldSize: fmtSize(fe.entry.w, fe.entry.h),
      });
    }
  }

  return Array.from(byCab.values()).map((b) => ({
    cabId: b.cabId,
    cabName: b.cabName,
    kindLabel: b.kindLabel,
    isLoosePanel: b.isLoosePanel,
    dimsLabel: b.dimsLabel,
    cutCount: b.cutCount,
    uncutCount: b.uncutCount,
    replacedCount: b.replacedCount,
    deletedCount: b.deletedCount,
    parts: Array.from(b.grouped.values()),
  }));
}

/**
 * Deterministic signature covering all cabinet/panel dimensions, material thicknesses,
 * and cut-sheet state. Pre-CNC measurement confirmation invalidates automatically
 * whenever this signature changes.
 */
export function buildCabinetMeasurementSignature(
  cabinets: Cabinet[],
  panels: PanelItem[],
  settings: Pick<Settings, "bodyThk" | "mdfThk" | "backThk">,
  cutState?: CutSheetState | null,
): string {
  const cabSig = cabinets
    .map((c) => `${c.id}:${c.name}:${c.type}:${Math.round(c.width * 10)}x${Math.round(c.height * 10)}x${Math.round(c.depth * 10)}q${c.qty ?? 1}`)
    .sort()
    .join("|");
  const panelSig = panels
    .map((p) => `${p.id}:${p.name}:${Math.round(p.w * 10)}x${Math.round(p.h * 10)}x${Math.round(p.thk * 10)}q${p.pack ?? 1}:${p.material}`)
    .sort()
    .join("|");
  const cur = normalizeCutSheetState(cutState);
  const cutSig = `f${cur.frozenSheets.length}:${cur.frozenSheets.map((s) => s.sheetKey).sort().join(",")}|s${cur.stagedCutKeys.slice().sort().join(",")}`;
  return `t:${settings.bodyThk}/${settings.mdfThk}/${settings.backThk}||c:${cabSig}||p:${panelSig}||${cutSig}`;
}

/**
 * Filter nest groups to uncut sheets only unless includeCutSheets is true.
 * Preserves original sheet indices and group metadata cleanly.
 */
export function filterGroupsForExport(
  groups: NestGroup[],
  cutState: CutSheetState | undefined | null,
  includeCutSheets: boolean,
): NestGroup[] {
  if (includeCutSheets) return groups;
  const cur = normalizeCutSheetState(cutState);
  if (!cur.frozenSheets.length && !cur.stagedCutKeys.length) return groups;
  return groups
    .map((g) => {
      const sheets = g.sheets.filter((s) => !isSheetKeyCut(cur, sheetKeyOf(g.key, s.index)));
      const partCount = sheets.reduce((sum, s) => sum + s.placed.length, 0);
      const totalArea = sheets.reduce((sum, s) => sum + s.usedArea, 0);
      const avgUtil = sheets.length ? sheets.reduce((sum, s) => sum + s.util, 0) / sheets.length : 0;
      return { ...g, sheets, partCount, totalArea, avgUtil };
    })
    .filter((g) => g.sheets.length > 0);
}
