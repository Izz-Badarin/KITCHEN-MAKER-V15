import { useState } from "react";
import { Check, Copy, Gauge, Plus, Trash2, X } from "lucide-react";
import {
  DEFAULT_ROUTER_PLUNGE_MM_MIN,
  loadCncSpeedFeedPresets,
  saveCustomCncSpeedFeedPresets,
  validateCncSpeedFeedPreset,
  type CncSpeedFeedPreset,
} from "../lib/cncPresets";
import { uid } from "../lib/defaults";
import { Btn } from "./ui";

export function CncSpeedPresetModal({
  open,
  onClose,
  activeRpm,
  activeFeed,
  activePlunge,
  activeStepDown,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  activeRpm: number;
  activeFeed: number;
  activePlunge: number;
  activeStepDown: number;
  onApply: (preset: CncSpeedFeedPreset) => void;
}) {
  const [presets, setPresets] = useState<CncSpeedFeedPreset[]>(() => loadCncSpeedFeedPresets());
  const [name, setName] = useState("");
  const [material, setMaterial] = useState("Melamine 18mm");
  const [operation, setOperation] = useState<CncSpeedFeedPreset["operation"]>("cutout");
  const [spindleRpm, setSpindleRpm] = useState(activeRpm || 18000);
  const [feedRate, setFeedRate] = useState(activeFeed || 12000);
  const [plungeRate, setPlungeRate] = useState(activePlunge || DEFAULT_ROUTER_PLUNGE_MM_MIN);
  const [stepDownMm, setStepDownMm] = useState(activeStepDown || 9.0);
  const [formErr, setFormErr] = useState<string | null>(null);

  if (!open) return null;

  const persist = (next: CncSpeedFeedPreset[]) => {
    setPresets(next);
    saveCustomCncSpeedFeedPresets(next);
  };

  const handleCreate = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setFormErr("Enter a preset name.");
      return;
    }
    const issues = validateCncSpeedFeedPreset({ spindleRpm, feedRate, plungeRate, stepDownMm });
    if (issues.length > 0) {
      setFormErr(issues[0].message);
      return;
    }
    setFormErr(null);
    const created: CncSpeedFeedPreset = {
      id: `custom-${uid()}`,
      name: trimmed,
      material: material.trim() || "Custom",
      operation,
      spindleRpm: Math.round(spindleRpm),
      feedRate: Math.round(feedRate),
      plungeRate: Math.round(plungeRate),
      stepDownMm: Math.round(stepDownMm * 10) / 10,
    };
    persist([...presets, created]);
    setName("");
  };

  const handleDuplicate = (p: CncSpeedFeedPreset) => {
    const copy: CncSpeedFeedPreset = {
      ...p,
      id: `custom-${uid()}`,
      name: `${p.name} (Copy)`,
      builtIn: false,
    };
    persist([...presets, copy]);
  };

  const handleDelete = (id: string) => {
    persist(presets.filter((p) => p.id !== id));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CNC Speed and Feed Presets"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4"
    >
      <div className="flex max-h-[86dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-md border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0d1626] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-100">
              <Gauge size={15} className="text-sky-600 dark:text-sky-400" />
              CNC Speed &amp; Feed Presets
            </h2>
            <p className="text-[11px] text-ink-400 font-mono tabular-nums">
              Active: {activeRpm} RPM · F{activeFeed} · Plunge F{activePlunge} · Step {activeStepDown}mm
            </p>
          </div>
          <button
            type="button"
            aria-label="Close speed and feed presets"
            onClick={onClose}
            className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4">
          <div className="overflow-x-auto rounded-[4px] border border-slate-200 dark:border-white/[0.08]">
            <table className="tbl w-full text-[11.5px]">
              <thead>
                <tr>
                  <th>Preset</th>
                  <th>Op</th>
                  <th className="!text-right">RPM</th>
                  <th className="!text-right">Feed</th>
                  <th className="!text-right">Plunge</th>
                  <th className="!text-right">Step</th>
                  <th className="!text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {presets.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-1.5 font-semibold text-ink-100">
                        <span>{p.name}</span>
                        {p.presetStatus === "unverified" && (
                          <span className="rounded-[3px] border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-amber-800 dark:text-amber-200">
                            Unverified
                          </span>
                        )}
                        {p.presetStatus === "blocked" && (
                          <span className="rounded-[3px] border border-red-500/50 bg-red-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-red-700 dark:text-red-300">
                            Blocked
                          </span>
                        )}
                        {p.presetStatus === "verified" && (
                          <span className="rounded-[3px] border border-emerald-500/50 bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                            Verified
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-ink-400">
                        {p.material}
                        {p.builtIn ? " · default" : " · custom"}
                        {p.preserveExactRates ? " · exact rates" : ""}
                      </div>
                    </td>
                    <td className="font-mono text-[10.5px] uppercase text-ink-300">{p.operation}</td>
                    <td className="!text-right font-mono tabular-nums">{p.spindleRpm}</td>
                    <td className="!text-right font-mono tabular-nums">{p.feedRate}</td>
                    <td className="!text-right font-mono tabular-nums">{p.plungeRate}</td>
                    <td className="!text-right font-mono tabular-nums">{p.stepDownMm}mm</td>
                    <td className="!text-right">
                      <div className="inline-flex items-center gap-1">
                        <Btn size="sm" variant="ghost" title="Duplicate preset" onClick={() => handleDuplicate(p)}>
                          <Copy size={11} />
                        </Btn>
                        {!p.builtIn && (
                          <Btn size="sm" variant="ghost" title="Delete custom preset" onClick={() => handleDelete(p.id)}>
                            <Trash2 size={11} className="text-red-500" />
                          </Btn>
                        )}
                        <Btn
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            onApply(p);
                            onClose();
                          }}
                        >
                          <Check size={11} /> Apply
                        </Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#091220] p-3 space-y-2">
            <div className="text-[11.5px] font-semibold text-ink-100 flex items-center gap-1.5">
              <Plus size={13} className="text-sky-600 dark:text-sky-400" /> Save New Custom Preset
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              <input
                type="text"
                placeholder="Preset name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="col-span-2 sm:col-span-1 rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-ink-100"
              />
              <input
                type="text"
                placeholder="Material"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-ink-100"
              />
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value as CncSpeedFeedPreset["operation"])}
                className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-ink-100"
              >
                <option value="cutout">Cutout</option>
                <option value="groove">Groove</option>
                <option value="pocket">Pocket</option>
                <option value="drill">Drill</option>
              </select>
              <label className="flex flex-col gap-0.5 text-ink-400">
                <span>RPM</span>
                <input type="number" value={spindleRpm} onChange={(e) => setSpindleRpm(Number(e.target.value) || 0)} className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100" />
              </label>
              <label className="flex flex-col gap-0.5 text-ink-400">
                <span>Feed (mm/min)</span>
                <input type="number" value={feedRate} onChange={(e) => setFeedRate(Number(e.target.value) || 0)} className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100" />
              </label>
              <label className="flex flex-col gap-0.5 text-ink-400">
                <span>Plunge (mm/min)</span>
                <input type="number" value={plungeRate} onChange={(e) => setPlungeRate(Number(e.target.value) || 0)} className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100" />
              </label>
              <label className="flex flex-col gap-0.5 text-ink-400">
                <span>Step-Down (mm)</span>
                <input type="number" step={0.5} value={stepDownMm} onChange={(e) => setStepDownMm(Number(e.target.value) || 0)} className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100" />
              </label>
            </div>
            {formErr && <p className="text-[11px] text-red-600 dark:text-red-400">{formErr}</p>}
            <div className="flex justify-end">
              <Btn size="sm" variant="primary" onClick={handleCreate}>
                <Plus size={12} /> Save Preset
              </Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
