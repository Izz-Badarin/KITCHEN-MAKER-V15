import { useMemo, useState } from "react";
import { Check, Layers, Paintbrush, RotateCcw, Sparkles } from "lucide-react";
import type { Cabinet, DoorMaterial, MdfFinish, RoomConfig, Settings } from "../types";
import { plyMaterialById, plyMaterialsOf } from "../lib/defaults";
import {
  CABINET_FINISH_PRESETS,
  COUNTERTOP_FINISH_PRESETS,
  KITCHEN_STUDIO_THEMES,
  applyCabinetDoorMaterial,
  applyCabinetFinishColor,
  applyStudioThemeToProject,
  contrastTextForHex,
  ensurePlywoodMaterialInSettings,
  findCabinetFinishPreset,
  primaryCabinetDoorMaterial,
  primaryCabinetMdfFinish,
  type FinishSurfaceKind,
} from "../lib/cabinetFinishes";

export interface CabinetMaterialStudioProps {
  cabinets: Cabinet[];
  selectedCabinet: Cabinet | null;
  onSelectCabinet?: (id: string) => void;
  settings: Settings;
  onChangeSettings?: (next: Settings) => void;
  onUpdateCabinet: (id: string, fn: (c: Cabinet) => Cabinet, label?: string) => void;
  onUpdateAllCabinets: (fn: (c: Cabinet) => Cabinet, label?: string) => void;
  room?: RoomConfig | null;
  onChangeRoom?: (next: RoomConfig, label?: string) => void;
  /** Called whenever a finish or theme is applied so views in category mode can switch to finish preview cleanly. */
  onRevealFinishMode?: () => void;
  compact?: boolean;
}

export function CabinetMaterialStudio({
  cabinets,
  selectedCabinet,
  onSelectCabinet,
  settings,
  onChangeSettings,
  onUpdateCabinet,
  onUpdateAllCabinets,
  room = null,
  onChangeRoom,
  onRevealFinishMode,
  compact = false,
}: CabinetMaterialStudioProps) {
  const [targetMode, setTargetMode] = useState<"selected" | "all">(
    selectedCabinet ? "selected" : "all",
  );
  const [surfaceTab, setSurfaceTab] = useState<FinishSurfaceKind>("matte");
  const [customHexDraft, setCustomHexDraft] = useState<string>("");

  const effectiveTarget: "selected" | "all" =
    targetMode === "selected" && selectedCabinet ? "selected" : "all";

  const activeSampleCab = selectedCabinet ?? cabinets[0] ?? null;
  const plyMats = useMemo(() => plyMaterialsOf(settings), [settings]);

  const activeFinishColor =
    activeSampleCab?.roomFinishColor ?? activeSampleCab?.plan?.finishColor ?? null;
  const activeFinishScope: "all" | "fronts" = activeSampleCab?.roomFinishScope ?? "all";
  const activeDoorMat = activeSampleCab ? primaryCabinetDoorMaterial(activeSampleCab) : "mdf";
  const activeMdfFinish = activeSampleCab
    ? primaryCabinetMdfFinish(activeSampleCab, settings.mdfFinish ?? "white")
    : settings.mdfFinish ?? "white";
  const activePly = plyMaterialById(settings, activeSampleCab?.matId ?? settings.defaultPlyId);

  const visiblePresets = useMemo(
    () => CABINET_FINISH_PRESETS.filter((p) => p.category === surfaceTab),
    [surfaceTab],
  );

  const activePreset = findCabinetFinishPreset(activeFinishColor);
  const resolvedPickerHex =
    customHexDraft ||
    activeFinishColor ||
    (activeDoorMat === "poly" ? activePly.color : settings.colorMdf) ||
    "#f4f3ef";

  const mutateTargetCabinets = (fn: (c: Cabinet) => Cabinet, label: string) => {
    if (effectiveTarget === "selected" && selectedCabinet) {
      onUpdateCabinet(selectedCabinet.id, fn, label);
    } else {
      onUpdateAllCabinets(fn, label);
    }
  };

  const handleApplyFinishColor = (color: string | null, scope?: "all" | "fronts", label?: string) => {
    mutateTargetCabinets(
      (c) => applyCabinetFinishColor(c, color, scope),
      label ?? (color ? "Set cabinet finish" : "Reset cabinet finish"),
    );
    if (color) onRevealFinishMode?.();
  };

  const handleApplyDoorMaterial = (mat: DoorMaterial, mdfFinish?: MdfFinish) => {
    mutateTargetCabinets(
      (c) => applyCabinetDoorMaterial(c, mat, settings, mdfFinish),
      `Set doors to ${mat}`,
    );
    onRevealFinishMode?.();
  };

  const handleSelectPlywood = (matId: string) => {
    mutateTargetCabinets((c) => ({ ...c, matId }), "Change carcass plywood");
    onRevealFinishMode?.();
  };

  const handleApplyPresetToCarcassLibrary = () => {
    if (!onChangeSettings) return;
    const preset = activePreset ?? {
      name: `Custom ${resolvedPickerHex.toUpperCase()}`,
      color: resolvedPickerHex,
      woodGrain: surfaceTab === "wood",
    };
    const { nextSettings, matId } = ensurePlywoodMaterialInSettings(
      settings,
      preset.name,
      preset.color,
      !preset.woodGrain,
    );
    onChangeSettings(nextSettings);
    mutateTargetCabinets((c) => ({ ...c, matId }), `Assign ${preset.name} plywood`);
    onRevealFinishMode?.();
  };

  const handleApplyTheme = (themeId: string) => {
    const theme = KITCHEN_STUDIO_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    if (room && onChangeRoom && onChangeSettings) {
      const res = applyStudioThemeToProject(theme, cabinets, settings, room);
      onChangeSettings(res.settings);
      onChangeRoom(res.room, `Theme: ${theme.name}`);
      onUpdateAllCabinets(
        (c) => {
          const updated = res.cabinets.find((u) => u.id === c.id);
          return updated ?? c;
        },
        `Apply theme ${theme.name}`,
      );
      onRevealFinishMode?.();
      return;
    }
    const matId = settings.defaultPlyId;
    const nextPlyMats = (settings.plyMaterials ?? []).map((m) =>
      m.id === matId ? { ...m, color: theme.carcassColor, solid: theme.carcassSolid } : m,
    );
    const nextSettings: Settings = {
      ...settings,
      plyMaterials: nextPlyMats,
      colorPlywood: theme.carcassColor,
      mdfFinish: theme.mdfFinish,
      colorMdf: theme.frontColor,
    };
    onChangeSettings?.(nextSettings);
    onUpdateAllCabinets(
      (c) =>
        applyCabinetFinishColor(
          applyCabinetDoorMaterial({ ...c, matId }, theme.doorMaterial, nextSettings, theme.mdfFinish),
          theme.frontColor,
          theme.frontScope,
        ),
      `Apply theme ${theme.name}`,
    );
    if (room && onChangeRoom) {
      onChangeRoom(
        {
          ...room,
          roomColorMode: "finish",
          countertop: {
            ...room.countertop,
            enabled: true,
            materialName: theme.countertopName,
            color: theme.countertopColor,
          },
        },
        `Theme: ${theme.name}`,
      );
    }
    onRevealFinishMode?.();
  };

  if (cabinets.length === 0) {
    return (
      <div className="py-4 text-center text-[11.5px] text-ink-400">
        Add a cabinet to choose carcass boards, front finishes, and kitchen palettes.
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-3.5"}>
      {/* Target Scope & Cabinet Picker */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
            Apply To
          </span>
          {activeFinishColor && (
            <button
              type="button"
              onClick={() => handleApplyFinishColor(null, undefined, "Clear custom finish")}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-ink-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
            >
              <RotateCcw size={10} /> Reset color
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-[5px] bg-slate-100 p-0.5 dark:bg-white/[0.05]">
          <button
            type="button"
            disabled={!selectedCabinet}
            onClick={() => setTargetMode("selected")}
            className={`px-2 py-1 text-[11px] font-medium rounded-[4px] truncate transition-colors whitespace-nowrap disabled:opacity-45 ${
              effectiveTarget === "selected"
                ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                : "text-ink-400 hover:text-ink-100"
            }`}
            title={selectedCabinet ? selectedCabinet.name : "Select a cabinet first"}
          >
            {selectedCabinet ? selectedCabinet.name : "Selected"}
          </button>
          <button
            type="button"
            onClick={() => setTargetMode("all")}
            className={`px-2 py-1 text-[11px] font-medium rounded-[4px] truncate transition-colors whitespace-nowrap ${
              effectiveTarget === "all"
                ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                : "text-ink-400 hover:text-ink-100"
            }`}
          >
            All Cabinets ({cabinets.length})
          </button>
        </div>

        {onSelectCabinet && cabinets.length > 1 && (
          <select
            aria-label="Select cabinet to style"
            value={selectedCabinet?.id ?? ""}
            onChange={(e) => {
              if (e.target.value) {
                onSelectCabinet(e.target.value);
                setTargetMode("selected");
              }
            }}
            className="inp text-[11px]"
          >
            {!selectedCabinet && <option value="">Choose a cabinet to inspect…</option>}
            {cabinets.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.width}×{c.height}mm)
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Studio Style Themes */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-white/[0.08]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
            <Sparkles size={11} className="text-sky-600 dark:text-sky-400" />
            Studio Palettes
          </span>
          <span className="text-[10px] text-ink-400">All units · 1 click</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {KITCHEN_STUDIO_THEMES.map((theme) => {
            const active =
              activeFinishColor?.toLowerCase() === theme.frontColor.toLowerCase() &&
              activePly.color.toLowerCase() === theme.carcassColor.toLowerCase();
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleApplyTheme(theme.id)}
                title={theme.subtitle}
                className={`group flex items-center gap-2 rounded-[5px] border px-2 py-1.5 text-left transition-colors ${
                  active
                    ? "border-sky-600 bg-sky-50/90 text-sky-950 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                    : "border-slate-200 hover:border-slate-300 dark:border-white/[0.1] dark:hover:border-white/[0.2]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 shrink-0 grid-cols-2 overflow-hidden rounded-[3px] border border-slate-400/40"
                >
                  <span style={{ backgroundColor: theme.carcassColor }} />
                  <span className="flex flex-col">
                    <span className="flex-1" style={{ backgroundColor: theme.frontColor }} />
                    <span className="h-2" style={{ backgroundColor: theme.countertopColor }} />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10.5px] font-semibold leading-tight text-ink-100">
                    {theme.name}
                  </span>
                  <span className="block truncate text-[9.5px] text-ink-400 leading-tight mt-0.5">
                    {theme.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Door & Front Material */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
            <Layers size={11} />
            Fronts &amp; Doors Material
          </span>
          {activeDoorMat === "mixed" && (
            <span className="text-[10px] text-amber-600 dark:text-amber-300">Mixed</span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-[5px] bg-slate-100 p-0.5 dark:bg-white/[0.05]">
          {([
            ["mdf", "MDF Lacquer"],
            ["poly", "Match Plywood"],
            ["glass", "Glass + Alu"],
          ] as const).map(([mat, label]) => {
            const active = activeDoorMat === mat;
            return (
              <button
                key={mat}
                type="button"
                onClick={() => handleApplyDoorMaterial(mat)}
                className={`px-1.5 py-1 text-[10.5px] font-medium rounded-[4px] truncate transition-colors whitespace-nowrap ${
                  active
                    ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                    : "text-ink-400 hover:text-ink-100"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {activeDoorMat === "mdf" && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-ink-400">MDF Spec</span>
            <div className="inline-flex rounded-[4px] bg-slate-100 p-0.5 dark:bg-white/[0.05]">
              {([
                ["white", "Smooth Matte"],
                ["oak", "Oak Veneer"],
              ] as const).map(([spec, lbl]) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => handleApplyDoorMaterial("mdf", spec)}
                  className={`px-2 py-0.5 text-[10.5px] rounded-[3px] whitespace-nowrap transition-colors ${
                    activeMdfFinish === spec
                      ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                      : "text-ink-400 hover:text-ink-100"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Surface Finish & Architectural Color Swatches */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
            <Paintbrush size={11} />
            Cabinet Color &amp; Finish
          </span>
          <div className="inline-flex rounded-[4px] bg-slate-100 p-0.5 dark:bg-white/[0.05]">
            {([
              ["all", "Whole Box"],
              ["fronts", "Fronts Only"],
            ] as const).map(([scope, label]) => (
              <button
                key={scope}
                type="button"
                onClick={() => {
                  if (activeFinishColor) {
                    handleApplyFinishColor(activeFinishColor, scope, `Scope: ${label}`);
                  } else {
                    mutateTargetCabinets(
                      (c) => ({ ...c, roomFinishScope: scope }),
                      `Set finish scope to ${label}`,
                    );
                  }
                }}
                className={`px-1.5 py-0.5 text-[10px] font-medium rounded-[3px] whitespace-nowrap transition-colors ${
                  activeFinishScope === scope
                    ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                    : "text-ink-400 hover:text-ink-100"
                }`}
                title={
                  scope === "fronts"
                    ? "Apply color to doors, drawers & cover panels while keeping carcass plywood visible inside"
                    : "Apply finish color across exterior doors and cabinet box"
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Finish Category Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-[5px] bg-slate-100 p-0.5 dark:bg-white/[0.05]">
          {([
            ["matte", "Matte"],
            ["wood", "Wood Grain"],
            ["satin", "Satin / Metal"],
          ] as const).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSurfaceTab(cat)}
              className={`px-2 py-1 text-[10.5px] font-medium rounded-[4px] whitespace-nowrap transition-colors ${
                surfaceTab === cat
                  ? "bg-white text-slate-900 shadow-sm dark:bg-[#0f172a] dark:text-sky-200"
                  : "text-ink-400 hover:text-ink-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Curated Swatches */}
        <div className="grid grid-cols-3 gap-1.5">
          {visiblePresets.map((preset) => {
            const active = activeFinishColor?.toLowerCase() === preset.color.toLowerCase();
            const bgStyle =
              preset.category === "wood" && preset.accentHex
                ? {
                    background: `repeating-linear-gradient(90deg, ${preset.color} 0px, ${preset.color} 4px, ${preset.accentHex} 5px, ${preset.color} 8px)`,
                  }
                : preset.category === "satin"
                  ? {
                      background: `linear-gradient(135deg, ${preset.color} 0%, #ffffff55 48%, ${preset.color} 100%)`,
                    }
                  : { backgroundColor: preset.color };
            const checkInk = contrastTextForHex(preset.color, "#0f172a");
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCustomHexDraft(preset.color);
                  handleApplyFinishColor(preset.color, activeFinishScope, `Finish: ${preset.name}`);
                }}
                title={`${preset.name} (${preset.color})`}
                className={`group flex flex-col items-stretch rounded-[5px] border p-1 text-left transition-colors ${
                  active
                    ? "border-sky-600 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/15"
                    : "border-slate-200 hover:border-slate-300 dark:border-white/[0.1] dark:hover:border-white/[0.2]"
                }`}
              >
                <span
                  className="relative flex h-6 w-full items-center justify-center rounded-[3px] border border-black/10 dark:border-white/15"
                  style={bgStyle}
                >
                  {active && <Check size={12} style={{ color: checkInk }} strokeWidth={2.6} />}
                </span>
                <span className="mt-1 truncate text-[10px] font-medium text-ink-200">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom Color Picker + Sync to Plywood Library */}
        <div className="flex items-center gap-2 pt-0.5">
          <label className="inline-flex flex-1 items-center gap-2 rounded-[5px] border border-slate-200 bg-slate-50/70 px-2 py-1 text-[11px] dark:border-white/[0.1] dark:bg-white/[0.03] cursor-pointer">
            <input
              type="color"
              aria-label="Custom cabinet finish color"
              value={resolvedPickerHex}
              onChange={(e) => {
                const hex = e.target.value;
                setCustomHexDraft(hex);
                handleApplyFinishColor(hex, activeFinishScope, `Custom color ${hex}`);
              }}
              className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="font-mono tabular-nums text-[10.5px] text-ink-200 uppercase">
              {resolvedPickerHex}
            </span>
            <span className="ml-auto text-[10px] text-ink-400">Custom</span>
          </label>
          {onChangeSettings && (
            <button
              type="button"
              onClick={handleApplyPresetToCarcassLibrary}
              title="Save this finish into the Project Plywood Material list for BOM & Nesting"
              className="shrink-0 rounded-[5px] border border-slate-200 bg-white px-2 py-1.5 text-[10.5px] font-medium text-ink-200 hover:border-sky-500/60 hover:text-sky-700 dark:border-white/[0.1] dark:bg-[#0f172a] dark:hover:text-sky-300 transition-colors whitespace-nowrap"
            >
              + Cut-List Board
            </button>
          )}
        </div>
      </div>

      {/* Carcass Plywood Material */}
      <div className="border-t border-slate-200 pt-2.5 dark:border-white/[0.08] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
            Carcass Board (Cut-List)
          </span>
          <span className="text-[10px] text-ink-400">
            {activePly.solid ? "Laminated" : "Woodgrain"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-6 w-6 shrink-0 rounded-[4px] border border-slate-400/40"
            style={{ backgroundColor: activePly.color }}
          />
          <select
            aria-label="Carcass plywood material"
            value={activeSampleCab?.matId ?? settings.defaultPlyId}
            onChange={(e) => handleSelectPlywood(e.target.value)}
            className="inp flex-1 text-[11px]"
          >
            {plyMats.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.solid ? "Solid" : "Grain"})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Countertop Surface (when Room config available) */}
      {room && onChangeRoom && (
        <div className="border-t border-slate-200 pt-2.5 dark:border-white/[0.08] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
              Countertop Worktop
            </span>
            <span className="text-[10px] text-ink-400 truncate max-w-[130px]">
              {room.countertop.materialName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {COUNTERTOP_FINISH_PRESETS.map((ct) => {
              const active =
                room.countertop.materialName === ct.name ||
                (room.countertop.color ?? "").toLowerCase() === ct.color.toLowerCase();
              return (
                <button
                  key={ct.id}
                  type="button"
                  title={ct.name}
                  aria-label={`Countertop ${ct.name}`}
                  onClick={() =>
                    onChangeRoom(
                      {
                        ...room,
                        countertop: {
                          ...room.countertop,
                          enabled: true,
                          materialName: ct.name,
                          color: ct.color,
                        },
                      },
                      `Countertop ${ct.name}`,
                    )
                  }
                  className={`flex h-6 w-6 items-center justify-center rounded-[4px] border transition-colors ${
                    active
                      ? "border-sky-600 ring-2 ring-sky-400/40 dark:border-sky-400"
                      : "border-slate-300 hover:border-slate-400 dark:border-white/20"
                  }`}
                  style={{ backgroundColor: ct.color }}
                >
                  {active && (
                    <Check
                      size={11}
                      style={{ color: contrastTextForHex(ct.color, "#0f172a") }}
                      strokeWidth={2.5}
                    />
                  )}
                </button>
              );
            })}
            <label
              title="Custom countertop color"
              className="flex h-6 cursor-pointer items-center gap-1 rounded-[4px] border border-slate-200 bg-slate-50 px-1.5 text-[10px] text-ink-300 dark:border-white/15 dark:bg-white/[0.04]"
            >
              <input
                type="color"
                aria-label="Custom countertop color"
                value={room.countertop.color || "#cbd5e1"}
                onChange={(e) =>
                  onChangeRoom(
                    {
                      ...room,
                      countertop: {
                        ...room.countertop,
                        enabled: true,
                        color: e.target.value,
                        materialName: `Custom ${e.target.value.toUpperCase()}`,
                      },
                    },
                    "Custom countertop color",
                  )
                }
                className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>
      )}

      {/* Quick Apply to All footer button when targeting single cabinet */}
      {effectiveTarget === "selected" && selectedCabinet && cabinets.length > 1 && (
        <div className="border-t border-slate-200 pt-2 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              const srcMatId = selectedCabinet.matId;
              const srcFinish = selectedCabinet.roomFinishColor ?? selectedCabinet.plan?.finishColor ?? null;
              const srcScope = selectedCabinet.roomFinishScope ?? "all";
              const srcDoorMat = primaryCabinetDoorMaterial(selectedCabinet);
              const srcMdfFinish = primaryCabinetMdfFinish(selectedCabinet, settings.mdfFinish ?? "white");
              onUpdateAllCabinets((c) => {
                let next: Cabinet = { ...c, matId: srcMatId };
                if (srcDoorMat !== "mixed") {
                  next = applyCabinetDoorMaterial(next, srcDoorMat, settings, srcMdfFinish);
                }
                next = applyCabinetFinishColor(next, srcFinish ?? null, srcScope);
                return next;
              }, `Match all cabinets to ${selectedCabinet.name}`);
              if (srcFinish) onRevealFinishMode?.();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-[5px] border border-sky-600/35 bg-sky-50/80 px-2.5 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-500/12 dark:text-sky-200 dark:hover:bg-sky-500/20 transition-colors"
          >
            <Sparkles size={12} /> Apply {selectedCabinet.name}&apos;s Finish to All ({cabinets.length})
          </button>
        </div>
      )}
    </div>
  );
}
