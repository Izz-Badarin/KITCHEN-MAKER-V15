import { useEffect, useMemo, useState } from "react";
import { Camera, CheckCircle2, Cloud, Layers, QrCode, Printer, Search, Wrench } from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import { isCuttablePart, type Cabinet, type ManualSheetPlacementMap, type PanelItem, type ProjectInfo, type Settings } from "../types";
import {
  allPartsMerged,
  canonicalPartId,
  partToggleId,
  type CutListOverrides,
  type GrainOverrides,
  type RotationOverrides,
  type SizeOverrides,
  type SkipNestOverrides,
} from "../lib/model";
import { applyManualPlacementsToGroups, nestParts, nestingPartsSig, nestingSettingsSig } from "../lib/nesting";
import { filterManualPlacementsForFrozenSheets, normalizeCutSheetState } from "../lib/cutSheets";
import { partMatName } from "../lib/defaults";
import { openPrintWindow } from "../lib/export";
import {
  saveShopLabelStage,
  saveShopLabelStagesBatch,
  subscribeShopLabelStages,
  type ShopLabelStage,
} from "../lib/firebase";
import { Btn, Empty } from "../components/ui";
import { LabelTemplateModal } from "../components/LabelTemplateDesigner";
import { PrintLabelsModal } from "../components/PrintLabelsModal";
import { QrCameraScannerModal } from "../components/QrCameraScannerModal";
import { emitToast } from "../lib/toast";
import {
  applyBulkStage,
  computeCabinetShopRollups,
  computeSheetShopRollups,
  markSheetPendingCut,
  matchScannedPartEntry,
  nextShopStage,
  operatorJobSheetHtml,
  shiftChecklistHtml,
} from "../lib/workshopOps";
import { useI18n } from "../lib/i18n";
import { Tags, Undo2, ClipboardList, ScanLine } from "lucide-react";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { buildQrMatrix } from "../lib/qrCode";

const STAGE_ORDER: ShopLabelStage[] = ["pending", "cut", "banded", "drilled", "assembled"];

const STAGE_LABEL: Record<ShopLabelStage, string> = {
  pending: "Queued",
  cut: "CNC Cut",
  banded: "Edge Banded",
  drilled: "Bored",
  assembled: "Assembled",
};

const STAGE_BADGE: Record<ShopLabelStage, string> = {
  pending: "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-300",
  cut: "border-sky-400/50 bg-sky-50 text-sky-800 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200",
  banded: "border-amber-400/50 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200",
  drilled: "border-purple-400/50 bg-purple-50 text-purple-800 dark:border-purple-400/35 dark:bg-purple-400/15 dark:text-purple-200",
  assembled: "border-emerald-400/50 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200",
};

function MatrixBarcodeSvg({ value, size = 58 }: { value: string; size?: number }) {
  const { size: count, rects } = useMemo(() => buildQrMatrix(value), [value]);
  const quiet = 2;
  const total = count + quiet * 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      className="shrink-0 rounded bg-white p-0.5 border border-slate-200"
      aria-label={`QR label ${value}`}
    >
      <rect width={total} height={total} fill="#ffffff" />
      {rects.map((cell, idx) => (
        <rect key={idx} x={cell.x + quiet} y={cell.y + quiet} width={1} height={1} fill="#0f172a" />
      ))}
    </svg>
  );
}

export function ShopFloorTab({
  cabinets,
  settings,
  project,
  panels,
  grain,
  rotation,
  skipNest,
  sizeOverride,
  cutListOverrides,
  manualSheetPlacements,
  setSettings,
  firebaseUser,
  userId,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  project: ProjectInfo;
  panels: PanelItem[];
  grain: GrainOverrides;
  rotation: RotationOverrides;
  skipNest: SkipNestOverrides;
  sizeOverride: SizeOverrides;
  cutListOverrides: CutListOverrides;
  manualSheetPlacements?: ManualSheetPlacementMap;
  setSettings?: (s: Settings) => void;
  firebaseUser?: FirebaseUser | null;
  userId?: string | null;
}) {
  const parts = useMemo(
    () => allPartsMerged(cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides, project?.cabinetGroups),
    [cabinets, settings, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides, project?.cabinetGroups],
  );
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);

  const stableProjectId = (project.id || project.name || "default").trim() || "default";
  const legacyStorageKey = `cnc-shop-labels:${project.name || "default"}`;
  const storageKey = userId
    ? `cnc-shop-labels:u:${userId}:p:${stableProjectId}`
    : `cnc-shop-labels:p:${stableProjectId}`;
  const readInitialStageMap = (): Record<string, ShopLabelStage> => {
    try {
      const scoped = localStorage.getItem(storageKey);
      if (scoped) return JSON.parse(scoped) as Record<string, ShopLabelStage>;
      const legacy = localStorage.getItem(legacyStorageKey);
      if (legacy) {
        const parsed = JSON.parse(legacy) as Record<string, ShopLabelStage>;
        localStorage.setItem(storageKey, JSON.stringify(parsed));
        return parsed;
      }
      return {};
    } catch {
      return {};
    }
  };
  const [stageMap, setStageMap] = useState<Record<string, ShopLabelStage>>(readInitialStageMap);
  const [query, setQuery] = useState("");
  const [scanValue, setScanValue] = useState("");
  const [undoSnapshot, setUndoSnapshot] = useState<Record<string, ShopLabelStage> | null>(null);
  const [stageFilter, setStageFilter] = useState<ShopLabelStage | "all">("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [cabFilter, setCabFilter] = useState<string>("all");
  const { lang } = useI18n();
  const [syncNotice, setSyncNotice] = useState<"local" | "syncing" | "live" | "saved-local">(
    firebaseUser ? "syncing" : "local",
  );
  const [labelDesignerOpen, setLabelDesignerOpen] = useState(false);
  const [printLabelsOpen, setPrintLabelsOpen] = useState(false);
  const [cameraScanOpen, setCameraScanOpen] = useState(false);

  useEffect(() => {
    try {
      const scoped = localStorage.getItem(storageKey);
      if (scoped) {
        setStageMap(JSON.parse(scoped) as Record<string, ShopLabelStage>);
        return;
      }
      const legacy = localStorage.getItem(legacyStorageKey);
      if (legacy) {
        const parsed = JSON.parse(legacy) as Record<string, ShopLabelStage>;
        localStorage.setItem(storageKey, JSON.stringify(parsed));
        setStageMap(parsed);
        return;
      }
      setStageMap({});
    } catch (err) {
      console.warn("[ShopFloor] failed reading stageMap", err);
      setStageMap({});
    }
  }, [storageKey, legacyStorageKey]);

  const persistStageMap = (updated: Record<string, ShopLabelStage>) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (err) {
      console.warn("[ShopFloor] failed persisting stageMap", err);
    }
  };

  useEffect(() => {
    if (!firebaseUser) {
      setSyncNotice("local");
      return;
    }
    setSyncNotice("syncing");
    const unsubscribe = subscribeShopLabelStages(
      firebaseUser,
      stableProjectId,
      (remote) => {
        setSyncNotice("live");
        if (Object.keys(remote).length > 0) {
          setStageMap((prev) => {
            const merged = { ...prev, ...remote };
            persistStageMap(merged);
            return merged;
          });
        }
      },
      () => {
        setSyncNotice("saved-local");
      },
    );
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, stableProjectId]);

  const parentProjectCtx = useMemo(
    () => ({
      name: project.name || "Untitled Project",
      status: project.status,
      cabinetCount: cabinets.length,
      settings,
    }),
    [project.name, project.status, cabinets.length, settings],
  );

  const syncBatchToCloud = (updates: Record<string, ShopLabelStage>) => {
    if (!firebaseUser || Object.keys(updates).length === 0) return;
    setSyncNotice("syncing");
    void saveShopLabelStagesBatch(firebaseUser, stableProjectId, updates, parentProjectCtx)
      .then(() => setSyncNotice("live"))
      .catch(() => {
        setSyncNotice("saved-local");
        emitToast("Cloud sync failed — changes saved locally on this device.", "warn");
      });
  };

  const setPartStage = (partKey: string, nextStage: ShopLabelStage) => {
    setStageMap((prev) => {
      setUndoSnapshot(prev);
      const updated = { ...prev, [partKey]: nextStage };
      persistStageMap(updated);
      return updated;
    });
    if (firebaseUser) {
      setSyncNotice("syncing");
      void saveShopLabelStage(firebaseUser, project.name || "Untitled Project", partKey, nextStage, parentProjectCtx)
        .then(() => setSyncNotice("live"))
        .catch(() => {
          setSyncNotice("saved-local");
          emitToast("Cloud sync failed — part status saved locally.", "warn");
        });
    }
  };

  const cyclePartStage = (partKey: string, current: ShopLabelStage) => {
    setPartStage(partKey, nextShopStage(current));
  };

  const handleBulkStage = (targetStage: ShopLabelStage) => {
    const keys = filtered.map((r) => r.key);
    if (!keys.length) return;
    const { next, prev, changedCount } = applyBulkStage(stageMap, keys, targetStage);
    if (!changedCount) {
      emitToast(`All ${keys.length} visible parts are already ${STAGE_LABEL[targetStage]}.`, "ok");
      return;
    }
    setUndoSnapshot(prev);
    setStageMap(next);
    persistStageMap(next);
    const diff: Record<string, ShopLabelStage> = {};
    for (const k of keys) {
      if ((prev[k] ?? "pending") !== targetStage) diff[k] = targetStage;
    }
    syncBatchToCloud(diff);
    emitToast(`Marked ${changedCount} part${changedCount === 1 ? "" : "s"} as ${STAGE_LABEL[targetStage]}.`, "ok");
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    const prevSnapshot = stageMap;
    setStageMap(undoSnapshot);
    persistStageMap(undoSnapshot);
    const diff: Record<string, ShopLabelStage> = {};
    const allKeys = new Set([...Object.keys(prevSnapshot), ...Object.keys(undoSnapshot)]);
    allKeys.forEach((k) => {
      const oldVal = undoSnapshot[k] ?? "pending";
      if ((prevSnapshot[k] ?? "pending") !== oldVal) {
        diff[k] = oldVal;
      }
    });
    syncBatchToCloud(diff);
    setUndoSnapshot(null);
    emitToast("Undid last shop-floor status change.", "ok");
  };

  const handleScanValue = (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    const match = matchScannedPartEntry(enriched, trimmed);
    if (!match) {
      emitToast(`No part matched scan "${trimmed}".`, "warn");
      return;
    }
    const next = nextShopStage(match.stage);
    setPartStage(match.key, next);
    emitToast(`${match.part.cabName} · ${match.part.name} → ${STAGE_LABEL[next]}`, "ok");
    setScanValue("");
  };

  const handleScanSubmit = () => {
    handleScanValue(scanValue);
  };

  const enriched = useMemo(
    () =>
      parts.map((part, idx) => {
        const key = canonicalPartId(part) || `${part.cabId}:${part.name}:${idx}`;
        const stage = stageMap[key] ?? "pending";
        const edges = [
          part.band.top ? "T" : "",
          part.band.bottom ? "B" : "",
          part.band.left ? "L" : "",
          part.band.right ? "R" : "",
        ]
          .filter(Boolean)
          .join("");
        return { part, key, stage, edges, index: idx + 1 };
      }),
    [parts, stageMap],
  );

  const cabGroupMap = useMemo(() => {
    const m = new Map<string, string | null>();
    for (const c of cabinets) m.set(c.id, c.groupId ?? null);
    return m;
  }, [cabinets]);

  const groupRollups = useMemo(() => {
    if (!projectGroups.length) return [];
    const buckets = new Map<string, { id: string; name: string; total: number; cut: number; banded: number; assembled: number }>();
    for (const g of projectGroups) {
      buckets.set(g.id, { id: g.id, name: g.name, total: 0, cut: 0, banded: 0, assembled: 0 });
    }
    const ungrouped = { id: "__ungrouped__", name: "Ungrouped", total: 0, cut: 0, banded: 0, assembled: 0 };
    const rank = (s: ShopLabelStage) => STAGE_ORDER.indexOf(s);
    for (const row of enriched) {
      const gid = row.part.groupId ?? cabGroupMap.get(row.part.cabId) ?? null;
      const b = gid && buckets.has(gid) ? buckets.get(gid)! : ungrouped;
      const q = Math.max(1, row.part.qty || 1);
      b.total += q;
      const r = rank(row.stage);
      if (r >= 1) b.cut += q;
      if (r >= 2) b.banded += q;
      if (r >= 4) b.assembled += q;
    }
    const list = [...buckets.values()].filter((b) => b.total > 0);
    if (ungrouped.total > 0) list.push(ungrouped);
    return list;
  }, [projectGroups, enriched, cabGroupMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((row) => {
      if (stageFilter !== "all" && row.stage !== stageFilter) return false;
      if (groupFilter !== "all") {
        const gid = row.part.groupId ?? cabGroupMap.get(row.part.cabId) ?? null;
        if (groupFilter === "__ungrouped__" ? Boolean(gid) : gid !== groupFilter) return false;
      }
      if (cabFilter !== "all" && row.part.cabName !== cabFilter) return false;
      if (!q) return true;
      return `${row.part.name} ${row.part.cabName} ${row.part.groupName ?? ""} ${row.part.note}`.toLowerCase().includes(q);
    });
  }, [enriched, query, stageFilter, groupFilter, cabFilter, cabGroupMap]);

  const counts = useMemo(() => {
    const map: Record<ShopLabelStage, number> = {
      pending: 0,
      cut: 0,
      banded: 0,
      drilled: 0,
      assembled: 0,
    };
    for (const item of enriched) map[item.stage] += 1;
    return map;
  }, [enriched]);

  const cabinetRollups = useMemo(
    () => computeCabinetShopRollups(enriched, cabinets),
    [enriched, cabinets],
  );

  const nestPartsForShop = useMemo(
    () => parts.filter((p) => isCuttablePart(p) && !skipNest[partToggleId(p)]),
    [parts, skipNest],
  );
  const nestPartsSig = useMemo(() => nestingPartsSig(nestPartsForShop), [nestPartsForShop]);
  const nestSettingsSig = useMemo(() => nestingSettingsSig(settings), [settings]);
  const cutState = useMemo(() => normalizeCutSheetState(project?.cutSheets), [project?.cutSheets]);
  const safeManualPlacements = useMemo(
    () => (manualSheetPlacements ? filterManualPlacementsForFrozenSheets(manualSheetPlacements, cutState.frozenSheets) : undefined),
    [manualSheetPlacements, cutState.frozenSheets],
  );
  const nestedGroups = useMemo(() => {
    if (!nestPartsForShop.length) return [];
    const raw = nestParts(nestPartsForShop, settings);
    return safeManualPlacements ? applyManualPlacementsToGroups(raw, safeManualPlacements, settings) : raw;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nestPartsSig, nestSettingsSig, safeManualPlacements]);

  const sheetRollups = useMemo(
    () => computeSheetShopRollups(nestedGroups, enriched),
    [nestedGroups, enriched],
  );

  const handleMarkSheetCut = (label: string, partKeys: string[]) => {
    const { next, prev, changedCount } = markSheetPendingCut(stageMap, partKeys);
    if (!changedCount) {
      emitToast(`${label}: no queued parts left to mark cut.`, "ok");
      return;
    }
    setUndoSnapshot(prev);
    setStageMap(next);
    persistStageMap(next);
    const diff: Record<string, ShopLabelStage> = {};
    for (const k of partKeys) {
      if ((prev[k] ?? "pending") !== next[k]) diff[k] = next[k]!;
    }
    syncBatchToCloud(diff);
    emitToast(`Marked ${changedCount} queued part${changedCount === 1 ? "" : "s"} cut on ${label}.`, "ok");
  };

  if (!parts.length) {
    return (
      <div className="cad-pane flex flex-1 min-h-0 items-center justify-center p-6">
        <Empty
          title="No production parts yet"
          sub="Add cabinets in Design Studio to generate shop-floor QR labels and assembly tracking."
          icon={<QrCode size={26} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8 anim-rise">
      {/* Header & Stage Progress Strip */}
      <div id="shop-toolbar" className="card p-4 scroll-mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[16px] font-bold text-ink-100 flex items-center gap-2">
              <QrCode size={17} className="text-sky-600 dark:text-sky-400" />
              Shop-Floor Tablet Labels &amp; Assembly Tracker
            </h2>
            <p className="text-[12px] text-ink-400 mt-0.5">
              Tap any panel card to advance station status ({STAGE_ORDER.map((s) => STAGE_LABEL[s]).join(" → ")}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                syncNotice === "live"
                  ? "text-emerald-700 dark:text-emerald-300"
                  : syncNotice === "syncing"
                    ? "text-sky-700 dark:text-sky-300"
                    : "text-ink-400"
              }`}
              title={firebaseUser ? "Live cross-device Firestore sync" : "Sign in to enable live cross-device shop floor sync"}
            >
              <Cloud size={12} />
              {syncNotice === "live"
                ? "Live Sync"
                : syncNotice === "syncing"
                  ? "Syncing…"
                  : syncNotice === "saved-local"
                    ? "Saved Locally"
                    : "Local Only"}
            </span>
            {setSettings && (
              <Btn
                size="sm"
                onClick={() => setLabelDesignerOpen(true)}
                title="Customize label template, Arabic RTL, banding arrows, and sheet mini-map"
              >
                <Tags size={12} /> Customize
              </Btn>
            )}
            <Btn
              size="sm"
              onClick={() => openPrintWindow(shiftChecklistHtml(project.name || "Untitled Project", filtered))}
              title="Print compact shift checklist table for visible parts"
            >
              <ClipboardList size={12} /> Shift Checklist
            </Btn>
            <Btn
              size="sm"
              variant="primary"
              onClick={() =>
                openPrintWindow(
                  operatorJobSheetHtml({
                    projectName: project.name || "Untitled Project",
                    lang: lang === "ar" ? "ar" : "en",
                    parts: nestPartsForShop,
                    groups: nestedGroups,
                    settings,
                    stageMap,
                  }),
                )
              }
              title="Print Operator Job Sheet PDF with nested sheet list, edge-banding totals, inline QR codes, and QC sign-off"
            >
              <Printer size={12} /> Job Sheet PDF
            </Btn>
            <Btn
              size="sm"
              variant="ok"
              onClick={() => setPrintLabelsOpen(true)}
              title="Choose label size, Thermal Roll vs A4 Grid, and sheets to print in cut order"
            >
              <Printer size={12} /> Print Labels
            </Btn>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STAGE_ORDER.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter((cur) => (cur === st ? "all" : st))}
              className={`rounded-[5px] border px-3 py-2 text-left transition-colors ${
                stageFilter === st
                  ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/10"
                  : "border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02]"
              }`}
            >
              <div className="text-[10.5px] uppercase tracking-wider text-ink-400 font-semibold">{STAGE_LABEL[st]}</div>
              <div className="font-mono text-[18px] font-bold text-ink-100 tabular-nums">{counts[st]}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Filters + Cabinet Assembly Readiness */}
      <div className="card p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[200px]">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="inp !pl-8 !py-1.5 text-[12px]"
              placeholder="Scan barcode or search part / cabinet…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {projectGroups.length > 0 && (
            <select
              className="inp !w-auto min-w-[140px] !py-1.5 text-[12px]"
              aria-label="Filter shop floor by group"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
            >
              <option value="all">All Groups ({projectGroups.length})</option>
              {projectGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
              <option value="__ungrouped__">Ungrouped</option>
            </select>
          )}
          <select
            className="inp !w-auto min-w-[160px] !py-1.5 text-[12px]"
            value={cabFilter}
            onChange={(e) => setCabFilter(e.target.value)}
          >
            <option value="all">All Cabinets ({cabinets.length})</option>
            {cabinets.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <select
            className="inp !w-auto min-w-[130px] !py-1.5 text-[12px]"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as ShopLabelStage | "all")}
          >
            <option value="all">All Stations</option>
            {STAGE_ORDER.map((s) => (
              <option key={s} value={s}>{STAGE_LABEL[s]}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[200px]">
            <ScanLine size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sky-600 dark:text-sky-400" />
            <input
              className="inp !pl-8 !py-1.5 text-[12px] font-mono"
              placeholder="Scan QR / type #part and press Enter to advance…"
              value={scanValue}
              onChange={(e) => setScanValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleScanSubmit();
                }
              }}
            />
          </label>
          <Btn size="sm" variant="primary" disabled={!scanValue.trim()} onClick={handleScanSubmit}>
            Scan Advance
          </Btn>
          <Btn
            size="sm"
            onClick={() => setCameraScanOpen(true)}
            title="Scan printed QR label using device camera"
          >
            <Camera size={12} /> Camera Scan
          </Btn>
          <Btn size="sm" onClick={() => handleBulkStage("cut")}>Mark Visible Cut</Btn>
          <Btn size="sm" onClick={() => handleBulkStage("banded")}>Mark Banded</Btn>
          <Btn size="sm" variant="ok" onClick={() => handleBulkStage("assembled")}>Mark Assembled</Btn>
          {undoSnapshot && (
            <Btn size="sm" variant="ghost" onClick={handleUndo}>
              <Undo2 size={12} /> Undo
            </Btn>
          )}
        </div>

        {groupRollups.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-white/[0.06]">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-400 mb-1.5">
              Group Progress Rollups ({groupRollups.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {groupRollups.map((g) => {
                const cutPct = g.total ? Math.round((g.cut / g.total) * 100) : 0;
                const bandPct = g.total ? Math.round((g.banded / g.total) * 100) : 0;
                const asmPct = g.total ? Math.round((g.assembled / g.total) * 100) : 0;
                const active = groupFilter === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroupFilter((cur) => (cur === g.id ? "all" : g.id))}
                    className={`rounded-[5px] border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/10"
                        : "border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.02] hover:border-sky-400/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[12px] text-ink-100 truncate">{g.name}</span>
                      <span className="font-mono text-[10.5px] text-ink-400 tabular-nums">{g.total} pcs</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[10.5px] tabular-nums">
                      <span className="text-sky-700 dark:text-sky-300">Cut {cutPct}%</span>
                      <span className="text-amber-700 dark:text-amber-300">Band {bandPct}%</span>
                      <span className="text-emerald-700 dark:text-emerald-300">Asm {asmPct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {sheetRollups.length > 0 && (
          <div id="shop-sheets" className="pt-2 border-t border-slate-200 dark:border-white/[0.06] space-y-1.5 scroll-mt-12">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-wider text-ink-400">
              <span className="inline-flex items-center gap-1.5">
                <Layers size={12} /> Nested Sheets ({sheetRollups.length})
              </span>
              <span className="font-mono font-normal normal-case tracking-normal">
                One-click promotes queued parts only (never downgrades)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sheetRollups.map((sr) => (
                <div
                  key={sr.sheetKey}
                  className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.02] px-2.5 py-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-semibold text-ink-100 truncate">{sr.label}</span>
                    <span className="font-mono text-[10.5px] text-ink-400 tabular-nums shrink-0">
                      {sr.cutOrBeyond}/{sr.totalParts} · {sr.pctCut}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                    <div
                      className="h-full bg-sky-500 transition-all"
                      style={{ width: `${sr.pctCut}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-ink-400 tabular-nums">
                      {sr.pendingCount === 0 ? "All cut or beyond" : `${sr.pendingCount} queued`}
                    </span>
                    <button
                      type="button"
                      disabled={sr.pendingCount === 0}
                      onClick={() => handleMarkSheetCut(sr.label, sr.partKeys)}
                      className="rounded-[3px] border border-sky-400/50 bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-40 disabled:cursor-not-allowed dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200 dark:hover:bg-sky-400/25 whitespace-nowrap shrink-0"
                    >
                      Mark Sheet Cut
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {cabinetRollups.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
            {cabinetRollups.map((rollup) => (
              <button
                key={rollup.id}
                type="button"
                onClick={() => setCabFilter((cur) => (cur === rollup.label ? "all" : rollup.label))}
                className={`rounded-[4px] border px-2.5 py-2 text-left transition-colors ${
                  cabFilter === rollup.label
                    ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/10"
                    : "border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-semibold text-ink-100 truncate flex items-center gap-1">
                    {rollup.pctComplete === 100 && rollup.total > 0 && <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />}
                    {rollup.label}
                  </span>
                  <span className="font-mono text-[10.5px] text-ink-400 tabular-nums shrink-0">
                    {rollup.assembled}/{rollup.total} · {rollup.pctComplete}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${rollup.pctComplete}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-ink-400 tabular-nums">
                  <Wrench size={10} className="inline mr-1" />
                  Cut {rollup.cutOrBeyond}/{rollup.total} · Banded {rollup.bandedOrBeyond}/{rollup.total}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Label Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map(({ part, key, stage, edges, index }) => {
          const matLabel = partMatName(settings, { material: part.material, matId: part.matId });
          const qrPayload = `${project.name || "PRJ"}|${part.cabName}|P${part.partNumber ?? index}|${Math.round(part.w)}x${Math.round(part.h)}`;
          return (
            <div
              key={key}
              className="rounded-md border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0d1524] p-3 flex flex-col justify-between gap-2.5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[10.5px] font-bold text-sky-700 dark:text-sky-300">
                      #{part.partNumber ?? index}
                    </span>
                    <span className="text-[11px] font-medium text-ink-400 truncate">{part.cabName}</span>
                    <span className={`ml-auto rounded-[3px] border px-1.5 py-0.5 text-[10px] font-semibold ${STAGE_BADGE[stage]}`}>
                      {STAGE_LABEL[stage]}
                    </span>
                  </div>
                  <div className="font-display text-[13.5px] font-bold text-ink-100 truncate mt-1">
                    {part.name}
                  </div>
                  <div className="font-mono text-[12px] text-ink-200 tabular-nums mt-0.5">
                    {Math.round(part.w)} × {Math.round(part.h)} × {part.thickness} mm
                    <span className="ml-2 text-ink-400">Qty {part.qty}</span>
                  </div>
                  <div className="text-[11px] text-ink-400 mt-1 flex flex-wrap gap-x-2">
                    <span>{matLabel}</span>
                    <span>Edge: {edges || "None"}{part.edgeThicknessMm ? ` (${part.edgeThicknessMm}mm)` : ""}</span>
                    {part.holes.length > 0 && <span>{part.holes.length} bores</span>}
                  </div>
                </div>
                <MatrixBarcodeSvg value={qrPayload} size={60} />
              </div>

              <div className="flex items-center justify-between gap-1.5 border-t border-slate-100 dark:border-white/[0.06] pt-2">
                <select
                  aria-label={`Station stage for ${part.name}`}
                  className="inp !w-auto !py-1 !px-2 text-[11px]"
                  value={stage}
                  onChange={(e) => setPartStage(key, e.target.value as ShopLabelStage)}
                >
                  {STAGE_ORDER.map((s) => (
                    <option key={s} value={s}>{STAGE_LABEL[s]}</option>
                  ))}
                </select>
                <Btn size="sm" variant="primary" onClick={() => cyclePartStage(key, stage)}>
                  Advance →
                </Btn>
              </div>
            </div>
          );
        })}
      </div>
      {setSettings && (
        <LabelTemplateModal
          open={labelDesignerOpen}
          onClose={() => setLabelDesignerOpen(false)}
          settings={settings}
          setSettings={setSettings}
          projectName={project?.name}
        />
      )}
      <PrintLabelsModal
        open={printLabelsOpen}
        onClose={() => setPrintLabelsOpen(false)}
        groups={nestedGroups}
        settings={settings}
        setSettings={setSettings}
        project={project}
        cabinets={cabinets}
        defaultIncludeOffcuts={false}
        onOpenTemplateDesigner={setSettings ? () => setLabelDesignerOpen(true) : undefined}
      />
      <QrCameraScannerModal
        open={cameraScanOpen}
        onClose={() => setCameraScanOpen(false)}
        onDetected={handleScanValue}
      />
    </div>
  );
}
