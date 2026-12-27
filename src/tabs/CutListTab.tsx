import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, ChevronDown, Circle, Compass, Copy, Download, FileSpreadsheet, FileText, LayoutList, Pencil, Plus, Printer, Search, Tags, Trash2, Lock, RotateCw, X } from "lucide-react";
import type { Cabinet, PanelItem, ProjectInfo, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import { allProjectPartsMerged, bandLengthMm, bandStr, isCorner, partToggleId, type CutListOverrides, type GrainOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { partMatName, plyMaterialById } from "../lib/defaults";
import { cutListCsv, cutListHtml, cutPartsLogCsv, cutPartsLogHtml, download, openPrintWindow, shopDrawingHtml } from "../lib/export";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { nestParts, partColor } from "../lib/nesting";
import { getSavedNesting, hydrateSavedNesting } from "../lib/savedNesting";
import { Btn, Chip, Empty, Num, Stat } from "../components/ui";
import { useContextMenu, type ContextMenuItem } from "../components/ContextMenu";
import { LabelTemplateModal } from "../components/LabelTemplateDesigner";
import { PrintLabelsModal } from "../components/PrintLabelsModal";
import { CustomPartModal } from "../components/CustomPartModal";
import { collectProductionIssues, type ProductionIssue } from "../lib/preflight";
import { ProductionPreflight } from "../components/ProductionPreflight";
import { emitToast } from "../lib/toast";
import { getCabinetTypeInfo, getCabinetTypeLabel, getCabinetTypePrintLabel, WORKSHOP_TIPS } from "../lib/workshopTypes";
import { cabinetConstructionBadge } from "../lib/polyboard";
import { InfoTip } from "../components/InfoTip";

/* English-only labels */
const L: Record<string, string> = {
  noParts: "No parts yet",
  addCabinetsFirst: "Add cabinets first.",
  cutList: "Cut List",
  grainHint: "Checked = grain locked (no rotation during nesting).",
  csv: "CSV",
  print: "HTML / Print",
  pdf: "PDF",
  labels: "Part labels",
  parts: "Parts",
  netArea: "Net area",
  holes: "Holes",
  edgeBanding: "Edge banding",
  grainLock: "Grain lock",
  cabinets: "Cabinet",
  part: "Part",
  grain: "Grain",
  length: "Length",
  width: "Width",
  qty: "Qty",
  banding: "Banding",
  bend: "Bend (m)",
  shape: "Shape",
  polygon: "polygon",
  rect: "rect",
};
const lang = "en";
const t = (_l: string, k: string) => L[k] ?? k;

export function CutListTab({
  cabinets,
  settings,
  grain,
  setGrain,
  panels = [],
  setPanels,
  project = null,
  rotation = {},
  skipNest = {},
  setSkipNest,
  sizeOverride = {},
  setSizeOverride,
  cutListOverrides = {},
  setCutListOverrides,
  setRotation,
  setSettings,
  onNavigateToIssue,
  checkedIds,
  onlyChecked: externalOnlyChecked,
  onToggleOnlyChecked,
  savedNestingScope = "default",
  onJumpToNestedSheet,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  grain: GrainOverrides;
  setGrain: (fn: (g: GrainOverrides) => GrainOverrides) => void;
  panels?: PanelItem[];
  setPanels?: (fn: (panels: PanelItem[]) => PanelItem[]) => void;
  project?: ProjectInfo | null;
  rotation?: RotationOverrides;
  setRotation?: (fn: (r: RotationOverrides) => RotationOverrides) => void;
  skipNest: SkipNestOverrides;
  setSkipNest: (fn: (s: SkipNestOverrides) => SkipNestOverrides) => void;
  sizeOverride: SizeOverrides;
  setSizeOverride: (fn: (s: SizeOverrides) => SizeOverrides) => void;
  cutListOverrides?: CutListOverrides;
  setCutListOverrides: (fn: (overrides: CutListOverrides) => CutListOverrides) => void;
  setSettings?: (s: Settings) => void;
  onNavigateToIssue?: (issue: ProductionIssue) => void;
  onOpenWorkshopPack?: () => void;
  checkedIds?: Set<string>;
  onlyChecked?: boolean;
  onToggleOnlyChecked?: (next: boolean) => void;
  savedNestingScope?: string;
  onJumpToNestedSheet?: (target: { groupKey: string; sheetIndex: number; partToggleId: string }) => void;
}) {
  const [localOnlyChecked, setLocalOnlyChecked] = useState(false);
  const onlyChecked = externalOnlyChecked ?? localOnlyChecked;
  const setOnlyChecked = (v: boolean) => (onToggleOnlyChecked ? onToggleOnlyChecked(v) : setLocalOnlyChecked(v));
  const cabById = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);
  const { openContextMenu } = useContextMenu();
  const [labelDesignerOpen, setLabelDesignerOpen] = useState(false);
  const [printLabelsOpen, setPrintLabelsOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!exportMenuRef.current?.contains(e.target as Node)) setExportMenuOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [exportMenuOpen]);
  const [addPartOpen, setAddPartOpen] = useState(false);
  const [editingPanel, setEditingPanel] = useState<PanelItem | null>(null);
  const [filterCutStatus, setFilterCutStatus] = useState<"all" | "remaining" | "cut">("remaining");
  const openAddPartModal = () => {
    setEditingPanel(null);
    setAddPartOpen(true);
  };
  const openEditPartModal = (panelId: string) => {
    const found = panels.find((x) => x.id === panelId) ?? null;
    if (!found) return;
    setEditingPanel(found);
    setAddPartOpen(true);
  };
  const saveCustomPanel = (item: PanelItem, isEdit: boolean) => {
    if (!setPanels) return;
    setPanels((prev) => (isEdit ? prev.map((x) => (x.id === item.id ? item : x)) : [...prev, item]));
    setAddPartOpen(false);
    setEditingPanel(null);
    emitToast(
      isEdit ? `Updated custom part ${item.name}` : `Added custom ${item.shape === "poly" ? "polygon" : "part"} ${item.name}`,
      "ok",
    );
  };
  const removeCustomPanel = (panelId: string) => {
    if (!setPanels) return;
    const target = panels.find((x) => x.id === panelId);
    setPanels((prev) => prev.filter((x) => x.id !== panelId));
    emitToast(`Removed panel ${target?.name || ""}`.trim(), "warn", { actionLabel: "Undo", undoGlobal: true });
  };
  const renderAddPartModal = () =>
    setPanels ? (
      <CustomPartModal
        open={addPartOpen}
        settings={settings}
        editingPanel={editingPanel}
        onSave={saveCustomPanel}
        onClose={() => {
          setAddPartOpen(false);
          setEditingPanel(null);
        }}
      />
    ) : null;
  // Compute live parts directly so edits, qty changes, and cut toggles stay in sync with zero lag
  const parts = useMemo(
    () => allProjectPartsMerged(cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const [hydratedNestRev, setHydratedNestRev] = useState(0);
  useEffect(() => {
    if (getSavedNesting(savedNestingScope)) return;
    let alive = true;
    void hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (alive && snap?.groups?.length) setHydratedNestRev((r) => r + 1);
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope]);
  const savedSheetByPartId = useMemo(() => {
    const map = new Map<string, { groupKey: string; sheetIndex: number }>();
    const snap = getSavedNesting(savedNestingScope);
    if (!snap?.groups?.length) return map;
    for (const g of snap.groups) {
      for (const s of g.sheets) {
        for (const pl of s.placed) {
          const k = partToggleId(pl.part);
          if (!map.has(k)) map.set(k, { groupKey: g.key, sheetIndex: s.index });
        }
      }
    }
    return map;
  }, [savedNestingScope, parts, hydratedNestRev]);
  const cutListNestGroups = useMemo(() => {
    if (!printLabelsOpen) return [];
    const snap = getSavedNesting(savedNestingScope);
    if (snap?.groups?.length) return snap.groups;
    const nestable = parts.filter((p) => !p.skipNest);
    return nestable.length > 0 ? nestParts(nestable, settings) : [];
  }, [printLabelsOpen, savedNestingScope, parts, settings, hydratedNestRev]);
  const autoPartNumber = useMemo(() => new Map(parts.map((p, index) => [partToggleId(p), index + 1])), [parts]);
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const [filterCab, setFilterCab] = useState<string>("all");
  const [filterCabType, setFilterCabType] = useState<"all" | "corner" | "base" | "wall" | "tall">("all");
  const [filterMat, setFilterMat] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"default" | "number" | "cab" | "part" | "length" | "width" | "qty" | "bend" | "holes">("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [cutListDrafts, setCutListDrafts] = useState<Record<string, string>>({});
  const [allowInvalidExport, setAllowInvalidExport] = useState(false);
  const preflightIssues = useMemo(
    () => collectProductionIssues(cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides),
    [cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides],
  );
  const blockingIssues = preflightIssues.filter((issue) => issue.level === "error");
  const blockingFingerprint = blockingIssues.map((issue) => `${issue.area}:${issue.message}`).join("|");
  const exportBlocked = blockingIssues.length > 0 && !allowInvalidExport;
  useEffect(() => setAllowInvalidExport(false), [blockingFingerprint]);
  const toggleSkipNest = (cid: string, partName?: string) => {
    const willBeCut = !skipNest[cid];
    setSkipNest((s) => {
      const n = { ...s };
      if (n[cid]) delete n[cid];
      else n[cid] = true;
      return n;
    });
    const label = partName ? `“${partName}”` : "Part";
    if (willBeCut) {
      emitToast(`${label} moved to Cut Parts & removed from nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
    } else {
      emitToast(`${label} restored to To Cut & returned to nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
    }
  };
  /** nest-only size override: set one dimension of a row (Length/Width for the sheet only) */
  const setSizeOverrideVal = (cid: string, w: number, h: number) =>
    setSizeOverride((s) => {
      const n = { ...s };
      const wv = Math.round((Number.isFinite(w) && w > 0 ? w : 1) * 10) / 10;
      const hv = Math.round((Number.isFinite(h) && h > 0 ? h : 1) * 10) / 10;
      n[cid] = { w: wv, h: hv };
      return n;
    });
  /** clear a row's nest-only size override → back to the real cabinet size */
  const clearSizeOverride = (cid: string) =>
    setSizeOverride((s) => {
      const n = { ...s };
      delete n[cid];
      return n;
    });
  const setCutListField = (cid: string, field: "number" | "qty", value: number | null) =>
    setCutListOverrides((current) => {
      const next = { ...current };
      const row = { ...(next[cid] ?? {}) };
      if (value === null) delete row[field];
      else if (field === "number") row.number = value;
      else row.qty = value;
      if (Object.keys(row).length) next[cid] = row;
      else delete next[cid];
      return next;
    });
  const finishCutListEdit = (cid: string, field: "number" | "qty", value: string) => {
    const parsed = value.trim() === "" ? null : Number(value);
    if (parsed === null || (Number.isInteger(parsed) && parsed >= 1)) setCutListField(cid, field, parsed);
    setCutListDrafts((drafts) => {
      const next = { ...drafts };
      delete next[`${cid}:${field}`];
      return next;
    });
  };
  const matchesCabType = (cabId: string, cat: typeof filterCabType) => {
    if (cat === "all") return true;
    const cab = cabById.get(cabId);
    if (!cab) return false;
    if (cat === "corner") return isCorner(cab.type);
    if (cat === "base") return cab.type === "base";
    if (cat === "wall") return cab.type === "wall";
    return cab.type === "tall";
  };
  const cabOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    for (const p of parts) {
      if (map.has(p.cabId)) continue;
      const cab = cabById.get(p.cabId);
      const typeLbl = cab ? getCabinetTypeLabel(cab.type) : "";
      const methodBadge = cab ? ` · ${cabinetConstructionBadge(cab, settings)}` : "";
      const label = typeLbl ? `${p.cabName} (${typeLbl}${methodBadge})` : p.cabName;
      map.set(p.cabId, { value: p.cabId, label });
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [parts, cabById, settings]);
  const cornerCabCount = useMemo(
    () => cabinets.filter((c) => isCorner(c.type)).length,
    [cabinets],
  );
  useEffect(() => {
    if (filterCab !== "all" && !cabOptions.some((o) => o.value === filterCab)) {
      setFilterCab("all");
    }
  }, [filterCab, cabOptions]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parts.filter((p) => {
      if (onlyChecked && checkedIds && checkedIds.size > 0 && !checkedIds.has(p.cabId)) return false;
      if (filterGroup === "__ungrouped__" && p.groupId) return false;
      if (filterGroup !== "all" && filterGroup !== "__ungrouped__" && p.groupId !== filterGroup) return false;
      if (filterCab !== "all" && p.cabId !== filterCab) return false;
      if (filterCabType !== "all" && !matchesCabType(p.cabId, filterCabType)) return false;
      if (filterMat !== "all" && p.material + "@" + p.thickness + "@" + (p.matId ?? "def") !== filterMat) return false;
      if (filterCutStatus === "cut" && !p.skipNest) return false;
      if (filterCutStatus === "remaining" && p.skipNest) return false;
      if (!q) return true;
      const numStr = String(p.partNumber ?? autoPartNumber.get(partToggleId(p)) ?? "");
      const cabTypeStr = cabById.has(p.cabId) ? getCabinetTypeLabel(cabById.get(p.cabId)!.type) : "";
      return `${numStr} ${p.groupName ?? ""} ${p.cabName} ${cabTypeStr} ${p.name} ${p.note}`.toLowerCase().includes(q);
    });
  }, [parts, filterGroup, filterCab, filterCabType, filterMat, filterCutStatus, searchQuery, autoPartNumber, onlyChecked, checkedIds, cabById]);
  const matOptions = (() => {
    const seen = new Map<string, string>();
    filtered.forEach((p) => {
      const key = p.material + "@" + p.thickness + "@" + (p.matId ?? "def");
      if (seen.has(key)) return;
      let label: string;
      if (p.material === "back" || p.material === "plywood") {
        const m = plyMaterialById(settings, p.matId ?? null);
        label = p.material === "back" ? partMatName(settings, { material: "back", matId: p.matId ?? null }) : m ? m.name : "Plywood";
      } else label = MATERIAL_LABEL[p.material];
      seen.set(key, label + " - " + p.thickness + "mm");
    });
    return [...seen.entries()].map(([k, v]) => ({ value: k, label: v })).sort((a, b) => a.label.localeCompare(b.label));
  })();
  const toggleRotate = (cid: string) =>
    setRotation?.((r) => {
      const n = { ...r };
      if (n[cid]) delete n[cid];
      else n[cid] = true;
      return n;
    });

  const toggleSort = (col: Exclude<typeof sortBy, "default">) => {
    if (sortBy === col) {
      if (sortDir === "asc") setSortDir("desc");
      else {
        setSortBy("default");
        setSortDir("asc");
      }
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
  };

  const sortIndicator = (col: Exclude<typeof sortBy, "default">) => {
    if (sortBy !== col) return null;
    return sortDir === "asc" ? <ArrowUp size={11} className="inline ml-0.5 text-sky-600 dark:text-sky-400" /> : <ArrowDown size={11} className="inline ml-0.5 text-sky-600 dark:text-sky-400" />;
  };

  const byMat = useMemo(() => {
    const m = new Map<string, typeof parts>();
    filtered.forEach((p) => {
      // plywood material id splits same-thickness plywood into separate groups
      const key = `${p.material}@${p.thickness}@${p.matId ?? "def"}`;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(p);
    });
    const entries = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (sortBy === "default") return entries;
    const dir = sortDir === "asc" ? 1 : -1;
    return entries.map(([key, list]) => {
      const sorted = [...list].sort((a, b) => {
        if (sortBy === "number") {
          const na = a.partNumber ?? autoPartNumber.get(partToggleId(a)) ?? 0;
          const nb = b.partNumber ?? autoPartNumber.get(partToggleId(b)) ?? 0;
          return (na - nb) * dir;
        }
        if (sortBy === "cab") return a.cabName.localeCompare(b.cabName) * dir;
        if (sortBy === "part") return a.name.localeCompare(b.name) * dir;
        if (sortBy === "length") return (a.w - b.w) * dir;
        if (sortBy === "width") return (a.h - b.h) * dir;
        if (sortBy === "qty") return (a.qty - b.qty) * dir;
        if (sortBy === "bend") return (bandLengthMm(a) * a.qty - bandLengthMm(b) * b.qty) * dir;
        return (a.holes.length * a.qty - b.holes.length * b.qty) * dir;
      });
      return [key, sorted] as [string, typeof parts];
    });
  }, [filtered, sortBy, sortDir, autoPartNumber]);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] p-6 anim-rise space-y-3 text-center">
        <Empty title={t(lang, "noParts")} sub={t(lang, "addCabinetsFirst")} icon={<LayoutList size={26} />} />
        {setPanels && (
          <Btn size="sm" variant="primary" onClick={openAddPartModal}>
            <Plus size={13} /> Add Part
          </Btn>
        )}
        {renderAddPartModal()}
      </div>
    );
  }

  const totalParts = filtered.reduce((a, p) => a + p.qty, 0);
  const totalArea = filtered.reduce((a, p) => a + (p.w * p.h * p.qty) / 1e6, 0);
  const totalHoles = filtered.reduce((a, p) => a + p.holes.length * p.qty, 0);
  const bandM =
    filtered.reduce(
      (a, p) => a + ((p.band.top ? p.w : 0) + (p.band.bottom ? p.w : 0) + (p.band.left ? p.h : 0) + (p.band.right ? p.h : 0)) * p.qty,
      0,
    ) / 1000;
  const lockedCount = filtered.filter((p) => p.grain).length;
  const rotatedCount = filtered.filter((p) => p.note.includes("manual 90°")).length;
  const excludedInViewPieces = filtered.reduce((a, p) => a + (p.skipNest ? p.qty : 0), 0);
  const totalPiecesAll = parts.reduce((a, p) => a + p.qty, 0);
  const cutTotalPieces = parts.reduce((a, p) => a + (p.skipNest ? p.qty : 0), 0);
  const toCutTotalPieces = totalPiecesAll - cutTotalPieces;
  const cutTotalRows = parts.filter((p) => p.skipNest).length;
  const toCutTotalRows = parts.length - cutTotalRows;
  const overriddenCount = parts.filter((p) => p.sizeOverride).length;
  const overriddenInView = filtered.filter((p) => p.sizeOverride).length;

  return (
    <div className="cad-pane shrink-0 rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden anim-rise">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <LayoutList size={15} className="text-sky-600 dark:text-sky-400" />
          <span className="font-display font-semibold text-ink-100">{t(lang, "cutList")}</span>
          <Chip tone="slate">{totalParts} pcs</Chip>
          <Chip tone="cobalt">{totalArea.toFixed(2)} m²</Chip>
          {cutTotalPieces > 0 && (
            <span title={`${cutTotalRows} of ${parts.length} merged rows marked cut`}>
              <Chip tone="green">Cut: {cutTotalPieces}/{totalPiecesAll} pcs</Chip>
            </span>
          )}
        </div>
        <div className="flex gap-1.5 flex-wrap items-center" ref={exportMenuRef}>
          {setPanels && (
            <Btn size="sm" variant="primary" onClick={openAddPartModal} title="Add a custom rectangular or polygon part directly to the cut list, nesting, DXF, CNC, and BOM">
              <Plus size={13} /> Add Part
            </Btn>
          )}
          <div className="relative">
            <Btn
              size="sm"
              onClick={() => setExportMenuOpen((v) => !v)}
              title="Export cut list, print/PDF, labels, cut logs, or shop drawing"
            >
              <Download size={13} /> Export <ChevronDown size={12} />
            </Btn>
            {exportMenuOpen && (
              <div className="absolute right-0 mt-1 w-52 rounded-md border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0a111c] p-1 shadow-xl z-40">
                <button
                  type="button"
                  disabled={exportBlocked}
                  onClick={() => { setExportMenuOpen(false); download("cut-list.csv", cutListCsv(cabinets, settings, grain, panels, rotation, sizeOverride, cutListOverrides, project, skipNest), "text/csv"); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <FileSpreadsheet size={13} /> Cut List CSV
                </button>
                <button
                  type="button"
                  disabled={exportBlocked}
                  onClick={() => { setExportMenuOpen(false); openPrintWindow(cutListHtml(cabinets, settings, grain, panels, rotation, sizeOverride, cutListOverrides, project, skipNest)); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <Printer size={13} /> Print / Save PDF
                </button>
                <button
                  type="button"
                  disabled={exportBlocked}
                  onClick={() => { setExportMenuOpen(false); setPrintLabelsOpen(true); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <Tags size={13} /> Print Labels
                </button>
                <button
                  type="button"
                  disabled={exportBlocked}
                  onClick={() => { setExportMenuOpen(false); openPrintWindow(shopDrawingHtml(cabinets, settings, project, grain, panels, rotation, sizeOverride, cutListOverrides, skipNest)); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40"
                >
                  <Compass size={13} /> Shop Drawing
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                <button
                  type="button"
                  onClick={() => { setExportMenuOpen(false); download("cut-parts-log.csv", cutPartsLogCsv(cabinets, settings, grain, panels, rotation, sizeOverride, cutListOverrides, project, skipNest), "text/csv"); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                >
                  <FileSpreadsheet size={13} /> Cut Log CSV
                </button>
                <button
                  type="button"
                  onClick={() => { setExportMenuOpen(false); openPrintWindow(cutPartsLogHtml(cabinets, settings, grain, panels, rotation, sizeOverride, cutListOverrides, project, skipNest)); }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                >
                  <FileText size={13} /> Print Cut Log
                </button>
                {setSettings && (
                  <>
                    <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                    <button
                      type="button"
                      onClick={() => { setExportMenuOpen(false); setLabelDesignerOpen(true); }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    >
                      <Tags size={13} /> Customize Labels…
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Cut List Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Cut list status views"
        className="flex items-center gap-1 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09101a] px-3 pt-1.5"
      >
        {(
          [
            {
              id: "remaining",
              label: "To Cut",
              count: toCutTotalPieces,
              rows: toCutTotalRows,
              activeCls: "border-sky-600 text-sky-700 bg-white dark:border-sky-400 dark:text-sky-300 dark:bg-[#0b121e]",
              badgeCls: "bg-sky-100 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200",
            },
            {
              id: "cut",
              label: "Cut Parts",
              count: cutTotalPieces,
              rows: cutTotalRows,
              activeCls: "border-emerald-600 text-emerald-700 bg-white dark:border-emerald-400 dark:text-emerald-300 dark:bg-[#0b121e]",
              badgeCls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
            },
            {
              id: "all",
              label: "All",
              count: totalPiecesAll,
              rows: parts.length,
              activeCls: "border-slate-500 text-ink-100 bg-white dark:border-slate-400 dark:text-ink-100 dark:bg-[#0b121e]",
              badgeCls: "bg-slate-200/80 text-ink-200 dark:bg-white/[0.1] dark:text-ink-200",
            },
          ] as const
        ).map((tab) => {
          const active = filterCutStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilterCutStatus(tab.id)}
              title={`${tab.count} piece${tab.count === 1 ? "" : "s"} (${tab.rows} row${tab.rows === 1 ? "" : "s"})`}
              className={`inline-flex items-center gap-1.5 rounded-t-[5px] border border-b-0 px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap -mb-px ${
                active
                  ? tab.activeCls
                  : "border-transparent text-ink-300 hover:text-ink-100 hover:bg-white/60 dark:hover:bg-white/[0.04]"
              }`}
            >
              {tab.id === "cut" && <CheckCircle2 size={13} className={active ? "text-emerald-600 dark:text-emerald-400" : "text-ink-400"} />}
              {tab.id === "remaining" && <Circle size={12} className={active ? "text-sky-600 dark:text-sky-400" : "text-ink-400"} />}
              <span>{tab.label}</span>
              <span className={`rounded-full px-1.5 py-0.2 font-mono text-[10.5px] font-bold tabular-nums ${active ? tab.badgeCls : "bg-slate-200/60 text-ink-300 dark:bg-white/[0.07] dark:text-ink-400"}`}>
                {tab.count}
              </span>
              {tab.rows !== tab.count && (
                <span className="hidden sm:inline font-mono text-[10px] font-normal text-ink-400 tabular-nums">
                  ({tab.rows}r)
                </span>
              )}
            </button>
          );
        })}
        <span className="ml-auto hidden sm:inline text-[11px] text-ink-400 pb-1">
          {filterCutStatus === "remaining"
            ? "Active parts included in nesting & exports"
            : filterCutStatus === "cut"
              ? "Marked cut — excluded from new nests & exports"
              : "Combined view of all remaining and cut parts"}
        </span>
      </div>

      {/* Filters & Bulk Grain/Rotation Toolbar */}
      <div className="cad-toolbar justify-between gap-2">
        <div className="flex gap-1.5 flex-wrap items-center">
          <span className="text-[11px] font-medium text-ink-400">Filter:</span>
          <label className="relative">
            <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              aria-label="Search cut list parts"
              placeholder="Search part / cabinet / #…"
              className="inp !w-[180px] !pl-7 !pr-6 !py-1 text-[11.5px]"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear cut list search"
                onClick={() => setSearchQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-100"
              >
                <X size={11} />
              </button>
            )}
          </label>
          {projectGroups.length > 0 && (
            <select
              className="inp !w-auto !py-1 !px-2 text-[11.5px]"
              aria-label="Filter cut list by project group"
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              title="Only show parts in this project group"
            >
              <option value="all">All groups</option>
              {projectGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
              <option value="__ungrouped__">Ungrouped</option>
            </select>
          )}
          <select
            className="inp !w-auto !py-1 !px-2 text-[11.5px]"
            aria-label="Filter cut list by cabinet"
            value={filterCab}
            onChange={(e) => {
              const next = e.target.value;
              setFilterCab(next);
              if (next !== "all") {
                setFilterCabType("all");
                if (onlyChecked) setOnlyChecked(false);
              }
            }}
            title="Only show this cabinet's parts (across all materials)"
          >
            <option value="all">All cabinets</option>
            {cabOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {cornerCabCount > 0 && (
            <div className="inline-flex rounded border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-white/[0.04] p-0.5" role="group" aria-label="Filter by cabinet type">
              {(
                [
                  { id: "all", label: "All types" },
                  { id: "corner", label: `Corners (${cornerCabCount})` },
                  { id: "base", label: "Base" },
                  { id: "wall", label: "Wall" },
                  { id: "tall", label: "Tall" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setFilterCabType(opt.id);
                    if (opt.id !== "all") {
                      setFilterCab("all");
                      if (onlyChecked) setOnlyChecked(false);
                    }
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    filterCabType === opt.id
                      ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                      : "text-ink-300 hover:text-ink-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {checkedIds && checkedIds.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlyChecked(!onlyChecked)}
              className={`rounded-[5px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                onlyChecked
                  ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                  : "border-slate-300 dark:border-white/[0.15] bg-white dark:bg-white/[0.04] text-ink-200 hover:border-sky-500/50"
              }`}
              title="Toggle showing only parts belonging to cabinets checked in the Explorer"
            >
              {onlyChecked ? `Checked only (${checkedIds.size})` : `Show checked (${checkedIds.size})`}
            </button>
          )}
          <select
            className="inp !w-auto !py-1 !px-2 text-[11.5px]"
            value={filterMat}
            onChange={(e) => setFilterMat(e.target.value)}
            title="Only show this material's parts (across all cabinets)"
          >
            <option value="all">All materials</option>
            {matOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {byMat.length > 1 && (
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => {
                const anyExpanded = byMat.some(([k]) => !collapsedGroups[k]);
                setCollapsedGroups(Object.fromEntries(byMat.map(([k]) => [k, anyExpanded])));
              }}
              title="Expand or collapse all material groups"
            >
              {byMat.some(([k]) => !collapsedGroups[k]) ? "Collapse all" : "Expand all"}
            </Btn>
          )}
          {excludedInViewPieces > 0 && filterCutStatus === "all" && <Chip tone="green">Cut: {excludedInViewPieces} pcs</Chip>}
          {overriddenInView > 0 && (
            <span title="These parts are cut at edited sizes that don't match the 3D model — nesting/DXF show the override, drilling stays on the real geometry">
              <Chip tone="amber">Size override: {overriddenInView}</Chip>
            </span>
          )}
        </div>

        <div className="flex gap-1.5 flex-wrap items-center">
          <Btn size="sm" onClick={() => setGrain(() => Object.fromEntries(parts.map((p) => [partToggleId(p), true])))}>
            <Lock size={12} /> Lock all
          </Btn>
          <Btn size="sm" onClick={() => setGrain(() => Object.fromEntries(parts.map((p) => [partToggleId(p), false])))}>
            Unlock all
          </Btn>
          {(() => {
            const visibleCount = filtered.length;
            const visiblePieces = filtered.reduce((a, p) => a + p.qty, 0);
            const visibleUncutCount = filtered.filter((p) => !p.skipNest).length;
            const visibleUncutPieces = filtered.reduce((a, p) => a + (!p.skipNest ? p.qty : 0), 0);
            const visibleCutCount = filtered.filter((p) => p.skipNest).length;
            const visibleCutPieces = filtered.reduce((a, p) => a + (p.skipNest ? p.qty : 0), 0);
            const allVisibleCut = visibleCount > 0 && visibleUncutCount === 0;
            if (filterCutStatus === "cut") {
              return (
                <>
                  <Btn
                    size="sm"
                    variant="ok"
                    disabled={visibleCutCount === 0}
                    onClick={() => {
                      if (visibleCutCount === 0) return;
                      setSkipNest((s) => {
                        const n = { ...s };
                        filtered.forEach((p) => {
                          delete n[partToggleId(p)];
                        });
                        return n;
                      });
                      emitToast(`Restored ${visibleCutPieces} visible piece(s) to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
                    }}
                    title="Restore visible cut parts back to To Cut and nesting"
                  >
                    <RotateCw size={12} /> Restore Visible ({visibleCutPieces} pcs)
                  </Btn>
                  {cutTotalRows > visibleCutCount && (
                    <Btn
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSkipNest(() => ({}));
                        emitToast(`Restored all ${cutTotalPieces} cut piece(s) to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
                      }}
                      title="Restore every cut part across all filters back to To Cut and nesting"
                    >
                      Restore All ({cutTotalPieces} pcs)
                    </Btn>
                  )}
                </>
              );
            }
            return (
              <Btn
                size="sm"
                variant={allVisibleCut ? "ghost" : "ok"}
                disabled={visibleCount === 0}
                onClick={() => {
                  if (visibleCount === 0) return;
                  if (allVisibleCut) {
                    setSkipNest((s) => {
                      const n = { ...s };
                      filtered.forEach((p) => {
                        delete n[partToggleId(p)];
                      });
                      return n;
                    });
                    emitToast(`Restored ${visiblePieces} piece(s) back to To Cut & nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
                  } else {
                    setSkipNest((s) => {
                      const n = { ...s };
                      filtered.forEach((p) => {
                        n[partToggleId(p)] = true;
                      });
                      return n;
                    });
                    emitToast(`Moved ${visibleUncutPieces} piece(s) to Cut Parts & removed from nesting`, "ok", { actionLabel: "Undo", undoGlobal: true });
                  }
                }}
                title={
                  visibleCount === 0
                    ? "No visible parts to update"
                    : allVisibleCut
                      ? "Restore all visible cut parts back to To Cut and nesting"
                      : "Mark all visible parts as Cut and move them to Cut Parts"
                }
              >
                {allVisibleCut ? (
                  <>Restore All ({visiblePieces} pcs)</>
                ) : (
                  <>
                    <CheckCircle2 size={12} /> Mark Visible Cut ({visibleUncutPieces} pcs)
                  </>
                )}
              </Btn>
            );
          })()}
          <Btn size="sm" variant="ghost" onClick={() => setGrain(() => ({}))}>
            Follow system ({settings.grainLock ? "locked" : "free"})
          </Btn>
          {rotatedCount > 0 && (
            <Btn size="sm" variant="ghost" onClick={() => setRotation?.(() => ({}))} title="Clear every manual 90° rotation">
              <RotateCw size={12} /> Reset rot ({rotatedCount})
            </Btn>
          )}
          {overriddenCount > 0 && (
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => setSizeOverride(() => ({}))}
              title="Restore every part to its real cabinet size (clears all nest-only size overrides)"
            >
              ↺ Reset sizes ({overriddenCount})
            </Btn>
          )}
        </div>
      </div>

      <div className="p-2.5 sm:p-4 space-y-4">
        <p className="hint">
          Span panels (tops, bottoms, shelves, sections) and backs keep their <span className="text-sky-700 dark:text-sky-300 font-medium">grain along the length</span>; every
          other piece is <span className="text-sky-700 dark:text-sky-300 font-medium">rotated once (length ↔ width)</span> before grain lock is applied. {t(lang, "grainHint")} The{" "}
          <RotateCw size={11} className="inline -mt-0.5 text-teal-700 dark:text-teal-300" /> button rotates <span className="text-teal-700 dark:text-teal-300 font-medium">any piece 90°</span> — length,
          width, holes, grooves and banding all follow across nesting, DXF, drilling, and BOM.
        </p>

        <ProductionPreflight issues={preflightIssues} onNavigate={onNavigateToIssue} />
        {blockingIssues.length > 0 && (
          <label className="flex cursor-pointer items-start gap-2 rounded-[4px] border border-red-500/30 dark:border-red-400/20 bg-red-50 dark:bg-red-400/[0.04] p-2.5 text-[11px] text-red-800 dark:text-red-100">
            <input type="checkbox" className="chk mt-0.5" checked={allowInvalidExport} onChange={(e) => setAllowInvalidExport(e.target.checked)} />
            I reviewed the blocking issues and want to export anyway
          </label>
        )}

        <div className="flex gap-2 flex-wrap">
          <Stat label={t(lang, "parts")} value={String(totalParts)} />
          <Stat label={t(lang, "netArea")} value={totalArea.toFixed(2)} unit="m²" tone="#38bdf8" />
          <Stat label={t(lang, "holes")} value={String(totalHoles)} tone="#0284c7" />
          <Stat label={t(lang, "edgeBanding")} value={bandM.toFixed(1)} unit="m" tone="#2dd4bf" />
          <Stat label={t(lang, "grainLock")} value={`${lockedCount}/${parts.length}`} tone="#fb923c" />
          <Stat label="Auto rotation" value="L↔W" unit="applied" tone="#7dd3fc" />
          <Stat label="Rotated 90°" value={String(rotatedCount)} unit={rotatedCount === 1 ? "piece" : "pieces"} tone="#67e8f9" />
        </div>

        {byMat.map(([key, list]) => {
          const [mat, thk, mid] = key.split("@");
          const matId = mid === "def" ? null : mid;
          // veneer back follows the cabinet plywood — group by its board name
          const ply = mat === "plywood" || mat === "back" ? plyMaterialById(settings, matId) : null;
          const matLabel =
            mat === "back" ? partMatName(settings, { material: "back", matId }) : ply ? ply.name : MATERIAL_LABEL[mat as keyof typeof MATERIAL_LABEL];
          const area = list.reduce((a, p) => a + (p.w * p.h * p.qty) / 1e6, 0);
          // rule R — one checkbox locks/unlocks the grain of the WHOLE group
          const groupLocked = list.every((p) => p.grain);
          const groupSome = list.some((p) => p.grain);
          const setGroupGrain = (v: boolean) =>
            setGrain((g) => {
              const ng = { ...g };
              list.forEach((p) => (ng[partToggleId(p)] = v));
              return ng;
            });
          const isCollapsed = !!collapsedGroups[key];
          return (
            <div key={key} className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0b121e]">
              <div className="cad-pane-header">
                <button
                  type="button"
                  onClick={() => setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className="flex items-center gap-2 text-left hover:opacity-85"
                  aria-expanded={!isCollapsed}
                >
                  <ChevronDown size={13} className={`text-ink-400 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                  <Download size={13} className="text-sky-600 dark:text-sky-400" />
                  {ply && <span className="inline-block h-3 w-3 rounded-[2px] border border-black/15" style={{ background: ply.color }} />}
                  <span className="font-display text-[12.5px] font-semibold text-ink-100">
                    {matLabel} — {thk}mm
                  </span>
                  <Chip tone="cobalt">{area.toFixed(2)} m²</Chip>
                  <Chip>{list.reduce((a, p) => a + p.qty, 0)} {t(lang, "parts")}</Chip>
                </button>
                <button
                  className="cad-toolbtn !border-slate-300 dark:!border-white/[0.1] !text-[11px]"
                  title="Rotate every piece of this group 90° (toggles off when all are already rotated)"
                  onClick={() =>
                    setRotation?.((r) => {
                      const ids = list.map(partToggleId);
                      const allOn = ids.every((id) => r[id]);
                      const n = { ...r };
                      ids.forEach((id) => {
                        if (allOn) delete n[id];
                        else n[id] = true;
                      });
                      return n;
                    })
                  }
                >
                  <RotateCw size={12} /> Rotate group 90°
                </button>
              </div>
              {!isCollapsed && (
              <div className="overflow-x-auto overflow-y-hidden">
                <table className="tbl w-full min-w-[940px]">
                <caption className="sr-only">{matLabel} {thk} mm material cut list</caption>
                <thead className="bg-slate-100/90 dark:bg-ink-900/80">
                  <tr>
                    <th scope="col" className="!text-center" title="Mark a part as cut to move it to Cut Parts and remove it from nesting, exports, DXF & G-code">Status / Action</th>
                    <th scope="col" className="cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("number")} title="Sort by part number"># {sortIndicator("number")}</th>
                    <th scope="col" className="cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("cab")} title="Sort by cabinet">{t(lang, "cabinets")} {sortIndicator("cab")}</th>
                    <th scope="col" title="Wardrobe / project group">Group</th>
                    <th scope="col" title="Plain workshop cabinet type (Top, Bottom, Sink, Tall, etc.)">Type</th>
                    <th scope="col" className="cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("part")} title="Sort by part name">{t(lang, "part")} {sortIndicator("part")}</th>
                    <th scope="col" className="!text-center" title="Rotate this piece 90° — length ↔ width, holes, grooves and banding all follow; nesting, DXF, drilling and BOM update to match">
                      <RotateCw size={13} className="inline text-cyan-700 dark:text-cyan-300" />
                    </th>
                    <th scope="col" className="!text-center" title={`${t(lang, "grainHint")} (group — toggles every row below)`}>
                      <span className="inline-flex items-center justify-center gap-0.5">
                        <input
                          type="checkbox"
                          className="chk"
                          aria-label={`Lock grain direction for all ${matLabel} ${thk} mm parts`}
                          checked={groupLocked}
                          ref={(el) => {
                            if (el) el.indeterminate = groupSome && !groupLocked;
                          }}
                          onChange={(e) => setGroupGrain(e.target.checked)}
                        />
                        <InfoTip text={WORKSHOP_TIPS.grainLock} />
                      </span>
                    </th>
                    <th scope="col" className="!text-right cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("length")} title="Nest-only Length (mm) — click to sort">{t(lang, "length")} {sortIndicator("length")}</th>
                    <th scope="col" className="!text-right cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("width")} title="Nest-only Width (mm) — click to sort">{t(lang, "width")} {sortIndicator("width")}</th>
                    <th scope="col" className="!text-right cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("qty")} title="Sort by quantity">{t(lang, "qty")} {sortIndicator("qty")}</th>
                    <th scope="col">
                      <span className="inline-flex items-center gap-1">
                        {t(lang, "banding")}
                        <InfoTip text={WORKSHOP_TIPS.edgeBanding} />
                      </span>
                    </th>
                    <th scope="col" className="!text-right cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("bend")} title="Total banded-edge length (click to sort)">{t(lang, "bend")} {sortIndicator("bend")}</th>
                    <th scope="col" className="!text-right cursor-pointer select-none hover:text-sky-700 dark:hover:text-sky-300" onClick={() => toggleSort("holes")} title="Sort by hole count">{t(lang, "holes")} {sortIndicator("holes")}</th>
                    <th scope="col">{t(lang, "shape")}</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-ink-850/60">
                  {list.map((p, i) => {
                    const id = partToggleId(p);
                    const rotated = !!rotation[id];
                    return (
                      <tr
                        key={id + i}
                        className={p.skipNest ? "opacity-55 bg-emerald-50/40 dark:bg-emerald-500/[0.04]" : rotated ? "bg-cyan-50/80 dark:bg-cyan-400/[0.06]" : undefined}
                        onContextMenu={(e) => {
                          if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
                          e.preventDefault();
                          e.stopPropagation();
                          const isCustomPanel = panels.some((pn) => pn.id === p.cabId);
                          const hasOverride = Boolean(sizeOverride[id]);
                          const dimsText = `${Math.round(p.h)}×${Math.round(p.w)} mm — ${p.name} (${p.cabName})`;
                          const items: ContextMenuItem[] = [
                            {
                              id: `cut-toggle-${id}`,
                              label: p.skipNest ? "Restore to To Cut" : "Mark Part as Cut",
                              icon: p.skipNest ? <Circle size={13} /> : <CheckCircle2 size={13} />,
                              onSelect: () => toggleSkipNest(id, p.name),
                            },
                            {
                              id: `cut-grain-${id}`,
                              label: grain[id] ? "Unlock Grain Direction" : "Lock Grain Direction",
                              icon: <Lock size={13} />,
                              checked: Boolean(grain[id]),
                              onSelect: () =>
                                setGrain((g) => {
                                  const n = { ...g };
                                  if (n[id]) delete n[id];
                                  else n[id] = true;
                                  return n;
                                }),
                            },
                          ];
                          if (setRotation) {
                            items.push({
                              id: `cut-rot-${id}`,
                              label: rotated ? "Reset 90° Rotation" : "Rotate Part 90°",
                              icon: <RotateCw size={13} />,
                              checked: rotated,
                              onSelect: () =>
                                setRotation((r) => {
                                  const n = { ...r };
                                  if (n[id]) delete n[id];
                                  else n[id] = true;
                                  return n;
                                }),
                            });
                          }
                          if (hasOverride) {
                            items.push({
                              id: `cut-clear-ovr-${id}`,
                              label: "Reset Size Override",
                              icon: <X size={13} />,
                              danger: true,
                              confirmLabel: "Reset size override?",
                              onSelect: () => clearSizeOverride(id),
                            });
                          }
                          const savedMatch = onJumpToNestedSheet ? savedSheetByPartId.get(id) : undefined;
                          if (savedMatch && onJumpToNestedSheet) {
                            items.push({
                              id: `cut-jump-sheet-${id}`,
                              label: `Jump to Nested Sheet #${savedMatch.sheetIndex + 1}`,
                              icon: <Compass size={13} />,
                              onSelect: () => onJumpToNestedSheet({ ...savedMatch, partToggleId: id }),
                            });
                          }
                          items.push(
                            { kind: "separator", id: `cut-sep-util-${id}` },
                            {
                              id: `cut-copy-${id}`,
                              label: "Copy Dimensions",
                              icon: <Copy size={13} />,
                              onSelect: () => {
                                try {
                                  navigator.clipboard?.writeText(dimsText);
                                  emitToast(`Copied: ${dimsText}`, "ok");
                                } catch {
                                  emitToast(dimsText, "ok");
                                }
                              },
                            },
                          );
                          if (isCustomPanel && setPanels) {
                            items.push(
                              { kind: "separator", id: `cut-sep-custom-${id}` },
                              {
                                id: `cut-edit-custom-${id}`,
                                label: "Edit Custom Part",
                                icon: <Pencil size={13} />,
                                onSelect: () => openEditPartModal(p.cabId),
                              },
                              {
                                id: `cut-del-custom-${id}`,
                                label: "Delete Custom Part",
                                icon: <Trash2 size={13} />,
                                danger: true,
                                confirmLabel: "Delete custom part?",
                                onSelect: () => removeCustomPanel(p.cabId),
                              },
                            );
                          }
                          openContextMenu({
                            x: e.clientX,
                            y: e.clientY,
                            header: {
                              title: p.name,
                              subtitle: `${Math.round(p.h)}×${Math.round(p.w)} mm · ${p.cabName}`,
                              badge: p.skipNest ? "Cut" : hasOverride ? "Override" : grain[id] ? "Grain" : undefined,
                              badgeTone: p.skipNest ? "ok" : hasOverride ? "warn" : grain[id] ? "info" : "default",
                            },
                            items,
                          });
                        }}
                      >
                        <td className="!text-center">
                          <button
                            type="button"
                            onClick={() => toggleSkipNest(id, p.name)}
                            aria-label={p.skipNest ? `Restore ${p.name} back to To Cut and nesting` : `Mark ${p.name} as cut and move to Cut Parts`}
                            aria-pressed={Boolean(p.skipNest)}
                            title={p.skipNest ? "Marked as cut & excluded from nesting — click to restore to To Cut" : "Click to mark as cut, move to Cut Parts & remove from nesting"}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                              p.skipNest
                                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                                : "border-slate-300 bg-white text-ink-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-white/[0.12] dark:bg-ink-900 dark:hover:text-emerald-300"
                            }`}
                          >
                            {p.skipNest ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                            {p.skipNest ? "Restore" : "Mark Cut"}
                          </button>
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            className="w-[58px] rounded-md border border-slate-300 dark:border-white/10 bg-white dark:bg-ink-900/80 px-1 py-0.5 text-right font-mono text-[12px] text-ink-100 focus:border-sky-500/70 dark:focus:border-sky-400/60 focus:outline-none"
                            value={cutListDrafts[`${id}:number`] ?? String(p.partNumber ?? autoPartNumber.get(id) ?? i + 1)}
                            aria-label={`Cut-list number for ${p.name}`}
                            title="Editable cut-list line number"
                            onChange={(e) => setCutListDrafts((drafts) => ({ ...drafts, [`${id}:number`]: e.target.value }))}
                            onBlur={(e) => finishCutListEdit(id, "number", e.target.value)}
                          />
                        </td>
                        <td className="text-ink-200 font-medium">{p.cabName}</td>
                        <td>
                          {p.groupName ? (
                            <span className="inline-block rounded-[3px] border border-sky-500/40 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200 whitespace-nowrap">
                              {p.groupName}
                            </span>
                          ) : (
                            <span className="text-[11px] text-ink-500">—</span>
                          )}
                        </td>
                        <td>
                          {(() => {
                            const cab = cabById.get(p.cabId);
                            if (!cab) return <span className="text-[11px] text-ink-400">Panel</span>;
                            const ti = getCabinetTypeInfo(cab.type);
                            const badge = cabinetConstructionBadge(cab, settings);
                            const isH = badge.startsWith("H−");
                            return (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                <span
                                  className={`cab-type-chip ${ti.badgeClass}`}
                                  title={getCabinetTypePrintLabel(cab.type)}
                                >
                                  {ti.label}
                                </span>
                                <span
                                  className={`inline-block rounded-[3px] border px-1 py-0.5 font-mono text-[9.5px] font-semibold leading-none ${
                                    isH
                                      ? "border-amber-500/45 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200"
                                      : "border-sky-500/40 bg-sky-50 text-sky-800 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200"
                                  }`}
                                  title={`Construction rule: ${badge}`}
                                >
                                  {badge}
                                </span>
                              </span>
                            );
                          })()}
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-2">
                            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: partColor(p) }} />
                            <span className={p.skipNest ? "line-through decoration-emerald-600/70" : undefined}>{p.name}</span>
                            {!p.skipNest && onJumpToNestedSheet && (() => {
                              const hit = savedSheetByPartId.get(id);
                              if (!hit) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() => onJumpToNestedSheet({ ...hit, partToggleId: id })}
                                  title={`Jump to Sheet #${hit.sheetIndex + 1} in Nesting and highlight this part`}
                                  className="rounded border border-sky-500/40 bg-sky-50 px-1 py-0 text-[10px] font-mono font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-400/40 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25 tabular-nums"
                                >
                                  S{hit.sheetIndex + 1}
                                </button>
                              );
                            })()}
                            {rotated && (
                              <span className="rounded border border-cyan-500/45 dark:border-cyan-400/40 px-1 text-[10px] text-cyan-700 dark:text-cyan-300" title="Manually rotated 90° — reflected in nesting, DXF, drilling and BOM">
                                ⟳ 90°
                              </span>
                            )}
                            {p.cabId.startsWith("panel:") && (
                              <span className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 px-1 text-[10px] text-sky-700 dark:text-sky-300">
                                {p.shape === "poly" ? "Poly" : "Custom"}
                                {setPanels && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditPartModal(p.cabId.slice("panel:".length))}
                                      className="text-sky-700 dark:text-sky-300 hover:text-sky-900"
                                      title={`Edit custom part ${p.name}`}
                                      aria-label={`Edit custom part ${p.name}`}
                                    >
                                      <Pencil size={10} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeCustomPanel(p.cabId.slice("panel:".length))}
                                      className="text-rose-600 dark:text-rose-300 hover:text-rose-800"
                                      title={`Remove custom part ${p.name}`}
                                      aria-label={`Remove custom part ${p.name}`}
                                    >
                                      <Trash2 size={10} />
                                    </button>
                                  </>
                                )}
                              </span>
                            )}
                            {p.sizeOverride && (
                              <button
                                className="rounded border border-orange-500/50 dark:border-orange-400/50 bg-orange-50 dark:bg-orange-400/10 px-1 text-[10px] text-orange-800 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-400/20"
                                title="Nest-only size override — cut at this edited size (doesn't match the 3D model). Click to restore the real cabinet size."
                                onClick={() => clearSizeOverride(id)}
                              >
                                OVR ↺
                              </button>
                            )}
                          </span>
                        </td>
                        <td className="!text-center">
                          <button
                            type="button"
                            className={`inline-flex items-center justify-center rounded-md border p-1 ${
                              rotated
                                ? "border-cyan-500/60 dark:border-cyan-400/60 bg-cyan-50 dark:bg-cyan-400/15 text-cyan-800 dark:text-cyan-200"
                                : "border-slate-300 dark:border-white/10 text-ink-400 hover:border-cyan-500/50 dark:hover:border-cyan-400/40 hover:text-cyan-700 dark:hover:text-cyan-300"
                            }`}
                            aria-label={rotated ? `Undo rotation of ${p.name}` : `Rotate ${p.name} 90 degrees`}
                            aria-pressed={rotated}
                            title={rotated ? "Undo the manual 90° rotation" : "Rotate this piece 90° (nesting, DXF, drilling and BOM follow)"}
                            onClick={() => toggleRotate(id)}
                          >
                            <RotateCw size={13} />
                          </button>
                        </td>
                        <td className="!text-center">
                          <input
                            type="checkbox"
                            className="chk"
                            checked={p.grain}
                            aria-label={`Lock grain direction for ${p.name}`}
                            title={t(lang, "grainHint")}
                            onChange={(e) => setGrain((g) => ({ ...g, [id]: e.target.checked }))}
                          />
                        </td>
                        <td className="!text-right font-mono">
                          {p.shape === "rect" ? (
                            <Num
                              className={`!w-[74px] !px-1 !py-0.5 !text-right font-mono text-[12px] ${
                                p.sizeOverride ? "border-orange-500/60 dark:border-orange-400/50 bg-orange-50 dark:bg-orange-400/5 text-orange-800 dark:text-orange-200" : "border-slate-300 dark:border-white/10 bg-white dark:bg-ink-900/80 focus:border-sky-500/70 dark:focus:border-sky-400/60"
                              }`}
                              value={p.w}
                              min={1}
                              aria-label={`Nest-only length in millimeters for ${p.name}`}
                              onChange={(value) => setSizeOverrideVal(id, value, p.h)}
                            />
                          ) : (
                            p.w
                          )}
                        </td>
                        <td className="!text-right font-mono">
                          {p.shape === "rect" ? (
                            <Num
                              className={`!w-[74px] !px-1 !py-0.5 !text-right font-mono text-[12px] ${
                                p.sizeOverride ? "border-orange-500/60 dark:border-orange-400/50 bg-orange-50 dark:bg-orange-400/5 text-orange-800 dark:text-orange-200" : "border-slate-300 dark:border-white/10 bg-white dark:bg-ink-900/80 focus:border-sky-500/70 dark:focus:border-sky-400/60"
                              }`}
                              value={p.h}
                              min={1}
                              aria-label={`Nest-only width in millimeters for ${p.name}`}
                              onChange={(value) => setSizeOverrideVal(id, p.w, value)}
                            />
                          ) : (
                            p.h
                          )}
                        </td>
                        <td className="!text-right font-mono text-sky-700 dark:text-sky-300">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            className="w-[64px] rounded-md border border-slate-300 dark:border-white/10 bg-white dark:bg-ink-900/80 px-1 py-0.5 text-right font-mono text-[12px] text-sky-800 dark:text-sky-200 focus:border-sky-500/70 dark:focus:border-sky-400/60 focus:outline-none"
                            value={cutListDrafts[`${id}:qty`] ?? String(p.qty)}
                            aria-label={`Quantity for ${p.name}`}
                            title="Editable cut quantity; updates totals and nesting"
                            onChange={(e) => setCutListDrafts((drafts) => ({ ...drafts, [`${id}:qty`]: e.target.value }))}
                            onBlur={(e) => finishCutListEdit(id, "qty", e.target.value)}
                          />
                        </td>
                        <td className="font-mono text-[11px] text-ink-300">
                          {bandStr(p.band)}
                          {p.edgeThicknessMm && bandLengthMm(p) > 0 ? ` (${p.edgeThicknessMm}mm)` : ""}
                        </td>
                        <td className="!text-right font-mono">{bandLengthMm(p) > 0 ? ((bandLengthMm(p) * p.qty) / 1000).toFixed(2) : "—"}</td>
                        <td className="!text-right font-mono">{p.holes.length * p.qty || "—"}</td>
                        <td className="text-[11px] text-ink-400">{p.shape === "poly" ? `${t(lang, "polygon")} (${p.outline.length})` : t(lang, "rect")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
              )}
          </div>
        );
      })}
      {byMat.length === 0 && (
        <div className="rounded-[5px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] p-6 text-center text-[13px] text-ink-400 space-y-2">
          {filterCutStatus === "cut" && cutTotalPieces === 0 ? (
            <p>No cut parts yet. Click <span className="font-semibold text-ink-200">Mark Cut</span> on any part in <span className="font-semibold text-sky-700 dark:text-sky-300">To Cut</span> to move it here and remove it from nesting.</p>
          ) : filterCutStatus === "remaining" && toCutTotalPieces === 0 && totalPiecesAll > 0 ? (
            <>
              <p className="text-emerald-700 dark:text-emerald-300 font-medium">All parts are marked cut and removed from active nesting.</p>
              <Btn size="sm" variant="ok" onClick={() => setFilterCutStatus("cut")}>
                View Cut Parts ({cutTotalPieces} pcs)
              </Btn>
            </>
          ) : (
            <p>No cut-list parts match the active filter{searchQuery ? ` “${searchQuery}”` : ""}.</p>
          )}
        </div>
      )}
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
        groups={cutListNestGroups}
        settings={settings}
        setSettings={setSettings}
        project={project}
        cabinets={cabinets}
        defaultIncludeOffcuts={false}
        onOpenTemplateDesigner={setSettings ? () => setLabelDesignerOpen(true) : undefined}
      />
      {renderAddPartModal()}
    </div>
  );
}
