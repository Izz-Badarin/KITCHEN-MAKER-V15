import { useState } from "react";
import { AlertTriangle, BadgeCheck, Copy, Download, Plus, RotateCcw, Trash2, Upload, Wrench } from "lucide-react";
import type { DrawerLengthParameters, DrawerSlideProfile, Settings, User } from "../types";
import {
  AVAILABLE_DRAWER_DEPTHS,
  DOMICILE_PROFILE_ID,
  UNIVERSAL_PROFILE_ID,
  migrateDrawerProfile,
  normalizeDrawerProfiles,
  uid,
  updateSlideHolePattern,
  validateDrawerProfile,
} from "../lib/defaults";
import {
  DEFAULT_KITCHEN_SLIDE_PATTERN,
  IZZAT_KITCHEN_SLIDE_PATTERN,
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  sameSlidePattern,
} from "../lib/polyboard";
import { isIzzatUser, isQarnawiUser } from "../lib/users";
import { MiniHoleStrip } from "./DrawerDrillingBlueprint";
import { Btn, Field, Num } from "./ui";

/** every profile in the library, Universal, Blum & DOMICILE guaranteed present */
const listOf = (S: Settings) => normalizeDrawerProfiles(S.drawerProfiles);

type LengthParamField = {
  key: Exclude<keyof DrawerLengthParameters, "holePatternX" | "drawerBoxBackDeduct" | "drawerBoxDepthFix">;
  label: string;
};

const LENGTH_PARAMETER_GROUPS: { title: string; fields: LengthParamField[] }[] = [
  {
    title: "Box Dimensions",
    fields: [
      { key: "drawerThk", label: "Box side thickness" },
      { key: "drawerBottomThk", label: "Drawer bottom sheet thickness" },
      { key: "drawerSideHeightDeduct", label: "Side height deduction" },
      { key: "drawerFrontBackHeightDeduct", label: "Front/back height deduction" },
      { key: "drawerSideMinHeight", label: "Minimum side height" },
      { key: "drawerFrontBackMinHeight", label: "Minimum front/back height" },
      { key: "drawerBoxMinWidth", label: "Minimum box width" },
      { key: "drawerBoxMinDepth", label: "Minimum box depth" },
      { key: "drawerBoxFrontDeduct", label: "Box front width deduction" },
      { key: "drawerBoxHiddenExtra", label: "Hidden box extra deduction" },
      { key: "drawerBottomWidthExtra", label: "Bottom width extra" },
      { key: "hiddenFrontDeduct", label: "Hidden MDF front deduction" },
      { key: "hiddenFrontInset", label: "Hidden MDF front inset" },
    ],
  },
  {
    title: "Groove",
    fields: [
      { key: "drawerGrooveMinLength", label: "Minimum groove length" },
      { key: "grooveWidth", label: "Bottom groove width" },
      { key: "grooveFromBottom", label: "Groove from side bottom" },
      { key: "grooveShorter", label: "Groove shorter than side" },
    ],
  },
  {
    title: "Kitchen Back & Bottom",
    fields: [
      { key: "kitchenHoleYStart", label: "Kitchen first slide-hole Y" },
      { key: "kitchenHoleLastOffset", label: "Kitchen last slide-hole offset" },
      { key: "kitchenDrawerBottomWidthDeduct", label: "Kitchen bottom width deduction" },
      { key: "kitchenDrawerBackWidthDeduct", label: "Kitchen back width deduction" },
      { key: "kitchenDrawerHiddenExtra", label: "Kitchen hidden extra deduction" },
      { key: "kitchenDrawerBottomDepthDeduct", label: "Kitchen bottom depth deduction" },
      { key: "kitchenDrawerMinWidth", label: "Kitchen minimum width" },
      { key: "kitchenDrawerMinDepth", label: "Kitchen minimum depth" },
      { key: "kitchenDrawerBottomThicknessRatio", label: "Kitchen bottom thickness ratio" },
      { key: "kitchenDrawerBoxThk", label: "Kitchen drawer box thickness" },
      { key: "kitchenDrawerBottomYOffset", label: "Kitchen bottom vertical position" },
      { key: "kitchenDrawerBackHeightThreshold", label: "Kitchen back height threshold" },
      { key: "kitchenDrawerBackHeightShort", label: "Kitchen short back height" },
      { key: "kitchenDrawerBackHeightTall", label: "Kitchen tall back height" },
      { key: "kitchenDrawerBackMaxHeight", label: "Kitchen back maximum height" },
      { key: "kitchenDrawerBackYOffset", label: "Kitchen back vertical position" },
      { key: "kitchenDrawerBackInset", label: "Kitchen back depth inset" },
    ],
  },
  {
    title: "Connector & Slide Holes",
    fields: [
      { key: "drawerCornerHoleOffset", label: "Connector hole inset" },
      { key: "drawerCornerHoleDiameter", label: "Connector hole diameter" },
      { key: "slideHoleDiameter", label: "Slide-hole diameter" },
      { key: "drawerHoleYStart", label: "First slide-hole Y" },
      { key: "drawerHoleYStep", label: "Slide-hole Y step" },
    ],
  },
];

function parseHoleNumbers(raw: string): number[] {
  return raw
    .split(/[,\s]+/)
    .map((s) => parseFloat(s))
    .filter((v) => Number.isFinite(v) && v > 0);
}

/**
 * Settings → Drawer hardware.
 *
 * Master-detail library of drawer-slide HARDWARE: Universal (syncs with Settings
 * Kitchen / Standard table), Blum, DOMICILE, and any custom brand/model.
 * Always shows the Kitchen (45 & 50 cm) hole row and proportional hole-strip previews.
 */
export function DrawerHardwareCard({
  settings,
  setSettings,
  activeUser,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  activeUser?: Pick<User, "id" | "name" | "defaultMethodId"> | null;
}) {
  const list = listOf(settings);
  const [selectedId, setSelectedId] = useState<string>(
    settings.defaultDrawerProfileId ?? UNIVERSAL_PROFILE_ID,
  );
  const [peek, setPeek] = useState("450");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [kitchenDraft, setKitchenDraft] = useState<string | null>(null);

  const activeProfile =
    list.find((p) => p.id === selectedId) ??
    list.find((p) => p.id === settings.defaultDrawerProfileId) ??
    list[0] ??
    null;

  const isIzzat =
    settings.activeMethodId === IZZAT_METHOD_ID || (activeUser ? isIzzatUser(activeUser) : false);
  const isQarnawi =
    settings.activeMethodId === QARNAWI_METHOD_ID || (activeUser ? isQarnawiUser(activeUser) : false);

  const baselineKitchen = isIzzat
    ? [...IZZAT_KITCHEN_SLIDE_PATTERN]
    : [...DEFAULT_KITCHEN_SLIDE_PATTERN];
  const currentKitchen = settings.slideHolePatterns?.kitchen ?? baselineKitchen;
  const kitchenModified = !sameSlidePattern(currentKitchen, baselineKitchen);

  const commit = (profiles: DrawerSlideProfile[]) =>
    setSettings({ ...settings, drawerProfiles: normalizeDrawerProfiles(profiles) });

  const patchProfile = (id: string, p: Partial<DrawerSlideProfile>) =>
    commit(list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const addProfile = (from?: DrawerSlideProfile) => {
    const base = from ?? migrateDrawerProfile({ brand: "DOMICILE", model: "New slide model" });
    const p: DrawerSlideProfile = {
      ...base,
      id: uid(),
      model: from ? `${base.model} (copy)` : "New slide model",
      // a copy never inherits "verified" — new numbers must be re-confirmed
      verified: false,
      source: undefined,
      archived: false,
    };
    commit([...list, p]);
    setSelectedId(p.id);
  };

  const removeProfile = (id: string) => {
    const rest = list.filter((p) => p.id !== id);
    if (!rest.length) return;
    if (armedDeleteId !== id) {
      setArmedDeleteId(id);
      return;
    }
    setArmedDeleteId(null);
    const defaultDrawerProfileId =
      settings.defaultDrawerProfileId === id ? rest[0].id : settings.defaultDrawerProfileId;
    setSettings({
      ...settings,
      drawerProfiles: normalizeDrawerProfiles(rest),
      defaultDrawerProfileId,
    });
    setSelectedId(rest[0].id);
  };

  /** per-length pattern editing: "39, 71, 263, 341" ↔ number[] */
  const setLengthPattern = (profile: DrawerSlideProfile, lenCm: number, raw: string) => {
    const vals = parseHoleNumbers(raw);
    if (profile.id === UNIVERSAL_PROFILE_ID || profile.id === DOMICILE_PROFILE_ID) {
      setSettings(updateSlideHolePattern(settings, String(lenCm), vals));
      return;
    }
    const holePatterns = { ...profile.holePatterns };
    const key = String(lenCm);
    const parametersByLength = {
      ...(profile.parametersByLength ?? {}),
      [key]: { ...(profile.parametersByLength?.[key] ?? {}) },
    };
    if (vals.length) holePatterns[key] = vals;
    else delete holePatterns[key];
    if (vals.length) parametersByLength[key].holePatternX = vals;
    else delete parametersByLength[key].holePatternX;
    const updatedParameters = Object.keys(parametersByLength[key]).length
      ? parametersByLength
      : Object.fromEntries(Object.entries(parametersByLength).filter(([entryKey]) => entryKey !== key));
    patchProfile(profile.id, { holePatterns, parametersByLength: updatedParameters });
  };

  const setLengthDeduction = (
    profile: DrawerSlideProfile,
    lenCm: number,
    field: "boxBackDeductByLength" | "boxDepthFixByLength",
    raw: string,
  ) => {
    const values = { ...(profile[field] ?? {}) };
    const value = Number(raw);
    if (raw !== "" && Number.isFinite(value) && value >= 0) values[String(lenCm)] = Math.round(value);
    else delete values[String(lenCm)];
    const parameterKey = field === "boxBackDeductByLength" ? "drawerBoxBackDeduct" : "drawerBoxDepthFix";
    const parametersByLength = {
      ...(profile.parametersByLength ?? {}),
      [String(lenCm)]: { ...(profile.parametersByLength?.[String(lenCm)] ?? {}) },
    };
    if (raw !== "" && Number.isFinite(value) && value >= 0) {
      parametersByLength[String(lenCm)][parameterKey] = Math.round(value);
    } else {
      delete parametersByLength[String(lenCm)][parameterKey];
    }
    const updatedParameters = Object.keys(parametersByLength[String(lenCm)]).length
      ? parametersByLength
      : Object.fromEntries(
          Object.entries(parametersByLength).filter(([key]) => key !== String(lenCm)),
        );
    patchProfile(
      profile.id,
      field === "boxBackDeductByLength"
        ? { boxBackDeductByLength: values, parametersByLength: updatedParameters }
        : { boxDepthFixByLength: values, parametersByLength: updatedParameters },
    );
  };

  const setLengthParameter = (
    profile: DrawerSlideProfile,
    lenCm: number,
    field: LengthParamField["key"],
    raw: string,
  ) => {
    const parametersByLength = {
      ...(profile.parametersByLength ?? {}),
      [String(lenCm)]: { ...(profile.parametersByLength?.[String(lenCm)] ?? {}) },
    };
    const value = Number(raw);
    if (raw !== "" && Number.isFinite(value) && value >= 0) parametersByLength[String(lenCm)][field] = value;
    else delete parametersByLength[String(lenCm)][field];
    const updatedParameters = Object.keys(parametersByLength[String(lenCm)]).length
      ? parametersByLength
      : Object.fromEntries(
          Object.entries(parametersByLength).filter(([key]) => key !== String(lenCm)),
        );
    patchProfile(profile.id, { parametersByLength: updatedParameters });
  };

  const exportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `drawer-slide-profiles-${list.length}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      setNotice({ ok: false, text: "Export failed." });
    }
  };

  const importJson = (file: File) => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const raw = JSON.parse(String(fr.result));
        const arr = Array.isArray(raw) ? raw : [raw];
        const incoming = arr
          .map((p) => ({ ...migrateDrawerProfile(p), verified: false }))
          .filter((p) => p.holePatterns && Object.keys(p.holePatterns).length);
        if (!incoming.length) {
          setNotice({ ok: false, text: "No usable slide profiles found in that file." });
          return;
        }
        const have = new Set(list.map((p) => p.id));
        const merged = [...list, ...incoming.map((p) => (have.has(p.id) ? { ...p, id: uid() } : p))];
        commit(merged);
        setNotice({
          ok: true,
          text: `Imported ${incoming.length} slide profile${incoming.length === 1 ? "" : "s"} (marked unverified until confirmed).`,
        });
      } catch {
        setNotice({ ok: false, text: "That file is not a valid drawer-slide profile JSON." });
      }
    };
    fr.readAsText(file);
  };

  const activeIssues = activeProfile ? validateDrawerProfile(activeProfile) : [];
  const activeErrors = activeIssues.filter((issue) => issue.level === "error");
  const isSyncedProfile =
    activeProfile?.id === UNIVERSAL_PROFILE_ID || activeProfile?.id === DOMICILE_PROFILE_ID;

  return (
    <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Wrench size={15} className="text-sky-600 dark:text-sky-400" />
          <span className="font-display text-[13px] font-semibold text-ink-100">
            Drawer slides &amp; hole library
          </span>
          <span className="text-[11px] text-ink-400">
            · {activeUser?.name ?? (isIzzat ? "Izzat" : isQarnawi ? "Mohammad" : "Active user")}
            {" · "}
            <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
              Kitchen X: {currentKitchen.join(", ")}
            </span>
          </span>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <Btn size="sm" onClick={() => addProfile()}>
            <Plus size={12} /> New profile
          </Btn>
          <Btn size="sm" onClick={exportJson}>
            <Download size={12} /> Export
          </Btn>
          <label
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-[5px] font-medium px-2.5 py-1 text-[11.5px] bg-ink-900 dark:bg-ink-700 text-ink-100 hover:bg-ink-800 dark:hover:bg-ink-600 border border-slate-300/90 dark:border-white/[0.1] cursor-pointer"
            title="Import profiles from a JSON file — imported items start unverified"
          >
            <Upload size={12} /> Import
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {notice && (
          <div
            className={`flex items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-[11.5px] ${
              notice.ok
                ? "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-200"
                : "border-red-300 bg-red-50 text-red-800 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-200"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              className="text-[11px] font-semibold underline"
              onClick={() => setNotice(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Rule Source Transparency Strip */}
        <div className="rounded-[4px] border border-sky-200 dark:border-sky-400/20 bg-sky-50/60 dark:bg-sky-400/[0.05] px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-200">
          <strong className="text-ink-100">Which hole table actually drills?</strong>{" "}
          When <span className="font-semibold">Universal</span> is the default profile (and a drawer has no manual brand override),
          kitchen drawers drill from the <span className="font-semibold text-sky-700 dark:text-sky-300">Settings Kitchen row</span>{" "}
          (<span className="font-mono tabular-nums">{currentKitchen.join(", ")} mm</span>{" "}
          {isIzzat
            ? "· Izzat 45 & 50 cm baseline"
            : isQarnawi
              ? "· Mohammad 45 & 50 cm baseline"
              : "· global Kitchen baseline"}
          ) and standard wooden boxes use the per-length Settings table below. Choosing a brand profile (e.g.{" "}
          <span className="font-semibold">Blum</span> or a custom slide) overrides those coordinates per drawer.
        </div>

        {/* Library Default Selector */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-[260px] flex-1 max-w-[460px]">
            <Field label="Library preferred profile (does not alter existing drawers)">
              <select
                className="inp !py-1.5 text-[12px]"
                value={settings.defaultDrawerProfileId}
                onChange={(e) =>
                  setSettings({ ...settings, defaultDrawerProfileId: e.target.value })
                }
              >
                {list.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.brand} · {p.model}
                    {p.archived ? " (archived)" : ""}
                    {p.verified ? "" : " — unverified"}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="text-[11px] text-ink-400">
            Izzat baseline: <span className="font-mono tabular-nums text-ink-200">{IZZAT_KITCHEN_SLIDE_PATTERN.join(", ")}</span>
            {" · "}
            Mohammad baseline: <span className="font-mono tabular-nums text-ink-200">{DEFAULT_KITCHEN_SLIDE_PATTERN.join(", ")}</span>
          </div>
        </div>

        {/* Master-Detail Split Layout */}
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] items-start">
          {/* Master Profile List */}
          <aside className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0b121d]">
            <div className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0e1726] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-500">
              Slide profiles ({list.length})
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
              {list.map((p) => {
                const selected = activeProfile?.id === p.id;
                const issues = validateDrawerProfile(p);
                const errCount = issues.filter((i) => i.level === "error").length;
                const warnCount = issues.filter((i) => i.level === "warning").length;
                const isDef = settings.defaultDrawerProfileId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.id);
                      setArmedDeleteId(null);
                    }}
                    className={`w-full px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? "bg-sky-50/90 dark:bg-sky-400/[0.09]"
                        : "hover:bg-slate-50/80 dark:hover:bg-white/[0.025]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[12.5px] font-semibold truncate ${
                          selected ? "text-sky-800 dark:text-sky-200" : "text-ink-100"
                        }`}
                      >
                        {p.brand} · {p.model}
                      </span>
                      {p.verified ? (
                        <BadgeCheck size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-ink-400">
                      <span className={p.verified ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>
                        {p.verified ? "verified" : "unverified"}
                      </span>
                      {" · "}
                      <span className="font-mono tabular-nums">{p.lengthsCm.length} lengths</span>
                      {isDef && (
                        <>
                          {" · "}
                          <span className="font-semibold text-sky-700 dark:text-sky-300">default</span>
                        </>
                      )}
                      {p.archived && (
                        <>
                          {" · "}
                          <span className="text-red-700 dark:text-red-300">archived</span>
                        </>
                      )}
                      {errCount > 0 && (
                        <>
                          {" · "}
                          <span className="text-red-700 dark:text-red-300">{errCount} err</span>
                        </>
                      )}
                      {errCount === 0 && warnCount > 0 && (
                        <>
                          {" · "}
                          <span className="text-amber-700 dark:text-amber-300">{warnCount} warn</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Detail Profile Editor */}
          {activeProfile && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0b121d]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0e1726] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-[13.5px] font-semibold text-ink-100">
                      {activeProfile.brand} · {activeProfile.model}
                    </h3>
                    <span className="text-[11px] text-ink-400">
                      {activeProfile.verified ? "verified" : "unverified"}
                      {" · "}
                      <span className="font-mono tabular-nums">{activeProfile.lengthsCm.length} lengths</span>
                      {settings.defaultDrawerProfileId === activeProfile.id && " · default"}
                      {isSyncedProfile && " · synced with Settings table"}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Btn size="sm" onClick={() => addProfile(activeProfile)}>
                    <Copy size={12} /> Duplicate
                  </Btn>
                  <Btn
                    size="sm"
                    onClick={() => patchProfile(activeProfile.id, { archived: !activeProfile.archived })}
                  >
                    {activeProfile.archived ? "Un-archive" : "Archive"}
                  </Btn>
                  <Btn
                    size="sm"
                    onClick={() =>
                      setSettings({ ...settings, defaultDrawerProfileId: activeProfile.id })
                    }
                    disabled={settings.defaultDrawerProfileId === activeProfile.id}
                  >
                    Make default
                  </Btn>
                  <Btn
                    size="sm"
                    variant="danger"
                    onClick={() => removeProfile(activeProfile.id)}
                    disabled={list.length < 2}
                  >
                    <Trash2 size={12} />{" "}
                    {armedDeleteId === activeProfile.id ? "Confirm delete" : "Delete"}
                  </Btn>
                  {armedDeleteId === activeProfile.id && (
                    <Btn size="sm" variant="ghost" onClick={() => setArmedDeleteId(null)}>
                      Cancel
                    </Btn>
                  )}
                </div>
              </div>

              <div className="p-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Brand">
                    <input
                      className="inp"
                      value={activeProfile.brand}
                      onChange={(e) => patchProfile(activeProfile.id, { brand: e.target.value })}
                    />
                  </Field>
                  <Field label="Model / series">
                    <input
                      className="inp"
                      value={activeProfile.model}
                      onChange={(e) => patchProfile(activeProfile.id, { model: e.target.value })}
                    />
                  </Field>
                  <Field label="Default box width back deduction (mm)">
                    <input
                      className="inp font-mono tabular-nums"
                      type="number"
                      value={activeProfile.boxBackDeduct ?? ""}
                      placeholder={`Settings (${settings.drawerBoxBackDeduct})`}
                      onChange={(e) =>
                        patchProfile(activeProfile.id, {
                          boxBackDeduct: e.target.value ? Math.round(+e.target.value) : undefined,
                        })
                      }
                    />
                  </Field>
                  <Field label="Default box depth offset (mm)">
                    <input
                      className="inp font-mono tabular-nums"
                      type="number"
                      value={activeProfile.boxDepthFix ?? ""}
                      placeholder={`Settings (${settings.drawerBoxDepthFix})`}
                      onChange={(e) =>
                        patchProfile(activeProfile.id, {
                          boxDepthFix: e.target.value ? Math.round(+e.target.value) : undefined,
                        })
                      }
                    />
                  </Field>
                </div>

                {/* Slide lengths toggle */}
                <div>
                  <div className="text-[10.5px] uppercase tracking-[0.1em] font-semibold text-ink-400 mb-1.5">
                    Included slide lengths
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_DRAWER_DEPTHS.map((cm) => {
                      const on = activeProfile.lengthsCm.includes(cm);
                      return (
                        <button
                          key={cm}
                          type="button"
                          onClick={() =>
                            patchProfile(activeProfile.id, {
                              lengthsCm: on
                                ? activeProfile.lengthsCm.filter((x) => x !== cm)
                                : [...activeProfile.lengthsCm, cm].sort((a, b) => a - b),
                            })
                          }
                          className={`rounded-[4px] border px-2.5 py-1 text-[11.5px] font-mono tabular-nums transition-colors ${
                            on
                              ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 font-semibold"
                              : "border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] text-ink-400 hover:text-ink-100"
                          }`}
                        >
                          {cm * 10}mm
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Per-length drilling table with always-visible Kitchen row + MiniHoleStrip */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10.5px] uppercase tracking-[0.1em] font-semibold text-ink-400">
                      Hole X patterns &amp; box deductions (mm from front edge)
                    </span>
                    <span className="text-[10.5px] text-ink-500">
                      Front edge datum = right bar on strip preview
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-[4px] border border-slate-200 dark:border-white/[0.08]">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0e1726] text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-500">
                          <th className="py-1.5 pl-3 pr-2 w-[112px]">Slide</th>
                          <th className="py-1.5 px-2 min-w-[200px]">Hole X (mm from front)</th>
                          <th className="py-1.5 px-2 hidden sm:table-cell w-[152px]">Strip preview</th>
                          <th className="py-1.5 px-2 w-[88px] text-right">Back ded.</th>
                          <th className="py-1.5 pl-2 pr-3 w-[88px] text-right">Depth off.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Always-visible Kitchen (45 & 50 cm) Row */}
                        <tr className="border-b border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-sky-400/[0.06]">
                          <td className="py-2 pl-3 pr-2 align-middle">
                            <div className="text-[12px] font-semibold text-sky-800 dark:text-sky-200">
                              Kitchen
                            </div>
                            <div className="font-mono text-[10px] text-sky-700/80 dark:text-sky-300/80">
                              45 &amp; 50 cm
                            </div>
                          </td>
                          <td className="py-1.5 px-2 align-middle">
                            <div className="flex items-center gap-1.5">
                              <input
                                className="inp font-mono tabular-nums text-[11.5px] !py-1 !px-2"
                                aria-label="Kitchen 45 and 50 cm slide hole X pattern"
                                value={kitchenDraft ?? currentKitchen.join(", ")}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setKitchenDraft(raw);
                                  const nums = parseHoleNumbers(raw);
                                  if (nums.length > 0) {
                                    setSettings(updateSlideHolePattern(settings, "kitchen", nums));
                                  }
                                }}
                                onBlur={() => setKitchenDraft(null)}
                                placeholder={baselineKitchen.join(", ")}
                              />
                              {kitchenModified && (
                                <button
                                  type="button"
                                  title={`Reset Kitchen X to baseline (${baselineKitchen.join(", ")})`}
                                  onClick={() => {
                                    setKitchenDraft(null);
                                    setSettings(
                                      updateSlideHolePattern(settings, "kitchen", baselineKitchen),
                                    );
                                  }}
                                  className="shrink-0 rounded p-1 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                                >
                                  <RotateCcw size={12} />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-1.5 px-2 align-middle hidden sm:table-cell">
                            <MiniHoleStrip
                              pattern={currentKitchen}
                              maxMm={500}
                              tone="sky"
                              label={`Kitchen slide holes: ${currentKitchen.join(", ")} mm`}
                            />
                          </td>
                          <td className="py-1.5 px-2 align-middle text-right font-mono tabular-nums text-[11px] text-ink-400">
                            −{settings.kitchenDrawerBackWidthDeduct}
                          </td>
                          <td className="py-1.5 pl-2 pr-3 align-middle text-right font-mono tabular-nums text-[11px] text-ink-400">
                            −{settings.kitchenDrawerBottomDepthDeduct}
                          </td>
                        </tr>

                        {/* Standard Slide Lengths */}
                        {activeProfile.lengthsCm.map((cm) => {
                          const pat =
                            activeProfile.parametersByLength?.[String(cm)]?.holePatternX ??
                            activeProfile.holePatterns[String(cm)] ??
                            [];
                          return (
                            <tr
                              key={`${activeProfile.id}-${cm}`}
                              className="border-b last:border-b-0 border-slate-200/70 dark:border-white/[0.05] hover:bg-slate-50/60 dark:hover:bg-white/[0.015]"
                            >
                              <td className="py-2 pl-3 pr-2 align-top">
                                <span className="font-mono tabular-nums text-[12px] font-semibold text-ink-100">
                                  {cm * 10}mm
                                </span>
                              </td>
                              <td className="py-1.5 px-2 align-top">
                                <input
                                  className="inp font-mono tabular-nums text-[11.5px] !py-1 !px-2"
                                  key={`${activeProfile.id}-${cm}-input`}
                                  aria-label={`${cm * 10}mm slide hole X pattern`}
                                  defaultValue={pat.join(", ")}
                                  placeholder="39, 71, …"
                                  onBlur={(e) => setLengthPattern(activeProfile, cm, e.target.value)}
                                />
                                <details className="mt-1.5 rounded-[4px] border border-slate-200 dark:border-white/[0.06] bg-slate-50/60 dark:bg-black/15 px-2.5 py-1.5">
                                  <summary className="cursor-pointer text-[10.5px] font-medium text-ink-400 hover:text-sky-700 dark:hover:text-sky-300">
                                    More parameters · {cm * 10} mm (4 groups)
                                  </summary>
                                  <div className="mt-2.5 space-y-3">
                                    {LENGTH_PARAMETER_GROUPS.map((grp) => (
                                      <div key={grp.title}>
                                        <div className="text-[10px] font-semibold uppercase tracking-[0.07em] text-ink-500 mb-1">
                                          {grp.title}
                                        </div>
                                        <div className="grid gap-x-4 sm:grid-cols-2">
                                          {grp.fields.map((field) => {
                                            const configured =
                                              activeProfile.parametersByLength?.[String(cm)]?.[field.key];
                                            const fallback = Number(settings[field.key]);
                                            return (
                                              <label
                                                key={field.key}
                                                className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/[0.04] py-1"
                                              >
                                                <span className="text-[10.5px] leading-snug text-ink-300">
                                                  {field.label}
                                                </span>
                                                <input
                                                  type="number"
                                                  className="inp !w-[76px] shrink-0 !py-0.5 !px-1.5 text-right font-mono tabular-nums text-[11px]"
                                                  aria-label={`${cm * 10}mm slide ${field.label}`}
                                                  placeholder={
                                                    Number.isFinite(fallback) ? String(fallback) : "def"
                                                  }
                                                  value={typeof configured === "number" ? configured : ""}
                                                  onChange={(e) =>
                                                    setLengthParameter(
                                                      activeProfile,
                                                      cm,
                                                      field.key,
                                                      e.target.value,
                                                    )
                                                  }
                                                />
                                              </label>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    ))}
                                    <p className="text-[10px] text-ink-500">
                                      Blank fields inherit the active user&apos;s global setting.
                                    </p>
                                  </div>
                                </details>
                              </td>
                              <td className="py-2 px-2 align-top hidden sm:table-cell">
                                <MiniHoleStrip
                                  pattern={pat}
                                  maxMm={cm * 10}
                                  tone="amber"
                                  label={`${cm * 10}mm slide holes: ${pat.join(", ")} mm`}
                                />
                              </td>
                              <td className="py-1.5 px-2 align-top text-right">
                                <input
                                  className="inp !py-1 !px-1.5 text-right font-mono tabular-nums text-[11px]"
                                  type="number"
                                  min="0"
                                  aria-label={`${cm * 10}mm slide box back deduction`}
                                  title="Box width back deduction for this slide length. Blank uses profile default, then Settings."
                                  placeholder={String(
                                    activeProfile.boxBackDeduct ?? settings.drawerBoxBackDeduct,
                                  )}
                                  value={
                                    activeProfile.parametersByLength?.[String(cm)]
                                      ?.drawerBoxBackDeduct ??
                                    activeProfile.boxBackDeductByLength?.[String(cm)] ??
                                    ""
                                  }
                                  onChange={(e) =>
                                    setLengthDeduction(
                                      activeProfile,
                                      cm,
                                      "boxBackDeductByLength",
                                      e.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td className="py-1.5 pl-2 pr-3 align-top text-right">
                                <input
                                  className="inp !py-1 !px-1.5 text-right font-mono tabular-nums text-[11px]"
                                  type="number"
                                  min="0"
                                  aria-label={`${cm * 10}mm slide box depth offset`}
                                  title="Box depth = slide length minus this offset. Blank uses profile default, then Settings."
                                  placeholder={String(
                                    activeProfile.boxDepthFix ?? settings.drawerBoxDepthFix,
                                  )}
                                  value={
                                    activeProfile.parametersByLength?.[String(cm)]
                                      ?.drawerBoxDepthFix ??
                                    activeProfile.boxDepthFixByLength?.[String(cm)] ??
                                    ""
                                  }
                                  onChange={(e) =>
                                    setLengthDeduction(
                                      activeProfile,
                                      cm,
                                      "boxDepthFixByLength",
                                      e.target.value,
                                    )
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <p className="hint mt-1.5">
                    Measured from the <b>front edge of the side panel</b>. Leave a standard length empty to fall back to Settings → Drilling.
                  </p>

                  {activeIssues.length > 0 && (
                    <div
                      className={`mt-2 rounded-[4px] border p-2.5 text-[11px] ${
                        activeErrors.length
                          ? "border-red-300 bg-red-50 text-red-800 dark:border-red-400/25 dark:bg-red-400/[0.05] dark:text-red-200"
                          : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/[0.05] dark:text-amber-200"
                      }`}
                      role={activeErrors.length ? "alert" : "status"}
                    >
                      <ul className="space-y-0.5">
                        {activeIssues.slice(0, 6).map((issue, index) => (
                          <li key={`${issue.message}-${index}`}>{issue.message}</li>
                        ))}
                      </ul>
                      {activeIssues.length > 6 && (
                        <div className="mt-1">and {activeIssues.length - 6} more</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Verification & Notes */}
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] p-3 space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk mt-0.5"
                        checked={activeProfile.verified}
                        onChange={(e) =>
                          patchProfile(activeProfile.id, {
                            verified: e.target.checked,
                            source: e.target.checked ? activeProfile.source : undefined,
                          })
                        }
                      />
                      <span className="text-[11.5px] leading-snug text-ink-200">
                        <b>Verified against official documentation</b> — tick only when every number came from the manufacturer manual.
                      </span>
                    </label>
                    <Field label="Source (document URL, manual title + page)">
                      <input
                        className="inp !py-1.5 text-[11.5px]"
                        value={activeProfile.source ?? ""}
                        placeholder="e.g. technical manual, p. 42, rev. 2024-03"
                        disabled={!activeProfile.verified}
                        onChange={(e) => patchProfile(activeProfile.id, { source: e.target.value })}
                      />
                    </Field>
                    {!activeProfile.verified && (
                      <p className="text-[10.5px] text-amber-700 dark:text-amber-300/90">
                        Unverified profiles still drill; validation keeps them flagged.
                      </p>
                    )}
                  </div>

                  <Field label="Notes">
                    <textarea
                      className="inp !h-[104px] resize-y text-[12px]"
                      value={activeProfile.notes ?? ""}
                      placeholder="e.g. side-mount ball-bearing, 12.5mm side clearance, box 16mm particle board"
                      onChange={(e) => patchProfile(activeProfile.id, { notes: e.target.value })}
                    />
                  </Field>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Profile Comparator Table */}
        <section className="overflow-hidden rounded-[4px] border border-slate-200 dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0e1726] px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-200">
              Compare active profiles by slide length
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {AVAILABLE_DRAWER_DEPTHS.map((cm) => {
                const mm = String(cm * 10);
                const on = peek === mm;
                return (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => setPeek(mm)}
                    className={`rounded-[3px] border px-2 py-0.5 font-mono tabular-nums text-[10.5px] ${
                      on
                        ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 font-semibold"
                        : "border-slate-300/80 dark:border-white/[0.1] text-ink-400 hover:text-ink-100"
                    }`}
                  >
                    {mm}
                  </button>
                );
              })}
              <Num
                className="!w-[78px] !py-0.5 text-right font-mono tabular-nums text-[11px]"
                aria-label="Custom slide length to compare in mm"
                value={Number(peek) || 0}
                onChange={(v) => setPeek(String(Math.max(0, Math.round(v))))}
              />
            </div>
          </div>

          <div className="overflow-x-auto bg-white dark:bg-[#0b121d]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-white/[0.06] text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-500">
                  <th className="py-1.5 pl-3 pr-2 w-[220px]">Source / Profile</th>
                  <th className="py-1.5 px-2">Hole X coordinates ({Number(peek) || 0} mm)</th>
                  <th className="py-1.5 pl-2 pr-3 w-[160px] hidden sm:table-cell">Proportional strip</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-sky-200/70 dark:border-sky-400/20 bg-sky-50/40 dark:bg-sky-400/[0.04]">
                  <td className="py-1.5 pl-3 pr-2 text-[11.5px] font-semibold text-sky-800 dark:text-sky-200">
                    Settings · Kitchen (45 &amp; 50 cm)
                  </td>
                  <td className="py-1.5 px-2 font-mono tabular-nums text-[11.5px] text-ink-100">
                    {currentKitchen.join(" · ")}
                  </td>
                  <td className="py-1.5 pl-2 pr-3 hidden sm:table-cell">
                    <MiniHoleStrip
                      pattern={currentKitchen}
                      maxMm={Math.max(500, Number(peek) || 500)}
                      tone="sky"
                    />
                  </td>
                </tr>
                {list
                  .filter((p) => !p.archived)
                  .map((p) => {
                    const pat = p.holePatterns[String(Number(peek) / 10)] ?? [];
                    return (
                      <tr
                        key={p.id}
                        className="border-b last:border-b-0 border-slate-200/70 dark:border-white/[0.05]"
                      >
                        <td className="py-1.5 pl-3 pr-2 text-[11.5px] text-ink-200">
                          <span className="font-semibold text-ink-100">{p.brand}</span>
                          <span className="text-ink-400"> · {p.model}</span>
                        </td>
                        <td className="py-1.5 px-2 font-mono tabular-nums text-[11.5px] text-ink-200">
                          {pat.length ? (
                            pat.join(" · ")
                          ) : (
                            <span className="font-sans text-[11px] text-ink-500">
                              → Falls back to Settings table
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 pl-2 pr-3 hidden sm:table-cell">
                          <MiniHoleStrip
                            pattern={pat.length ? pat : settings.slideHolePatterns?.[String(Number(peek) / 10)] ?? []}
                            maxMm={Math.max(250, Number(peek) || 450)}
                            tone="amber"
                          />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}