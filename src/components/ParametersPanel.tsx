import { useMemo, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, Users, X } from "lucide-react";
import type { BackMountMode, CarcassDepthMode, Settings, User } from "../types";
import {
  DEFAULT_SETTINGS,
  SETTINGS_META,
  SETTINGS_VERSION,
  gapForCutBit,
} from "../lib/defaults";
import { IZZAT_METHOD_ID } from "../lib/polyboard";
import { readUserTemplateSettings } from "../lib/users";
import { emitToast } from "../lib/toast";
import { DrawerDrillingBlueprint } from "./DrawerDrillingBlueprint";
import { Btn, Num } from "./ui";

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
  onJumpToDrawerSlides,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  users?: User[];
  activeUserId?: string;
  externalSearch?: string;
  onClearExternalSearch?: () => void;
  onJumpToDrawerSlides?: () => void;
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

  const groupedMeta = useMemo(() => {
    const order: string[] = [];
    const buckets = new Map<string, (typeof SETTINGS_META)[number][]>();
    for (const m of filteredMeta) {
      let arr = buckets.get(m.group);
      if (!arr) {
        arr = [];
        buckets.set(m.group, arr);
        order.push(m.group);
      }
      arr.push(m);
    }
    return order.map((group) => ({ group, items: buckets.get(group)! }));
  }, [filteredMeta]);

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

  const qLower = search.trim().toLowerCase();
  const showDrillingBlueprint =
    category === "holes" ||
    category === "drawer" ||
    Boolean(qLower && /kitchen|slide|hole|drawer/.test(qLower));

  const showDrawerModeControl =
    (category === "all" || category === "drawer") &&
    (!qLower || "drawer side length mode auto box depth slide extra".includes(qLower));

  const showCarcassModeControls =
    activeMethod &&
    (category === "all" || category === "carcass") &&
    (!qLower || "back mode groove applied rabbet inset carcass depth deduct front".includes(qLower));

  const showSheetsControls =
    (category === "all" || category === "sheets") &&
    (!qLower || "edge band deduction grain lock toe kick mdf finish sheet size".includes(qLower));

  const kitchenPatternStr = (settings.slideHolePatterns?.kitchen ?? []).join(", ");

  return (
    <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden focus:outline-none">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <SlidersHorizontal size={14} className="text-sky-600 dark:text-sky-400" />
          <span className="font-display text-[12.5px] font-semibold text-ink-100">
            Parameters
          </span>
          {activeUser && (
            <span className="text-[11px] text-ink-400">
              · <span className="font-semibold text-ink-100">{activeUser.name}</span>
              {" · "}
              <span className="font-mono tabular-nums">
                {settings.activeMethodId === IZZAT_METHOD_ID ? "W−33 / H−33 corners" : "Dual W−33 / H−33"}
              </span>
              {kitchenPatternStr && (
                <>
                  {" · "}
                  <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                    Kitchen X: {kitchenPatternStr}
                  </span>
                </>
              )}
            </span>
          )}
          {customCount > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-300">
              · {customCount} custom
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

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ink-400">
          <span>
            Grouped engineering rules for{" "}
            <strong className="font-semibold text-ink-100">{activeUser?.name ?? "the active user"}</strong>.
            Edits apply immediately and save per user profile.
          </span>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {category !== "holes" && (
              <button
                type="button"
                onClick={() => {
                  setCategory("holes");
                  setResetCatArmed(false);
                }}
                className="font-medium text-sky-700 hover:underline dark:text-sky-300"
              >
                Jump to Kitchen Drawer Holes
              </button>
            )}
            {onJumpToDrawerSlides && (
              <>
                {category !== "holes" && <span className="text-ink-500">·</span>}
                <button
                  type="button"
                  onClick={onJumpToDrawerSlides}
                  className="font-medium text-ink-300 hover:text-ink-100 hover:underline"
                >
                  Open Drawer Slides →
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search + Copy from another user */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-[380px]">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search kitchen, drawer, groove, depth, shelf, sheet…"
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

        {/* Category segmented buttons */}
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
                className={`rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 font-semibold"
                    : "border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
                }`}
              >
                {c.label} <span className="font-mono tabular-nums text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Embedded Interactive Drilling Blueprint for Holes, Drawer Box & Kitchen, or matching search */}
        {showDrillingBlueprint && (
          <div className="pt-0.5">
            <DrawerDrillingBlueprint
              settings={settings}
              setSettings={setSettings}
              activeUser={activeUser}
              compact
              showComparison={category === "holes" || category === "drawer"}
              onJumpToDrawerSlides={onJumpToDrawerSlides}
            />
          </div>
        )}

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

        {/* Grouped hairline-bordered engineering tables */}
        <div className="space-y-4">
          {groupedMeta.map(({ group, items }) => {
            const groupCustomCount = items.filter((m) => isCustomNumber(settings, m.key)).length;
            return (
              <section
                key={group}
                className="overflow-hidden rounded-[4px] border border-slate-200 dark:border-white/[0.08]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0e1726] px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-200">
                      {group}
                    </h3>
                    <span className="font-mono tabular-nums text-[10px] text-ink-500">
                      {items.length}
                    </span>
                    {groupCustomCount > 0 && (
                      <span className="font-mono tabular-nums text-[10px] text-amber-700 dark:text-amber-300">
                        · {groupCustomCount} custom
                      </span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#0a111c] text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-500">
                        <th className="py-1.5 pl-3 pr-2 w-[32%]">Parameter</th>
                        <th className="py-1.5 px-2 hidden md:table-cell">Formula / Rule</th>
                        <th className="py-1.5 px-2 text-right w-[138px]">Value</th>
                        <th className="py-1.5 pl-2 pr-3 text-right w-[130px]">Status / Reset</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((m) => {
                        const custom = isCustomNumber(settings, m.key);
                        const hint = FORMULA_HINTS[m.key];
                        const defVal = DEFAULT_SETTINGS[m.key];
                        return (
                          <tr
                            key={m.key}
                            className={`border-b last:border-b-0 border-slate-200/70 dark:border-white/[0.05] transition-colors ${
                              custom
                                ? "bg-amber-50/35 dark:bg-amber-400/[0.03]"
                                : "bg-white dark:bg-[#0b121d] hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                            }`}
                          >
                            <td className="py-2 pl-3 pr-2 align-middle">
                              <div className="text-[12px] font-medium leading-snug text-ink-100">
                                {m.label}
                              </div>
                              {hint && (
                                <div className="mt-0.5 text-[10.5px] leading-snug text-ink-400 md:hidden">
                                  {hint}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 align-middle hidden md:table-cell text-[11px] leading-snug text-ink-400">
                              {hint ?? <span className="text-ink-500">—</span>}
                            </td>
                            <td className="py-1.5 px-2 align-middle text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Num
                                  aria-label={m.label}
                                  className="!w-[86px] !py-1 text-right font-mono tabular-nums text-[12px]"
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
                                <span className="w-[34px] text-left font-mono text-[10.5px] text-ink-400 shrink-0">
                                  {m.unit}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 pl-2 pr-3 align-middle text-right whitespace-nowrap">
                              {custom ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <span
                                    className="text-[10.5px] font-mono tabular-nums text-amber-700 dark:text-amber-300"
                                    title={`Default value: ${String(defVal)} ${m.unit}`}
                                  >
                                    Custom · {String(defVal)}
                                  </span>
                                  <button
                                    type="button"
                                    title={`Reset ${m.label} to default (${String(defVal)} ${m.unit})`}
                                    onClick={() =>
                                      setSettings({ ...settings, [m.key]: DEFAULT_SETTINGS[m.key] })
                                    }
                                    className="rounded p-1 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                                  >
                                    <RotateCcw size={11} />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10.5px] text-ink-500">Default</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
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
