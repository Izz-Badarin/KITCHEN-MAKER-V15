import {
  isCuttablePart,
  type Cabinet,
  type Customer,
  type ManualSheetPlacementMap,
  type PanelItem,
  type ProjectInfo,
  type Settings,
} from "../types";
import type { LibraryItem } from "./defaults";
import {
  allProjectPartsMerged,
  partToggleId,
  type CutListOverrides,
  type GrainOverrides,
  type RotationOverrides,
  type SizeOverrides,
  type SkipNestOverrides,
} from "./model";
import { applyManualPlacementsToGroups, auditSheetPlacementsDetailed, nestParts, resolveSheetCutParams, type NestGroup } from "./nesting";
import { filterGroupsForExport, filterManualPlacementsForFrozenSheets, isSheetKeyCut, normalizeCutSheetState, sheetKeyOf, skipNestSignature } from "./cutSheets";
import { getSavedNesting } from "./savedNesting";
import {
  bomReportHtml,
  clientQuoteHtml,
  cutListCsv,
  cutListHtml,
  drillingCsv,
  nestingCsv,
  projectJson,
  stickersHtml,
} from "./export";
import { buildDxfForSheet } from "./dxf";
import { createZipArchive, type ZipEntry } from "./zip";
import { buildQarnawiCncArchivePath, countSheetsByMaterial, isQarnawiMethod } from "./qarnawiZipLayout";
import {
  ATC_DRAWER_SLOT_DEPTH,
  BUILTIN_MACHINE_PRESETS,
  createSyntecE60VerifiedPreset,
} from "./atcTools";
import { cncSheetDefaultStartNodes, cncSheetPartOrder, generateCncSheetProgram, type CncSimMove } from "./gcode";
import type { AnalyzeToolpathSafetyInput } from "./toolpathSafety";
import { defaultManufacturingMethods } from "./polyboard";
import { resolveSheetMatLabel } from "./labelTemplate";
import { formatCncSheetFilename, makeUniqueFilename } from "./defaults";
import { operatorJobSheetHtml } from "./workshopOps";

export interface WorkshopPackInput {
  cabinets: Cabinet[];
  settings: Settings;
  project?: ProjectInfo | null;
  customers?: Customer[] | null;
  library?: LibraryItem[];
  grain?: GrainOverrides;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  includeCnc?: boolean;
  includeCutSheets?: boolean;
  savedNestingScope?: string;
  appVersion?: string;
  savedByUserId?: string;
  savedByUserName?: string;
}

export interface WorkshopPackManifest {
  fileCount: number;
  sheetCount: number;
  cutSheetCount: number;
  uncutSheetCount: number;
  partCount: number;
  dxfCount: number;
  cncCount: number;
  cncWarningCount: number;
  cncSampleWarning?: string;
  entries: { name: string; kind: string }[];
}

export interface WorkshopPackResult {
  filename: string;
  archive: Uint8Array;
  manifest: WorkshopPackManifest;
}

function safeSlug(raw: string, fallback = "project"): string {
  const cleaned = (raw || "")
    .trim()
    .replace(/[\/\\:*?"<>|]+/g, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return (cleaned || fallback).slice(0, 48);
}

/** Guarantee flat ZIP entry name with no `/`, `\`, or `..` (required by src/lib/zip.ts). */
function flatZipName(name: string): string {
  const cleaned = name
    .replace(/[\/\\]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "file.txt";
}

function toSyntecCrlf(text: string): string {
  return text.replace(/\r?\n/g, "\r\n");
}

export function resolveNestGroups(input: WorkshopPackInput): {
  groups: NestGroup[];
  panels: PanelItem[];
  partCount: number;
  cutSheetCount: number;
  uncutSheetCount: number;
} {
  const panels = input.project?.panels ?? [];
  const merged = allProjectPartsMerged(
    input.cabinets,
    input.settings,
    input.project ?? null,
    input.grain ?? {},
    panels,
    input.rotation ?? {},
    input.skipNest ?? {},
    input.sizeOverride ?? {},
    input.cutListOverrides ?? {},
  );
  const cutState = normalizeCutSheetState(input.project?.cutSheets);
  const hasCutSheets = cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0;
  const currentSkipSig = skipNestSignature(input.skipNest);
  const savedSnap = hasCutSheets && input.savedNestingScope ? getSavedNesting(input.savedNestingScope) : null;
  const snapSkipMatches = Boolean(
    savedSnap &&
      (savedSnap.skipNestSig !== undefined
        ? savedSnap.skipNestSig === currentSkipSig
        : currentSkipSig.length === 0),
  );
  const nestable = merged.filter((p) => isCuttablePart(p) && !p.skipNest && !input.skipNest?.[partToggleId(p)]);
  const rawGroups =
    savedSnap && savedSnap.groups.length > 0 && snapSkipMatches
      ? savedSnap.groups
      : nestable.length
        ? nestParts(nestable, input.settings)
        : [];
  const safeManual = filterManualPlacementsForFrozenSheets(input.manualSheetPlacements, cutState.frozenSheets);
  const allGroups = input.manualSheetPlacements
    ? applyManualPlacementsToGroups(rawGroups, safeManual, input.settings)
    : rawGroups;
  const cutSheetCount = allGroups.reduce(
    (sum, g) => sum + g.sheets.filter((s) => isSheetKeyCut(cutState, sheetKeyOf(g.key, s.index))).length,
    0,
  );
  const totalSheets = allGroups.reduce((sum, g) => sum + g.sheets.length, 0);
  const uncutSheetCount = Math.max(0, totalSheets - cutSheetCount);
  const groups = filterGroupsForExport(allGroups, cutState, Boolean(input.includeCutSheets));
  const partCount = nestable.reduce((sum, p) => sum + (p.qty || 0), 0);
  return { groups, panels, partCount, cutSheetCount, uncutSheetCount };
}

function resolveCncProfile(settings: Settings) {
  const activeId = settings.activeMachineProfileId;
  const profileFromSettings = settings.machineProfiles?.find((p) => p.id === activeId);
  const matched =
    profileFromSettings ??
    BUILTIN_MACHINE_PRESETS.find((p) => p.id === activeId)?.factory() ??
    createSyntecE60VerifiedPreset();
  return {
    ...matched,
    controller: "syntec-atc" as const,
  };
}

function buildCncEntries(
  groups: NestGroup[],
  settings: Settings,
  partOrderBySheet?: Record<string, number[]>,
): { files: ZipEntry[]; warningCount: number; sampleWarning?: string } {
  const files: ZipEntry[] = [];
  let warningCount = 0;
  let sampleWarning: string | undefined;

  const profile = resolveCncProfile(settings);
  const sim = settings.cncSimulation;
  const safeZ = sim?.safeZ ?? 40;
  const origin = sim?.origin ?? "bottom-left";
  const margin = Math.max(0, settings.sheetMargin ?? 10);
  const grooveDepth = sim?.grooveDepth ?? ATC_DRAWER_SLOT_DEPTH;

  const useQarnawiFolders = isQarnawiMethod(settings);
  const allPlacedSheets = groups.flatMap((g) => g.sheets.filter((s) => s.placed.length > 0));
  const matTotals = countSheetsByMaterial(allPlacedSheets);
  const matCounters: Record<string, number> = { plywood: 0, back: 0, mdf: 0 };

  const usedCncNames = new Set<string>();
  const usedLeafByFolder = new Map<string, Set<string>>();
  for (const grp of groups) {
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const savedOrder = partOrderBySheet?.[`${grp.key}::${sheet.index}`];
      const validSavedOrder =
        savedOrder &&
        savedOrder.length === sheet.placed.length &&
        savedOrder.every((i) => Number.isInteger(i) && i >= 0 && i < sheet.placed.length) &&
        new Set(savedOrder).size === sheet.placed.length;
      const order = validSavedOrder ? savedOrder : cncSheetPartOrder(sheet, [], margin);
      const startNodes = cncSheetDefaultStartNodes(sheet, profile, margin, order);
      const res = generateCncSheetProgram(
        sheet,
        profile,
        {
          stockWidth: sheet.sheetW,
          stockHeight: sheet.sheetH,
          stockThickness: sheet.thickness,
          safeZ,
          origin,
          clamps: [],
        },
        {
          grooveDepth,
          tabCount: sim?.tabCount ?? 0,
          tabWidth: sim?.tabWidth ?? 8,
          tabThickness: sim?.tabThickness ?? 2,
          sheetMargin: margin,
          partOrder: order,
          startNodesByPart: startNodes,
          screwHoles: [],
          requireClampHoles: false,
          screwHolePartClearance: Math.max(5, settings.partClearance),
          emitMetricG21: sim?.emitMetricG21 ?? true,
          workOffset: sim?.workOffset ?? "G54",
          materialZZero: sim?.materialZZero ?? "bottom",
          rampEnabled: sim?.rampEnabled ?? false,
          rampLengthMm: sim?.rampLengthMm ?? 30,
          holdDownMode: sim?.holdDownMode ?? "none",
          onionSkinMm: sim?.onionSkinMm ?? 0.5,
          useCannedDrill: sim?.useCannedDrill ?? false,
          exactStopG61: sim?.exactStopG61 ?? false,
          vacuumControl: sim?.vacuumControl ?? false,
          parkMode: sim?.parkMode ?? "safe-z",
          optimizeRapids: true,
          machineHomeX: sim?.machineHomeX ?? 0,
          machineHomeY: sim?.machineHomeY ?? 0,
          machineParkZ: sim?.machineParkZ ?? 120,
          slowLastPartCutEnabled: settings.slowLastPartCutEnabled !== false,
        },
        grp.unplaced,
      );
      if (res.issues.length) {
        warningCount += res.issues.length;
        if (!sampleWarning) sampleWarning = res.issues[0];
        continue;
      }
      const rawLeaf = formatCncSheetFilename(settings, sheet, profile.controller, ".TXT");
      let entryName: string;
      if (useQarnawiFolders) {
        matCounters[sheet.material] = (matCounters[sheet.material] ?? 0) + 1;
        const candidatePath = buildQarnawiCncArchivePath(
          sheet.material,
          matCounters[sheet.material],
          matTotals[sheet.material] ?? 0,
          rawLeaf,
        );
        const slashIdx = candidatePath.lastIndexOf("/");
        const folderPath = slashIdx >= 0 ? candidatePath.slice(0, slashIdx) : "";
        const leaf = slashIdx >= 0 ? candidatePath.slice(slashIdx + 1) : candidatePath;
        let folderSet = usedLeafByFolder.get(folderPath);
        if (!folderSet) {
          folderSet = new Set<string>();
          usedLeafByFolder.set(folderPath, folderSet);
        }
        const uniqueLeaf = makeUniqueFilename(leaf, folderSet);
        entryName = folderPath ? `${folderPath}/${uniqueLeaf}` : uniqueLeaf;
      } else {
        entryName = makeUniqueFilename(rawLeaf, usedCncNames);
      }
      files.push({
        name: entryName,
        content: toSyntecCrlf(res.program),
      });
    }
  }
  return { files, warningCount, sampleWarning };
}

function estimateMovesSeconds(moves: CncSimMove[]): number {
  let seconds = 0;
  for (const m of moves) {
    if (!Number.isFinite(m.distanceMm) || m.distanceMm <= 0) continue;
    if (m.kind === "dwell") {
      seconds += 0.25;
      continue;
    }
    const feed = m.kind === "rapid" || m.kind === "retract"
      ? Math.max(m.feedRate || 0, 12000)
      : Math.max(m.feedRate || 0, 500);
    seconds += (m.distanceMm / feed) * 60;
  }
  return seconds;
}

/** Build live toolpath safety inputs across nested sheets for the unified pre-export audit. */
export function collectToolpathSafetyInputsForGroups(
  groups: NestGroup[],
  settings: Settings,
): AnalyzeToolpathSafetyInput[] {
  const out: AnalyzeToolpathSafetyInput[] = [];
  const profile = resolveCncProfile(settings);
  const sim = settings.cncSimulation;
  const safeZ = sim?.safeZ ?? 70;
  const origin = sim?.origin ?? "bottom-left";
  const margin = Math.max(0, settings.sheetMargin ?? 10);
  const grooveDepth = sim?.grooveDepth ?? ATC_DRAWER_SLOT_DEPTH;
  const cutTool = profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber);

  for (const grp of groups) {
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const order = cncSheetPartOrder(sheet, [], margin);
      const startNodes = cncSheetDefaultStartNodes(sheet, profile, margin, order);
      const res = generateCncSheetProgram(
        sheet,
        profile,
        {
          stockWidth: sheet.sheetW,
          stockHeight: sheet.sheetH,
          stockThickness: sheet.thickness,
          safeZ,
          origin,
          clamps: [],
        },
        {
          grooveDepth,
          tabCount: sim?.tabCount ?? 0,
          tabWidth: sim?.tabWidth ?? 8,
          tabThickness: sim?.tabThickness ?? 2,
          sheetMargin: margin,
          partOrder: order,
          startNodesByPart: startNodes,
          screwHoles: [],
          requireClampHoles: false,
          screwHolePartClearance: Math.max(5, settings.partClearance),
          emitMetricG21: sim?.emitMetricG21 ?? true,
          workOffset: sim?.workOffset ?? "G54",
          materialZZero: sim?.materialZZero ?? "bottom",
          rampEnabled: sim?.rampEnabled ?? false,
          rampLengthMm: sim?.rampLengthMm ?? 30,
          holdDownMode: sim?.holdDownMode ?? "none",
          onionSkinMm: sim?.onionSkinMm ?? 0.5,
          useCannedDrill: sim?.useCannedDrill ?? false,
          exactStopG61: sim?.exactStopG61 ?? false,
          vacuumControl: sim?.vacuumControl ?? false,
          parkMode: sim?.parkMode ?? "safe-z",
          optimizeRapids: true,
          machineHomeX: sim?.machineHomeX ?? 0,
          machineHomeY: sim?.machineHomeY ?? 0,
          machineParkZ: sim?.machineParkZ ?? 120,
          slowLastPartCutEnabled: settings.slowLastPartCutEnabled !== false,
        },
        grp.unplaced,
      );
      if (res.moves && res.moves.length > 0) {
        out.push({
          moves: res.moves,
          sheetW: sheet.sheetW,
          sheetH: sheet.sheetH,
          thickness: sheet.thickness,
          margin,
          safeZ,
          toolDiameter: cutTool?.diameter ?? 6,
          screwHoles: [],
        });
      }
    }
  }
  return out;
}

/** Estimate total machining cycle seconds across all nested sheets for client quoting. */
export function estimateGroupsCncSeconds(groups: NestGroup[], settings: Settings): number {
  const inputs = collectToolpathSafetyInputsForGroups(groups, settings);
  let total = 0;
  for (const inp of inputs) {
    total += estimateMovesSeconds(inp.moves);
  }
  return total;
}

function buildJobSummaryText(
  input: WorkshopPackInput,
  groups: NestGroup[],
  partCount: number,
  dxfCount: number,
  cncCount: number,
  cncWarningCount: number,
): string {
  const projName = input.project?.name?.trim() || "Untitled Project";
  const customer = input.customers?.find((c) => c.id === input.project?.customerId);
  const methods = input.settings.manufacturingMethods?.length
    ? input.settings.manufacturingMethods
    : defaultManufacturingMethods();
  const method = methods.find((m) => m.id === input.settings.activeMethodId) ?? methods[0];
  const totalSheets = groups.reduce((s, g) => s + g.sheets.length, 0);
  const totalCabinets = input.cabinets.reduce((s, c) => s + Math.max(1, c.qty || 1), 0);
  const panelsCount = (input.project?.panels ?? []).reduce((s, p) => s + Math.max(1, p.pack || 1), 0);

  const lines = [
    "========================================",
    "CNC CABINET DESIGNER PRO - WORKSHOP PACK",
    "========================================",
    `Project       : ${projName}`,
    `Client        : ${customer?.name || "-"}`,
    `Method        : ${method?.name || "Default"}`,
    `Exported      : ${new Date().toISOString()}`,
    `App Version   : v${input.appVersion || "15.0.0"}`,
    "",
    "SUMMARY",
    `Cabinets (qty): ${totalCabinets}`,
    `Loose Panels  : ${panelsCount}`,
    `Total Parts   : ${partCount}`,
    `Nested Sheets : ${totalSheets}`,
    `DXF Layouts   : ${dxfCount}`,
    `Syntec CNC    : ${cncCount}${cncWarningCount ? ` (${cncWarningCount} skipped due to validation warning)` : ""}`,
    "",
    "SHEETS BY MATERIAL",
  ];

  if (!groups.length) {
    lines.push("- No cuttable sheets generated.");
  } else {
    for (const g of groups) {
      const label = resolveSheetMatLabel(input.settings, g);
      lines.push(`- ${label} (${g.thickness}mm): ${g.sheets.length} sheet(s), ${g.unplaced} unplaced`);
    }
  }
  return lines.join("\r\n") + "\r\n";
}

export function previewWorkshopPackManifest(input: WorkshopPackInput): WorkshopPackManifest {
  const { groups, partCount, cutSheetCount, uncutSheetCount } = resolveNestGroups(input);
  const sheetCount = groups.reduce((s, g) => s + g.sheets.length, 0);
  const entries: { name: string; kind: string }[] = [
    { name: "00-job-summary.txt", kind: "summary" },
    { name: "01-cut-list.csv", kind: "cutCsv" },
    { name: "02-cut-list.html", kind: "cutHtml" },
    { name: "03-drilling-list.csv", kind: "drillCsv" },
    { name: "04-nesting-layout.csv", kind: "nestCsv" },
    { name: "05-part-labels.html", kind: "labels" },
    { name: "06-bom-report.html", kind: "bom" },
    { name: "07-client-quote.html", kind: "quote" },
    { name: "08-project-backup.json", kind: "backup" },
    { name: "09-operator-job-sheet.html", kind: "jobSheet" },
  ];
  let dxfCount = 0;
  for (const grp of groups) {
    const matSlug = safeSlug(resolveSheetMatLabel(input.settings, grp), "sheet");
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      dxfCount += 1;
      entries.push({
        name: flatZipName(`dxf-${matSlug}-sheet-${sheet.index + 1}.dxf`),
        kind: "dxf",
      });
    }
  }
  let cncCount = 0;
  let cncWarningCount = 0;
  let cncSampleWarning: string | undefined;
  if (input.includeCnc) {
    const cnc = buildCncEntries(groups, input.settings);
    cncCount = cnc.files.length;
    cncWarningCount = cnc.warningCount;
    cncSampleWarning = cnc.sampleWarning;
    for (const f of cnc.files) entries.push({ name: f.name, kind: "cnc" });
  }
  return {
    fileCount: entries.length,
    sheetCount,
    cutSheetCount,
    uncutSheetCount,
    partCount,
    dxfCount,
    cncCount,
    cncWarningCount,
    cncSampleWarning,
    entries,
  };
}

export function createWorkshopPackZip(input: WorkshopPackInput): WorkshopPackResult {
  const { groups, panels, partCount, cutSheetCount, uncutSheetCount } = resolveNestGroups(input);
  const origin = input.settings.cncSimulation?.origin ?? "bottom-left";
  const margin = Math.max(0, input.settings.sheetMargin ?? 0);
  for (const grp of groups) {
    const clampAxis = grp.clampAxis ?? (input.settings.nestDirection === "Y" ? "Y" : "X");
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      const cp = resolveSheetCutParams(sheet, input.settings);
      const audit = auditSheetPlacementsDetailed(sheet, {
        margin,
        clearance: cp.gapMm,
        origin,
        clampAxis,
      });
      if (!audit.isValid) {
        throw new Error(
          `Workshop Pack blocked: Sheet #${sheet.index + 1} (${grp.material.toUpperCase()} ${grp.thickness}mm) has ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} outside margins or overlapping. Fix them in Nesting or CNC Output first.`,
        );
      }
    }
  }
  const grain = input.grain ?? {};
  const rotation = input.rotation ?? {};
  const skip = input.skipNest ?? {};
  const size = input.sizeOverride ?? {};
  const cutList = input.cutListOverrides ?? {};

  const dxfEntries: ZipEntry[] = [];
  for (const grp of groups) {
    const matSlug = safeSlug(resolveSheetMatLabel(input.settings, grp), "sheet");
    for (const sheet of grp.sheets) {
      if (!sheet.placed.length) continue;
      dxfEntries.push({
        name: flatZipName(`dxf-${matSlug}-sheet-${sheet.index + 1}.dxf`),
        content: buildDxfForSheet(sheet, true, { bandMarkers: true, settings: input.settings }),
      });
    }
  }

  const cnc = input.includeCnc
    ? buildCncEntries(groups, input.settings, input.project?.cncState?.partOrderBySheet)
    : { files: [] as ZipEntry[], warningCount: 0, sampleWarning: undefined };

  const entries: ZipEntry[] = [
    {
      name: "00-job-summary.txt",
      content: buildJobSummaryText(input, groups, partCount, dxfEntries.length, cnc.files.length, cnc.warningCount),
    },
    {
      name: "01-cut-list.csv",
      content: cutListCsv(input.cabinets, input.settings, grain, panels, rotation, size, cutList, input.project ?? null, skip),
    },
    {
      name: "02-cut-list.html",
      content: cutListHtml(input.cabinets, input.settings, grain, panels, rotation, size, cutList, input.project ?? null, skip),
    },
    {
      name: "03-drilling-list.csv",
      content: drillingCsv(input.cabinets, input.settings, grain, panels, rotation),
    },
    {
      name: "04-nesting-layout.csv",
      content: nestingCsv(input.cabinets, input.settings, panels, grain, rotation, skip, size, cutList, input.project ?? null),
    },
    {
      name: "05-part-labels.html",
      content: stickersHtml(groups, input.settings, input.project ?? null, input.cabinets),
    },
    {
      name: "06-bom-report.html",
      content: bomReportHtml(input.cabinets, input.settings, panels, grain, input.project ?? null, input.customers ?? null, {}, rotation, skip, size),
    },
    {
      name: "07-client-quote.html",
      content: clientQuoteHtml(input.cabinets, input.settings, {
        project: input.project ?? null,
        customers: input.customers ?? null,
        panels,
        grain,
        rot: rotation,
        skip,
        size,
        cutList,
      }),
    },
    {
      name: "08-project-backup.json",
      content: projectJson(
        input.cabinets,
        input.settings,
        input.project ?? undefined,
        input.customers ?? undefined,
        input.library,
        grain,
        rotation,
        skip,
        size,
        cutList,
        input.manualSheetPlacements,
        { id: input.savedByUserId, name: input.savedByUserName },
      ),
    },
    {
      name: "09-operator-job-sheet.html",
      content: operatorJobSheetHtml({
        projectName: input.project?.name || "Untitled Project",
        clientName: input.customers?.find((c) => c.id === input.project?.customerId)?.name,
        parts: allProjectPartsMerged(
          input.cabinets,
          input.settings,
          input.project ?? null,
          grain,
          panels,
          rotation,
          skip,
          size,
          cutList,
        ),
        groups,
        settings: input.settings,
      }),
    },
    ...dxfEntries,
    ...cnc.files,
  ];

  const archive = createZipArchive(entries, { allowSubdirs: isQarnawiMethod(input.settings) });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug = safeSlug(input.project?.name || "workshop-pack", "workshop-pack");
  return {
    filename: `${slug}-workshop-pack-${dateStamp}.zip`,
    archive,
    manifest: {
      fileCount: entries.length,
      sheetCount: groups.reduce((s, g) => s + g.sheets.length, 0),
      cutSheetCount,
      uncutSheetCount,
      partCount,
      dxfCount: dxfEntries.length,
      cncCount: cnc.files.length,
      cncWarningCount: cnc.warningCount,
      cncSampleWarning: cnc.sampleWarning,
      entries: entries.map((e) => ({ name: e.name, kind: "file" })),
    },
  };
}
