import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Download, Gauge, RotateCcw, Upload, Wrench, X } from "lucide-react";
import type { ExtendedToolType, MachineToolProfile, MachineToolSlot, PartMaterial, Settings } from "../../types";
import { exportToolLibraryJson, importToolLibraryJson } from "../../lib/atcTools";
import { evaluateFeedSafetyGate } from "../../lib/toolSafety";
import { downloadRaw } from "../../lib/export";
import {
  getToolWear,
  recordToolWear,
  resetToolWearAfterService,
  setToolServiceThreshold,
  toolWearPercent,
} from "../../lib/toolWear";
import { Btn } from "../ui";

const TOOL_SHAPES: { value: ExtendedToolType; label: string; kind: "router" | "drill" }[] = [
  { value: "end-mill", label: "End Mill", kind: "router" },
  { value: "compression", label: "Compression Spiral", kind: "router" },
  { value: "downcut", label: "Downcut Spiral", kind: "router" },
  { value: "upcut", label: "Upcut Spiral", kind: "router" },
  { value: "grooving-cutter", label: "Grooving Cutter", kind: "router" },
  { value: "v-bit", label: "V-Bit / Engraver", kind: "router" },
  { value: "ball-nose", label: "Ball Nose", kind: "router" },
  { value: "roundover", label: "Roundover", kind: "router" },
  { value: "hand", label: "Hand / Double-Curve Finger Bit", kind: "router" },
  { value: "drill", label: "Brad-Point / Twist Drill", kind: "drill" },
  { value: "hinge-boring", label: "Hinge Cup Boring (Ø35mm)", kind: "drill" },
];

const MATERIALS: PartMaterial[] = ["plywood", "mdf", "back"];

export function CncToolLibraryModal({
  open,
  onClose,
  profile,
  settings,
  onUpdateSettings,
}: {
  open: boolean;
  onClose: () => void;
  profile: MachineToolProfile | undefined;
  settings: Settings;
  onUpdateSettings: (next: Settings) => void;
}) {
  const [selectedSlot, setSelectedSlot] = useState<number>(profile?.activeCutToolNumber || 4);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [wearRev, setWearRev] = useState(0);
  const [logMeters, setLogMeters] = useState("");
  const [logMinutes, setLogMinutes] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, open]);

  if (!open || !profile) return null;

  const tools = profile.tools;
  const activeTool = tools.find((t) => t.toolNumber === selectedSlot) ?? tools[0];

  const updateTool = (toolNumber: number, patch: Partial<MachineToolSlot>) => {
    const nextTools = tools.map((t) => (t.toolNumber === toolNumber ? { ...t, ...patch } : t));
    const isActiveCut = toolNumber === profile.activeCutToolNumber;
    onUpdateSettings({
      ...settings,
      machineProfiles: (settings.machineProfiles ?? []).map((p) =>
        p.id === profile.id
          ? {
              ...p,
              customConfigured: true,
              tools: nextTools,
              ...(isActiveCut && patch.diameter != null ? { toolDiameter: patch.diameter } : {}),
              ...(isActiveCut && patch.maxStepDown != null ? { maxStepDown: patch.maxStepDown } : {}),
              ...(isActiveCut && patch.feedRate != null ? { feedRate: patch.feedRate } : {}),
              ...(isActiveCut && patch.plungeRate != null ? { plungeRate: patch.plungeRate } : {}),
              ...(isActiveCut && patch.spindleSpeed != null ? { spindleSpeed: patch.spindleSpeed } : {}),
            }
          : p,
      ),
    });
  };

  const duplicateToEmptySlot = (source: MachineToolSlot) => {
    const empty = tools.find((t) => !t.enabled || !t.name.trim());
    if (!empty) {
      setStatusMsg(`All ${tools.length} ATC slots are occupied. Select a slot to edit or overwrite.`);
      return;
    }
    updateTool(empty.toolNumber, {
      ...source,
      toolNumber: empty.toolNumber,
      toolId: `TL-${String(empty.toolNumber).padStart(2, "0")}`,
      name: `${source.name} (Copy)`,
      enabled: true,
    });
    setSelectedSlot(empty.toolNumber);
    setStatusMsg(`Copied ${source.name} into slot T${empty.toolNumber}.`);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = importToolLibraryJson(text);
    if (res.error || !res.tools.length) {
      setStatusMsg(`Import failed: ${res.error ?? "Invalid file"}`);
      return;
    }
    onUpdateSettings({
      ...settings,
      machineProfiles: (settings.machineProfiles ?? []).map((p) =>
        p.id === profile.id ? { ...p, customConfigured: true, tools: res.tools } : p,
      ),
    });
    setStatusMsg(`Imported ${res.tools.filter((t) => t.enabled).length} enabled tools into ${profile.name}.`);
  };

  return createPortal(
    <div className="fixed inset-0 z-[145] flex items-center justify-center bg-slate-900/75 dark:bg-[#05080f]/85 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`${tools.length}-Tool ATC Library`}>
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[6px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#171512] shadow-2xl">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#1a1714] px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-ink-100">ATC Tool Library · {profile.name}</h2>
              <p className="text-[11px] text-ink-400">{tools.length} Automatic Tool Changer Slots · Diameter, Cutting Length, Speeds &amp; Feeds</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { void handleImportFile(e.target.files?.[0]); e.target.value = ""; }} />
            <Btn size="sm" onClick={() => fileRef.current?.click()}><Upload size={12} /> Import JSON</Btn>
            <Btn size="sm" onClick={() => {
              const json = exportToolLibraryJson(tools, profile.name);
              downloadRaw(`${profile.name.replace(/[^\w.-]+/g, "_")}-tools.json`, json, "application/json");
              setStatusMsg("Tool library JSON exported.");
            }}><Download size={12} /> Export JSON</Btn>
            <Btn size="sm" variant="ghost" onClick={onClose} ariaLabel="Close Tool Library"><X size={15} /></Btn>
          </div>
        </div>

        {statusMsg && (
          <div className="border-b border-sky-500/30 bg-sky-50 dark:bg-sky-400/[0.08] px-4 py-1.5 text-[11px] text-sky-900 dark:text-sky-100" role="status">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-1 min-h-0 flex-col md:flex-row overflow-hidden">
          {/* Tool Rack T1..T12 */}
          <div className="max-h-[180px] md:max-h-none md:w-80 min-h-0 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#1a1714] overflow-y-auto overscroll-contain divide-y divide-slate-200/70 dark:divide-white/[0.05]">
            {tools.map((tool) => {
              const isSel = activeTool?.toolNumber === tool.toolNumber;
              return (
                <div
                  key={tool.toolNumber}
                  onClick={() => setSelectedSlot(tool.toolNumber)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedSlot(tool.toolNumber); } }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer ${
                    isSel ? "bg-sky-500/[0.1] dark:bg-sky-400/[0.12]" : "hover:bg-slate-100 dark:hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-[3px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-black/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink-100">
                        T{tool.toolNumber}
                      </span>
                      <span className={`truncate text-[11.5px] font-medium ${tool.enabled ? "text-ink-100" : "text-ink-500 line-through"}`}>
                        {tool.name || `Empty Slot ${tool.toolNumber}`}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-ink-400 tabular-nums">
                      {tool.diameter > 0 ? `Ø${tool.diameter}mm · ${tool.toolShape} · ${tool.spindleSpeed} RPM` : "Unconfigured"}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="chk !h-3.5 !w-3.5 shrink-0"
                    checked={tool.enabled}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateTool(tool.toolNumber, { enabled: e.target.checked })}
                    aria-label={`Enable T${tool.toolNumber}`}
                  />
                </div>
              );
            })}
          </div>

          {/* Selected Tool Detail Editor */}
          {activeTool && (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-[4px] bg-sky-600 dark:bg-sky-400 px-2 py-0.5 font-mono text-xs font-bold text-white dark:text-slate-950">
                      Slot T{activeTool.toolNumber}
                    </span>
                    <h3 className="text-sm font-semibold text-ink-100">{activeTool.name || "Empty ATC Slot"}</h3>
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-400">
                    {activeTool.toolNumber === profile.activeCutToolNumber ? "Default Profile Cut Tool" : activeTool.toolNumber === profile.activeDrillToolNumber ? "Default Drill Tool" : "Assigned per-operation or auto-matched"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Btn size="sm" onClick={() => duplicateToEmptySlot(activeTool)}><Copy size={12} /> Duplicate to Free Slot</Btn>
                  <Btn size="sm" variant={activeTool.enabled ? "ok" : "default"} onClick={() => updateTool(activeTool.toolNumber, { enabled: !activeTool.enabled })}>
                    {activeTool.enabled ? "Enabled" : "Disabled"}
                  </Btn>
                </div>
              </div>

              {activeTool.imageUrl && (
                <div className="flex flex-wrap items-center gap-3 rounded-[5px] border border-slate-200 dark:border-white/[0.1] bg-slate-50/80 dark:bg-black/25 p-2.5">
                  <img
                    src={activeTool.imageUrl}
                    alt={activeTool.name}
                    className="h-24 w-24 shrink-0 rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-white object-contain p-1"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11.5px] font-semibold text-ink-100">Cutter Profile Reference</div>
                    <div className="text-[10.5px] text-ink-400">
                      {activeTool.sourceDescription || `Reference photo for T${activeTool.toolNumber} (${activeTool.name}).`}
                    </div>
                    <div className="font-mono text-[10px] text-sky-700 dark:text-sky-300 tabular-nums">
                      Ø{activeTool.diameter} mm · Height {activeTool.cuttingLength ?? "—"} mm · Overall {activeTool.overallLength ?? "—"} mm
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="text-[10.5px] text-ink-400">Tool Name
                  <input className="inp mt-1" value={activeTool.name} onChange={(e) => updateTool(activeTool.toolNumber, { name: e.target.value })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Tool ID
                  <input className="inp mt-1 font-mono" value={activeTool.toolId ?? `TL-${String(activeTool.toolNumber).padStart(2, "0")}`} onChange={(e) => updateTool(activeTool.toolNumber, { toolId: e.target.value })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Tool Geometry Type
                  <select
                    className="inp mt-1"
                    value={activeTool.toolShape}
                    onChange={(e) => {
                      const shape = e.target.value as ExtendedToolType;
                      const found = TOOL_SHAPES.find((s) => s.value === shape);
                      updateTool(activeTool.toolNumber, { toolShape: shape, kind: found?.kind ?? "router" });
                    }}
                  >
                    {TOOL_SHAPES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </label>

                <label className="text-[10.5px] text-ink-400">Diameter (mm)
                  <input type="number" className="inp mt-1 font-mono" min={0.5} step={0.1} value={activeTool.diameter} onChange={(e) => updateTool(activeTool.toolNumber, { diameter: Number(e.target.value) || 0 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Cutting / Flute Length (mm)
                  <input type="number" className="inp mt-1 font-mono" min={1} step={1} value={activeTool.cuttingLength ?? 25} onChange={(e) => updateTool(activeTool.toolNumber, { cuttingLength: Number(e.target.value) || 25 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Overall Length (mm)
                  <input type="number" className="inp mt-1 font-mono" min={10} step={1} value={activeTool.overallLength ?? 70} onChange={(e) => updateTool(activeTool.toolNumber, { overallLength: Number(e.target.value) || 70 })} />
                </label>

                <label className="text-[10.5px] text-ink-400">Spindle Speed (RPM)
                  <input type="number" className="inp mt-1 font-mono" min={0} step={500} value={activeTool.spindleSpeed} onChange={(e) => updateTool(activeTool.toolNumber, { spindleSpeed: Number(e.target.value) || 0 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Feed Rate (mm/min)
                  <input type="number" className="inp mt-1 font-mono" min={0} step={100} value={activeTool.feedRate} onChange={(e) => updateTool(activeTool.toolNumber, { feedRate: Number(e.target.value) || 0 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Plunge Rate (mm/min)
                  <input type="number" className="inp mt-1 font-mono" min={0} step={100} value={activeTool.plungeRate} onChange={(e) => updateTool(activeTool.toolNumber, { plungeRate: Number(e.target.value) || 0 })} />
                </label>

                <label className="text-[10.5px] text-ink-400">Max Step-Down (mm)
                  <input type="number" className="inp mt-1 font-mono" min={0.5} step={0.5} value={activeTool.maxStepDown} onChange={(e) => updateTool(activeTool.toolNumber, { maxStepDown: Number(e.target.value) || 0 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Step-Over (%)
                  <input type="number" className="inp mt-1 font-mono" min={5} max={100} step={5} value={activeTool.stepOverPercent} onChange={(e) => updateTool(activeTool.toolNumber, { stepOverPercent: Number(e.target.value) || 40 })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Tool Holder / Collet Info
                  <input className="inp mt-1" placeholder="e.g. ISO30 ER32 Collet" value={activeTool.holderInfo ?? ""} onChange={(e) => updateTool(activeTool.toolNumber, { holderInfo: e.target.value })} />
                </label>
                <label className="text-[10.5px] text-ink-400">Rotation Direction
                  <select className="inp mt-1 font-mono" value={activeTool.rotationDir ?? "CW"} onChange={(e) => updateTool(activeTool.toolNumber, { rotationDir: e.target.value === "CCW" ? "CCW" : "CW" })}>
                    <option value="CW">CW (M3 Standard)</option>
                    <option value="CCW">CCW (M4 Reverse)</option>
                  </select>
                </label>
                <div className="sm:col-span-3 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-black/25 px-3 py-1.5 font-mono text-[10px] text-ink-300 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Syntec PostP emit: <strong className="text-sky-700 dark:text-sky-300">(TOOL NUMBER:{activeTool.toolNumber}) ({(activeTool.name || `Tool T${activeTool.toolNumber}`).replace(/[()]/g, "")})</strong>
                  </span>
                  {activeTool.toolNumber === 4 && (
                    <button
                      type="button"
                      className="rounded-[3px] border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                      onClick={() => {
                        updateTool(4, {
                          name: "4.000 mm dia. slot drill",
                          diameter: 4,
                          spindleSpeed: 15000,
                          feedRate: 3600,
                          plungeRate: 2400,
                          preserveExactRates: true,
                          enabled: true,
                        });
                        setStatusMsg("Applied confirmed K4.TXT T4 feed (3600), plunge (2400), and S15000 parameters.");
                      }}
                    >
                      Load K4.TXT T4 Defaults
                    </button>
                  )}
                  {Math.abs(activeTool.diameter - 6) <= 0.25 && activeTool.kind === "router" && (
                    <button
                      type="button"
                      className="rounded-[3px] border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 text-[9.5px] font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-500/20"
                      onClick={() => {
                        updateTool(activeTool.toolNumber, {
                          feedRate: 10000,
                          plungeRate: 3000,
                          spindleSpeed: 18000,
                          preserveExactRates: true,
                          presetStatus: "unverified",
                          testCutVerifiedAt: undefined,
                        });
                        setStatusMsg(`Loaded Ø6mm 10,000 mm/min profile target on T${activeTool.toolNumber} (plunge kept separate at 3000 mm/min, UNVERIFIED until all 10 checks pass).`);
                      }}
                    >
                      Load 10k Profile Target (UNVERIFIED)
                    </button>
                  )}
                </div>
              </div>

              {/* 10-Point Feed-Rate Safety & Chip-Load Gate */}
              {(() => {
                const safety = evaluateFeedSafetyGate({
                  tool: activeTool,
                  profile,
                  material: activeTool.compatibleMaterials?.[0] ?? "mdf",
                  stockThicknessMm: 18,
                });
                const badgeCls =
                  safety.status === "verified"
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : safety.status === "blocked"
                      ? "border-red-500/50 bg-red-500/10 text-red-800 dark:text-red-300"
                      : "border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300";
                return (
                  <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-black/20 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-ink-200">Feed-Rate Safety & Chip-Load Gate</span>
                        <span className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase ${badgeCls}`}>
                          {safety.status}
                        </span>
                      </div>
                      <label className="flex items-center gap-1.5 text-[10.5px] text-ink-300 cursor-pointer">
                        <input
                          type="checkbox"
                          className="chk !h-3.5 !w-3.5"
                          checked={Boolean(activeTool.preserveExactRates)}
                          onChange={(e) => updateTool(activeTool.toolNumber, { preserveExactRates: e.target.checked })}
                        />
                        Preserve exact feed/plunge/RPM (no silent clamping)
                      </label>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="text-[10px] text-ink-400">Flute Count
                        <input type="number" min={1} max={8} step={1} className="inp mt-0.5 font-mono" value={activeTool.fluteCount ?? ""} placeholder="Required" onChange={(e) => updateTool(activeTool.toolNumber, { fluteCount: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Mfr Max Feed (mm/min)
                        <input type="number" min={100} step={500} className="inp mt-0.5 font-mono" value={activeTool.maxRecommendedFeedMmMin ?? ""} placeholder="Required" onChange={(e) => updateTool(activeTool.toolNumber, { maxRecommendedFeedMmMin: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Min RPM
                        <input type="number" min={1000} step={1000} className="inp mt-0.5 font-mono" value={activeTool.minRpm ?? ""} placeholder="e.g. 12000" onChange={(e) => updateTool(activeTool.toolNumber, { minRpm: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Max RPM
                        <input type="number" min={1000} step={1000} className="inp mt-0.5 font-mono" value={activeTool.maxRpm ?? ""} placeholder="e.g. 24000" onChange={(e) => updateTool(activeTool.toolNumber, { maxRpm: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Chip Load Min (mm/t)
                        <input type="number" min={0.01} step={0.01} className="inp mt-0.5 font-mono" value={activeTool.chipLoadMinMm ?? ""} placeholder="e.g. 0.15" onChange={(e) => updateTool(activeTool.toolNumber, { chipLoadMinMm: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Chip Load Max (mm/t)
                        <input type="number" min={0.01} step={0.01} className="inp mt-0.5 font-mono" value={activeTool.chipLoadMaxMm ?? ""} placeholder="e.g. 0.35" onChange={(e) => updateTool(activeTool.toolNumber, { chipLoadMaxMm: e.target.value ? Number(e.target.value) : undefined })} />
                      </label>
                      <label className="text-[10px] text-ink-400">Measured Runout (mm)
                        <input type="number" min={0} step={0.005} className="inp mt-0.5 font-mono" value={activeTool.measuredRunoutMm ?? ""} placeholder="≤ 0.05" onChange={(e) => updateTool(activeTool.toolNumber, { measuredRunoutMm: e.target.value !== "" ? Number(e.target.value) : undefined })} />
                      </label>
                      <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-black/30 px-2 py-1 flex flex-col justify-center">
                        <span className="text-[9.5px] text-ink-400">Calculated Chip Load</span>
                        <span className="font-mono text-[11px] font-bold text-ink-100 tabular-nums">
                          {safety.chipLoadMmPerTooth !== null ? `${safety.chipLoadMmPerTooth.toFixed(4)} mm/t` : "— (set flutes)"}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-ink-200">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={Boolean(activeTool.toolLengthVerified)} onChange={(e) => updateTool(activeTool.toolNumber, { toolLengthVerified: e.target.checked })} />
                        Tool length & holder verified
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={Boolean(activeTool.vacuumHoldVerified)} onChange={(e) => updateTool(activeTool.toolNumber, { vacuumHoldVerified: e.target.checked })} />
                        Vacuum hold-down verified
                      </label>
                      <Btn
                        size="sm"
                        variant={activeTool.testCutVerifiedAt ? "ok" : "default"}
                        onClick={() => updateTool(activeTool.toolNumber, { testCutVerifiedAt: activeTool.testCutVerifiedAt ? undefined : new Date().toISOString() })}
                      >
                        {activeTool.testCutVerifiedAt ? `Test Cut Verified (${activeTool.testCutVerifiedAt.slice(0, 10)})` : "Record Supervised Test Cut"}
                      </Btn>
                    </div>
                    {(safety.blockers.length > 0 || safety.unverifiedReasons.length > 0) && (
                      <div className="space-y-0.5 text-[10px]">
                        {safety.blockers.slice(0, 3).map((b, i) => (
                          <div key={`b-${i}`} className="text-red-700 dark:text-red-300">✕ {b}</div>
                        ))}
                        {safety.unverifiedReasons.slice(0, 3).map((u, i) => (
                          <div key={`u-${i}`} className="text-amber-700 dark:text-amber-300">⚠ {u}</div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* V-Bit Miter Geometry Fields (used by MDF Miter Designer) */}
              {activeTool.toolShape === "v-bit" && (
                <div className="rounded-[5px] border border-red-500/30 bg-red-50/50 dark:bg-red-950/20 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-red-900 dark:text-red-200">90° V-Bit Miter Geometry</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="text-[10px] text-ink-400">Included Angle (°)
                      <input type="number" step={0.5} min={30} max={150} className="inp mt-0.5 font-mono" value={activeTool.includedAngleDeg ?? 90} onChange={(e) => updateTool(activeTool.toolNumber, { includedAngleDeg: Number(e.target.value) || 90 })} />
                    </label>
                    <label className="text-[10px] text-ink-400">Tip Flat Width (mm)
                      <input type="number" step={0.05} min={0} max={5} className="inp mt-0.5 font-mono" value={activeTool.tipFlatWidthMm ?? 0} onChange={(e) => updateTool(activeTool.toolNumber, { tipFlatWidthMm: Number(e.target.value) || 0 })} />
                    </label>
                    <label className="text-[10px] text-ink-400">Tip Radius (mm)
                      <input type="number" step={0.05} min={0} max={3} className="inp mt-0.5 font-mono" value={activeTool.tipRadiusMm ?? 0} onChange={(e) => updateTool(activeTool.toolNumber, { tipRadiusMm: Number(e.target.value) || 0 })} />
                    </label>
                    <label className="text-[10px] text-ink-400">Calibrated Offset (mm)
                      <input type="number" step={0.05} min={-5} max={5} className="inp mt-0.5 font-mono" value={activeTool.calibratedOffsetMm ?? 0} onChange={(e) => updateTool(activeTool.toolNumber, { calibratedOffsetMm: Number(e.target.value) || 0 })} />
                    </label>
                  </div>
                </div>
              )}

              <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] p-3">
                <div className="mb-1.5 text-[11px] font-semibold text-ink-200">Compatible Stock Materials</div>
                <div className="flex flex-wrap gap-2">
                  {MATERIALS.map((mat) => {
                    const current = activeTool.compatibleMaterials ?? MATERIALS;
                    const checked = current.includes(mat);
                    return (
                      <label key={mat} className="flex items-center gap-1.5 text-[11px] text-ink-200 cursor-pointer">
                        <input
                          type="checkbox"
                          className="chk !h-3.5 !w-3.5"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked ? [...new Set([...current, mat])] : current.filter((m) => m !== mat);
                            updateTool(activeTool.toolNumber, { compatibleMaterials: next });
                          }}
                        />
                        {mat.toUpperCase()}
                      </label>
                    );
                  })}
                </div>
              </div>

              {(() => {
                // wearRev triggers fresh read after mutations to localStorage
                void wearRev;
                const wear = getToolWear(profile.id, activeTool.toolNumber);
                const pct = toolWearPercent(wear);
                const barTone =
                  pct >= 95
                    ? "bg-red-500"
                    : pct >= 75
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                const badgeTone =
                  pct >= 95
                    ? "text-red-700 dark:text-red-300"
                    : pct >= 75
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-emerald-700 dark:text-emerald-300";
                return (
                  <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-black/20 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-200">
                        <Gauge size={13} className="text-sky-600 dark:text-sky-400" />
                        Tool Wear &amp; Service Tracker
                      </div>
                      <span className={`font-mono text-[10.5px] font-semibold tabular-nums ${badgeTone}`}>
                        {pct}% used · {wear.cutMeters.toFixed(1)} / {wear.serviceThresholdMeters} m
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div className={`h-full transition-all ${barTone}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums text-ink-400">
                      <span>Spindle runtime: {wear.runtimeMin.toFixed(1)} min</span>
                      <span>Last serviced: {new Date(wear.lastServicedAt).toLocaleDateString()}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-end pt-1">
                      <label className="text-[10.5px] text-ink-400">
                        Service threshold (m)
                        <input
                          type="number"
                          className="inp mt-1 font-mono"
                          min={10}
                          step={10}
                          value={wear.serviceThresholdMeters}
                          onChange={(e) => {
                            setToolServiceThreshold(profile.id, activeTool.toolNumber, Number(e.target.value) || 250);
                            setWearRev((v) => v + 1);
                          }}
                        />
                      </label>
                      <div className="flex items-end gap-1.5">
                        <label className="text-[10.5px] text-ink-400">
                          +Cut (m)
                          <input
                            type="number"
                            className="inp mt-1 w-20 font-mono"
                            min={0}
                            step={0.5}
                            placeholder="0"
                            value={logMeters}
                            onChange={(e) => setLogMeters(e.target.value)}
                          />
                        </label>
                        <label className="text-[10.5px] text-ink-400">
                          +Min
                          <input
                            type="number"
                            className="inp mt-1 w-20 font-mono"
                            min={0}
                            step={1}
                            placeholder="0"
                            value={logMinutes}
                            onChange={(e) => setLogMinutes(e.target.value)}
                          />
                        </label>
                        <Btn
                          size="sm"
                          onClick={() => {
                            const m = Math.max(0, Number(logMeters) || 0);
                            const min = Math.max(0, Number(logMinutes) || 0);
                            if (m === 0 && min === 0) return;
                            recordToolWear(profile.id, activeTool.toolNumber, m, min);
                            setLogMeters("");
                            setLogMinutes("");
                            setWearRev((v) => v + 1);
                            setStatusMsg(`Logged +${m} m / +${min} min on T${activeTool.toolNumber}.`);
                          }}
                        >
                          Log
                        </Btn>
                      </div>
                      <Btn
                        size="sm"
                        variant="ghost"
                        title="Reset counters after resharpening or replacing this bit"
                        onClick={() => {
                          resetToolWearAfterService(profile.id, activeTool.toolNumber);
                          setWearRev((v) => v + 1);
                          setStatusMsg(`Reset wear counters for T${activeTool.toolNumber} after service.`);
                        }}
                      >
                        <RotateCcw size={11} /> Reset
                      </Btn>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#1a1714] px-4 py-2">
          <span className="text-[11px] text-ink-400">
            {tools.filter((t) => t.enabled).length} of {tools.length} ATC slots enabled
          </span>
          <Btn size="sm" variant="primary" onClick={onClose}>Done</Btn>
        </div>
      </div>
    </div>,
    document.body,
  );
}
