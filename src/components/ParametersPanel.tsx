import { useMemo, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, Users, X } from "lucide-react";
import type { BackMountMode, CarcassDepthMode, Settings, User } from "../types";
import {
  DEFAULT_SETTINGS,
  SETTINGS_META,
  SETTINGS_VERSION,
  gapForCutBit,
} from "../lib/defaults";
import { readUserTemplateSettings } from "../lib/users";
import { emitToast } from "../lib/toast";
import { Btn, Chip, Num } from "./ui";

type ParamCategory =
  | "all"
  | "holes"
  | "grooves"
  | "drawer"
  | "carcass"
  | "sheets"
  | "bom";

const CATEGORIES: { id: ParamCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "holes", label: "Holes & Depths" },
  { id: "grooves", label: "Grooves & Linear Slots" },
  { id: "drawer", label: "Drawer Box & Kitchen" },
  { id: "carcass", label: "Carcass, Back & Shelves" },
  { id: "sheets", label: "Sheets, Nesting & Banding" },
  { id: "bom", label: "BOM" },
];

const FORMULA_HINTS: Partial<Record<keyof Settings, string>> = {
  linearSlotOverhangMm: "Cut length = panel span + 2 × overhang",
  drawerGrooveOverhangMm: "Groove length = box depth + 2 × overhang",
  grooveShorter: "Shorter than slide by this amount (each end)",
  drawerBoxFrontDeduct: "Box front width = inner span − deduct",
  drawerBoxBackDeduct: "Box back width = inner span − deduct",
  drawerBoxHiddenExtra: "Extra width deduction for hidden drawers",
  drawerBoxDepthFix: "Box depth = slide length − offset",
  drawerSideExtraLengthMm: "Used in 'Slide + extra' mode: side L = slide + extra mm",
  drawerSideHeightDeduct: "Side height = front height − deduct",
  drawerFrontBackHeightDeduct: "Front/back height = side height − deduct",
  drawerBottomWidthExtra: "Bottom width = box width + extra",
  kitchenDrawerBottomWidthDeduct: "Kitchen bottom W = inner − deduct",
  kitchenDrawerBackWidthDeduct: "Kitchen back W = inner − deduct",
  kitchenDrawerBottomDepthDeduct: "Kitchen bottom D = slide − deduct",
  dividerDeduct: "Vertical divider H = inner height − deduct",
  shelfIncrease: "Shelf width adjustment (+ wider / − narrower)",
  shelfFrontSetback: "Recess from carcass front edge",
  edgeBandThicknessMm: "Applied per banded edge when deduction is enabled",
  bomWastePct: "Order qty = net qty × (1 + waste%)",
};

function categoryForMeta(m: (typeof SETTINGS_META)[number]): ParamCategory {
  const k = String(m.key);
  if (m.group === "BOM") return "bom";
  if (m.group === "Nesting" || k === "edgeBandThicknessMm") return "sheets";
  if (m.group === "Drawer construction" || m.group === "Kitchen drawer") return "drawer";
  if (/groove|slot/i.test(k)) return "grooves";
  if (m.group === "Drilling" || /hole|diameter|depth/i.test(k)) {
    if (m.group === "Shelf system" || m.group === "Materials") return "carcass";
    return "holes";
  }
  return "carcass";
}

function isCustomNumber(settings: Settings, key: keyof Settings): boolean {
  const cur = settings[key];
  const def = DEFAULT_SETTINGS[key];
  if (typeof cur !== "number" || typeof def !== "number") return false;
  return Math.abs(cur - def) > 1e-6;
}

export function ParametersPanel({
  settings,
  setSettings,
  users,
  activeUserId,
  externalSearch,
  onClearExternalSearch,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  users?: User[];
  activeUserId?: string;
  externalSearch?: string;
  onClearExternalSearch?: () => void;
}) {
  const [localSearch, setLocalSearch] = useState("");
  const [category, setCategory] = useState<ParamCategory>("all");
  const [copySourceId, setCopySourceId] = useState<string>("");
  const [copyArmed, setCopyArmed] = useState(false);
  const [resetCatArmed, setResetCatArmed] = useState(false);

  const search = externalSearch !== undefined && externalSearch !== "" ? externalSearch : localSearch;
  const setSearch = (val: string) => {
    setLocalSearch(val);
    if (!val && onClearExternalSearch) onClearExternalSearch();
  };

  const activeUser = users?.find((u) => u.id === activeUserId);
  const otherUsers = (users ?? []).filter((u) => u.id !== activeUserId);
  const effectiveCopySourceId =
    copySourceId && otherUsers.some((u) => u.id === copySourceId)
      ? copySourceId
      : (otherUsers[0]?.id ?? "");

  const activeMethod = useMemo(() => {
    const methods = settings.manufacturingMethods ?? [];
    return methods.find((m) => m.id === settings.activeMethodId) ?? methods[0] ?? null;
  }, [settings.manufacturingMethods, settings.activeMethodId]);

  const patchActiveMethodStructure = (
    patch: Partial<NonNullable<typeof activeMethod>["structure"]>,
  ) => {
    if (!activeMethod) return;
    setSettings({
      ...settings,
      manufacturingMethods: (settings.manufacturingMethods ?? []).map((m) =>
        m.id === activeMethod.id ? { ...m, structure: { ...m.structure, ...patch } } : m,
      ),
    });
  };

  const numVal = (k: keyof Settings) =>
    typeof settings[k] === "number" ? (settings[k] as number) : 0;

  const filteredMeta = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SETTINGS_META.filter((m) => {
      if (category !== "all" && categoryForMeta(m) !== category) return false;
      if (!q) return true;
      const hint = FORMULA_HINTS[m.key] ?? "";
      return `${m.label} ${m.key} ${m.unit} ${m.group} ${hint}`.toLowerCase().includes(q);
    });
  }, [category, search]);

  const customCount = useMemo(
    () => SETTINGS_META.filter((m) => isCustomNumber(settings, m.key)).length,
    [settings],
  );

  const resetCategoryDefaults = () => {
    const keys =
      category === "all"
        ? SETTINGS_META.map((m) => m.key)
        : SETTINGS_META.filter((m) => categoryForMeta(m) === category).map((m) => m.key);
    const patch: Partial<Settings> = {};
    for (const k of keys) {
      (patch as Record<string, unknown>)[k] = DEFAULT_SETTINGS[k];
    }
    if (category === "all" || category === "drawer") {
      patch.drawerSideLengthMode = DEFAULT_SETTINGS.drawerSideLengthMode;
    }
    if (category === "all" || category === "sheets") {
      patch.edgeBandDeductionEnabled = DEFAULT_SETTINGS.edgeBandDeductionEnabled;
      patch.grainLock = DEFAULT_SETTINGS.grainLock;
      patch.kickInNesting = DEFAULT_SETTINGS.kickInNesting;
      patch.mdfFinish = DEFAULT_SETTINGS.mdfFinish;
    }
    setSettings({ ...settings, ...patch });
    setResetCatArmed(false);
    const label = CATEGORIES.find((c) => c.id === category)?.label ?? "All";
    emitToast(`Reset ${label} parameters to defaults.`, "ok");
  };

  const copyFromUser = () => {
    if (!effectiveCopySourceId || !users) return;
    const srcUser = users.find((u) => u.id === effectiveCopySourceId);
    if (!srcUser) return;
    const snapshot = readUserTemplateSettings(
      srcUser.id,
      SETTINGS_VERSION,
      users,
      settings,
      activeUserId ?? null,
    );
    setSettings(snapshot);
    setCopyArmed(false);
    emitToast(`Copied parameters from ${srcUser.name}. Your edits remain independent.`, "ok");
  };

  const showDrawerModeControl =
    (category === "all" || category === "drawer") &&
    (!search.trim() || "drawer side length mode auto box depth slide extra".includes(search.trim().toLowerCase()));

  const showCarcassModeControls =
    activeMethod &&
    (category === "all" || category === "carcass") &&
    (!search.trim() || "back mode groove applied rabbet inset carcass depth deduct front".includes(search.trim().toLowerCase()));

  const showSheetsControls =
    (category === "all" || category === "sheets") &&
    (!search.trim() || "edge band deduction grain lock toe kick mdf finish sheet size".includes(search.trim().toLowerCase()));

  return (
    <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden focus:outline-none">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal size={14} className="text-sky-600 dark:text-sky-400" />
          <span className="font-display text-[12.5px] font-semibold text-ink-100">
            All Parameters (Per-User)
          </span>
          {activeUser && <Chip tone="cobalt">Active: {activeUser.name}</Chip>}
          {customCount > 0 && (
            <span className="rounded-[3px] border border-amber-500/40 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200">
              {customCount} custom
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {resetCatArmed && (
            <Btn size="sm" variant="ghost" onClick={() => setResetCatArmed(false)}>
              Cancel
            </Btn>
          )}
          <Btn
            size="sm"
            variant={resetCatArmed ? "danger" : "default"}
            onClick={() => (resetCatArmed ? resetCategoryDefaults() : setResetCatArmed(true))}
          >
            <RotateCcw size={12} />{" "}
            {resetCatArmed
              ? `Confirm reset (${CATEGORIES.find((c) => c.id === category)?.label})`
              : `Reset ${category === "all" ? "all" : "category"}`}
          </Btn>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        <p className="hint">
          Every editable build, drilling, groove, drawer box, carcass, nesting, and BOM parameter for{" "}
          <b className="text-ink-100">{activeUser?.name ?? "the active user"}</b>. Changes save independently per user profile.
        </p>

        {/* Search + Copy from another user */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-[360px]">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search drawer, groove, depth, shelf, sheet…"
              aria-label="Filter parameters"
              className="inp !py-1.5 !pl-8 !pr-7 text-[12px]"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear parameter search"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-100"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {otherUsers.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#09111e] px-2.5 py-1.5">
              <Users size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="text-[11px] font-medium text-ink-300">Copy from:</span>
              <select
                value={effectiveCopySourceId}
                onChange={(e) => {
                  setCopySourceId(e.target.value);
                  setCopyArmed(false);
                }}
                aria-label="Source user to copy parameters from"
                className="inp !w-auto !py-0.5 !px-2 text-[11.5px]"
              >
                {otherUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              {copyArmed ? (
                <>
                  <Btn size="sm" variant="warn" onClick={copyFromUser}>
                    Confirm copy
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setCopyArmed(false)}>
                    Cancel
                  </Btn>
                </>
              ) : (
                <Btn size="sm" onClick={() => setCopyArmed(true)}>
                  Copy parameters
                </Btn>
              )}
            </div>
          )}
        </div>

        {/* Category chips */}
        <div className="flex flex-wrap items-center gap-1">
          {CATEGORIES.map((c) => {
            const count =
              c.id === "all"
                ? SETTINGS_META.length
                : SETTINGS_META.filter((m) => categoryForMeta(m) === c.id).length;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  setResetCatArmed(false);
                }}
                className={`rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 font-semibold"
                    : "border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
                }`}
              >
                {c.label} <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Mode / Selector Controls */}
        {(showDrawerModeControl || showCarcassModeControls || showSheetsControls) && (
          <div className="grid gap-3 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101a] p-3 sm:grid-cols-2">
            {showDrawerModeControl && (
              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-semibold text-ink-200">
                  Drawer side length mode
                </span>
                <select
                  className="inp !py-1.5 text-[12px]"
                  value={settings.drawerSideLengthMode ?? "auto"}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      drawerSideLengthMode: e.target.value as NonNullable<Settings["drawerSideLengthMode"]>,
                    })
                  }
                >
                  <option value="auto">Auto (follows active method)</option>
                  <option value="boxDepth">Use box depth</option>
                  <option value="slidePlusExtra">Slide length + extra mm</option>
                </select>
                <span className="text-[10.5px] text-ink-400">
                  Controls drawer side panel cut length without changing box depth.
                </span>
              </label>
            )}

            {showCarcassModeControls && activeMethod && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] font-semibold text-ink-200">
                    Back mounting mode ({activeMethod.name})
                  </span>
                  <select
                    className="inp !py-1.5 text-[12px]"
                    value={activeMethod.structure.backMode}
                    onChange={(e) =>
                      patchActiveMethodStructure({ backMode: e.target.value as BackMountMode })
                    }
                  >
                    <option value="applied">Applied (nailed/screwed behind)</option>
                    <option value="grooved">Grooved (captured inside sides)</option>
                    <option value="rabbeted">Rabbeted (recessed rear step)</option>
                    <option value="inset">Inset (flush between sides)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] font-semibold text-ink-200">
                    Carcass depth deduction ({activeMethod.name})
                  </span>
                  <select
                    className="inp !py-1.5 text-[12px]"
                    value={activeMethod.structure.carcassDepthMode ?? "deduct-front-and-back"}
                    onChange={(e) =>
                      patchActiveMethodStructure({
                        carcassDepthMode: e.target.value as CarcassDepthMode,
                      })
                    }
                  >
                    <option value="deduct-front-and-back">Deduct front + back</option>
                    <option value="deduct-back-only">Deduct back only</option>
                  </select>
                </label>
              </>
            )}

            {showSheetsControls && (
              <>
                <label className="flex items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0b121e] px-2.5 py-2 cursor-pointer text-[12px] text-ink-200">
                  <span>Deduct edge-band tape from cut sizes</span>
                  <input
                    type="checkbox"
                    className="chk"
                    checked={Boolean(settings.edgeBandDeductionEnabled)}
                    onChange={(e) =>
                      setSettings({ ...settings, edgeBandDeductionEnabled: e.target.checked })
                    }
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0b121e] px-2.5 py-2 cursor-pointer text-[12px] text-ink-200">
                  <span>Grain lock (no 90° rotation in nesting)</span>
                  <input
                    type="checkbox"
                    className="chk"
                    checked={Boolean(settings.grainLock)}
                    onChange={(e) => setSettings({ ...settings, grainLock: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0b121e] px-2.5 py-2 cursor-pointer text-[12px] text-ink-200">
                  <span>Include toe-kick parts in nesting</span>
                  <input
                    type="checkbox"
                    className="chk"
                    checked={settings.kickInNesting !== false}
                    onChange={(e) => setSettings({ ...settings, kickInNesting: e.target.checked })}
                  />
                </label>
                <div className="flex items-center justify-between gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0b121e] px-2.5 py-1.5">
                  <span className="text-[12px] text-ink-200">Default MDF finish</span>
                  <span className="flex overflow-hidden rounded-[4px] border border-slate-300 dark:border-white/10">
                    {(["white", "oak"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSettings({ ...settings, mdfFinish: f })}
                        className={`px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                          (settings.mdfFinish ?? "white") === f
                            ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold"
                            : "text-ink-400 hover:text-ink-200"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Dense 2-column grid of all numeric parameters */}
        <div className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
          {filteredMeta.map((m) => {
            const custom = isCustomNumber(settings, m.key);
            const hint = FORMULA_HINTS[m.key];
            const defVal = DEFAULT_SETTINGS[m.key];
            return (
              <div
                key={m.key}
                className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/[0.05] py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[12px] leading-snug text-ink-100">
                    {custom && (
                      <span
                        title={`Custom (default: ${String(defVal)})`}
                        className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0"
                      />
                    )}
                    <span className="truncate font-medium">{m.label}</span>
                    <span className="rounded bg-slate-100 dark:bg-white/[0.06] px-1 font-mono text-[10px] text-ink-400 shrink-0">
                      {m.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px] text-ink-400">
                    <span>{m.group}</span>
                    {hint && <span className="truncate">· {hint}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {custom && (
                    <button
                      type="button"
                      title={`Reset ${m.label} to default (${String(defVal)})`}
                      onClick={() =>
                        setSettings({ ...settings, [m.key]: DEFAULT_SETTINGS[m.key] })
                      }
                      className="rounded p-1 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                    >
                      <RotateCcw size={11} />
                    </button>
                  )}
                  <Num
                    className="!w-[96px] !py-1 text-right font-mono text-[12px]"
                    value={numVal(m.key)}
                    onChange={(v) => {
                      if (m.key === "bitDiameter" && v > 0) {
                        const nextGap = gapForCutBit(v);
                        setSettings({
                          ...settings,
                          bitDiameter: v,
                          partClearance: nextGap,
                          sheetMargin: nextGap,
                        });
                        emitToast(`Cut bit Ø${v}mm — margin & part gap auto-set to ${nextGap}mm.`, "ok");
                      } else {
                        setSettings({ ...settings, [m.key]: v });
                      }
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {filteredMeta.length === 0 && (
          <div className="py-8 text-center text-[12px] text-ink-400">
            No parameters match “{search}”.
          </div>
        )}
      </div>
    </div>
  );
}
