import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Layers, Plus, UserRound, X } from "lucide-react";
import type { MachineToolProfile, ManufacturingMethod, NewUserSetupParams, Settings, User } from "../types";
import {
  BUILTIN_MACHINE_PRESETS,
  IZZAT_MACHINE_PROFILE_ID,
  QARNAWI_MACHINE_PROFILE_ID,
} from "../lib/atcTools";
import { DEFAULT_SETTINGS, SETTINGS_VERSION } from "../lib/defaults";
import { readUserTemplateSettings, SHARED_SYNTEC_STANDARD } from "../lib/users";
import { cn } from "../utils/cn";

/** localStorage flag: skip the launch user-picker next time */
export const SKIP_USER_GATE_KEY = "cnc-skip-user-gate";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => (w[0] ?? "").toUpperCase())
    .join("") || "?";

const SHEET_PRESETS: ReadonlyArray<{ id: string; label: string; w: number; h: number }> = [
  { id: "1220x2440", label: "1220 × 2440", w: 1220, h: 2440 },
  { id: "1220x3050", label: "1220 × 3050", w: 1220, h: 3050 },
];

/**
 * User picker & guided New User Setup — no passwords, everything is local to this browser.
 *  · launch mode: choose a user (or configure & create one) then press "Open"; offers a
 *    "don't ask next time" checkbox that skips this gate on future launches.
 *  · in-app mode: clicking a user switches to it immediately, or opens directly into creation.
 */
export function UserSelectModal({
  open,
  onClose,
  users,
  activeUserId,
  activeSettings,
  settingsVersion = SETTINGS_VERSION,
  methods = [],
  onSelect,
  onCreate,
  launchMode = false,
  initialCreateMode = false,
  closable = false,
  title,
}: {
  open: boolean;
  onClose: () => void;
  users: User[];
  activeUserId: string | null;
  activeSettings?: Settings;
  settingsVersion?: number;
  methods?: ManufacturingMethod[];
  onSelect: (id: string) => boolean | void;
  onCreate: (params: NewUserSetupParams) => boolean | void;
  launchMode?: boolean;
  initialCreateMode?: boolean;
  /** show the close (X) even in launch mode — used when opened via Logout / switch from inside the app */
  closable?: boolean;
  title?: string;
}) {
  const [pickedId, setPickedId] = useState<string | null>(activeUserId);
  const [skipNext, setSkipNext] = useState(false);
  const [createMode, setCreateMode] = useState(false);

  // Guided New User Setup form state
  const [newUserName, setNewUserName] = useState("");
  const [templateUserId, setTemplateUserId] = useState<string>("clean");
  const [machineProfileId, setMachineProfileId] = useState<string>(IZZAT_MACHINE_PROFILE_ID);
  const [activeCutToolNumber, setActiveCutToolNumber] = useState<number>(4);
  const [sheetW, setSheetW] = useState<string>("1220");
  const [sheetH, setSheetH] = useState<string>("2440");
  const [bodyThk, setBodyThk] = useState<string>(String(DEFAULT_SETTINGS.bodyThk));
  const [mdfThk, setMdfThk] = useState<string>(String(DEFAULT_SETTINGS.mdfThk));
  const [backThk, setBackThk] = useState<string>(String(DEFAULT_SETTINGS.backThk));
  const [newUserMethodId, setNewUserMethodId] = useState<string>("");
  const [createError, setCreateError] = useState("");

  const hydrateFromTemplate = useCallback(
    (nextTemplateId: string) => {
      const tplSettings = readUserTemplateSettings(
        nextTemplateId,
        settingsVersion,
        users,
        activeSettings,
        activeUserId,
      );
      const profiles = tplSettings.machineProfiles ?? [];
      const activeProf =
        profiles.find((p) => p.id === tplSettings.activeMachineProfileId) ??
        profiles.find((p) => p.id === IZZAT_MACHINE_PROFILE_ID) ??
        profiles[0];

      const tplSheetW = tplSettings.materialSheets?.plywood?.w ?? tplSettings.sheetW ?? DEFAULT_SETTINGS.sheetW;
      const tplSheetH = tplSettings.materialSheets?.plywood?.h ?? tplSettings.sheetH ?? DEFAULT_SETTINGS.sheetH;
      setTemplateUserId(nextTemplateId);
      setMachineProfileId(activeProf?.id ?? IZZAT_MACHINE_PROFILE_ID);
      setActiveCutToolNumber(activeProf?.activeCutToolNumber ?? 4);
      setSheetW(String(tplSheetW));
      setSheetH(String(tplSheetH));
      setBodyThk(String(tplSettings.bodyThk ?? DEFAULT_SETTINGS.bodyThk));
      setMdfThk(String(tplSettings.mdfThk ?? DEFAULT_SETTINGS.mdfThk));
      setBackThk(String(tplSettings.backThk ?? DEFAULT_SETTINGS.backThk));
      setNewUserMethodId(nextTemplateId !== "clean" ? (tplSettings.activeMethodId ?? "") : "");
      setCreateError("");
    },
    [activeSettings, activeUserId, settingsVersion, users],
  );

  useEffect(() => {
    if (!open) return;
    setPickedId(activeUserId ?? users[0]?.id ?? null);
    setCreateMode(initialCreateMode);
    if (initialCreateMode) {
      setNewUserName("");
      hydrateFromTemplate("clean");
    } else {
      setCreateError("");
    }
  }, [open, activeUserId, users, initialCreateMode, hydrateFromTemplate]);

  const templateSettings = useMemo(
    () => readUserTemplateSettings(templateUserId, settingsVersion, users, activeSettings, activeUserId),
    [templateUserId, settingsVersion, users, activeSettings, activeUserId],
  );

  const availableProfiles = useMemo<MachineToolProfile[]>(() => {
    const map = new Map<string, MachineToolProfile>();
    for (const p of templateSettings.machineProfiles ?? []) {
      map.set(p.id, p);
    }
    for (const preset of BUILTIN_MACHINE_PRESETS) {
      if ((preset.id === IZZAT_MACHINE_PROFILE_ID || preset.id === QARNAWI_MACHINE_PROFILE_ID) && !map.has(preset.id)) {
        map.set(preset.id, preset.factory());
      }
    }
    return [...map.values()];
  }, [templateSettings.machineProfiles]);

  const selectedProfile = useMemo(
    () => availableProfiles.find((p) => p.id === machineProfileId) ?? availableProfiles[0],
    [availableProfiles, machineProfileId],
  );

  const cutSlotOptions = useMemo(() => {
    const slotCount = Math.max(selectedProfile?.toolChangerSlots || 12, selectedProfile?.tools?.length || 12);
    const toolsByNum = new Map((selectedProfile?.tools ?? []).map((t) => [t.toolNumber, t]));
    const rows: { slot: number; label: string }[] = [];
    for (let slot = 1; slot <= slotCount; slot++) {
      const t = toolsByNum.get(slot);
      if (t && t.kind === "drill" && !t.enabled) continue;
      const desc = t && t.diameter > 0
        ? `T${slot} · ${t.name ? t.name.replace(/^T\d+\s*[-·]?\s*/i, "") : `${t.diameter} mm cutter`} (${t.diameter} mm)`
        : `T${slot} · 4 mm End Mill (new slot)`;
      rows.push({ slot, label: desc });
    }
    return rows;
  }, [selectedProfile]);

  const resetCreationForm = () => {
    setCreateMode(false);
    setNewUserName("");
    setCreateError("");
  };

  if (!open) return null;

  const picked = users.find((u) => u.id === pickedId) ?? null;
  const numSheetW = Number(sheetW);
  const numSheetH = Number(sheetH);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/75 dark:bg-ink-950/92 p-4">
      <div
        className={cn(
          "anim-rise flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-ink-900 shadow-2xl dark:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] transition-[max-width] duration-150",
          createMode ? "max-w-[560px]" : "max-w-[460px]",
        )}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-display text-[16px] font-bold text-ink-100">
              {createMode ? "New user setup" : (title ?? "Choose user")}
            </h2>
            <p className="mt-0.5 text-[11px] text-ink-400">
              {createMode
                ? "Configure machine tool slot, stock sheet dimensions, and board thicknesses for this workspace."
                : "Each user keeps their own machine tooling, sheet sizes, thicknesses & projects locally."}
            </p>
          </div>
          {(closable || !launchMode || createMode) && (
            <button
              type="button"
              className="text-ink-400 hover:text-ink-100"
              onClick={() => {
                resetCreationForm();
                onClose();
              }}
              title="Close"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 py-4">
          {!createMode && (
            <>
              {users.map((u) => {
                const active = u.id === pickedId;
                const linkedMethod = u.defaultMethodId ? methods.find((m) => m.id === u.defaultMethodId) : undefined;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all",
                      active
                        ? "border-amber-400 bg-amber-50 dark:border-amber-400/50 dark:bg-amber-400/10"
                        : "border-slate-200 dark:border-white/[0.06] bg-ink-850 dark:bg-ink-850/70 hover:border-slate-300 dark:hover:border-white/20",
                    )}
                    onClick={() => {
                      setPickedId(u.id);
                      if (!launchMode) {
                        if (onSelect(u.id) !== false) onClose();
                      }
                    }}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 font-display text-[13px] font-bold text-slate-950">
                      {initials(u.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className={cn("block truncate text-[13.5px] font-semibold", active ? "text-amber-900 dark:text-amber-200" : "text-ink-100")}>
                        {u.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10.5px] tabular-nums text-ink-400">
                        {linkedMethod && (
                          <>
                            <span dir="auto">{linkedMethod.name}</span>
                            <span aria-hidden="true"> · </span>
                          </>
                        )}
                        {u.id === activeUserId ? "active now" : `last used ${new Date(u.lastActive).toLocaleDateString()}`}
                      </span>
                    </span>
                    {active && <Check size={15} className="shrink-0 text-amber-600 dark:text-amber-300" />}
                  </button>
                );
              })}

              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 dark:border-white/[0.12] px-3 py-2.5 text-left text-ink-300 transition-all hover:border-amber-500 hover:text-amber-700 dark:hover:border-amber-400/40 dark:hover:text-amber-200"
                onClick={() => {
                  setCreateMode(true);
                  setNewUserName("");
                  hydrateFromTemplate("clean");
                }}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.1] bg-ink-800">
                  <Plus size={15} />
                </span>
                <span className="text-[13.5px] font-semibold">New user</span>
                <span className="ml-auto text-[10.5px] text-ink-500">tool slot, sheet &amp; thicknesses</span>
              </button>
            </>
          )}

          {createMode && (
            <form
              id="new-user-setup-form"
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newUserName.trim();
                if (!name) {
                  setCreateError("Enter a user name.");
                  return;
                }
                if (users.some((user) => user.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
                  setCreateError("A user with this name already exists.");
                  return;
                }
                const sw = Number(sheetW);
                const sh = Number(sheetH);
                const bThk = Number(bodyThk);
                const dThk = Number(mdfThk);
                const kThk = Number(backThk);
                if (!Number.isFinite(sw) || sw < 200 || !Number.isFinite(sh) || sh < 200) {
                  setCreateError("Sheet width and height must be at least 200 mm.");
                  return;
                }
                if (!Number.isFinite(bThk) || bThk <= 0 || !Number.isFinite(dThk) || dThk <= 0 || !Number.isFinite(kThk) || kThk <= 0) {
                  setCreateError("Body, door, and back thicknesses must be greater than 0 mm.");
                  return;
                }

                const ok = onCreate({
                  name,
                  templateUserId,
                  machineProfileId,
                  activeCutToolNumber,
                  sheetW: sw,
                  sheetH: sh,
                  bodyThk: bThk,
                  mdfThk: dThk,
                  backThk: kThk,
                  defaultMethodId: newUserMethodId || undefined,
                });
                if (ok !== false) {
                  resetCreationForm();
                  onClose();
                }
              }}
            >
              {/* Section 1: User Name & Starting Template */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">User name</span>
                    <input
                      autoFocus
                      dir="auto"
                      className="inp w-full !py-2 text-[12.5px]"
                      aria-label="New user name"
                      placeholder="e.g. Operator 3"
                      maxLength={48}
                      value={newUserName}
                      onChange={(e) => {
                        setNewUserName(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Start settings from</span>
                    <select
                      aria-label="Template source for new user"
                      className="inp w-full !py-2 text-[12px]"
                      value={templateUserId}
                      onChange={(e) => hydrateFromTemplate(e.target.value)}
                    >
                      <option value="clean">Clean workshop defaults</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          Clone from: {u.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {/* Section 2: CNC Machine & Syntec Tool Slot */}
              <div className="space-y-2.5 border-t border-slate-200 dark:border-white/[0.07] pt-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink-100">CNC machine &amp; cut tool slot</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-ink-400">
                    Syntec E60 ATC · Safe Z {SHARED_SYNTEC_STANDARD.safeZ}mm · Park Z {SHARED_SYNTEC_STANDARD.parkZ}mm · Home X{SHARED_SYNTEC_STANDARD.homeX} Y{SHARED_SYNTEC_STANDARD.homeY} · Bottom Z0
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Machine preset</span>
                    <select
                      aria-label="Machine preset for new user"
                      className="inp w-full !py-2 text-[12px]"
                      value={selectedProfile?.id ?? machineProfileId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setMachineProfileId(nextId);
                        const nextProf = availableProfiles.find((p) => p.id === nextId);
                        if (nextProf?.activeCutToolNumber) {
                          setActiveCutToolNumber(nextProf.activeCutToolNumber);
                        }
                      }}
                    >
                      {availableProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Active cut tool slot</span>
                    <select
                      aria-label="Cut tool slot for new user"
                      className="inp w-full !py-2 font-mono text-[11.5px] tabular-nums"
                      value={activeCutToolNumber}
                      onChange={(e) => setActiveCutToolNumber(Number(e.target.value))}
                    >
                      {cutSlotOptions.map((opt) => (
                        <option key={opt.slot} value={opt.slot}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {/* Section 3: Stock Sheet Size & Board Thicknesses */}
              <div className="space-y-2.5 border-t border-slate-200 dark:border-white/[0.07] pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink-100">Stock sheet &amp; board thicknesses</span>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-ink-850 p-0.5">
                    {SHEET_PRESETS.map((preset) => {
                      const active = numSheetW === preset.w && numSheetH === preset.h;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setSheetW(String(preset.w));
                            setSheetH(String(preset.h));
                            setCreateError("");
                          }}
                          className={cn(
                            "whitespace-nowrap rounded-md px-2 py-1 font-mono text-[10.5px] font-medium tabular-nums transition-colors",
                            active
                              ? "bg-white dark:bg-ink-800 text-slate-900 dark:text-ink-100 shadow-sm"
                              : "text-ink-400 hover:text-ink-100",
                          )}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Sheet width (mm)</span>
                    <input
                      type="number"
                      min={200}
                      max={6000}
                      step={1}
                      aria-label="Stock sheet width mm"
                      className="inp w-full !py-1.5 font-mono text-[12px] tabular-nums"
                      value={sheetW}
                      onChange={(e) => {
                        setSheetW(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Sheet height (mm)</span>
                    <input
                      type="number"
                      min={200}
                      max={6000}
                      step={1}
                      aria-label="Stock sheet height mm"
                      className="inp w-full !py-1.5 font-mono text-[12px] tabular-nums"
                      value={sheetH}
                      onChange={(e) => {
                        setSheetH(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Body thk (mm)</span>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      step={0.1}
                      aria-label="Body thickness mm"
                      className="inp w-full !py-1.5 font-mono text-[12px] tabular-nums"
                      value={bodyThk}
                      onChange={(e) => {
                        setBodyThk(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Door / MDF (mm)</span>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      step={0.1}
                      aria-label="Door MDF thickness mm"
                      className="inp w-full !py-1.5 font-mono text-[12px] tabular-nums"
                      value={mdfThk}
                      onChange={(e) => {
                        setMdfThk(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-ink-300">Back thk (mm)</span>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      step={0.1}
                      aria-label="Back panel thickness mm"
                      className="inp w-full !py-1.5 font-mono text-[12px] tabular-nums"
                      value={backThk}
                      onChange={(e) => {
                        setBackThk(e.target.value);
                        setCreateError("");
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Section 4: Optional Linked Manufacturing Method */}
              {methods.length > 0 && (
                <div className="border-t border-slate-200 dark:border-white/[0.07] pt-3.5">
                  <label className="block">
                    <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-medium text-ink-300">
                      <Layers size={11} /> Manufacturing method
                    </span>
                    <select
                      aria-label="Default manufacturing method for new user"
                      className="inp w-full !py-2 text-[12px]"
                      value={newUserMethodId}
                      onChange={(e) => setNewUserMethodId(e.target.value)}
                    >
                      <option value="">
                        {templateUserId !== "clean" ? "Keep template method" : `Default method (${methods[0]?.name})`}
                      </option>
                      {methods.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {createError && (
                <p className="text-[11.5px] font-medium text-red-600 dark:text-red-300" role="alert">
                  {createError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-white/[0.06] pt-3">
                <button
                  type="button"
                  className="whitespace-nowrap rounded-lg px-3.5 py-2 text-[12px] font-medium text-ink-300 transition hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-ink-100"
                  onClick={() => {
                    if (initialCreateMode) {
                      resetCreationForm();
                      onClose();
                    } else {
                      resetCreationForm();
                    }
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-[12.5px] font-semibold text-slate-950 shadow-[0_2px_10px_-3px_rgba(217,119,6,0.45)] transition hover:brightness-105 disabled:pointer-events-none disabled:opacity-40"
                  disabled={!newUserName.trim()}
                >
                  <Check size={14} /> Create &amp; Open User
                </button>
              </div>
            </form>
          )}
        </div>

        {launchMode && !createMode && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 dark:border-white/[0.06] px-5 py-4">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-400" title="Open the last user automatically next time">
              <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={skipNext} onChange={(e) => setSkipNext(e.target.checked)} />
              Don&apos;t ask next time
            </label>
            <button
              type="button"
              disabled={!picked}
              onClick={() => {
                try {
                  if (skipNext) localStorage.setItem(SKIP_USER_GATE_KEY, "1");
                  else localStorage.removeItem(SKIP_USER_GATE_KEY);
                } catch {}
                if (!picked || onSelect(picked.id) !== false) onClose();
              }}
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-[13px] font-semibold text-slate-950 shadow-[0_2px_10px_-3px_rgba(217,119,6,0.45)] transition-all hover:brightness-105 disabled:pointer-events-none disabled:opacity-40"
            >
              <UserRound size={14} /> Open
            </button>
          </div>
        )}
      </div>
    </div>
  );
}