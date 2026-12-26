import { useMemo, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FolderKanban,
  FolderPlus,
  GripVertical,
  Hash,
  Layers,
  LayoutGrid,
  LayoutList,
  ListTree,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  PencilRuler,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  Trash2,
  X,
} from "lucide-react";
import type { Cabinet, CabinetType, ColumnSpec, PanelItem, ProjectInfo, Settings } from "../types";
import { getCabinetGroups } from "../lib/cabinetGroups";
import { TYPE_META } from "../lib/defaults";
import { appliedBackThickness, appliedFrontThickness, boxHeight, kickH, stackOn, stackedHeights, totalCabinetDepth, validateCabinet } from "../lib/model";
import {
  BULK_CONVERT_OPTIONS,
  WORKSHOP_GROUPS,
  WORKSHOP_TIPS,
  type WorkshopTypeGroup,
  countByWorkshopGroup,
  getCabinetTypeGroup,
  getCabinetTypeInfo,
  getCabinetTypeTip,
  summarizeCabinetTypes,
} from "../lib/workshopTypes";
import { InfoTip } from "./InfoTip";
import {
  CATALOG_CATEGORIES,
  CATALOG_DRAG_MIME,
  CATALOG_PRESETS,
  type CatalogCategory,
  type CatalogDragPayload,
  type CatalogPreset,
  getCatalogCategoryLabel,
  getPresetDisplayName,
  getPresetDisplaySubtitle,
  matchesCatalogSearch,
} from "../lib/catalog";
import { useI18n } from "../lib/i18n";
import { CatalogThumb } from "./CatalogThumb";
import { useContextMenu, type ContextMenuItem } from "./ContextMenu";

export interface ZoneSelection {
  cabinetId: string;
  boxIdx?: number;
  rowId?: string;
  colId?: string;
  panelKey?: string | null;
}

interface TreePanelEntry {
  panelKey: string;
  label: string;
  zone?: { rowId?: string; colId?: string; boxIdx?: number };
}

function collectCabinetPanelKeys(cab: Cabinet): TreePanelEntry[] {
  const out: TreePanelEntry[] = [
    { panelKey: "side-L", label: "Left Side" },
    { panelKey: "side-R", label: "Right Side" },
    { panelKey: "top", label: "Top Panel" },
    { panelKey: "bottom", label: "Bottom Panel" },
  ];
  if (cab.hasBack !== false) out.push({ panelKey: "back", label: "Back Panel" });
  cab.rows.forEach((row, ri) => {
    if (ri > 0) {
      out.push({ panelKey: `row:${row.id}`, label: `Division Shelf R${ri}/${ri + 1}`, zone: { rowId: row.id, boxIdx: row.box ?? 0 } });
    }
    row.columns.forEach((col, ci) => {
      if (ci > 0) {
        out.push({ panelKey: `upright:${row.id}:${col.id}`, label: `Upright R${ri + 1} C${ci}/${ci + 1}`, zone: { rowId: row.id, colId: col.id } });
      }
      for (let si = 0; si < col.shelves; si++) {
        out.push({ panelKey: `shelf:${col.id}:${si}`, label: `Shelf R${ri + 1}·C${ci + 1} #${si + 1}`, zone: { rowId: row.id, colId: col.id } });
      }
      if (col.door && !col.fixed) {
        const count = col.door.type === "double" || col.door.type === "sliding" ? 2 : 1;
        for (let dj = 0; dj < count; dj++) {
          out.push({ panelKey: `door:${col.id}:${dj}`, label: `Door R${ri + 1}·C${ci + 1}${count > 1 ? ` #${dj + 1}` : ""}`, zone: { rowId: row.id, colId: col.id } });
        }
      }
    });
  });
  return out;
}

function summarizeColumn(col: ColumnSpec): string {
  if (col.rows && col.rows.length > 0) return `${col.rows.length} sub-rows`;
  if (col.fixed) return "Fixed panel";
  if (col.drawers.length > 0) return `${col.drawers.length} drawer${col.drawers.length === 1 ? "" : "s"}`;
  if (col.door) return `${col.door.material === "glass" ? "Glass" : "MDF"} ${col.door.type}`;
  if (col.rail && col.rail !== "off") return `Rail (${col.rail})`;
  if (col.shelves > 0) return `${col.shelves} shelf${col.shelves === 1 ? "" : "ves"}`;
  return "Open";
}

export function ProjectExplorer({
  project,
  cabinets,
  panels,
  settings,
  healthByCab: externalHealth,
  selectedId,
  selectedZone,
  collapsed,
  onToggleCollapse,
  onSelectCabinet,
  onSelectZone,
  onDuplicateCabinet,
  onDeleteCabinet,
  checkedIds: externalCheckedIds,
  onToggleCheck,
  onSetCheckedIds,
  onBulkDuplicate,
  onBulkDelete,
  onBulkChangeType,
  onOpenCutListChecked,
  onOpenProjectManager,
  onOpenSettings,
  onOpenRoom,
  onAddFromCatalog,
  onOpenWizard,
  onOpenCustomBuilder,
  onOpenCornerBuilder,
  onAddCustomPart,
  onEditCustomPart,
  onDeleteCustomPart,
  onCreateGroup,
  onRenameGroup,
  onRenumberGroup,
  onMarkGroupCut,
  onToggleGroupCollapse,
  onToggleGroupVisible,
  onDeleteGroup,
  onAssignCabinetGroup,
  onBulkAssignGroup,
  activeGroupId = null,
  onSetActiveGroup,
}: {
  project: ProjectInfo;
  cabinets: Cabinet[];
  panels: PanelItem[];
  settings: Settings;
  healthByCab?: Map<string, { err: number; warn: number }>;
  selectedId: string | null;
  selectedZone: ZoneSelection | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectCabinet: (id: string) => void;
  onSelectZone: (zone: ZoneSelection) => void;
  onDuplicateCabinet: (id: string) => void;
  onDeleteCabinet: (id: string) => void;
  checkedIds?: Set<string>;
  onToggleCheck?: (id: string) => void;
  onSetCheckedIds?: (ids: Set<string>) => void;
  onBulkDuplicate?: (ids: string[]) => void;
  onBulkDelete?: (ids: string[]) => void;
  onBulkChangeType?: (ids: string[], nextType: CabinetType) => void;
  onOpenCutListChecked?: () => void;
  onOpenProjectManager: () => void;
  onOpenSettings: () => void;
  onOpenRoom?: () => void;
  onAddFromCatalog: (payload: CatalogDragPayload) => void;
  onOpenWizard: () => void;
  onOpenCustomBuilder?: () => void;
  onOpenCornerBuilder?: () => void;
  onAddCustomPart?: () => void;
  onEditCustomPart?: (panel: PanelItem) => void;
  onDeleteCustomPart?: (panelId: string) => void;
  onCreateGroup?: () => void;
  onRenameGroup?: (groupId: string, name: string) => void;
  onRenumberGroup?: (groupId: string) => void;
  onMarkGroupCut?: (groupId: string) => void;
  onToggleGroupCollapse?: (groupId: string) => void;
  onToggleGroupVisible?: (groupId: string) => void;
  onDeleteGroup?: (groupId: string) => void;
  onAssignCabinetGroup?: (cabId: string, groupId: string | null) => void;
  onBulkAssignGroup?: (ids: string[], groupId: string | null) => void;
  activeGroupId?: string | null;
  onSetActiveGroup?: (groupId: string | null) => void;
}) {
  const { lang, t } = useI18n();
  const { openContextMenu } = useContextMenu();
  const [mode, setMode] = useState<"tree" | "catalog">("tree");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [panelsExpanded, setPanelsExpanded] = useState<Record<string, boolean>>({});
  const [category, setCategory] = useState<CatalogCategory | "all">("all");
  const [typeFilter, setTypeFilter] = useState<WorkshopTypeGroup | "all">("all");
  const [groupByType, setGroupByType] = useState<boolean>(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [ungroupedCollapsed, setUngroupedCollapsed] = useState<boolean>(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState<string>("");
  const [dropTargetGroupId, setDropTargetGroupId] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const CAB_DRAG_MIME = "application/x-cnc-cabinet-id";
  const commitGroupRename = () => {
    if (!editingGroupId) return;
    const trimmed = editingGroupName.trim();
    if (trimmed && onRenameGroup) onRenameGroup(editingGroupId, trimmed);
    setEditingGroupId(null);
    setEditingGroupName("");
  };
  const [localChecked, setLocalChecked] = useState<Set<string>>(() => new Set());
  const checkedIds = externalCheckedIds ?? localChecked;
  const toggleCheck = (id: string) => {
    if (onToggleCheck) return onToggleCheck(id);
    setLocalChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const setChecked = (next: Set<string>) => {
    setConfirmBulkDelete(false);
    if (onSetCheckedIds) return onSetCheckedIds(next);
    setLocalChecked(next);
  };

  // Inline Quick-Size Bar overrides (null/blank = use each preset's natural dimension)
  const [quickW, setQuickW] = useState<number | null>(null);
  const [quickH, setQuickH] = useState<number | null>(null);
  const [quickD, setQuickD] = useState<number | null>(null);
  const [quickKitchen, setQuickKitchen] = useState<boolean | null>(null);
  const [quickKick, setQuickKick] = useState<boolean | null>(null);
  const [snapFlush, setSnapFlush] = useState<boolean>(true);

  const computedHealth = useMemo(() => {
    if (externalHealth) return externalHealth;
    const map = new Map<string, { err: number; warn: number }>();
    cabinets.forEach((c) => {
      const issues = validateCabinet(c, settings);
      map.set(c.id, {
        err: issues.filter((i) => i.level === "err").length,
        warn: issues.filter((i) => i.level === "warn").length,
      });
    });
    return map;
  }, [cabinets, settings, externalHealth]);

  const groupCounts = useMemo(() => countByWorkshopGroup(cabinets), [cabinets]);

  const filteredCabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cabinets.filter((c) => {
      if (typeFilter !== "all" && getCabinetTypeGroup(c.type) !== typeFilter) return false;
      if (!q) return true;
      const wsInfo = getCabinetTypeInfo(c.type);
      return `${c.name} ${wsInfo.label} ${TYPE_META[c.type].label} ${c.width}x${c.height}x${c.depth}`.toLowerCase().includes(q);
    });
  }, [cabinets, search, typeFilter]);

  const checkedCabs = useMemo(
    () => cabinets.filter((c) => checkedIds.has(c.id)),
    [cabinets, checkedIds],
  );
  const checkedSummary = useMemo(() => summarizeCabinetTypes(checkedCabs), [checkedCabs]);
  const allVisibleChecked = filteredCabs.length > 0 && filteredCabs.every((c) => checkedIds.has(c.id));

  const groupedCabs = useMemo(() => {
    if (!groupByType) return null;
    const map = new Map<WorkshopTypeGroup, Cabinet[]>();
    for (const cab of filteredCabs) {
      const g = getCabinetTypeGroup(cab.type);
      const list = map.get(g) ?? [];
      list.push(cab);
      map.set(g, list);
    }
    return WORKSHOP_GROUPS.filter((g) => (map.get(g.id)?.length ?? 0) > 0).map((g) => ({
      ...g,
      items: map.get(g.id) ?? [],
    }));
  }, [filteredCabs, groupByType]);

  const filteredPresets = useMemo(() => {
    return CATALOG_PRESETS.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      return matchesCatalogSearch(p, search);
    });
  }, [category, search]);

  const payloadForPreset = (preset: CatalogPreset): CatalogDragPayload => ({
    presetId: preset.id,
    width: quickW ?? undefined,
    height: quickH ?? undefined,
    depth: quickD ?? undefined,
    isKitchen: quickKitchen ?? undefined,
    hasToeKick: quickKick ?? undefined,
    snapFlush,
  });

  const hasQuickOverride =
    quickW !== null || quickH !== null || quickD !== null || quickKitchen !== null || quickKick !== null;

  const resetQuickBar = () => {
    setQuickW(null);
    setQuickH(null);
    setQuickD(null);
    setQuickKitchen(null);
    setQuickKick(null);
  };

  if (collapsed) {
    return (
      <aside className="hidden lg:flex w-10 shrink-0 flex-col items-center border-r border-slate-200 dark:border-white/[0.08] bg-ink-900 dark:bg-[#0b121e] py-2 gap-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Structure Explorer"
          className="cad-toolbtn !p-1.5"
        >
          <PanelLeftOpen size={15} />
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleCollapse();
            setMode("catalog");
          }}
          title="Open Kitchen & Wardrobe Catalog"
          className="cad-toolbtn !p-1.5 text-sky-700 dark:text-sky-300"
        >
          <LayoutGrid size={15} />
        </button>
        <button
          type="button"
          onClick={onOpenWizard}
          title="Guided Kitchen Builder"
          className="cad-toolbtn !p-1.5 text-sky-700 dark:text-cyan-300"
        >
          <Sparkles size={15} />
        </button>
        {onOpenCustomBuilder && (
          <button
            type="button"
            onClick={onOpenCustomBuilder}
            title="Custom Cabinet Builder"
            className="cad-toolbtn !p-1.5 text-amber-700 dark:text-amber-300"
          >
            <SlidersHorizontal size={15} />
          </button>
        )}
        {onOpenCornerBuilder && (
          <button
            type="button"
            onClick={onOpenCornerBuilder}
            title="Corner Cabinet Studio (4/5-Side Calc & Chamfer)"
            className="cad-toolbtn !p-1.5 text-teal-700 dark:text-teal-300"
          >
            <PencilRuler size={15} />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Workshop & Machine Settings"
          className="mt-auto cad-toolbtn !p-1.5"
        >
          <Settings2 size={15} />
        </button>
      </aside>
    );
  }

  return (
    <aside className="explorer-aside flex h-auto lg:h-full lg:min-h-0 lg:overflow-hidden shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08] bg-ink-900 dark:bg-[#0b121e]">
      {/* Dock Header */}
      <div className="cad-pane-header">
        <div className="flex min-w-0 items-center gap-1.5">
          <ListTree size={12} className="text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="truncate font-semibold text-ink-200">
            {project.name || "Structure Explorer"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenCustomBuilder && (
            <button
              type="button"
              onClick={onOpenCustomBuilder}
              title="Design a custom cabinet from scratch"
              className="cad-toolbtn !px-1.5 !py-0.5 text-[10.5px] font-semibold whitespace-nowrap shrink-0 text-amber-700 dark:text-amber-300"
            >
              <SlidersHorizontal size={11} />
              <span>Custom</span>
            </button>
          )}
          {onOpenCornerBuilder && (
            <button
              type="button"
              onClick={onOpenCornerBuilder}
              title="Open Corner Cabinet Studio (4/5-Side Calc, Chamfer & Free-Draw)"
              className="cad-toolbtn !px-1.5 !py-0.5 text-[10.5px] font-semibold whitespace-nowrap shrink-0 text-teal-700 dark:text-teal-300"
            >
              <PencilRuler size={11} />
              <span>Corner</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWizard}
            title="Launch 3-step Guided Kitchen & Wardrobe Builder"
            className="inline-flex items-center gap-1 rounded-[4px] bg-sky-600 dark:bg-sky-400 px-2 py-0.5 text-[10.5px] font-semibold text-white dark:text-slate-950 transition-colors hover:brightness-105"
          >
            <Sparkles size={11} />
            <span>Wizard</span>
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            className="hidden lg:inline-flex cad-toolbtn !p-1"
          >
            <PanelLeftClose size={13} />
          </button>
        </div>
      </div>

      {/* Mode Switcher: Project Tree | Catalog */}
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#09111e]">
        <button
          type="button"
          onClick={() => setMode("tree")}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium border-b-2 transition-colors ${
            mode === "tree"
              ? "border-sky-600 dark:border-sky-400 bg-white dark:bg-[#0b121e] text-sky-800 dark:text-sky-200 font-semibold"
              : "border-transparent text-ink-400 hover:text-ink-100"
          }`}
        >
          <ListTree size={12} />
          <span>Structure ({cabinets.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("catalog")}
          className={`flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium border-b-2 transition-colors ${
            mode === "catalog"
              ? "border-sky-600 dark:border-sky-400 bg-white dark:bg-[#0b121e] text-sky-800 dark:text-sky-200 font-semibold"
              : "border-transparent text-ink-400 hover:text-ink-100"
          }`}
        >
          <LayoutGrid size={12} />
          <span>Catalog ({CATALOG_PRESETS.length})</span>
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-slate-200 dark:border-white/[0.08] px-2.5 py-1.5">
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={mode === "tree" ? "Filter cabinets & zones..." : t("action.search")}
            className="inp !py-1 !ps-7 !text-[11.5px] !rounded-[4px]"
          />
        </div>
      </div>

      {mode === "tree" ? (
        <div className="flex flex-1 flex-col min-h-0">
          {/* Live Type Summary & Filter Bar */}
          {cabinets.length > 0 && (
            <div className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#0d1522] px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-ink-300">
                  <span>Filter by type</span>
                  <InfoTip text={WORKSHOP_TIPS.checkSelect} />
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setGroupByType((v) => !v)}
                    title={WORKSHOP_TIPS.groupByType}
                    className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                      groupByType
                        ? "border-sky-500/60 bg-sky-50 text-sky-900 dark:border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    <Layers size={11} />
                    <span>Group</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (allVisibleChecked) {
                        const next = new Set(checkedIds);
                        filteredCabs.forEach((c) => next.delete(c.id));
                        setChecked(next);
                      } else {
                        const next = new Set(checkedIds);
                        filteredCabs.forEach((c) => next.add(c.id));
                        setChecked(next);
                      }
                    }}
                    title={allVisibleChecked ? "Uncheck visible cabinets" : "Check all visible cabinets"}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] px-1.5 py-0.5 text-[11px] font-medium text-ink-300 hover:text-ink-100"
                  >
                    {allVisibleChecked ? <CheckSquare size={11} className="text-sky-600 dark:text-sky-300" /> : <Square size={11} />}
                    <span>All</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTypeFilter("all")}
                  className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                    typeFilter === "all"
                      ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                      : "border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-ink-300 hover:text-ink-100"
                  }`}
                >
                  All · {cabinets.length}
                </button>
                {WORKSHOP_GROUPS.filter((g) => groupCounts[g.id] > 0).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    title={g.tip}
                    onClick={() => setTypeFilter(typeFilter === g.id ? "all" : g.id)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors ${
                      typeFilter === g.id
                        ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 font-semibold"
                        : "border-slate-300/80 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-ink-300 hover:text-ink-100"
                    }`}
                  >
                    {g.shortLabel} · {groupCounts[g.id]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bulk Action Bar when one or more cabinets are checked */}
          {checkedCabs.length > 0 && (
            <div className="border-b border-sky-300/80 dark:border-sky-400/35 bg-sky-50 dark:bg-sky-400/12 px-2.5 py-2 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-sky-950 dark:text-sky-100 tabular-nums">
                    {checkedCabs.length} checked
                  </div>
                  <div className="text-[11px] text-sky-900/85 dark:text-sky-200/90 leading-snug">
                    {checkedSummary}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChecked(new Set())}
                  className="rounded p-1 text-sky-800 hover:bg-sky-200/60 dark:text-sky-200 dark:hover:bg-white/10"
                  title="Clear checked selection"
                >
                  <X size={13} />
                </button>
              </div>

              {confirmBulkDelete ? (
                <div className="flex items-center justify-between gap-2 rounded border border-red-300 bg-red-50 px-2 py-1.5 text-[11.5px] text-red-900 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-100">
                  <span>Delete {checkedCabs.length} unit{checkedCabs.length === 1 ? "" : "s"}?</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(false)}
                      className="rounded px-2 py-0.5 text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ids = checkedCabs.map((c) => c.id);
                        if (onBulkDelete) onBulkDelete(ids);
                        else ids.forEach((id) => onDeleteCabinet(id));
                        setChecked(new Set());
                      }}
                      className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = checkedCabs.map((c) => c.id);
                      if (onBulkDuplicate) onBulkDuplicate(ids);
                      else ids.forEach((id) => onDuplicateCabinet(id));
                    }}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#1e1b18] px-2 py-1 text-[11px] font-medium text-ink-100 hover:bg-slate-50"
                  >
                    <Copy size={11} />
                    <span>Duplicate</span>
                  </button>
                  {onBulkChangeType && (
                    <select
                      aria-label="Change type for checked cabinets"
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value as CabinetType | "";
                        if (!val) return;
                        onBulkChangeType(checkedCabs.map((c) => c.id), val);
                        e.target.value = "";
                      }}
                      className="rounded-[4px] border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#1e1b18] px-1.5 py-1 text-[11px] font-medium text-ink-100 outline-none"
                    >
                      <option value="">Change type...</option>
                      {BULK_CONVERT_OPTIONS.map((opt) => (
                        <option key={opt.type} value={opt.type}>
                          Set as {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {onBulkAssignGroup && projectGroups.length > 0 && (
                    <select
                      aria-label="Assign group for checked cabinets"
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        onBulkAssignGroup(checkedCabs.map((c) => c.id), val === "__ungrouped__" ? null : val);
                        e.target.value = "";
                      }}
                      className="rounded-[4px] border border-sky-400/50 dark:border-sky-400/35 bg-white dark:bg-[#1e1b18] px-1.5 py-1 text-[11px] font-medium text-ink-100 outline-none"
                    >
                      <option value="">Move to group...</option>
                      {projectGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                      <option value="__ungrouped__">Ungrouped</option>
                    </select>
                  )}
                  {onOpenCutListChecked && (
                    <button
                      type="button"
                      onClick={onOpenCutListChecked}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/50 bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 px-2 py-1 text-[11px] font-semibold hover:brightness-105"
                      title="Open Cut List filtered to these checked cabinets"
                    >
                      <LayoutList size={11} />
                      <span>Cut List</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(true)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-red-300/90 dark:border-red-400/35 bg-white dark:bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-50"
                  >
                    <Trash2 size={11} />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-200/70 dark:divide-white/[0.05] max-h-[300px] lg:max-h-none">
          <div className="flex items-center justify-between gap-1 px-3 py-1.5 bg-slate-50/70 dark:bg-[#09111e]/60 text-[11.5px] font-semibold text-ink-300">
            <span>Cabinets ({filteredCabs.length}{filteredCabs.length !== cabinets.length ? ` of ${cabinets.length}` : ""})</span>
            <div className="flex items-center gap-2">
              {onCreateGroup && (
                <button
                  type="button"
                  onClick={() => onCreateGroup()}
                  title="Create a collapsible wardrobe/room group (Group 1, Group 2, ...)"
                  className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <FolderPlus size={11} />
                  <span>+ Group</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode("catalog")}
                className="text-[11px] font-semibold text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
              >
                + Catalog
              </button>
            </div>
          </div>

          {filteredCabs.length === 0 && (
            <div className="p-5 text-center space-y-2.5">
              <p className="text-[12.5px] text-ink-400">
                {cabinets.length === 0 ? "No cabinets yet — add your first Top, Bottom, Sink, or Tall unit." : "No matching cabinets for this filter."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {typeFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter("all");
                      setSearch("");
                    }}
                    className="cad-toolbtn border-slate-300 dark:border-white/[0.15]"
                  >
                    Show all types
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMode("catalog")}
                  className="cad-toolbtn text-sky-700 dark:text-sky-300 border-slate-200 dark:border-white/[0.1]"
                >
                  <LayoutGrid size={12} /> Catalog
                </button>
                {onOpenCustomBuilder && (
                  <button
                    type="button"
                    onClick={onOpenCustomBuilder}
                    className="cad-toolbtn whitespace-nowrap shrink-0 text-amber-700 dark:text-amber-300 border-slate-200 dark:border-white/[0.1]"
                  >
                    <SlidersHorizontal size={12} /> Custom
                  </button>
                )}
                {onOpenCornerBuilder && (
                  <button
                    type="button"
                    onClick={onOpenCornerBuilder}
                    title="Open Corner Cabinet Studio (4/5-Side Calc, Chamfer & Free-Draw)"
                    className="cad-toolbtn whitespace-nowrap shrink-0 text-teal-700 dark:text-teal-300 border-slate-200 dark:border-white/[0.1]"
                  >
                    <PencilRuler size={12} /> Corner
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenWizard}
                  className="inline-flex items-center gap-1 rounded-[4px] bg-sky-600 dark:bg-sky-400 px-2.5 py-1 text-[11.5px] font-semibold text-white dark:text-slate-950"
                >
                  <Sparkles size={12} /> Wizard
                </button>
              </div>
            </div>
          )}

          {(() => {
            const renderCabRow = (cab: Cabinet) => {
              const isSelected = cab.id === selectedId;
              const isChecked = checkedIds.has(cab.id);
              const isOpen = expanded[cab.id] ?? isSelected;
              const health = computedHealth.get(cab.id);
              const stacked = stackOn(cab);
              const boxHeights = stacked ? stackedHeights(cab) : [];
              const typeInfo = getCabinetTypeInfo(cab.type);

              return (
                <div
                  key={cab.id}
                  draggable={Boolean(onAssignCabinetGroup && projectGroups.length > 0)}
                  onDragStart={(e) => {
                    if (!onAssignCabinetGroup || projectGroups.length === 0) return;
                    e.dataTransfer.setData(CAB_DRAG_MIME, cab.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onContextMenu={(e) => {
                    if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectCabinet(cab.id);
                    const items: ContextMenuItem[] = [
                      {
                        id: `exp-select-${cab.id}`,
                        label: "Open / Edit Cabinet",
                        icon: <Pencil size={13} />,
                        onSelect: () => onSelectCabinet(cab.id),
                      },
                      {
                        id: `exp-dup-${cab.id}`,
                        label: "Duplicate Cabinet",
                        icon: <Copy size={13} />,
                        onSelect: () => onDuplicateCabinet(cab.id),
                      },
                      {
                        id: `exp-check-${cab.id}`,
                        label: isChecked ? "Uncheck for Batch" : "Check for Batch",
                        icon: isChecked ? <Square size={13} /> : <CheckSquare size={13} />,
                        checked: isChecked,
                        onSelect: () => toggleCheck(cab.id),
                      },
                      {
                        id: `exp-expand-${cab.id}`,
                        label: isOpen ? "Collapse Zones" : "Expand Zones",
                        icon: <ListTree size={13} />,
                        onSelect: () => setExpanded((prev) => ({ ...prev, [cab.id]: !isOpen })),
                      },
                    ];
                    if (onAssignCabinetGroup && projectGroups.length > 0) {
                      items.push({ kind: "separator", id: `exp-sep-grp-${cab.id}` });
                      items.push({ kind: "label", id: `exp-lbl-grp-${cab.id}`, label: "Move to Group" });
                      projectGroups.forEach((grp) => {
                        const inGroup = cab.groupId === grp.id;
                        items.push({
                          id: `exp-grp-${cab.id}-${grp.id}`,
                          label: grp.name,
                          icon: <FolderKanban size={13} />,
                          checked: inGroup,
                          onSelect: () => onAssignCabinetGroup(cab.id, grp.id),
                        });
                      });
                      if (cab.groupId) {
                        items.push({
                          id: `exp-grp-none-${cab.id}`,
                          label: "Remove from Group",
                          icon: <X size={13} />,
                          onSelect: () => onAssignCabinetGroup(cab.id, null),
                        });
                      }
                    }
                    items.push(
                      { kind: "separator", id: `exp-sep-del-${cab.id}` },
                      {
                        id: `exp-del-${cab.id}`,
                        label: "Delete Cabinet",
                        icon: <Trash2 size={13} />,
                        danger: true,
                        confirmLabel: "Delete cabinet?",
                        onSelect: () => onDeleteCabinet(cab.id),
                      },
                    );
                    openContextMenu({
                      x: e.clientX,
                      y: e.clientY,
                      header: {
                        title: cab.name,
                        subtitle: `${cab.width}×${Math.round(boxHeight(cab, settings) * 10) / 10}×${cab.depth} mm`,
                        badge: typeInfo.label,
                        badgeTone: "info",
                      },
                      items,
                    });
                  }}
                  className={
                    isSelected
                      ? "bg-sky-500/12 dark:bg-sky-400/[0.1]"
                      : isChecked
                        ? "bg-sky-50/70 dark:bg-sky-400/[0.05]"
                        : "hover:bg-slate-50 dark:hover:bg-white/[0.025]"
                  }
                >
                  <div className="group flex items-start gap-2 px-2.5 py-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCheck(cab.id)}
                      aria-label={`Check ${cab.name} (${typeInfo.label})`}
                      title={`Check ${cab.name} — ${typeInfo.label}`}
                      className="chk mt-1 shrink-0"
                    />

                    <button
                      type="button"
                      aria-label={isOpen ? `Collapse ${cab.name}` : `Expand ${cab.name}`}
                      onClick={() => setExpanded((prev) => ({ ...prev, [cab.id]: !isOpen }))}
                      className="mt-0.5 rounded-[4px] p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-ink-100 shrink-0"
                    >
                      {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectCabinet(cab.id)}
                      className="flex min-w-0 flex-1 flex-col gap-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`truncate text-[13px] ${isSelected ? "text-sky-950 dark:text-sky-100 font-semibold" : "font-medium text-ink-100"}`}>
                          {cab.name}
                        </span>
                        <span
                          title={getCabinetTypeTip(cab.type)}
                          className={`cab-type-chip ${typeInfo.badgeClass}`}
                        >
                          {typeInfo.label}
                        </span>
                        {cab.qty > 1 && (
                          <span className="font-mono text-[11px] tabular-nums text-sky-700 dark:text-sky-300 font-semibold">×{cab.qty}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11.5px] tabular-nums text-ink-400">
                        <span>{cab.width}×{Math.round(boxHeight(cab, settings) * 10) / 10}×{cab.depth} mm</span>
                        {kickH(cab, settings) > 0 && (
                          <span className="text-amber-700 dark:text-amber-300">+ kick {Math.round(kickH(cab, settings) * 10) / 10}</span>
                        )}
                        {(appliedBackThickness(cab, settings) > 0 || appliedFrontThickness(cab, settings) > 0) && (
                          <span
                            className="text-ink-500"
                            title={`Total exterior depth: ${Math.round(totalCabinetDepth(cab, settings) * 10) / 10} mm`}
                          >
                            {appliedBackThickness(cab, settings) > 0 ? `+${Math.round(appliedBackThickness(cab, settings) * 10) / 10}B` : ""}
                            {appliedFrontThickness(cab, settings) > 0 ? `+${Math.round(appliedFrontThickness(cab, settings) * 10) / 10}F` : ""}
                            {`=${Math.round(totalCabinetDepth(cab, settings) * 10) / 10}`}
                          </span>
                        )}
                        {health && health.err > 0 && (
                          <span className="font-sans font-semibold text-red-700 dark:text-red-300">· {health.err} issue{health.err === 1 ? "" : "s"}</span>
                        )}
                        {health && health.err === 0 && health.warn > 0 && (
                          <span className="font-sans font-semibold text-orange-700 dark:text-orange-300">· {health.warn} tip{health.warn === 1 ? "" : "s"}</span>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-75 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      {isSelected && (() => {
                        const siblings = cabinets.filter((c) => (c.groupId ?? null) === (cab.groupId ?? null));
                        if (siblings.length <= 1) return null;
                        const sIdx = siblings.findIndex((c) => c.id === cab.id);
                        const prevCab = sIdx > 0 ? siblings[sIdx - 1] : null;
                        const nextCab = sIdx >= 0 && sIdx < siblings.length - 1 ? siblings[sIdx + 1] : null;
                        return (
                          <>
                            <button
                              type="button"
                              disabled={!prevCab}
                              title={prevCab ? `Previous in group: ${prevCab.name}` : "First cabinet in group"}
                              aria-label="Previous cabinet in group"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (prevCab) onSelectCabinet(prevCab.id);
                              }}
                              className="rounded-[4px] p-1 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 disabled:opacity-30"
                            >
                              <ChevronUp size={12.5} />
                            </button>
                            <button
                              type="button"
                              disabled={!nextCab}
                              title={nextCab ? `Next in group: ${nextCab.name}` : "Last cabinet in group"}
                              aria-label="Next cabinet in group"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (nextCab) onSelectCabinet(nextCab.id);
                              }}
                              className="rounded-[4px] p-1 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 disabled:opacity-30"
                            >
                              <ChevronDown size={12.5} />
                            </button>
                          </>
                        );
                      })()}
                      <button
                        type="button"
                        title={`Duplicate ${cab.name} (${typeInfo.label})`}
                        onClick={() => onDuplicateCabinet(cab.id)}
                        className="rounded-[4px] p-1.5 text-ink-400 hover:bg-slate-200/80 dark:hover:bg-white/[0.08] hover:text-ink-100"
                      >
                        <Copy size={12.5} />
                      </button>
                      <button
                        type="button"
                        title={`Delete ${cab.name} (${typeInfo.label})`}
                        onClick={() => onDeleteCabinet(cab.id)}
                        className="rounded-[4px] p-1.5 text-ink-400 hover:bg-red-500/15 hover:text-red-700 dark:hover:text-red-300"
                      >
                        <Trash2 size={12.5} />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-slate-300/70 dark:border-white/[0.05] bg-ink-850/75 dark:bg-[#09111e]/50 px-2.5 py-2 pl-9 space-y-1">
                      <div className="px-1.5 pb-1 text-[11px] text-ink-400">
                        Type: <span className="font-semibold text-ink-200">{typeInfo.label}</span> · {typeInfo.tip}
                      </div>
                      {onAssignCabinetGroup && projectGroups.length > 0 && (
                        <div className="flex items-center justify-between gap-2 px-1.5 pb-1">
                          <label className="text-[10.5px] font-medium text-ink-400" htmlFor={`cab-grp-${cab.id}`}>
                            Group
                          </label>
                          <select
                            id={`cab-grp-${cab.id}`}
                            value={cab.groupId ?? "__ungrouped__"}
                            onChange={(e) => onAssignCabinetGroup(cab.id, e.target.value === "__ungrouped__" ? null : e.target.value)}
                            className="rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0b121e] px-1.5 py-0.5 text-[11px] font-medium text-ink-100 outline-none max-w-[160px]"
                          >
                            <option value="__ungrouped__">Ungrouped</option>
                            {projectGroups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {stacked && (
                        <div className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-ink-400">
                          {boxHeights.length} boxes ({boxHeights.join(" + ")})
                        </div>
                      )}
                      {cab.rows.map((row, ri) => (
                        <div key={row.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => onSelectZone({ cabinetId: cab.id, boxIdx: row.box ?? 0, rowId: row.id, panelKey: null })}
                            className={`flex w-full items-center justify-between rounded-[4px] px-2 py-1 text-left text-[12px] transition-colors ${
                              selectedZone?.cabinetId === cab.id && selectedZone?.rowId === row.id && !selectedZone?.colId && !selectedZone?.panelKey
                                ? "bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold"
                                : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-ink-100"
                            }`}
                          >
                            <span className="font-mono tabular-nums">
                              {stacked ? `B${(row.box ?? 0) + 1}·` : ""}Row {ri + 1}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-ink-400">{Math.round(row.h)} mm</span>
                          </button>
                          {row.columns.map((col, ci) => {
                            const activeCol =
                              selectedZone?.cabinetId === cab.id &&
                              selectedZone?.rowId === row.id &&
                              selectedZone?.colId === col.id &&
                              !selectedZone?.panelKey;
                            return (
                              <button
                                key={col.id}
                                type="button"
                                onClick={() =>
                                  onSelectZone({ cabinetId: cab.id, boxIdx: row.box ?? 0, rowId: row.id, colId: col.id, panelKey: null })
                                }
                                className={`flex w-full items-center justify-between rounded-[4px] pl-4 pr-2 py-1 text-left text-[11.5px] transition-colors ${
                                  activeCol
                                    ? "bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold"
                                    : "text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-ink-200"
                                }`}
                              >
                                <span className="truncate">
                                  C{ci + 1} · {summarizeColumn(col)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ))}

                      {/* Expandable Panels Tree */}
                      {(() => {
                        const cabPanels = collectCabinetPanelKeys(cab);
                        const pOpen = panelsExpanded[cab.id] ?? (selectedZone?.cabinetId === cab.id && !!selectedZone?.panelKey);
                        return (
                          <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-white/[0.05]">
                            <button
                              type="button"
                              onClick={() => setPanelsExpanded((prev) => ({ ...prev, [cab.id]: !pOpen }))}
                              className="flex w-full items-center justify-between rounded-[4px] px-2 py-1 text-[11.5px] font-medium text-ink-400 hover:text-ink-200"
                            >
                              <span className="flex items-center gap-1.5">
                                {pOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                Panels ({cabPanels.length})
                              </span>
                            </button>
                            {pOpen && (
                              <div className="mt-0.5 space-y-0.5 pl-3">
                                {cabPanels.map((pe) => {
                                  const isActivePanel =
                                    selectedZone?.cabinetId === cab.id && selectedZone?.panelKey === pe.panelKey;
                                  const hasOverride = !!cab.panelOverrides?.[pe.panelKey];
                                  return (
                                    <button
                                      key={pe.panelKey}
                                      type="button"
                                      onClick={() =>
                                        onSelectZone({
                                          cabinetId: cab.id,
                                          boxIdx: pe.zone?.boxIdx,
                                          rowId: pe.zone?.rowId,
                                          colId: pe.zone?.colId,
                                          panelKey: pe.panelKey,
                                        })
                                      }
                                      className={`flex w-full items-center justify-between rounded-[4px] px-2 py-1 text-left text-[11.5px] transition-colors ${
                                        isActivePanel
                                          ? "bg-orange-500/15 text-orange-800 dark:text-orange-200 font-semibold"
                                          : "text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-ink-200"
                                      }`}
                                    >
                                      <span className="truncate">{pe.label}</span>
                                      {hasOverride && (
                                        <span className="font-mono text-[10px] text-orange-600 dark:text-orange-300">edited</span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            };

            if (projectGroups.length > 0) {
              const validGroupIds = new Set(projectGroups.map((g) => g.id));
              const ungroupedItems = filteredCabs.filter((c) => !c.groupId || !validGroupIds.has(c.groupId));
              const handleDropOnGroup = (targetGroupId: string | null) => (e: React.DragEvent) => {
                const cabId = e.dataTransfer.getData(CAB_DRAG_MIME);
                setDropTargetGroupId(null);
                if (!cabId || !onAssignCabinetGroup) return;
                e.preventDefault();
                e.stopPropagation();
                onAssignCabinetGroup(cabId, targetGroupId);
              };
              const handleDragOverGroup = (key: string) => (e: React.DragEvent) => {
                if (!e.dataTransfer.types.includes(CAB_DRAG_MIME)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dropTargetGroupId !== key) setDropTargetGroupId(key);
              };
              return (
                <>
                  {projectGroups.map((group) => {
                    const items = filteredCabs.filter((c) => c.groupId === group.id);
                    const totalQty = items.reduce((sum, c) => sum + Math.max(1, c.qty ?? 1), 0);
                    const isCollapsed = group.collapsed ?? false;
                    const isVisible = group.visible !== false;
                    const allGroupChecked = items.length > 0 && items.every((c) => checkedIds.has(c.id));
                    const isDrop = dropTargetGroupId === group.id;
                    const isRenaming = editingGroupId === group.id;
                    return (
                      <div key={group.id} className={isVisible ? "" : "opacity-65"}>
                        <div
                          onDragOver={handleDragOverGroup(group.id)}
                          onDragLeave={() => {
                            if (dropTargetGroupId === group.id) setDropTargetGroupId(null);
                          }}
                          onDrop={handleDropOnGroup(group.id)}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-slate-200/80 dark:border-white/[0.08] transition-colors ${
                            isDrop
                              ? "bg-sky-500/20 ring-1 ring-inset ring-sky-500 dark:ring-sky-400"
                              : "bg-sky-50/70 dark:bg-[#132033]"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-1">
                            <button
                              type="button"
                              aria-label={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
                              title={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
                              onClick={() => onToggleGroupCollapse?.(group.id)}
                              className="rounded p-0.5 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 shrink-0"
                            >
                              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                            </button>
                            {isRenaming ? (
                              <input
                                autoFocus
                                value={editingGroupName}
                                onChange={(e) => setEditingGroupName(e.target.value)}
                                onBlur={commitGroupRename}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") commitGroupRename();
                                  else if (e.key === "Escape") {
                                    setEditingGroupId(null);
                                    setEditingGroupName("");
                                  }
                                }}
                                aria-label="Rename group"
                                className="min-w-0 flex-1 rounded border border-sky-500 bg-white dark:bg-[#0b121e] px-1.5 py-0.5 text-[11.5px] font-semibold text-ink-100 outline-none"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => onToggleGroupCollapse?.(group.id)}
                                onDoubleClick={() => {
                                  if (!onRenameGroup) return;
                                  setEditingGroupId(group.id);
                                  setEditingGroupName(group.name);
                                }}
                                className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] font-semibold text-sky-950 dark:text-sky-100"
                              >
                                <span className="truncate">{group.name}</span>
                                <span className="rounded bg-white/80 dark:bg-white/[0.08] px-1 font-mono text-[10px] font-medium tabular-nums text-sky-800 dark:text-sky-200 shrink-0">
                                  {items.length}{totalQty !== items.length ? ` · ${totalQty}u` : ""}
                                </span>
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {onToggleGroupVisible && (
                              <button
                                type="button"
                                onClick={() => onToggleGroupVisible(group.id)}
                                title={isVisible ? `Hide ${group.name} in 2D & 3D views` : `Show ${group.name} in 2D & 3D views`}
                                aria-label={isVisible ? `Hide ${group.name}` : `Show ${group.name}`}
                                className={`rounded p-1 transition-colors ${
                                  isVisible
                                    ? "text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                                    : "text-amber-700 bg-amber-500/15 hover:bg-amber-500/25 dark:text-amber-300"
                                }`}
                              >
                                {isVisible ? <Eye size={12.5} /> : <EyeOff size={12.5} />}
                              </button>
                            )}
                            {items.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = new Set(checkedIds);
                                  if (allGroupChecked) items.forEach((c) => next.delete(c.id));
                                  else items.forEach((c) => next.add(c.id));
                                  setChecked(next);
                                }}
                                title={allGroupChecked ? `Uncheck all in ${group.name}` : `Check all in ${group.name}`}
                                className="rounded px-1 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                              >
                                {allGroupChecked ? "None" : "All"}
                              </button>
                            )}
                            {onSetActiveGroup && !isRenaming && (
                              <button
                                type="button"
                                onClick={() => onSetActiveGroup(activeGroupId === group.id ? null : group.id)}
                                title={
                                  activeGroupId === group.id
                                    ? `New cabinets go into ${group.name} (click to clear)`
                                    : `Set ${group.name} as target for new cabinets`
                                }
                                aria-label={`Set ${group.name} as target group for new cabinets`}
                                aria-pressed={activeGroupId === group.id}
                                className={`rounded p-1 transition-colors ${
                                  activeGroupId === group.id
                                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                                    : "text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
                                }`}
                              >
                                <Target size={11} />
                              </button>
                            )}
                            {onRenumberGroup && items.length > 0 && !isRenaming && (
                              <button
                                type="button"
                                onClick={() => onRenumberGroup(group.id)}
                                title={`Renumber cabinets in ${group.name} starting from 1`}
                                aria-label={`Renumber cabinets in ${group.name}`}
                                className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
                              >
                                <Hash size={11} />
                              </button>
                            )}
                            {onMarkGroupCut && items.length > 0 && !isRenaming && (
                              <button
                                type="button"
                                onClick={() => onMarkGroupCut(group.id)}
                                title={`Mark all parts in ${group.name} as Cut (excluded from Nesting)`}
                                aria-label={`Mark all parts in ${group.name} as Cut`}
                                className="rounded p-1 text-ink-400 hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300"
                              >
                                <Scissors size={11} />
                              </button>
                            )}
                            {onRenameGroup && !isRenaming && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGroupId(group.id);
                                  setEditingGroupName(group.name);
                                }}
                                title={`Rename ${group.name}`}
                                aria-label={`Rename ${group.name}`}
                                className="rounded p-1 text-ink-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
                              >
                                <Pencil size={11} />
                              </button>
                            )}
                            {onDeleteGroup && (
                              <button
                                type="button"
                                onClick={() => onDeleteGroup(group.id)}
                                title={`Delete ${group.name} (cabinets stay ungrouped)`}
                                aria-label={`Delete ${group.name}`}
                                className="rounded p-1 text-ink-400 hover:bg-red-500/15 hover:text-red-700 dark:hover:text-red-300"
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        </div>
                        {!isCollapsed && (
                          items.length > 0 ? (
                            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">{items.map(renderCabRow)}</div>
                          ) : (
                            <div className="px-3 py-2 text-[11px] italic text-ink-400 bg-white/60 dark:bg-[#0b121e]/40">
                              Drop cabinet here or choose &ldquo;{group.name}&rdquo; on any unit
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}

                  <div
                    onDragOver={handleDragOverGroup("__ungrouped__")}
                    onDragLeave={() => {
                      if (dropTargetGroupId === "__ungrouped__") setDropTargetGroupId(null);
                    }}
                    onDrop={handleDropOnGroup(null)}
                  >
                    <div
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-200/70 dark:border-white/[0.06] ${
                        dropTargetGroupId === "__ungrouped__"
                          ? "bg-sky-500/20 ring-1 ring-inset ring-sky-500"
                          : "bg-slate-100/85 dark:bg-[#141c2b]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setUngroupedCollapsed((v) => !v)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11.5px] font-semibold text-ink-300"
                      >
                        {ungroupedCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                        <span className="truncate">Ungrouped</span>
                        <span className="font-mono text-[10.5px] font-normal tabular-nums text-ink-400">({ungroupedItems.length})</span>
                      </button>
                      {ungroupedItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const allU = ungroupedItems.every((c) => checkedIds.has(c.id));
                            const next = new Set(checkedIds);
                            if (allU) ungroupedItems.forEach((c) => next.delete(c.id));
                            else ungroupedItems.forEach((c) => next.add(c.id));
                            setChecked(next);
                          }}
                          className="text-[10.5px] font-medium text-sky-700 dark:text-sky-300 shrink-0"
                        >
                          {ungroupedItems.every((c) => checkedIds.has(c.id)) ? "None" : "All"}
                        </button>
                      )}
                    </div>
                    {!ungroupedCollapsed && ungroupedItems.length > 0 && (
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                        {ungroupedItems.map(renderCabRow)}
                      </div>
                    )}
                  </div>
                </>
              );
            }

            if (groupedCabs && groupedCabs.length > 0) {
              return groupedCabs.map((group) => {
                const isCollapsed = collapsedGroups[group.id] ?? false;
                const allGroupChecked = group.items.every((c) => checkedIds.has(c.id));
                return (
                  <div key={group.id}>
                    <div className="flex items-center justify-between gap-2 bg-slate-100/85 dark:bg-[#141c2b] px-2.5 py-1.5 border-b border-slate-200/70 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => {
                          const willOpen = isCollapsed;
                          setCollapsedGroups(() => {
                            if (!willOpen) {
                              const next: Record<string, boolean> = {};
                              groupedCabs.forEach((g) => {
                                next[g.id] = g.id === group.id ? true : false;
                              });
                              return next;
                            }
                            const next: Record<string, boolean> = {};
                            groupedCabs.forEach((g) => {
                              next[g.id] = g.id !== group.id;
                            });
                            return next;
                          });
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11.5px] font-semibold text-ink-200"
                      >
                        {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                        <span className="truncate">{group.label}</span>
                        <span className="font-mono text-[11px] font-normal tabular-nums text-ink-400">({group.items.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set(checkedIds);
                          if (allGroupChecked) group.items.forEach((c) => next.delete(c.id));
                          else group.items.forEach((c) => next.add(c.id));
                          setChecked(next);
                        }}
                        className="text-[11px] font-medium text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200 shrink-0"
                        title={allGroupChecked ? `Uncheck all ${group.label}` : `Check all ${group.label}`}
                      >
                        {allGroupChecked ? "Uncheck" : "Check all"}
                      </button>
                    </div>
                    {!isCollapsed && <div className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">{group.items.map(renderCabRow)}</div>}
                  </div>
                );
              });
            }

            return filteredCabs.map(renderCabRow);
          })()}

          {onOpenRoom && project.room && (
            <button
              type="button"
              onClick={onOpenRoom}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] text-ink-200 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            >
              <span className="flex items-center gap-1.5">
                <LayoutGrid size={13} className="text-sky-600 dark:text-sky-400" />
                Room ({project.room.preset})
              </span>
              <span className="font-mono text-[11px] tabular-nums text-ink-400">
                {project.room.fillers.length}F
              </span>
            </button>
          )}

          <div className="border-t border-slate-200/80 dark:border-white/[0.06]">
            <div className="flex items-center justify-between px-3 py-2 text-[11.5px] text-ink-200">
              <button
                type="button"
                onClick={onOpenProjectManager}
                className="flex items-center gap-1.5 font-medium hover:text-sky-700 dark:hover:text-sky-300"
              >
                <Layers size={13} className="text-sky-700 dark:text-cyan-300" />
                <span>Custom Parts</span>
                <span className="font-mono text-[10.5px] tabular-nums text-ink-400">({panels.length})</span>
              </button>
              {onAddCustomPart && (
                <button
                  type="button"
                  onClick={onAddCustomPart}
                  title="Add a custom rectangular or polygon part"
                  className="inline-flex items-center gap-1 rounded-[4px] border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <Plus size={11} /> Part
                </button>
              )}
            </div>
            {panels.length > 0 && (
              <div className="divide-y divide-slate-200/60 dark:divide-white/[0.04] pb-1">
                {panels.map((pn) => (
                  <div
                    key={pn.id}
                    className="group flex items-center justify-between gap-1.5 px-3 py-1.5 text-[11.5px] hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 truncate font-medium text-ink-200">
                        <span className="truncate">{pn.name}</span>
                        {pn.shape === "poly" && (
                          <span className="shrink-0 rounded border border-sky-500/35 bg-sky-500/10 px-1 text-[9.5px] font-semibold text-sky-700 dark:text-sky-300">
                            Poly {pn.outline?.length ?? ""}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-ink-400 tabular-nums">
                        {Math.round(pn.w)}×{Math.round(pn.h)}×{pn.thk} · {pn.pack ?? 1}×
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {onEditCustomPart && (
                        <button
                          type="button"
                          onClick={() => onEditCustomPart(pn)}
                          title={`Edit ${pn.name}`}
                          aria-label={`Edit ${pn.name}`}
                          className="rounded p-1 text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                        >
                          <Pencil size={11} />
                        </button>
                      )}
                      {onDeleteCustomPart && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomPart(pn.id)}
                          title={`Delete ${pn.name}`}
                          aria-label={`Delete ${pn.name}`}
                          className="rounded p-1 text-rose-600 hover:bg-rose-500/15 dark:text-rose-300"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col min-h-0">
          {/* Inline Quick-Size Bar */}
          <div className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold uppercase tracking-wider text-ink-300">Inline Quick Size (mm)</span>
              {hasQuickOverride && (
                <button
                  type="button"
                  onClick={resetQuickBar}
                  className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
                >
                  <RotateCcw size={10} /> Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1">
              {([
                ["W", quickW, setQuickW],
                ["H", quickH, setQuickH],
                ["D", quickD, setQuickD],
              ] as const).map(([lbl, val, setter]) => (
                <label key={lbl} className="flex items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.08] bg-ink-850 dark:bg-[#0b121e] px-1.5 py-0.5">
                  <span className="font-mono text-[10px] text-ink-400">{lbl}</span>
                  <input
                    type="number"
                    min={120}
                    placeholder="Auto"
                    value={val ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) setter(null);
                      else {
                        const n = Math.round(Number(raw));
                        if (Number.isFinite(n) && n > 0) setter(n);
                      }
                    }}
                    className="w-full bg-transparent font-mono text-[11px] tabular-nums text-ink-100 outline-none placeholder:text-ink-500"
                  />
                </label>
              ))}
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {[400, 450, 600, 800, 900, 1000].map((wChip) => (
                <button
                  key={wChip}
                  type="button"
                  onClick={() => setQuickW(quickW === wChip ? null : wChip)}
                  className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                    quickW === wChip
                      ? "border-sky-600 bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold"
                      : "border-slate-300 dark:border-white/[0.08] bg-ink-850 dark:bg-[#0b121e] text-ink-300 dark:text-ink-400 hover:text-ink-100"
                  }`}
                >
                  {wChip}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 text-[10.5px] text-ink-300">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={quickKitchen ?? true}
                  onChange={(e) => setQuickKitchen(e.target.checked)}
                />
                <span>Kitchen</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={quickKick ?? true}
                  onChange={(e) => setQuickKick(e.target.checked)}
                />
                <span>Kick</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer" title="Automatically place inserted units flush against the rightmost unit in the run">
                <input
                  type="checkbox"
                  className="chk !h-3 !w-3"
                  checked={snapFlush}
                  onChange={(e) => setSnapFlush(e.target.checked)}
                />
                <span className="text-sky-700 dark:text-sky-300 font-medium">Snap flush</span>
              </label>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-0.5 border-b border-slate-200 dark:border-white/[0.08] px-1.5 py-1 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {CATALOG_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`cad-toolbtn ${category === c.id ? "active" : ""}`}
              >
                {getCatalogCategoryLabel(c.id, lang)}
              </button>
            ))}
          </div>

          {/* Draggable Presets List */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-200/70 dark:divide-white/[0.05] max-h-[280px] lg:max-h-none">
            <div className="px-2.5 py-1 text-[10px] text-ink-400 bg-slate-50/70 dark:bg-[#09111e]/50">
              Drag onto viewport or click <b className="text-ink-200">+</b> to insert
            </div>
            {filteredPresets.map((preset: CatalogPreset) => {
              const wShown = quickW ?? preset.defaultDims[0];
              const hShown = quickH ?? preset.defaultDims[1];
              const dShown = quickD ?? preset.defaultDims[2];
              const payload = payloadForPreset(preset);
              return (
                <div
                  key={preset.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(CATALOG_DRAG_MIME, JSON.stringify(payload));
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  className="group flex items-center gap-2 px-2 py-1.5 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-grab active:cursor-grabbing"
                >
                  <GripVertical size={11} className="text-ink-500 group-hover:text-ink-300 shrink-0" />
                  <CatalogThumb kind={preset.preview} className="h-9 w-7" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11.5px] font-semibold text-ink-100">{getPresetDisplayName(preset, lang)}</div>
                    <div className="truncate text-[10px] text-ink-400">{getPresetDisplaySubtitle(preset, lang)}</div>
                    <div className="font-mono text-[10px] tabular-nums text-sky-700 dark:text-cyan-300">
                      {wShown} × {hShown} × {dShown}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddFromCatalog(payload)}
                    title={`Insert ${getPresetDisplayName(preset, lang)} (${wShown}×${hShown}×${dShown} mm)`}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-sky-500/40 bg-sky-500/12 text-sky-800 dark:text-sky-200 transition-colors hover:bg-sky-600 dark:hover:bg-sky-400 hover:text-white dark:hover:text-slate-950"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
            {filteredPresets.length === 0 && (
              <div className="py-6 text-center text-[11.5px] text-ink-400">
                No matching presets. Try clearing your filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="border-t border-slate-200 dark:border-white/[0.08] p-1.5 space-y-0.5 bg-slate-50/70 dark:bg-[#09111e]">
        <button
          type="button"
          onClick={onOpenProjectManager}
          className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1 text-[11.5px] font-medium text-ink-200 transition-colors hover:bg-slate-200/70 dark:hover:bg-white/[0.05] hover:text-ink-100"
        >
          <FolderKanban size={13} className="text-sky-700 dark:text-sky-300" />
          <span>Project, Library & Panels</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1 text-[11.5px] font-medium text-ink-300 transition-colors hover:bg-slate-200/70 dark:hover:bg-white/[0.05] hover:text-ink-100"
        >
          <Settings2 size={13} className="text-ink-400" />
          <span>Machine & Shop Settings</span>
        </button>
      </div>
    </aside>
  );
}
