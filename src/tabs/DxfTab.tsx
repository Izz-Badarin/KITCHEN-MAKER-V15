import { useEffect, useMemo, useState } from "react";
import { FileDown, FolderDown, Layers, PackageOpen, ShieldAlert, ShieldCheck, StickyNote, Tag } from "lucide-react";
import type { Cabinet, DxfLabelOptions, ManualSheetPlacementMap, PanelItem, PartMaterial, ProjectInfo, Settings } from "../types";
import { buildDxf, buildDxfFromSheets, dxfFileDefs, plyGroupMatch } from "../lib/dxf";
import { filterGroupsForExport, filterManualPlacementsForFrozenSheets, normalizeCutSheetState, skipNestSignature } from "../lib/cutSheets";
import { getSavedNesting, hydrateSavedNesting } from "../lib/savedNesting";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { DEFAULT_DXF_LABEL_OPTIONS } from "../lib/defaults";
import { allPartsMerged, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { applyManualPlacementsToGroups, auditSheetPlacementsDetailed, nestParts, nestingPartsSig, nestingSettingsSig, resolveSheetCutParams } from "../lib/nesting";
import { downloadRaw } from "../lib/export";
import { Btn, Empty, Stat } from "../components/ui";
import { LabelTemplateModal } from "../components/LabelTemplateDesigner";
import { PrintLabelsModal } from "../components/PrintLabelsModal";
import { ProductionPreflight } from "../components/ProductionPreflight";
import { collectProductionIssues, type ProductionIssue } from "../lib/preflight";
import { WorkshopAuditModal } from "../components/WorkshopAuditModal";
import { buildUnifiedWorkshopAudit } from "../lib/workshopAudit";
import { collectToolpathSafetyInputsForGroups } from "../lib/workshopPack";
import { suggestSavedRemnantsForParts } from "../lib/workshopOps";
import { emitToast } from "../lib/toast";

const TONE: Record<PartMaterial, "ok" | "warn" | "default"> = {
  plywood: "ok",
  mdf: "warn",
  back: "default",
  glass: "default",
};

export function DxfTab({
  cabinets,
  settings,
  grain = {},
  setSettings,
  panels = [],
  project = null,
  rotation = {},
  skipNest = {},
  sizeOverride = {},
  cutListOverrides = {},
  manualSheetPlacements = {},
  savedNestingScope,
  onNavigateToIssue,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  grain?: GrainOverrides;
  setSettings?: (s: Settings) => void;
  panels?: PanelItem[];
  project?: ProjectInfo | null;
  rotation?: RotationOverrides;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  savedNestingScope?: string;
  onNavigateToIssue?: (issue: ProductionIssue) => void;
}) {
  const defs = useMemo(() => dxfFileDefs(settings), [settings]);
  const [labelDesignerOpen, setLabelDesignerOpen] = useState(false);
  const [printLabelsOpen, setPrintLabelsOpen] = useState(false);
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const activeCabinets = useMemo(() => {
    if (filterGroup === "all") return cabinets;
    if (filterGroup === "__ungrouped__") return cabinets.filter((c) => !c.groupId);
    return cabinets.filter((c) => c.groupId === filterGroup);
  }, [cabinets, filterGroup]);
  const activePanels = useMemo(() => (filterGroup === "all" ? panels : []), [panels, filterGroup]);
  // cut-list manual 90° rotations are part of the input — the DXF nests the
  // rotated pieces exactly as the cut list shows them
  const parts = useMemo(
    () => allPartsMerged(activeCabinets, settings, grain, activePanels, rotation, skipNest, sizeOverride, cutListOverrides, project?.cabinetGroups),
    [activeCabinets, activePanels, settings, grain, rotation, skipNest, sizeOverride, cutListOverrides, project?.cabinetGroups],
  );
  const partsSig = useMemo(() => nestingPartsSig(parts), [parts]);
  const nestSettingsSig = useMemo(() => nestingSettingsSig(settings), [settings]);
  const cutState = useMemo(() => normalizeCutSheetState(project?.cutSheets), [project?.cutSheets]);
  const hasCutSheets = cutState.frozenSheets.length > 0 || cutState.stagedCutKeys.length > 0;
  const currentSkipSig = useMemo(() => skipNestSignature(skipNest), [skipNest]);
  const uncutParts = useMemo(() => parts.filter((p) => !p.skipNest), [parts]);
  const [hydratedNestRev, setHydratedNestRev] = useState(0);
  useEffect(() => {
    if (!savedNestingScope || getSavedNesting(savedNestingScope)) return;
    let alive = true;
    void hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (alive && snap?.groups?.length) setHydratedNestRev((r) => r + 1);
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope]);
  const savedSnap = useMemo(
    () => (savedNestingScope && filterGroup === "all" ? getSavedNesting(savedNestingScope) : null),
    [savedNestingScope, filterGroup, partsSig, nestSettingsSig, currentSkipSig, project?.cutSheets, hydratedNestRev],
  );
  const snapSkipMatches = Boolean(
    savedSnap &&
      (savedSnap.skipNestSig !== undefined
        ? savedSnap.skipNestSig === currentSkipSig
        : currentSkipSig.length === 0),
  );
  const usingSavedSnapshot = Boolean(hasCutSheets && savedSnap && savedSnap.groups.length > 0 && snapSkipMatches);
  const rawGroups = useMemo(
    () => (usingSavedSnapshot && savedSnap ? savedSnap.groups : nestParts(uncutParts, settings)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [usingSavedSnapshot, savedSnap, partsSig, nestSettingsSig, currentSkipSig],
  );
  const safeManualPlacements = useMemo(
    () => filterManualPlacementsForFrozenSheets(manualSheetPlacements, cutState.frozenSheets),
    [manualSheetPlacements, cutState.frozenSheets],
  );
  const groups = useMemo(
    () => applyManualPlacementsToGroups(rawGroups, safeManualPlacements, settings),
    [rawGroups, safeManualPlacements, settings],
  );
  const labelOpts: DxfLabelOptions = useMemo(
    () => ({ ...DEFAULT_DXF_LABEL_OPTIONS, ...(settings.dxfLabelOptions ?? {}) }),
    [settings.dxfLabelOptions],
  );
  const updateLabelOpts = (patch: Partial<DxfLabelOptions>) => {
    if (!setSettings) return;
    setSettings({ ...settings, dxfLabelOptions: { ...labelOpts, ...patch } });
  };
  const manualCount = Object.keys(safeManualPlacements).length;
  const hasOverride = parts.some((p) => p.sizeOverride);
  const [preview, setPreview] = useState<string>("");
  const [allowInvalidExport, setAllowInvalidExport] = useState(false);
  const [includeCutInExport, setIncludeCutInExport] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [pendingExport, setPendingExport] = useState<null | { mat: PartMaterial | null; labels: boolean; matId?: string | null }>(null);
  const preflightIssues = useMemo(
    () => collectProductionIssues(cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cabinets, nestSettingsSig, settings.activeMachineProfileId, settings.bodyThk, settings.mdfThk, settings.backThk, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides],
  );
  const auditReport = useMemo(() => {
    let toolpathSafetyInputs = undefined;
    try {
      toolpathSafetyInputs = collectToolpathSafetyInputsForGroups(groups, settings);
    } catch {
      toolpathSafetyInputs = undefined;
    }
    return buildUnifiedWorkshopAudit({
      cabinets,
      settings,
      panels,
      sizeOverride,
      grain,
      rotation,
      skipNest,
      cutListOverrides,
      toolpathSafetyInputs,
    });
  }, [groups, cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides]);
  const blockingIssues = preflightIssues.filter((issue) => issue.level === "error");
  const blockingFingerprint = blockingIssues.map((issue) => `${issue.area}:${issue.message}`).join("|");
  const exportBlocked = (blockingIssues.length > 0 || auditReport.blocking > 0) && !allowInvalidExport;
  useEffect(() => setAllowInvalidExport(false), [blockingFingerprint, auditReport.blocking]);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] p-6 anim-rise">
        <Empty title="Nothing to export" sub="Add cabinets (or raw panels), then export nested DXF sheets ready for your CAM pipeline." icon={<PackageOpen size={26} />} />
      </div>
    );
  }

  const matStats = (mat: PartMaterial, matId?: string | null) => {
    // plywood AND veneer-back use the shared rule-J match (default "def"
    // group → project-default file) — keeps the table in sync with buildDxf
    const gs = groups.filter((g) => {
      if (g.material !== mat) return false;
      if (mat === "plywood" || mat === "back") return plyGroupMatch(g, matId, settings.defaultPlyId);
      return true;
    });
    const sheets = gs.reduce((a, g) => a + g.sheets.length, 0);
    const parts = gs.reduce((a, g) => a + g.partCount, 0);
    const util = gs.length ? gs.reduce((a, g) => a + g.avgUtil, 0) / gs.length : 0;
    const thks = gs.map((g) => g.thickness).join(" / ");
    return { sheets, parts, util, thks };
  };

  const redPlacementBlock = useMemo(() => {
    const filterOrigin = settings.cncSimulation?.origin ?? "bottom-left";
    const margin = Math.max(0, settings.sheetMargin ?? 0);
    const targetGroups = hasCutSheets ? filterGroupsForExport(groups, cutState, includeCutInExport) : groups;
    for (const g of targetGroups) {
      const clampAxis = g.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of g.sheets) {
        const cp = resolveSheetCutParams(s, settings);
        const audit = auditSheetPlacementsDetailed(s, {
          margin,
          clearance: cp.gapMm,
          origin: filterOrigin,
          clampAxis,
        });
        if (!audit.isValid) {
          return `DXF export blocked: Sheet #${s.index + 1} (${g.material.toUpperCase()} ${g.thickness}mm) has ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} outside margins or overlapping. Fix in Nesting or CNC Output first.`;
        }
      }
    }
    return null;
  }, [groups, hasCutSheets, cutState, includeCutInExport, settings]);

  const doExport = (mat: PartMaterial | null, labels: boolean, matId?: string | null, bypassAudit = false) => {
    const filterCut = hasCutSheets && !includeCutInExport;
    const exportGroups = hasCutSheets ? filterGroupsForExport(groups, cutState, includeCutInExport) : groups;
    // Hard placement guard: never allow exporting draft red sheets (even with Export Anyway)
    const origin = settings.cncSimulation?.origin ?? "bottom-left";
    const margin = Math.max(0, settings.sheetMargin ?? 0);
    const targetAuditGroups =
      mat === null
        ? exportGroups
        : exportGroups.filter((g) => {
            if (g.material !== mat) return false;
            if (mat === "plywood" || mat === "back") return plyGroupMatch(g, matId ?? null, settings.defaultPlyId);
            return true;
          });
    let tightMarginCount = 0;
    for (const g of targetAuditGroups) {
      const clampAxis = g.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      for (const s of g.sheets) {
        const cp = resolveSheetCutParams(s, settings);
        const audit = auditSheetPlacementsDetailed(s, {
          margin,
          clearance: cp.gapMm,
          origin,
          clampAxis,
          bitDiameter: cp.bitMm,
        });
        if (!audit.isValid) {
          const msg = `DXF export blocked: Sheet #${s.index + 1} (${g.material.toUpperCase()} ${g.thickness}mm) has ${audit.totalConflicts} red part${audit.totalConflicts === 1 ? "" : "s"} outside margins or overlapping.`;
          emitToast(msg, "err");
          setPreview(msg);
          return;
        }
        if (audit.hasTightMarginWarning) tightMarginCount++;
      }
    }
    if (tightMarginCount > 0) {
      emitToast(`Note: ${tightMarginCount} back sheet(s) use reduced edge margin. Verify clamps before cutting.`, "warn");
    }
    if (exportBlocked && !bypassAudit) {
      setPendingExport({ mat, labels, matId });
      setAuditOpen(true);
      setPreview("DXF export paused by pre-export audit. Review the report or choose Export Anyway.");
      return;
    }
    const labelArg: boolean | DxfLabelOptions = labels ? labelOpts : false;
    if (mat === null) {
      let made = 0;
      const skipped: string[] = [];
      defs.forEach((d) => {
        if (hasCutSheets) {
          const matching = exportGroups.filter((g) => {
            if (g.material !== d.material) return false;
            if (d.material === "plywood" || d.material === "back") return plyGroupMatch(g, d.matId, settings.defaultPlyId);
            return true;
          });
          const refs = matching.flatMap((g) => g.sheets.map((sheet) => ({ key: g.key, sheet })));
          if (!refs.length) {
            skipped.push(`${d.title}${filterCut ? " (all cut)" : ""}`);
            return;
          }
          const suffix = filterCut ? "_uncut" : "";
          downloadRaw(
            `${d.filename}${suffix}${labels ? "" : "_nolabel"}.dxf`,
            buildDxfFromSheets(refs, settings, labelArg),
          );
          made++;
          return;
        }
        const st = matStats(d.material, d.matId);
        if (st.sheets === 0) {
          skipped.push(d.title); // a 0-sheet DXF is just a header — it opens EMPTY
          return;
        }
        downloadRaw(
          `${d.filename}${labels ? "" : "_nolabel"}.dxf`,
          buildDxf(activeCabinets, settings, d.material, labelArg, grain, d.matId, activePanels, rotation, skipNest, sizeOverride, filterGroup === "all" ? safeManualPlacements : {}, cutListOverrides, project?.cabinetGroups),
        );
        made++;
      });
      setPreview(
        `Exported ${made} DXF file(s)${filterCut ? " (uncut sheets only)" : hasCutSheets ? " (incl. frozen cut sheets)" : ""}${labels ? "" : " without labels"}${skipped.length ? ` · skipped ${skipped.length} empty file(s): ${skipped.join(", ")}` : ""}.`,
      );
      return;
    }
    const def = defs.find((d) => d.material === mat && d.matId === (matId ?? null))!;
    if (hasCutSheets) {
      const matching = exportGroups.filter((g) => {
        if (g.material !== mat) return false;
        if (mat === "plywood" || mat === "back") return plyGroupMatch(g, def.matId, settings.defaultPlyId);
        return true;
      });
      const refs = matching.flatMap((g) => g.sheets.map((sheet) => ({ key: g.key, sheet })));
      if (!refs.length) {
        setPreview(
          filterCut
            ? `All sheets in ${def.title} are marked Cut — check 'Include cut sheets' to export them.`
            : `Nothing to cut from ${def.title}.`,
        );
        return;
      }
      const suffix = filterCut ? "_uncut" : "";
      const name = `${def.filename}${suffix}${labels ? "" : "_nolabel"}.dxf`;
      downloadRaw(name, buildDxfFromSheets(refs, settings, labelArg));
      setPreview(
        `Exported ${name} — ${refs.length} ${filterCut ? "uncut " : ""}sheet(s)${labels ? "" : " (no labels)"}.`,
      );
      return;
    }
    const st = matStats(mat, def.matId);
    if (st.sheets === 0) {
      setPreview(`Nothing to cut from ${def.title} — the file was skipped (a 0-sheet DXF opens empty).`);
      return;
    }
    const name = `${def.filename}${labels ? "" : "_nolabel"}.dxf`;
    downloadRaw(
      name,
      buildDxf(activeCabinets, settings, mat, labelArg, grain, def.matId, activePanels, rotation, skipNest, sizeOverride, filterGroup === "all" ? safeManualPlacements : {}, cutListOverrides, project?.cabinetGroups),
    );
    setPreview(
      `Exported ${name} — ${st.sheets} sheet(s), ${st.parts} parts, avg util ${(st.util * 100).toFixed(1)}%${labels ? "" : " (no labels)"}.`,
    );
  };

  return (
    <div className="cad-pane shrink-0 rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden anim-rise">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <FolderDown size={15} className="text-sky-600 dark:text-sky-400" />
          <span className="font-display font-semibold text-ink-100">DXF Export — Flat Layout ({defs.length} files by material)</span>
          {manualCount > 0 && (
            <span className="rounded-[3px] border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-700 dark:text-sky-300">
              {manualCount} manual layout{manualCount === 1 ? "" : "s"} synced
            </span>
          )}
          {redPlacementBlock && (
            <span className="rounded-[3px] border border-red-500/60 bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:text-red-300">
              Red parts — DXF blocked
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {projectGroups.length > 0 && (
            <select
              className="inp !w-auto !py-1 !px-2 text-[11.5px]"
              aria-label="Filter DXF exports by project group"
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              title="Only export DXF layouts for cabinets in this group"
            >
              <option value="all">All groups</option>
              {projectGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
              <option value="__ungrouped__">Ungrouped</option>
            </select>
          )}
          <Btn
            size="sm"
            variant={auditReport.blocking > 0 ? "danger" : auditReport.warnings > 0 ? "warn" : "default"}
            onClick={() => {
              setPendingExport(null);
              setAuditOpen(true);
            }}
            title="Run unified pre-export geometry, material, and CNC toolpath safety audit"
          >
            {auditReport.blocking > 0 ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />} {auditReport.label}
          </Btn>
          <Btn size="sm" onClick={() => setPrintLabelsOpen(true)} disabled={groups.length === 0} title="Choose label size, Thermal Roll vs A4 Grid, and sheets to print in cut order">
            <StickyNote size={13} /> Print Labels
          </Btn>
          {setSettings && (
            <Btn size="sm" onClick={() => setLabelDesignerOpen(true)} title="Customize label template, Arabic RTL, banding arrows, and sheet mini-map">
              <Tag size={13} /> Labels
            </Btn>
          )}
          {hasCutSheets && (
            <label
              className={`cad-toolbtn cursor-pointer border text-[11px] ${
                includeCutInExport ? "active" : "border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/10"
              }`}
              title="By default DXF exports skip sheets marked Cut"
            >
              <input
                type="checkbox"
                className="chk !h-3.5 !w-3.5"
                checked={includeCutInExport}
                onChange={(e) => setIncludeCutInExport(e.target.checked)}
              />
              Include cut sheets ({cutState.stagedCutKeys.length})
            </label>
          )}
          {setSettings && (
            <label
              className={`cad-toolbtn cursor-pointer border text-[11px] ${
                settings.bandMarkers !== false
                  ? "active"
                  : "border-slate-200 dark:border-white/[0.08]"
              }`}
              title="Edge-banding arrows: 3 small triangle arrowheads per banded edge on the BANDING layer — uncheck to export DXF without them"
            >
              <input
                type="checkbox"
                className="chk !h-3.5 !w-3.5"
                checked={settings.bandMarkers !== false}
                onChange={(e) => setSettings({ ...settings, bandMarkers: e.target.checked })}
              />
              Edge Arrows (BANDING layer)
            </label>
          )}
        </div>
      </div>

      <div className="p-2.5 sm:p-4 space-y-4">
        {redPlacementBlock && (
          <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-red-500/60 bg-red-50 dark:border-red-400/50 dark:bg-red-950/40 px-3 py-2 text-[11.5px] font-medium text-red-900 dark:text-red-100">
            <ShieldAlert size={14} className="text-red-600 dark:text-red-400 shrink-0" />
            <span>{redPlacementBlock}</span>
          </div>
        )}
        {(() => {
          const rem = suggestSavedRemnantsForParts(uncutParts, settings.offcutLibrary, settings);
          const libCount = settings.offcutLibrary?.length ?? 0;
          const alreadyActive = settings.useSavedOffcuts === true;
          if (rem.suggestions.length > 0 && !alreadyActive) {
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-emerald-500/35 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-500/10 px-3 py-2 text-[11.5px] text-emerald-950 dark:text-emerald-100">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    <strong>{rem.suggestions.length}</strong> saved remnant{rem.suggestions.length === 1 ? "" : "s"} match{" "}
                    <strong className="font-mono tabular-nums">{rem.totalMatchedParts}</strong> part{rem.totalMatchedParts === 1 ? "" : "s"} ·{" "}
                    <strong className="font-mono tabular-nums">{rem.totalAreaSavedSqM.toFixed(2)} m²</strong> saved
                  </span>
                </div>
                {setSettings && (
                  <Btn
                    size="sm"
                    variant="ok"
                    onClick={() => {
                      setSettings({ ...settings, useSavedOffcuts: true });
                      emitToast(`Applied ${rem.suggestions.length} saved remnant${rem.suggestions.length === 1 ? "" : "s"} before full stock sheets.`, "ok");
                    }}
                  >
                    Apply Remnants
                  </Btn>
                )}
              </div>
            );
          }
          return (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0d1626] px-3 py-1.5 text-[11px] text-ink-300">
              <div className="flex items-center gap-2 tabular-nums">
                <Layers size={12} className="text-ink-400 shrink-0" />
                <span>
                  <strong className="text-ink-100">Remnants:</strong>{" "}
                  {libCount === 0
                    ? "0 saved · add stock or click any green offcut on Nesting sheets to reuse leftovers before full boards"
                    : alreadyActive
                      ? `${libCount} saved · remnant-first packing active for DXF output`
                      : `${libCount} saved · no current part fits existing remnant stock`}
                </span>
              </div>
            </div>
          );
        })()}
        {hasOverride && (
          <div className="flex items-start gap-2 rounded-[4px] border border-amber-500/35 dark:border-amber-400/40 bg-amber-50 dark:bg-amber-400/10 px-3 py-2 text-[12px] text-amber-900 dark:text-amber-200">
            <Layers size={15} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <b>Nest-only size overrides active.</b> Some exported parts are cut at edited sizes that <b>don't match the 3D model</b> — these
              sheets reflect the overridden Length/Width, not the cabinet geometry. Verify before cutting.
            </span>
          </div>
        )}

        <ProductionPreflight issues={preflightIssues} onNavigate={onNavigateToIssue} />
        {blockingIssues.length > 0 && (
          <label className="flex cursor-pointer items-start gap-2 rounded-[4px] border border-red-500/30 dark:border-red-400/20 bg-red-50 dark:bg-red-400/[0.04] p-2.5 text-[11px] text-red-800 dark:text-red-100">
            <input type="checkbox" className="chk mt-0.5" checked={allowInvalidExport} onChange={(e) => setAllowInvalidExport(e.target.checked)} />
            I reviewed the blocking issues and want to export anyway
          </label>
        )}

        <div className="rounded-[4px] border border-sky-500/30 dark:border-sky-400/20 bg-sky-50 dark:bg-sky-400/[0.05] px-3.5 py-2.5 text-[12px] text-sky-900 dark:text-sky-200/90 leading-relaxed">
          <span className="font-semibold">DXF Layers:</span> CUT · CLAMP_HOLES · SHELF_HOLES · SLIDE_HOLES · DRAWER_GROOVE · SHEET · LABEL
          {settings.bandMarkers !== false ? " · BANDING (edge arrows ON)" : ""}.
          Units mm, AutoCAD R12-compatible (LINE / CIRCLE / TEXT). Sheets tiled N columns × 5 rows with 10mm clamping holes in free areas (≥300mm apart). Ø35 hinge cups &amp; screw holes stay out of the DXF.
        </div>

        {/* Custom DXF LABEL Layer Options */}
        <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101a] px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-100">
              <Tag size={13} className="text-sky-600 dark:text-sky-400" />
              DXF Part Labels (LABEL layer)
            </div>
            {setSettings && (
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-ink-200">
                  <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={labelOpts.enabled}
                    onChange={(e) => updateLabelOpts({ enabled: e.target.checked })} />
                  Include Labels in “With Labels” DXF
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-ink-300">
                  <span>Text Scale</span>
                  <select className="inp !w-auto !py-0.5 !px-1.5 text-[11px] font-mono" value={String(labelOpts.fontScale ?? 1)}
                    onChange={(e) => updateLabelOpts({ fontScale: Number(e.target.value) || 1 })}>
                    <option value="0.7">0.7×</option>
                    <option value="0.85">0.85×</option>
                    <option value="1">1.0×</option>
                    <option value="1.2">1.2×</option>
                    <option value="1.4">1.4×</option>
                  </select>
                </label>
              </div>
            )}
          </div>
          {setSettings && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {(
                [
                  ["partIndex", "Part #"],
                  ["groupName", "Group Name"],
                  ["cabName", "Cabinet"],
                  ["partName", "Part Name"],
                  ["dimensions", "W × H Dimensions"],
                  ["material", "Material & Thk"],
                  ["banding", "Edge Banding"],
                  ["grain", "Grain Direction"],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border px-2 py-1 transition-colors ${
                  labelOpts[field] && labelOpts.enabled
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 text-ink-300 opacity-75"
                }`}>
                  <input type="checkbox" className="chk !h-3 !w-3" disabled={!labelOpts.enabled}
                    checked={Boolean(labelOpts[field])}
                    onChange={(e) => updateLabelOpts({ [field]: e.target.checked })} />
                  {label}
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex gap-2 flex-wrap">
            {defs.map((d) => (
              <Btn key={d.filename} variant={exportBlocked ? "warn" : TONE[d.material]} title={exportBlocked ? "Blocking audit issues — click to review in Audit modal" : undefined} onClick={() => doExport(d.material, true, d.matId)}>
                <FileDown size={14} /> {d.title} DXF {labelOpts.enabled ? "" : "(Labels Off)"}
              </Btn>
            ))}
            <Btn variant={exportBlocked ? "warn" : "primary"} title={exportBlocked ? "Blocking audit issues — click to review in Audit modal" : undefined} onClick={() => doExport(null, true)}>
              <Layers size={14} /> All {defs.length} files
            </Btn>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {defs.map((d) => (
              <Btn key={d.filename + "nl"} size="sm" variant={exportBlocked ? "warn" : TONE[d.material]} title={exportBlocked ? "Blocking audit issues — click to review in Audit modal" : undefined} onClick={() => doExport(d.material, false, d.matId)}>
                {d.title} (no labels)
              </Btn>
            ))}
            <Btn size="sm" variant={exportBlocked ? "warn" : "default"} title={exportBlocked ? "Blocking audit issues — click to review in Audit modal" : undefined} onClick={() => doExport(null, false)}>
              All {defs.length} (no labels)
            </Btn>
          </div>
        </div>

        <div className="flex gap-2.5 flex-wrap">
          {groups.map((g) => (
            <Stat
              key={g.key}
              label={g.key}
              value={`${g.sheets.length}`}
              unit={`sheet(s) · ${(g.avgUtil * 100).toFixed(0)}% util`}
              tone={g.material === "mdf" ? "#fbbf24" : g.material === "back" ? "#94a3b8" : "#6ee7b7"}
            />
          ))}
        </div>

        {preview && (
          <div className="rounded-[4px] border border-teal-500/35 dark:border-teal-400/25 bg-teal-50 dark:bg-teal-400/[0.06] px-3.5 py-2.5 text-[12px] text-teal-800 dark:text-teal-200">
            {preview}
          </div>
        )}

        <div className="overflow-x-auto overflow-y-hidden rounded-[4px] border border-slate-200 dark:border-white/[0.08]">
          <table className="tbl w-full min-w-[560px]">
            <thead>
              <tr><th>File</th><th>Contents</th><th className="!text-right">Sheets</th><th className="!text-right">Parts</th><th className="!text-right">Avg util</th></tr>
            </thead>
            <tbody className="bg-white dark:bg-[#0b121e]">
              {defs.map((d) => {
                const st = matStats(d.material, d.matId);
                return (
                  <tr key={d.filename}>
                    <td className="font-mono text-sky-700 dark:text-sky-300">{d.filename}.dxf</td>
                    <td className="text-ink-300">
                      {d.title} {st.thks ? `${st.thks}mm` : ""}
                      {d.material === "plywood" ? " — carcass, shelves, kicks, drawer boxes" : d.material === "mdf" ? " — doors & drawer fronts" : " — back panels & drawer bottoms"}
                    </td>
                    <td className="!text-right font-mono">{st.sheets}</td>
                    <td className="!text-right font-mono">{st.parts}</td>
                    <td className="!text-right font-mono text-teal-700 dark:text-teal-300">{st.sheets ? `${(st.util * 100).toFixed(1)}%` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {setSettings && (
        <LabelTemplateModal
          open={labelDesignerOpen}
          onClose={() => setLabelDesignerOpen(false)}
          settings={settings}
          setSettings={setSettings}
          projectName={project?.name}
        />
      )}
      <PrintLabelsModal
        open={printLabelsOpen}
        onClose={() => setPrintLabelsOpen(false)}
        groups={groups}
        settings={settings}
        setSettings={setSettings}
        project={project}
        cabinets={cabinets}
        onOpenTemplateDesigner={setSettings ? () => setLabelDesignerOpen(true) : undefined}
      />
      <WorkshopAuditModal
        open={auditOpen}
        onClose={() => {
          setAuditOpen(false);
          setPendingExport(null);
        }}
        report={auditReport}
        onNavigate={(issue) => {
          setAuditOpen(false);
          setPendingExport(null);
          if (issue.targetTab && issue.targetTab !== "cnc") {
            onNavigateToIssue?.({ ...issue, targetTab: issue.targetTab });
          }
        }}
        onProceedExport={
          pendingExport
            ? () => {
                const req = pendingExport;
                setAllowInvalidExport(true);
                setAuditOpen(false);
                setPendingExport(null);
                doExport(req.mat, req.labels, req.matId, true);
              }
            : undefined
        }
        exportLabel="Export DXF Anyway"
      />
    </div>
  );
}
