import type { Cabinet, ColumnSpec, Settings } from "../types";
import { nextCopyName, uid } from "./defaults";
import { allParts, backThkOf, boxHeight, carcassDepth, kickH } from "./model";

export interface CabinetPartSummary {
  total: number;
  plywood: number;
  mdf: number;
  back: number;
  glass: number;
}

export interface BuilderSanityNote {
  level: "err" | "warn" | "info";
  message: string;
}

export interface ParsedBatchWidths {
  widths: number[];
  invalidTokens: string[];
}

export const QUICK_BATCH_WIDTHS = [300, 400, 450, 500, 600, 800, 900] as const;

/** Compute real cut-part counts for a single draft cabinet using the main part engine. */
export function summarizeCabinetParts(cab: Cabinet, settings: Settings): CabinetPartSummary {
  const parts = allParts([cab], settings);
  let total = 0;
  let plywood = 0;
  let mdf = 0;
  let back = 0;
  let glass = 0;
  for (const p of parts) {
    const q = Math.max(1, p.qty || 1);
    total += q;
    if (p.material === "plywood") plywood += q;
    else if (p.material === "mdf") mdf += q;
    else if (p.material === "back") back += q;
    else if (p.material === "glass") glass += q;
  }
  return { total, plywood, mdf, back, glass };
}

function collectColumns(cab: Cabinet): ColumnSpec[] {
  const out: ColumnSpec[] = [];
  const walk = (cols: ColumnSpec[] | undefined) => {
    if (!cols) return;
    for (const c of cols) {
      out.push(c);
      if (c.rows) for (const r of c.rows) walk(r.columns);
      if (c.sub) walk(c.sub);
    }
  };
  for (const r of cab.rows) walk(r.columns);
  return out;
}

/**
 * Non-blocking sanity checks tailored for fast custom cabinet entry.
 * Flags typos and risky dimensions while still allowing unusual shop builds.
 */
export function getCustomCabinetSanityWarnings(
  cab: Cabinet,
  settings: Settings,
  existingNames: string[],
): BuilderSanityNote[] {
  const notes: BuilderSanityNote[] = [];
  const trimmedName = cab.name.trim();
  const bh = boxHeight(cab, settings);
  const kick = kickH(cab, settings);
  const netDepth = carcassDepth(cab, settings);
  const sidePair = settings.bodyThk * 2;
  const backThk = backThkOf(cab, settings);

  if (!trimmedName) {
    notes.push({ level: "warn", message: "Name is blank — it will be auto-named on create." });
  } else if (existingNames.some((n) => n.trim().toLowerCase() === trimmedName.toLowerCase())) {
    notes.push({ level: "info", message: `"${trimmedName}" already exists — name will bump automatically.` });
  }

  if (cab.width < sidePair + 20) {
    notes.push({ level: "err", message: `Width (${cab.width}mm) is too narrow for two ${settings.bodyThk}mm sides.` });
  }
  if (bh < sidePair + 20) {
    notes.push({ level: "err", message: `Box height (${Math.round(bh)}mm) is too short for top and bottom panels.` });
  }
  if (cab.depth < backThk + 40) {
    notes.push({ level: "err", message: `Depth (${cab.depth}mm) is shallower than safe back clearance.` });
  }
  if (kick > 250) {
    notes.push({ level: "warn", message: `Toe kick (${kick}mm) is unusually tall.` });
  }
  if (cab.width > 1600) {
    notes.push({ level: "warn", message: `Wide carcass (${cab.width}mm) — consider a divider or mid-support.` });
  }
  if (cab.height > 2440) {
    notes.push({ level: "warn", message: `Height (${cab.height}mm) exceeds a standard 2440mm sheet length.` });
  }

  const cols = collectColumns(cab);
  const maxDrawerDepthMm = cols.reduce((max, c) => {
    for (const d of c.drawers) {
      const slideMm = (d.slideDepthCm || 0) * 10;
      if (slideMm > max) max = slideMm;
    }
    return max;
  }, 0);
  if (maxDrawerDepthMm > 0 && maxDrawerDepthMm + 10 > netDepth) {
    notes.push({
      level: "warn",
      message: `Drawer slide (${maxDrawerDepthMm}mm) is tight or deeper than carcass depth (${Math.round(netDepth)}mm).`,
    });
  }

  const hasWideSingleDoor = cols.some(
    (c) => c.door && c.door.type === "single" && c.width > 650,
  );
  if (hasWideSingleDoor || (cab.width > 650 && cols.length === 1 && cols[0]?.door?.type === "single")) {
    notes.push({ level: "warn", message: "Single door over 650mm wide — consider double doors for hinge load." });
  }

  const totalExplicitColW = cab.rows.reduce((sumMax, r) => {
    const fixedW = r.columns.reduce((s, c) => s + (c.width > 0 ? c.width : 0), 0);
    return Math.max(sumMax, fixedW);
  }, 0);
  if (totalExplicitColW > cab.width - sidePair) {
    notes.push({
      level: "warn",
      message: `Fixed column widths (${Math.round(totalExplicitColW)}mm) exceed inner width (${Math.round(cab.width - sidePair)}mm).`,
    });
  }

  return notes;
}

/** Parse comma, space, or semicolon separated millimeter widths for batch cabinet creation. */
export function parseBatchWidths(raw: string): ParsedBatchWidths {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const widths: number[] = [];
  const invalidTokens: string[] = [];
  const seen = new Set<number>();

  for (const tok of tokens) {
    const n = Number(tok);
    if (!Number.isFinite(n) || n < 40 || n > 3600) {
      invalidTokens.push(tok);
      continue;
    }
    const rounded = Math.round(n);
    if (!seen.has(rounded)) {
      seen.add(rounded);
      widths.push(rounded);
    }
  }
  return { widths, invalidTokens };
}

/** Deep-clone a custom cabinet template into one cabinet per requested width with unique names. */
export function buildBatchCabinetsFromTemplate(
  template: Cabinet,
  widths: number[],
  existingNames: string[],
): Cabinet[] {
  const taken = [...existingNames];
  const baseName = template.name.trim() || "Custom";
  const cleanQty = Math.max(1, Math.round(template.qty || 1));

  return widths.map((w) => {
    const desired = `${baseName}-${w}`;
    const finalName = taken.includes(desired) ? nextCopyName(desired, taken) : desired;
    taken.push(finalName);
    const cloned = JSON.parse(JSON.stringify(template)) as Cabinet;
    return {
      ...cloned,
      id: uid(),
      name: finalName,
      width: Math.max(40, Math.round(w)),
      qty: cleanQty,
    };
  });
}

/** Pick the next unused name while honoring both project cabinets and names created in the current session. */
export function nextAvailableCabinetName(desiredName: string, existingNames: string[]): string {
  const trimmed = desiredName.trim() || "Custom-01";
  return existingNames.includes(trimmed) ? nextCopyName(trimmed, existingNames) : trimmed;
}
