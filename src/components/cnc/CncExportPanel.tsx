import { useMemo, useState } from "react";
import { AlertCircle, Check, Clipboard, Cpu, Download, FileArchive, FileCode2, ShieldCheck } from "lucide-react";
import type { CncController, CncWorkflowMode, MachineToolProfile, Part, Settings } from "../../types";
import type { Sheet } from "../../lib/nesting";
import type { CncValidationReport } from "../../lib/cncValidation";
import { SYNTEC_E60_VERIFIED_MACHINE_ID } from "../../lib/atcTools";
import { cncProgramExtension, cncProgramFormatLabel } from "../../lib/gcode";
import { buildSheetMachiningIR, postProcessorRegistry } from "../../lib/postProcessors";
import { toSyntecCrlf } from "../../lib/syntecPostProcessor";
import { formatCncSheetFilename, formatCncSheetLabel } from "../../lib/defaults";
import { downloadRaw } from "../../lib/export";
import { isQarnawiMethod, QARNAWI_ZIP_BATCH_THRESHOLD } from "../../lib/qarnawiZipLayout";
import { Btn } from "../ui";

export function CncExportPanel({
  mode,
  profile,
  postController,
  onChangePostController,
  settings,
  sheet,
  allSheets,
  activePart,
  clampAxis,
  program,
  programExtension,
  validationReport,
  workOffset,
  acknowledged,
  setAcknowledged,
  batchAcknowledged,
  setBatchAcknowledged,
  rpmVerified,
  onDownloadCurrent,
  onDownloadAllSheets,
  totalProjectSheets,
  onDownloadAllProjectZip,
  onUseReadySyntecPreset,
  batchExportMessage,
  estimatedSeconds,
  sheetLabel,
  cutSheetCount = 0,
  includeCutSheets = false,
  onChangeIncludeCutSheets,
  exportableMaterialCount,
  exportableProjectCount,
  exportRevisionHash,
  isExportStale = false,
  onValidateProgram,
  onCopyNc,
  materialZipBlockedReason,
  projectZipBlockedReason,
  onJumpToRed,
  onPullInside,
  onUndoPlacement,
  canUndoPlacement = false,
}: {
  mode: CncWorkflowMode;
  profile: MachineToolProfile | undefined;
  postController: CncController;
  onChangePostController: (ctrl: CncController) => void;
  settings: Settings;
  sheet: Sheet | null;
  allSheets: Sheet[];
  activePart: Part | null;
  clampAxis: "X" | "Y";
  program: string;
  programExtension: string;
  validationReport: CncValidationReport;
  workOffset: string;
  acknowledged: boolean;
  setAcknowledged: (v: boolean) => void;
  batchAcknowledged: boolean;
  setBatchAcknowledged: (v: boolean) => void;
  rpmVerified: boolean;
  onDownloadCurrent: () => void;
  onDownloadAllSheets: () => void;
  totalProjectSheets?: number;
  onDownloadAllProjectZip?: () => void;
  onUseReadySyntecPreset?: () => void;
  batchExportMessage: string;
  estimatedSeconds: number | null;
  sheetLabel?: string;
  cutSheetCount?: number;
  includeCutSheets?: boolean;
  onChangeIncludeCutSheets?: (v: boolean) => void;
  exportableMaterialCount?: number;
  exportableProjectCount?: number;
  exportRevisionHash?: string;
  isExportStale?: boolean;
  onValidateProgram?: () => void;
  onCopyNc?: () => Promise<string | null | void> | void;
  materialZipBlockedReason?: string | null;
  projectZipBlockedReason?: string | null;
  onJumpToRed?: () => void;
  onPullInside?: () => void;
  onUndoPlacement?: () => void;
  canUndoPlacement?: boolean;
}) {
  const resolvedSheetLabel = sheetLabel ?? (sheet ? formatCncSheetLabel(settings, sheet, sheet.index) : "Sheet 1");
  const [copyMsg, setCopyMsg] = useState("");
  const allDialects = useMemo(() => postProcessorRegistry.listProfiles(), []);
  const [dialectQuery, setDialectQuery] = useState("");
  const [selectedDialectId, setSelectedDialectId] = useState(() => {
    const exact = allDialects.find((d) => d.model.toLowerCase().includes("syntec 6ma atc"));
    const fallback = allDialects.find((d) => d.model.toLowerCase().includes("syntec 6ma"));
    return exact?.id ?? fallback?.id ?? allDialects[0]?.id ?? "";
  });
  const [flipSide, setFlipSide] = useState<"front" | "back">("front");
  const [showDialectDiff, setShowDialectDiff] = useState(false);
  const [compareDialectId, setCompareDialectId] = useState(() => {
    const biesse = allDialects.find((d) => d.vendor.toLowerCase().includes("biesse"));
    return biesse?.id ?? allDialects[1]?.id ?? allDialects[0]?.id ?? "";
  });

  const filteredDialects = useMemo(() => {
    const q = dialectQuery.trim().toLowerCase();
    if (!q) return allDialects;
    return allDialects.filter((d) => `${d.vendor} ${d.model} ${d.family} ${d.fileExtension}`.toLowerCase().includes(q));
  }, [allDialects, dialectQuery]);

  const dialectOutput = useMemo(() => {
    if (!sheet) return null;
    const id = filteredDialects.some((d) => d.id === selectedDialectId)
      ? selectedDialectId
      : (filteredDialects[0]?.id ?? allDialects[0]?.id);
    if (!id) return null;
    try {
      const ir = buildSheetMachiningIR(sheet, settings, flipSide, clampAxis);
      return postProcessorRegistry.emit(ir, id);
    } catch {
      return null;
    }
  }, [sheet, settings, flipSide, clampAxis, selectedDialectId, filteredDialects, allDialects]);

  const compareOutput = useMemo(() => {
    if (!showDialectDiff || !sheet || !compareDialectId) return null;
    try {
      const ir = buildSheetMachiningIR(sheet, settings, flipSide, clampAxis);
      return postProcessorRegistry.emit(ir, compareDialectId);
    } catch {
      return null;
    }
  }, [showDialectDiff, sheet, settings, flipSide, clampAxis, compareDialectId]);

  const handleCopy = async () => {
    if (!program) return;
    if (onCopyNc) {
      try {
        const res = await onCopyNc();
        if (typeof res === "string" && res) setCopyMsg(res);
      } catch (err) {
        setCopyMsg(`Copy failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(program);
      setCopyMsg("NC program copied to clipboard.");
    } catch (err) {
      setCopyMsg(`Copy failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const canSingleExport = validationReport.canExport && Boolean(program) && acknowledged;
  const canMaterialZipExport = validationReport.canExport && !materialZipBlockedReason && rpmVerified && batchAcknowledged && mode === "nesting" && allSheets.length > 0;
  const canProjectZipExport = validationReport.canExport && !projectZipBlockedReason && rpmVerified && batchAcknowledged && mode === "nesting" && (exportableProjectCount ?? totalProjectSheets ?? 0) > 0;

  return (
    <div className="space-y-3 p-3">
      {/* Machine & Dialect Card */}
      <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-ink-100">Active Target Post-Processor</span>
          <span className="rounded-[3px] border border-sky-500/30 bg-sky-50 dark:bg-sky-400/10 px-1.5 py-0.5 font-mono text-[9.5px] text-sky-700 dark:text-sky-300">
            {programExtension || cncProgramExtension(postController)}
          </span>
        </div>
        <div className="text-[10.5px] text-ink-300">
          Machine: <strong className="text-ink-100">{profile?.name ?? "None"}</strong>
          {profile?.controllerModel && <span className="text-ink-400"> · {profile.controllerModel}</span>}
        </div>
        {profile?.extensionDrillUnit?.enabled && (
          <div className="rounded-[3px] border border-teal-500/30 bg-teal-50/70 dark:bg-teal-400/[0.08] px-2 py-1 text-[10px] text-teal-800 dark:text-teal-200">
            Extension Drill Unit Active: 9V + 6H spindles (T101–T115) included in post output
          </div>
        )}
        <label className="block text-[10px] text-ink-400">Controller Format
          <select className="inp mt-1 text-[11px]" value={postController} onChange={(e) => onChangePostController(e.target.value as CncController)}>
            <option value="syntec-atc">Syntec E60 / Syntec-MM-Arcs-ATC (*.TXT)</option>
            <option value="artcam-atc">ArtCAM ATC Single-Tool (*.TXT)</option>
            <option value="iso-tap">ISO Standard G-code (*.tap)</option>
            <option value="grbl">GRBL (*.nc)</option>
            <option value="mach3">Mach3 (*.nc)</option>
            <option value="linuxcnc">LinuxCNC (*.nc)</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-ink-400 tabular-nums">
          <span>Format: {cncProgramFormatLabel(postController)}</span>
          {estimatedSeconds != null && <span>· Cycle: {Math.floor(estimatedSeconds / 60)}m {Math.round(estimatedSeconds % 60)}s</span>}
          <span>· Lines: {program ? program.split(/\r?\n/).length : 0}</span>
          {exportRevisionHash && <span>· Rev: {exportRevisionHash}</span>}
        </div>
      </div>

      {isExportStale && (
        <div className="rounded-[5px] border border-amber-500/45 bg-amber-50 dark:bg-amber-500/[0.1] px-2.5 py-2 text-[10.5px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2" role="status">
          <span>Inputs changed since last validation/export — review checks before downloading.</span>
          {onValidateProgram && (
            <Btn size="sm" variant="default" className="!py-0.5 !px-2 text-[10px] shrink-0" onClick={onValidateProgram}>
              Re-validate
            </Btn>
          )}
        </div>
      )}

      {/* Validation Status */}
      {!validationReport.canExport ? (
        <div className="rounded-[5px] border border-red-500/40 bg-red-50 dark:bg-red-500/[0.08] p-2.5 text-[11px] text-red-800 dark:text-red-200 space-y-2" role="alert">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle size={13} /> Export Blocked ({validationReport.errors.length} error{validationReport.errors.length === 1 ? "" : "s"})
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[10.5px]">
            {validationReport.errors.slice(0, 4).map((e) => (
              <li key={e.id}>{e.title}: {e.message}</li>
            ))}
          </ul>
          {onUseReadySyntecPreset && profile?.id !== SYNTEC_E60_VERIFIED_MACHINE_ID && (!profile || profile.rapidRate <= 0 || profile.tools.some((t) => t.enabled && t.maxStepDown <= 0)) && (
            <Btn size="sm" variant="primary" onClick={onUseReadySyntecPreset}>
              <Cpu size={12} /> Switch to Ready Syntec E60 Preset
            </Btn>
          )}
          {(onJumpToRed || onPullInside || onUndoPlacement) && (materialZipBlockedReason || projectZipBlockedReason || validationReport.errors.some((e) => e.code === "PLACEMENT_CONFLICT" || e.message.startsWith("Placement conflict:"))) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {onJumpToRed && (
                <Btn size="sm" variant="danger" onClick={onJumpToRed}>
                  Jump to Red
                </Btn>
              )}
              {onPullInside && (
                <Btn size="sm" variant="default" onClick={onPullInside}>
                  Pull Inside Sheet
                </Btn>
              )}
              {onUndoPlacement && (
                <Btn size="sm" variant="ghost" disabled={!canUndoPlacement} onClick={onUndoPlacement}>
                  Undo
                </Btn>
              )}
            </div>
          )}
        </div>
      ) : (materialZipBlockedReason || projectZipBlockedReason) ? (
        <div className="rounded-[5px] border border-red-500/40 bg-red-50 dark:bg-red-500/[0.08] p-2.5 text-[11px] text-red-800 dark:text-red-200 space-y-2" role="alert">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle size={13} /> Batch ZIP Blocked
          </div>
          <p className="text-[10.5px] leading-snug">{projectZipBlockedReason || materialZipBlockedReason}</p>
          <div className="flex flex-wrap gap-1.5">
            {onJumpToRed && (
              <Btn size="sm" variant="danger" onClick={onJumpToRed}>
                Jump to Red
              </Btn>
            )}
            {onUndoPlacement && (
              <Btn size="sm" variant="ghost" disabled={!canUndoPlacement} onClick={onUndoPlacement}>
                Undo
              </Btn>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-[5px] border border-teal-500/35 bg-teal-50 dark:bg-teal-400/[0.08] px-2.5 py-2 text-[11px] text-teal-900 dark:text-teal-200 space-y-1">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck size={14} className="shrink-0" />
            <span>
              Configured checks passed{validationReport.warnings.length > 0 ? ` (${validationReport.warnings.length} warning${validationReport.warnings.length === 1 ? "" : "s"})` : ""}.
            </span>
          </div>
          <div className="pl-[22px] text-[10px] text-teal-800/90 dark:text-teal-200/85">
            {validationReport.notVerifiedChecks.length > 0
              ? `Review ${validationReport.notVerifiedChecks.length} NOT VERIFIED item(s) and confirm operator sign-off below. `
              : "Confirm operator sign-off below before downloading. "}
            {mode === "nesting" && allSheets.length > 1 && "Batch ZIPs include export-manifest.json and _BIT4/_BIT6 filenames."}
          </div>
          {mode === "nesting" && isQarnawiMethod(settings) && (
            <div className="pl-[22px] text-[10px] text-sky-800 dark:text-sky-200/90">
              ZIP folders: <strong>polybords</strong>, <strong>vanner back</strong>, <strong>MDF</strong> (materials over {QARNAWI_ZIP_BATCH_THRESHOLD} sheets split into <code>1-9</code>, <code>10-19</code>, <code>20-29</code>…).
            </div>
          )}
        </div>
      )}

      {/* Safety Acknowledgements */}
      <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-2.5 space-y-2">
        <label className="flex items-start gap-2 text-[10.5px] leading-snug text-ink-200 cursor-pointer">
          <input type="checkbox" className="chk mt-0.5 !h-3.5 !w-3.5" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
          <span>
            I verified the <strong>{postController}</strong> post, work offset (<strong>{workOffset}</strong>), active tools, safe Z, and stock hold-down for{" "}
            {mode === "point-to-point" ? (activePart?.name ?? "this panel") : resolvedSheetLabel}.
          </span>
        </label>
        {mode === "nesting" && ((totalProjectSheets ?? allSheets.length) > 1 || allSheets.length > 1) && (
          <label className="flex items-start gap-2 text-[10.5px] leading-snug text-ink-200 cursor-pointer">
            <input type="checkbox" className="chk mt-0.5 !h-3.5 !w-3.5" checked={batchAcknowledged} onChange={(e) => setBatchAcknowledged(e.target.checked)} />
            <span>I verified layouts and clamp/vacuum hold-down across all {totalProjectSheets ?? allSheets.length} sheets for batch export.</span>
          </label>
        )}

        {mode === "nesting" && cutSheetCount > 0 && onChangeIncludeCutSheets && (
          <label className="flex items-center gap-2 text-[10.5px] text-ink-200 cursor-pointer rounded-[4px] border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/10 px-2 py-1">
            <input
              type="checkbox"
              className="chk !h-3.5 !w-3.5"
              checked={includeCutSheets}
              onChange={(e) => onChangeIncludeCutSheets(e.target.checked)}
            />
            <span>Include {cutSheetCount} sheet{cutSheetCount === 1 ? "" : "s"} marked Cut in batch ZIP exports</span>
          </label>
        )}

        <div className="flex flex-wrap gap-1.5 pt-1">
          <Btn size="sm" variant="primary" disabled={!canSingleExport} onClick={onDownloadCurrent}>
            <Download size={12} /> {mode === "point-to-point" ? "Export Panel NC" : `Download ${resolvedSheetLabel} (${programExtension || cncProgramExtension(postController)})`}
          </Btn>
          {mode === "nesting" && (
            <Btn
              size="sm"
              disabled={!canMaterialZipExport || (exportableMaterialCount ?? allSheets.length) === 0}
              title={materialZipBlockedReason ?? undefined}
              onClick={onDownloadAllSheets}
            >
              <FileArchive size={12} /> Material ZIP ({exportableMaterialCount ?? allSheets.length}{cutSheetCount > 0 && !includeCutSheets ? " uncut" : ""})
            </Btn>
          )}
          {mode === "nesting" && onDownloadAllProjectZip && (totalProjectSheets ?? allSheets.length) > allSheets.length && (
            <Btn
              size="sm"
              variant="ok"
              disabled={!canProjectZipExport}
              title={projectZipBlockedReason ?? undefined}
              onClick={onDownloadAllProjectZip}
            >
              <FileArchive size={12} /> All Project Sheets ZIP ({exportableProjectCount ?? totalProjectSheets}{cutSheetCount > 0 && !includeCutSheets ? " uncut" : ""})
            </Btn>
          )}
          <Btn size="sm" variant="default" disabled={!validationReport.canExport || !program} onClick={() => void handleCopy()}>
            {copyMsg.startsWith("NC program") ? <Check size={12} /> : <Clipboard size={12} />} Copy NC
          </Btn>
        </div>
        {batchExportMessage && <p className="text-[10.5px] text-sky-700 dark:text-sky-300" role="status">{batchExportMessage}</p>}
        {copyMsg && <p className="text-[10.5px] text-teal-700 dark:text-teal-300" role="status">{copyMsg}</p>}
      </div>

      {/* Multi-Vendor Industrial Post-Processors (180+ Dialects: Biesse CIX, SCM XXL, Homag MPR, Fanuc, etc.) */}
      {mode === "nesting" && sheet && (
        <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1e1b18] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-100">
              <FileCode2 size={13} className="text-sky-600 dark:text-sky-400" />
              Machine-Specific Dialects ({allDialects.length})
            </span>
            <span className="font-mono text-[9.5px] text-ink-400">{dialectOutput?.profile.fileExtension ?? ".TXT"}</span>
          </div>
          <input
            type="search"
            className="inp !py-1 text-[10.5px]"
            value={dialectQuery}
            onChange={(e) => setDialectQuery(e.target.value)}
            placeholder="Search Biesse, SCM, Homag, Weeke, Fanuc, .cix, .mpr…"
          />
          <select
            className="inp !py-1 text-[10.5px]"
            value={filteredDialects.some((d) => d.id === selectedDialectId) ? selectedDialectId : (filteredDialects[0]?.id ?? "")}
            onChange={(e) => setSelectedDialectId(e.target.value)}
          >
            {filteredDialects.map((d) => (
              <option key={d.id} value={d.id}>
                {d.vendor} · {d.model} ({d.fileExtension})
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-[4px] border border-slate-300 dark:border-white/[0.12] overflow-hidden text-[10px]">
              {(["front", "back"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setFlipSide(side)}
                  className={`px-2 py-0.5 font-medium ${flipSide === side ? "bg-sky-600 text-white" : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]"}`}
                >
                  {side === "front" ? "Front Pass" : "Flipside Pass"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Btn
                size="sm"
                variant="ghost"
                onClick={() => setShowDialectDiff((v) => !v)}
                title="Compare header and footer output against a second CNC dialect"
              >
                {showDialectDiff ? "Hide Diff" : "Compare"}
              </Btn>
              <Btn
                size="sm"
                disabled={!validationReport.canExport || !dialectOutput}
                onClick={() => {
                  if (!dialectOutput || !sheet) return;
                  const name = formatCncSheetFilename(settings, sheet, `${flipSide}-${dialectOutput.profile.id}`, dialectOutput.profile.fileExtension);
                  const payload = dialectOutput.profile.fileExtension === ".TXT" ? toSyntecCrlf(dialectOutput.content) : dialectOutput.content;
                  downloadRaw(name, payload, "text/plain");
                }}
              >
                <Download size={11} /> Export {dialectOutput?.profile.fileExtension ?? ""}
              </Btn>
            </div>
          </div>
          {showDialectDiff && dialectOutput && (
            <div className="mt-2 space-y-1.5 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-black/25 p-2">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-ink-200">Compare vs.</span>
                <select
                  className="inp !py-0.5 !px-1.5 text-[10px] max-w-[200px]"
                  value={compareDialectId}
                  onChange={(e) => setCompareDialectId(e.target.value)}
                >
                  {allDialects.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.vendor} · {d.model} ({d.fileExtension})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px] leading-snug">
                <pre className="max-h-32 overflow-auto rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 p-1.5 text-ink-200">
                  {`# ${dialectOutput.profile.model} (${dialectOutput.lineCount} lines)\n${dialectOutput.content.split(/\r?\n/).slice(0, 10).join("\n")}\n…\n${dialectOutput.content.split(/\r?\n/).slice(-4).join("\n")}`}
                </pre>
                <pre className="max-h-32 overflow-auto rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 p-1.5 text-ink-200">
                  {compareOutput
                    ? `# ${compareOutput.profile.model} (${compareOutput.lineCount} lines)\n${compareOutput.content.split(/\r?\n/).slice(0, 10).join("\n")}\n…\n${compareOutput.content.split(/\r?\n/).slice(-4).join("\n")}`
                    : "Unable to preview selected dialect."}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
