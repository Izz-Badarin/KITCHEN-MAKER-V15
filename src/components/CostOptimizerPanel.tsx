import { useState } from "react";
import { Calculator, Play, Sparkles } from "lucide-react";
import type { Part, Settings } from "../types";
import { runCostWasteOptimizer, type CostOptimizerCandidate } from "../lib/costOptimizer";
import { Btn } from "./ui";

export function CostOptimizerPanel({
  parts,
  settings,
  currency = "$",
  onApply,
}: {
  parts: Part[];
  settings: Settings;
  currency?: string;
  onApply: (patch: Partial<Settings>, label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [sheetCost, setSheetCost] = useState(55);
  const [hourlyRate, setHourlyRate] = useState(85);
  const [results, setResults] = useState<CostOptimizerCandidate[] | null>(null);
  const [running, setRunning] = useState(false);

  const handleRun = () => {
    setRunning(true);
    window.setTimeout(() => {
      try {
        const next = runCostWasteOptimizer(parts, settings, {
          sheetCost,
          machineHourlyRate: hourlyRate,
        });
        setResults(next);
      } finally {
        setRunning(false);
      }
    }, 20);
  };

  return (
    <section
      id="nest-cost-optimizer"
      className="border-b border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#0b1322]"
      aria-label="Machine cost and nesting waste optimizer"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-100 hover:text-sky-600 dark:hover:text-sky-300"
        >
          <Calculator size={13} className="text-sky-600 dark:text-sky-400" />
          <span>Cost &amp; Waste Optimizer</span>
          <span className="font-mono text-[10px] font-normal text-ink-400">
            {open ? "hide" : "compare strategies"}
          </span>
        </button>
        {open && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <label className="inline-flex items-center gap-1 text-ink-300">
              <span>Sheet ({currency})</span>
              <input
                type="number"
                min={0}
                step={1}
                value={sheetCost}
                onChange={(e) => setSheetCost(Math.max(0, Number(e.target.value) || 0))}
                className="w-16 rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-100"
              />
            </label>
            <label className="inline-flex items-center gap-1 text-ink-300">
              <span>CNC ({currency}/hr)</span>
              <input
                type="number"
                min={0}
                step={1}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Math.max(0, Number(e.target.value) || 0))}
                className="w-16 rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink-100"
              />
            </label>
            <Btn size="sm" variant="primary" disabled={running || parts.length === 0} onClick={handleRun}>
              <Play size={11} /> {running ? "Comparing…" : "Run Optimizer"}
            </Btn>
          </div>
        )}
      </div>

      {open && results && results.length > 0 && (
        <div className="overflow-x-auto border-t border-slate-200 dark:border-white/[0.07] px-3 py-2">
          <table className="tbl w-full text-[11px]">
            <thead>
              <tr>
                <th>Strategy</th>
                <th className="!text-right">Sheets</th>
                <th className="!text-right">Yield</th>
                <th className="!text-right">Waste</th>
                <th className="!text-right">Material</th>
                <th className="!text-right">CNC Run</th>
                <th className="!text-right">Total</th>
                <th className="!text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className={r.isLowestCost ? "bg-emerald-50/60 dark:bg-emerald-500/10" : undefined}>
                  <td>
                    <div className="font-semibold text-ink-100 flex items-center gap-1.5">
                      <span>{r.label}</span>
                      {r.isLowestCost && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                          <Sparkles size={10} /> Lowest Cost
                        </span>
                      )}
                      {!r.isLowestCost && r.isLowestWaste && (
                        <span className="font-mono text-[9.5px] font-semibold uppercase text-sky-700 dark:text-sky-300">
                          Lowest Waste
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-ink-400">{r.description}</div>
                  </td>
                  <td className="!text-right font-mono tabular-nums">
                    {r.sheetCount}
                    {r.unplaced > 0 && <span className="ml-1 text-red-600 dark:text-red-400">({r.unplaced}!)</span>}
                  </td>
                  <td className="!text-right font-mono tabular-nums">{r.avgUtilPct.toFixed(1)}%</td>
                  <td className="!text-right font-mono tabular-nums">
                    {r.wasteAreaSqM.toFixed(2)} m² · {currency}{r.wasteCost.toFixed(0)}
                  </td>
                  <td className="!text-right font-mono tabular-nums">{currency}{r.materialCost.toFixed(0)}</td>
                  <td className="!text-right font-mono tabular-nums">
                    {r.estRunMinutes.toFixed(0)}m · {currency}{r.machineCost.toFixed(0)}
                  </td>
                  <td className="!text-right font-mono font-bold tabular-nums text-ink-100">
                    {currency}{r.totalCost.toFixed(0)}
                  </td>
                  <td className="!text-right">
                    <Btn
                      size="sm"
                      variant={r.isLowestCost ? "ok" : "default"}
                      disabled={r.id === "current"}
                      onClick={() => onApply(r.patch, r.label)}
                    >
                      {r.id === "current" ? "Active" : "Apply"}
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && !results && (
        <div className="border-t border-slate-200 dark:border-white/[0.06] px-3 py-2 text-[11px] text-ink-400">
          Set your board price and CNC hourly rate, then click <strong className="text-ink-200">Run Optimizer</strong> to compare X/Y direction, remnant-first packing, and sheet sizes.
        </div>
      )}
    </section>
  );
}
