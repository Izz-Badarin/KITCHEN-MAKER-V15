import { useState } from "react";
import { FolderPlus, Layers, Play, Trash2 } from "lucide-react";
import type { Cabinet, Part, ProjectInfo, Settings } from "../types";
import { allPartsMerged } from "../lib/model";
import { nestParts, type NestGroup } from "../lib/nesting";
import { emitToast } from "../lib/toast";
import { Btn } from "./ui";

interface BatchProjectEntry {
  id: string;
  name: string;
  code: string;
  parts: Part[];
  separateSheets: number;
}

export function BatchNestingPanel({
  activeProject,
  activeParts,
  settings,
}: {
  activeProject: ProjectInfo | null;
  activeParts: Part[];
  settings: Settings;
}) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<BatchProjectEntry[]>([]);
  const [mergedGroups, setMergedGroups] = useState<NestGroup[] | null>(null);
  const [running, setRunning] = useState(false);

  const loadJsonProject = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        project?: ProjectInfo;
        cabinets?: Cabinet[];
        settings?: Settings;
      };
      const cabs = Array.isArray(parsed.cabinets) ? parsed.cabinets : [];
      if (cabs.length === 0) {
        emitToast(`"${file.name}" has no cabinets to merge.`, "warn");
        return;
      }
      const projName = parsed.project?.name || file.name.replace(/\.json$/i, "");
      const code = projName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || `J${entries.length + 1}`;
      const jobParts = allPartsMerged(cabs, parsed.settings ?? settings).filter((p) => !p.reference && !p.skipNest);
      const tagged = jobParts.map((p) => ({
        ...p,
        cabId: `${code}:${p.cabId}`,
        cabName: `[${code}] ${p.cabName}`,
      }));
      const separate = nestParts(tagged, { ...settings, timeBudget: 350 }).reduce((s, g) => s + g.sheets.length, 0);
      setEntries((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: projName, code, parts: tagged, separateSheets: separate },
      ]);
      setMergedGroups(null);
      emitToast(`Added "${projName}" (${tagged.length} parts, tag [${code}]) to batch.`, "ok");
    } catch {
      emitToast(`Could not read "${file.name}" as a valid project .json file.`, "err");
    }
  };

  const handleRunBatch = () => {
    setRunning(true);
    window.setTimeout(() => {
      try {
        const activeCode = (activeProject?.name || "CUR").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "CUR";
        const taggedActive = activeParts
          .filter((p) => !p.reference && !p.skipNest)
          .map((p) => ({
            ...p,
            cabId: `${activeCode}:${p.cabId}`,
            cabName: `[${activeCode}] ${p.cabName}`,
          }));
        const allMerged = [...taggedActive, ...entries.flatMap((e) => e.parts)];
        const groups = nestParts(allMerged, { ...settings, timeBudget: Math.min(settings.timeBudget || 1200, 900) });
        setMergedGroups(groups);
        emitToast(`Batch-nested ${entries.length + 1} projects onto ${groups.reduce((s, g) => s + g.sheets.length, 0)} shared sheet(s).`, "ok");
      } finally {
        setRunning(false);
      }
    }, 25);
  };

  const activeSeparateSheets =
    mergedGroups && activeParts.length > 0
      ? nestParts(activeParts.filter((p) => !p.reference && !p.skipNest), { ...settings, timeBudget: 350 }).reduce(
          (s, g) => s + g.sheets.length,
          0,
        )
      : 0;
  const totalSeparate = activeSeparateSheets + entries.reduce((s, e) => s + e.separateSheets, 0);
  const totalMerged = mergedGroups ? mergedGroups.reduce((s, g) => s + g.sheets.length, 0) : 0;
  const sheetsSaved = Math.max(0, totalSeparate - totalMerged);

  return (
    <section
      id="nest-batch-panel"
      className="border-b border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#0b1322]"
      aria-label="Multi-project batch nesting"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-100 hover:text-sky-600 dark:hover:text-sky-300"
        >
          <Layers size={13} className="text-sky-600 dark:text-sky-400" />
          <span>Multi-Project Batch Nesting</span>
          <span className="font-mono text-[10px] font-normal text-ink-400">
            {open ? "hide" : `${entries.length + 1} job${entries.length === 0 ? "" : "s"} queued`}
          </span>
        </button>

        {open && (
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-ink-100 hover:bg-slate-100 dark:hover:bg-white/[0.08]">
              <FolderPlus size={12} /> Add Project .json
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void loadJsonProject(file);
                  e.target.value = "";
                }}
              />
            </label>
            <Btn
              size="sm"
              variant="primary"
              disabled={running || entries.length === 0 || activeParts.length === 0}
              onClick={handleRunBatch}
            >
              <Play size={11} /> {running ? "Merging…" : "Run Batch Nest"}
            </Btn>
          </div>
        )}
      </div>

      {open && (
        <div className="border-t border-slate-200 dark:border-white/[0.07] px-3 py-2 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-300">
            <span>
              <strong className="text-ink-100">Active:</strong> {activeProject?.name || "Current Project"} ({activeParts.filter((p) => !p.reference && !p.skipNest).length} parts)
            </span>
            {entries.map((e) => (
              <span key={e.id} className="inline-flex items-center gap-1.5 font-mono text-[10.5px]">
                <strong className="text-sky-700 dark:text-sky-300">[{e.code}]</strong> {e.name} · {e.parts.length} parts · ~{e.separateSheets} sht
                <button
                  type="button"
                  aria-label={`Remove ${e.name} from batch`}
                  onClick={() => {
                    setEntries((prev) => prev.filter((x) => x.id !== e.id));
                    setMergedGroups(null);
                  }}
                  className="text-ink-400 hover:text-red-500"
                >
                  <Trash2 size={11} />
                </button>
              </span>
            ))}
          </div>

          {entries.length === 0 && (
            <p className="text-ink-400">
              Load one or more saved project <code>.json</code> files to nest compatible materials &amp; thicknesses together while keeping every part tagged by job code.
            </p>
          )}

          {mergedGroups && (
            <div className="rounded-[4px] border border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-emerald-950 dark:text-emerald-100">
                <span>
                  Combined: <strong>{totalMerged} sheet{totalMerged === 1 ? "" : "s"}</strong> vs {totalSeparate} separate
                  {sheetsSaved > 0 ? ` · Saves ${sheetsSaved} sheet${sheetsSaved === 1 ? "" : "s"}!` : " · Zero extra sheets"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="tbl w-full text-[10.5px]">
                  <thead>
                    <tr>
                      <th>Material / Thickness</th>
                      <th className="!text-right">Parts</th>
                      <th className="!text-right">Sheets</th>
                      <th className="!text-right">Avg Yield</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mergedGroups.map((g) => (
                      <tr key={g.key}>
                        <td className="font-medium text-ink-100">
                          {g.material.toUpperCase()} · {g.thickness}mm
                        </td>
                        <td className="!text-right font-mono tabular-nums">{g.partCount}</td>
                        <td className="!text-right font-mono tabular-nums">{g.sheets.length}</td>
                        <td className="!text-right font-mono tabular-nums">{g.avgUtil.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
