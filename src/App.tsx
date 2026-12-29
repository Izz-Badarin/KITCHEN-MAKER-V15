import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudOff,
  Columns2,
  Compass,
  Copy,
  Cpu,
  Crosshair,
  FileArchive,
  FilePlus2,
  FolderDown,
  FolderKanban,
  FolderOpen,
  HardDrive,
  History,
  Layers,
  Layers2,
  LayoutGrid,
  LayoutList,
  Link2,
  LogOut,
  Minimize2,
  Moon,
  Move3d,
  Package,
  PencilRuler,
  Plus,
  QrCode,
  Redo2,
  RefreshCw,
  Save,
  Scissors,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  UserRound,
  Wifi,
  X,
} from "lucide-react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  auth,
  deleteCloudProject,
  ensureUserProfileDoc,
  isCloudSupported,
  listCloudProjects,
  loadProjectFromCloud,
  saveProjectToCloud,
  signInWithGoogle,
  signOutFirebase,
  type CloudProjectSummary,
} from "./lib/firebase";
import { clearSavedNesting } from "./lib/savedNesting";
import { cabinetRevisionHash, useRealtimeSync, type RemoteCabinetMeta } from "./lib/realtimeSync";
import type { Cabinet, CabinetType, ColumnSpec, Customer, ManualSheetPlacementMap, NewUserSetupParams, PanelItem, ProjectInfo, ProjectStatus, Settings, User } from "./types";
import { normalizeBomCurrency, sanitizeBomUnitCosts } from "./lib/bomCosting";
import {
  DEFAULT_SETTINGS,
  PROJECT_TYPES,
  SETTINGS_VERSION,
  TYPE_META,
  builtinLibrary,
  duplicateCabinet,
  makeCabinet,
  migrateCabinet,
  migratePanel,
  migrateSettings,
  nextCopyName,
  uid,
  type LibraryItem,
} from "./lib/defaults";
import {
  assignCabinetsToGroupWithNames,
  nextGroupCabinetName,
  nextGroupName,
  renameGroupPrefixOnCabinets,
  renumberCabinetsInGroup,
  stripGroupPrefix,
  type ViewGroupFilter,
} from "./lib/cabinetGroups";
import { applyMethodWorkshopSettings, defaultManufacturingMethods, extractMethodFromCabinet, IZZAT_METHOD_ID, migrateRoomConfig } from "./lib/polyboard";
import { BUILTIN_MACHINE_PRESETS, SYNTEC_E60_VERIFIED_MACHINE_ID } from "./lib/atcTools";
import { DEFAULT_MACHINE_PROFILE_ID } from "./lib/defaults";
import {
  allParts,
  allProjectPartsMerged,
  isCorner,
  partToggleId,
  validateCabinet,
  type CutListOverrides,
  type GrainOverrides,
  type RotationOverrides,
  type SizeOverrides,
  type SkipNestOverrides,
} from "./lib/model";
import { defaultCornerSpec } from "./lib/cornerGeometry";
import { download, downloadRaw, readProjectFile } from "./lib/export";
import { buildShareUrl, clearShareParam, decodeProject, shareParamFromUrl } from "./lib/share";
import { findLatestPersistedKey, loadRaw, saveRaw, rotateBackups, idbSet, idbGet, storageInfo, safeParse, listBackups } from "./lib/storage";
import {
  adaptImportedCabinetsForActiveUser,
  applyUserLinkedMethod,
  buildNewUserSettings,
  createUser,
  deleteUser,
  enforceIzzatCabinetRule,
  ensureActiveUser,
  isIzzatConstructionLocked,
  listUsers,
  renameUser,
  resolveImportedProjectNotice,
  setActiveUserId,
  userStorageKey,
} from "./lib/users";
import { collectProductionIssues, summarizeProductionIssues, type ProductionIssue } from "./lib/preflight";
import { useDebounced } from "./lib/useDebounced";
import { toggleUiTheme, useUiTheme } from "./lib/theme";
import { emitToast, onToastEvent, type ToastOptions } from "./lib/toast";
import { Btn, Empty } from "./components/ui";
import { isNativeContextMenuTarget, useContextMenu } from "./components/ContextMenu";
import { OfflineBadge } from "./components/OfflineBadge";
import { UserSelectModal, SKIP_USER_GATE_KEY } from "./components/UserSelectModal";
import { ProjectExplorer, type ZoneSelection } from "./components/ProjectExplorer";
import { QuickAddWizardModal } from "./components/QuickAddWizardModal";
import { CornerShapeEditorModal } from "./components/CornerShapeEditorModal";
import { CustomPartModal } from "./components/CustomPartModal";
import { WorkshopPackModal } from "./components/WorkshopPackModal";
import { WorkshopAuditModal } from "./components/WorkshopAuditModal";
import { CommandPaletteModal, KeyboardShortcutsModal, type CommandPaletteItem } from "./components/CommandPaletteModal";
import { RevisionHistoryModal } from "./components/RevisionHistoryModal";
import { SyncConflictBanner, type SyncConflict } from "./components/SyncConflictBanner";
import { buildUnifiedWorkshopAudit } from "./lib/workshopAudit";
import { useI18n, type I18nKey } from "./lib/i18n";
import {
  GITHUB_UPDATE_EVENT,
  dismissPendingGitHubUpdate,
  loadPendingGitHubUpdate,
  shouldRunAutoUpdateCheck,
  type PendingGitHubUpdate,
} from "./lib/appUpdates";
import {
  acceptAndRestartUpdate,
  cancelActiveUpdate,
  checkForAppUpdates,
  dismissUpdateConfirmPrompt,
  openUpdateConfirmPrompt,
  runOneClickUpdate,
  scheduleUpdateOnClose,
  stopPreparingPoll,
  useUpdateController,
} from "./lib/updateController";
import { APP_VERSION } from "./lib/appVersion";
import { MethodsModal } from "./components/MethodsModal";
import { StartModeModal } from "./components/StartModeModal";
import { RoleChooserModal } from "./components/RoleChooserModal";
import { EasyModeWorkspace } from "./components/EasyModeWorkspace";
import { type AppUiMode } from "./lib/easyMode";
import { GuidedModeBar } from "./components/GuidedModeBar";
import { toggleUiDensity, useGuidedMode, useUiDensity } from "./lib/density";
import { getCabinetTypeLabel } from "./lib/workshopTypes";
import { buildFromCatalogPreset, CATALOG_DRAG_MIME, findCatalogPreset, snapCabinetNextInRun, type CatalogDragPayload } from "./lib/catalog";
import { layoutCabs } from "./lib/layout2d";
import { ProjectTab } from "./tabs/ProjectTab";
import { EditTab } from "./tabs/EditTab";
import { View3DTab } from "./tabs/View3DTab";
import { AssemblyStudioTab } from "./tabs/AssemblyStudioTab";
import { MiterDesignerTab } from "./tabs/MiterDesignerTab";
import { View2DTab } from "./tabs/View2DTab";
import { CutListTab } from "./tabs/CutListTab";
import { NestingTab } from "./tabs/NestingTab";
import { DrillTab } from "./tabs/DrillTab";
import { CncTab } from "./tabs/CncTab";
import { DxfTab } from "./tabs/DxfTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { BomTab } from "./tabs/BomTab";
import { PlanTab } from "./tabs/PlanTab";
import { RoomPlannerTab } from "./tabs/RoomPlannerTab";
import { ShopFloorTab } from "./tabs/ShopFloorTab";
import { ClampHolesTab } from "./tabs/ClampHolesTab";
import { DrawingImportTab } from "./tabs/DrawingImportTab";
import { sanitizeDrawingImportState } from "./lib/drawingImport";
import { findRoomPlacement } from "./lib/roomPlanner";

type LegacyTabId = "project" | "edit" | "assembly" | "drawingImport" | "miter" | "view3d" | "view2d" | "plan" | "room3d" | "cut" | "nest" | "clamps" | "bom" | "shop" | "drill" | "cnc" | "dxf" | "settings";
type StageId = "design" | "layout" | "nest" | "cam";
type DesignView = "studio" | "assembly" | "drawingImport" | "miter" | "project" | "settings";
type LayoutView = "view3d" | "view2d" | "plan" | "room3d";
type NestView = "cut" | "nest" | "clamps" | "bom" | "shop";
type CamView = "drill" | "cnc" | "dxf";

const EMPTY_PANELS: PanelItem[] = [];

type CachedCabMetrics = { partCount: number; holeCount: number; err: number; warn: number };
const CAB_METRICS_CACHE = new WeakMap<Settings, WeakMap<Cabinet, CachedCabMetrics>>();

function getCabinetMetrics(cab: Cabinet, S: Settings): CachedCabMetrics {
  let byCab = CAB_METRICS_CACHE.get(S);
  if (!byCab) {
    byCab = new WeakMap();
    CAB_METRICS_CACHE.set(S, byCab);
  }
  const hit = byCab.get(cab);
  if (hit) return hit;

  const cabParts = allParts([cab], S);
  let partCount = 0;
  let holeCount = 0;
  for (const p of cabParts) {
    partCount += p.qty;
    holeCount += p.qty * p.holes.length;
  }
  const issues = validateCabinet(cab, S);
  const metrics: CachedCabMetrics = {
    partCount,
    holeCount,
    err: issues.filter((i) => i.level === "err").length,
    warn: issues.filter((i) => i.level === "warn").length,
  };
  byCab.set(cab, metrics);
  return metrics;
}

const STAGES: { id: StageId; label: string; icon: React.ReactNode }[] = [
  { id: "design", label: "Design", icon: <PencilRuler size={13} /> },
  { id: "layout", label: "Layout", icon: <Move3d size={13} /> },
  { id: "nest", label: "Production", icon: <Package size={13} /> },
  { id: "cam", label: "CNC", icon: <Cpu size={13} /> },
];

type DocTabDef = {
  id: LegacyTabId;
  stage: StageId;
  sub: string;
  label: string;
  i18nKey: I18nKey;
  icon: React.ReactNode;
};

const DOC_TABS: DocTabDef[] = [
  { id: "edit", stage: "design", sub: "studio", label: "Cabinet Studio", i18nKey: "tab.edit", icon: <PencilRuler size={12} /> },
  { id: "assembly", stage: "design", sub: "assembly", label: "Assembly Studio", i18nKey: "tab.assembly", icon: <Layers2 size={12} /> },
  { id: "drawingImport", stage: "design", sub: "drawingImport", label: "AI Drawing Import", i18nKey: "tab.drawingImport", icon: <Sparkles size={12} /> },
  { id: "miter", stage: "design", sub: "miter", label: "MDF Miter Designer", i18nKey: "tab.miter", icon: <Scissors size={12} /> },
  { id: "view3d", stage: "layout", sub: "view3d", label: "3D Run", i18nKey: "tab.view3d", icon: <Move3d size={12} /> },
  { id: "view2d", stage: "layout", sub: "view2d", label: "2D Elevation", i18nKey: "tab.view2d", icon: <Layers2 size={12} /> },
  { id: "plan", stage: "layout", sub: "plan", label: "Floor Plan", i18nKey: "tab.plan", icon: <LayoutGrid size={12} /> },
  { id: "room3d", stage: "layout", sub: "room3d", label: "Room Planner", i18nKey: "tab.room", icon: <Box size={12} /> },
  { id: "cut", stage: "nest", sub: "cut", label: "Cut List", i18nKey: "tab.cutlist", icon: <LayoutList size={12} /> },
  { id: "nest", stage: "nest", sub: "nest", label: "Sheet Nesting", i18nKey: "tab.nesting", icon: <Package size={12} /> },
  { id: "bom", stage: "nest", sub: "bom", label: "BOM & Costing", i18nKey: "tab.bom", icon: <FolderKanban size={12} /> },
  { id: "shop", stage: "nest", sub: "shop", label: "Shop Floor", i18nKey: "tab.shop", icon: <QrCode size={12} /> },
  { id: "drill", stage: "cam", sub: "drill", label: "Drilling Map", i18nKey: "tab.drill", icon: <Crosshair size={12} /> },
  { id: "cnc", stage: "cam", sub: "cnc", label: "CNC Sim", i18nKey: "tab.cnc", icon: <Cpu size={12} /> },
  { id: "dxf", stage: "cam", sub: "dxf", label: "DXF & Preflight", i18nKey: "tab.dxf", icon: <FolderDown size={12} /> },
  { id: "project", stage: "design", sub: "project", label: "Project & Library", i18nKey: "tab.project", icon: <FolderKanban size={12} /> },
  { id: "settings", stage: "design", sub: "settings", label: "Shop Settings", i18nKey: "tab.settings", icon: <Settings2 size={12} /> },
];

const LS_KEY = `cnc-cabinet-designer-pro-v${SETTINGS_VERSION}`;

interface PersistState {
  settings: Settings;
  cabinets: Cabinet[];
  project: ProjectInfo;
  customers: Customer[];
  library: LibraryItem[];
  grain: GrainOverrides;
  rotation: RotationOverrides;
  skipNest: SkipNestOverrides;
  sizeOverride: SizeOverrides;
  cutListOverrides: CutListOverrides;
  manualSheetPlacements: ManualSheetPlacementMap;
}

const defaultProject = (): ProjectInfo => ({
  name: "Untitled Project",
  type: PROJECT_TYPES[0],
  customerId: null,
  status: "draft",
  notes: "",
  bomCurrency: "USD",
  bomUnitCosts: {},
  panels: [],
  room: migrateRoomConfig(undefined),
});

const sanitizeProject = (p: ProjectInfo): ProjectInfo => ({
  ...p,
  bomCurrency: normalizeBomCurrency(p.bomCurrency),
  bomUnitCosts: sanitizeBomUnitCosts(p.bomUnitCosts),
  panels: (p.panels ?? []).map(migratePanel),
  room: migrateRoomConfig(p.room),
  cabinetRuns: Array.isArray(p.cabinetRuns)
    ? p.cabinetRuns
        .filter((r): r is NonNullable<ProjectInfo["cabinetRuns"]>[number] => !!r && typeof r.id === "string" && typeof r.name === "string")
        .map((r) => ({
          ...r,
          id: r.id,
          name: r.name,
          cabinetIds: Array.isArray(r.cabinetIds) ? r.cabinetIds.filter((id): id is string => typeof id === "string") : [],
          gridCells: Array.isArray(r.gridCells)
            ? r.gridCells
                .filter((c) => !!c && typeof c.cabinetId === "string" && Number.isFinite(c.row) && Number.isFinite(c.col))
                .map((c) => ({
                  ...c,
                  cabinetId: c.cabinetId,
                  row: Math.max(0, Math.floor(c.row)),
                  col: Math.max(0, Math.floor(c.col)),
                }))
            : undefined,
          colGapMm: typeof r.colGapMm === "number" && Number.isFinite(r.colGapMm) ? Math.max(0, Math.round(r.colGapMm)) : undefined,
          defaultRowGapMm: typeof r.defaultRowGapMm === "number" && Number.isFinite(r.defaultRowGapMm) ? Math.max(0, Math.round(r.defaultRowGapMm)) : undefined,
          rowGapsMm: r.rowGapsMm && typeof r.rowGapsMm === "object" ? r.rowGapsMm : undefined,
          columnAlign: r.columnAlign === "center" || r.columnAlign === "right" ? r.columnAlign : "left",
        }))
    : undefined,
  drawingImport: sanitizeDrawingImportState(p.drawingImport),
});

function demoCabinets(settings: Settings = DEFAULT_SETTINGS): Cabinet[] {
  return [
    makeCabinet("base", 600, 720, 560, "Base-01", settings),
    makeCabinet("wall", 800, 720, 350, "Wall-01", settings),
    makeCabinet("custom", 900, 720, 560, "Custom-01", settings),
  ];
}

function parsePersisted(raw: string | null): PersistState | null {
  if (!raw) return null;
  try {
    const data = safeParse<any>(raw);
    if (!data) return null;
    const saved: LibraryItem[] = Array.isArray(data.library) ? data.library.filter((l: LibraryItem) => !l.builtin) : [];
    return {
      settings: migrateSettings(data.settings),
      cabinets: (Array.isArray(data.cabinets) ? data.cabinets : []).map(migrateCabinet),
      project: sanitizeProject({ ...defaultProject(), ...(data.project ?? {}) }),
      customers: Array.isArray(data.customers) ? data.customers : [],
      library: [...builtinLibrary(migrateSettings(data.settings)), ...saved],
      grain: data.grain && typeof data.grain === "object" ? data.grain : {},
      rotation: data.rotation && typeof data.rotation === "object" ? data.rotation : {},
      skipNest: data.skipNest && typeof data.skipNest === "object" ? data.skipNest : {},
      sizeOverride: data.sizeOverride && typeof data.sizeOverride === "object" ? data.sizeOverride : {},
      cutListOverrides: data.cutListOverrides && typeof data.cutListOverrides === "object" ? data.cutListOverrides : {},
      manualSheetPlacements:
        data.manualSheetPlacements && typeof data.manualSheetPlacements === "object"
          ? data.manualSheetPlacements
          : {},
    };
  } catch {
    return null;
  }
}

function applyUserMachineProfile(nextSettings: Settings, user?: User | null, forceUserDefault = false): Settings {
  const existingProfiles = Array.isArray(nextSettings.machineProfiles) ? [...nextSettings.machineProfiles] : [];
  // Ensure linked shop presets exist in the profile list so switching or inspecting works immediately
  for (const preset of BUILTIN_MACHINE_PRESETS) {
    if (!existingProfiles.some((p) => p.id === preset.id) && preset.id.startsWith("syntec-")) {
      if (preset.id === "syntec-izzat-12" || preset.id === "syntec-qarnawi-20") {
        existingProfiles.push(preset.factory());
      }
    }
  }
  const targetId = user?.defaultMachineProfileId;
  const shouldActivateTarget =
    !!targetId &&
    (forceUserDefault ||
      !nextSettings.activeMachineProfileId ||
      nextSettings.activeMachineProfileId === SYNTEC_E60_VERIFIED_MACHINE_ID ||
      nextSettings.activeMachineProfileId === DEFAULT_MACHINE_PROFILE_ID);

  const activeId = shouldActivateTarget ? targetId : nextSettings.activeMachineProfileId;
  const activeProfile =
    existingProfiles.find((p) => p.id === activeId) ?? existingProfiles[0];

  if (!activeProfile) {
    return { ...nextSettings, machineProfiles: existingProfiles };
  }

  const isLinkedWorkshopProfile =
    activeProfile.id === "syntec-izzat-12" || activeProfile.id === "syntec-qarnawi-20";
  const resolvedProfile = isLinkedWorkshopProfile
    ? {
        ...activeProfile,
        controller: "syntec-atc" as const,
        postDialectId: "syntec-e60-atc",
        homeX: 0,
        homeY: 3050,
        parkZ: 120,
        defaultSafeZ: 70,
      }
    : activeProfile;

  const syncedProfiles = isLinkedWorkshopProfile
    ? existingProfiles.map((p) => (p.id === resolvedProfile.id ? resolvedProfile : p))
    : existingProfiles;

  return {
    ...nextSettings,
    machineProfiles: syncedProfiles,
    activeMachineProfileId: resolvedProfile.id,
    cncSimulation: {
      ...nextSettings.cncSimulation,
      controller: resolvedProfile.controller,
      workOffset: resolvedProfile.defaultWorkOffset ?? nextSettings.cncSimulation.workOffset ?? "G54",
      machineHomeX: resolvedProfile.homeX ?? nextSettings.cncSimulation.machineHomeX ?? 0,
      machineHomeY: resolvedProfile.homeY ?? nextSettings.cncSimulation.machineHomeY ?? 3050,
      machineParkZ: resolvedProfile.parkZ ?? nextSettings.cncSimulation.machineParkZ ?? 120,
      safeZ:
        forceUserDefault || isLinkedWorkshopProfile
          ? (resolvedProfile.defaultSafeZ ?? 70)
          : (nextSettings.cncSimulation.safeZ ?? resolvedProfile.defaultSafeZ ?? 70),
      materialZZero: "bottom",
    },
  };
}

function freshStateForUser(user?: User | null): PersistState {
  let nextSettings: Settings = { ...DEFAULT_SETTINGS };
  if (user?.defaultMethodId) {
    const linkedMethod = (nextSettings.manufacturingMethods ?? []).find((m) => m.id === user.defaultMethodId);
    if (linkedMethod) {
      nextSettings = applyMethodWorkshopSettings({ ...nextSettings, activeMethodId: linkedMethod.id }, linkedMethod);
    }
  }
  nextSettings = applyUserMachineProfile(nextSettings, user, true);
  const baseDemo = demoCabinets(nextSettings);
  const finalCabs = isIzzatConstructionLocked(user, nextSettings) ? baseDemo.map(enforceIzzatCabinetRule) : baseDemo;
  return {
    settings: nextSettings,
    cabinets: finalCabs,
    project: defaultProject(),
    customers: [],
    library: builtinLibrary(nextSettings),
    grain: {},
    rotation: {},
    skipNest: {},
    sizeOverride: {},
    cutListOverrides: {},
    manualSheetPlacements: {},
  };
}

function loadPersistedForUser(userId: string, user?: User | null): PersistState {
  const lsKey = userStorageKey(userId, SETTINGS_VERSION);
  const raw = loadRaw(lsKey);
  if (raw) {
    const parsed = parsePersisted(raw);
    if (parsed) {
      const methodRes = applyUserLinkedMethod(parsed.settings, user, false);
      const nextSettings = applyUserMachineProfile(methodRes.settings, user, false);
      let cabsChanged = false;
      const nextCabinets = isIzzatConstructionLocked(user, nextSettings)
        ? parsed.cabinets.map((c) => {
            const fixed = enforceIzzatCabinetRule(c);
            if (fixed !== c) cabsChanged = true;
            return fixed;
          })
        : parsed.cabinets;
      if (methodRes.changed || cabsChanged) {
        clearSavedNesting(lsKey);
      }
      return {
        ...parsed,
        cabinets: nextCabinets,
        settings: nextSettings,
      };
    }
    try {
      rotateBackups(SETTINGS_VERSION, raw, `corrupt-${userId}`);
    } catch {}
  }
  return freshStateForUser(user);
}

export default function App() {
  const [boot] = useState(() => {
    const legacyRaw = loadRaw(findLatestPersistedKey(SETTINGS_VERSION) || LS_KEY) || loadRaw(LS_KEY);
    const res = ensureActiveUser(SETTINGS_VERSION, !!legacyRaw);
    if (res.migratedFromLegacy && legacyRaw && !loadRaw(userStorageKey(res.user.id, SETTINGS_VERSION))) {
      saveRaw(userStorageKey(res.user.id, SETTINGS_VERSION), legacyRaw);
    }
    return { user: res.user, users: res.users, state: loadPersistedForUser(res.user.id, res.user) };
  });

  const [activeUserId, setActiveUserIdState] = useState<string>(boot.user.id);
  const [users, setUsers] = useState<User[]>(boot.users);
  const [settings, setSettingsState] = useState<Settings>(boot.state.settings);
  const [cabinets, setCabinetsState] = useState<Cabinet[]>(boot.state.cabinets);
  const [project, setProjectState] = useState<ProjectInfo>(boot.state.project);
  const [customers, setCustomersState] = useState<Customer[]>(boot.state.customers);
  const [library, setLibraryState] = useState<LibraryItem[]>(boot.state.library);
  const [grain, setGrainState] = useState<GrainOverrides>(boot.state.grain);
  const [rotation, setRotationState] = useState<RotationOverrides>(boot.state.rotation);
  const [skipNest, setSkipNestState] = useState<SkipNestOverrides>(boot.state.skipNest);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [viewGroupFilter, setViewGroupFilter] = useState<ViewGroupFilter>("all");
  useEffect(() => {
    if (viewGroupFilter === "all" || viewGroupFilter === "__ungrouped__") return;
    if (!(project.cabinetGroups ?? []).some((g) => g.id === viewGroupFilter)) {
      setViewGroupFilter("all");
    }
  }, [project.cabinetGroups, viewGroupFilter]);
  const [nestingJumpTarget, setNestingJumpTarget] = useState<{
    groupKey: string;
    sheetIndex: number;
    partToggleId?: string;
    nonce: number;
  } | null>(null);
  const [sizeOverride, setSizeOverrideState] = useState<SizeOverrides>(boot.state.sizeOverride);
  const [cutListOverrides, setCutListOverridesState] = useState<CutListOverrides>(boot.state.cutListOverrides);
  const [manualSheetPlacements, setManualSheetPlacementsState] = useState<ManualSheetPlacementMap>(boot.state.manualSheetPlacements ?? {});

  const panels = project.panels ?? EMPTY_PANELS;
  const setPanels = useCallback((fn: (p: PanelItem[]) => PanelItem[]) => {
    setProjectState((p) => ({ ...p, panels: fn(p.panels ?? []) }));
  }, []);
  const [customPartModalOpen, setCustomPartModalOpen] = useState(false);
  const [editingCustomPanel, setEditingCustomPanel] = useState<PanelItem | null>(null);

  const [stage, setStage] = useState<StageId>("design");
  const [designView, setDesignView] = useState<DesignView>(boot.state.cabinets.length > 0 ? "studio" : "project");
  const [focusUpdatesNonce, setFocusUpdatesNonce] = useState(0);
  const [layoutView, setLayoutView] = useState<LayoutView>("view3d");
  const [nestView, setNestView] = useState<NestView>("cut");
  const [camView, setCamView] = useState<CamView>("drill");

  const [selectedId, setSelectedId] = useState<string | null>(boot.state.cabinets[0]?.id ?? null);
  const [selectedZone, setSelectedZone] = useState<ZoneSelection | null>(null);
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [tabsHidden, setTabsHidden] = useState(false);
  const prevExplorerCollapsedRef = useRef(false);
  const [checkedCabinetIds, setCheckedCabinetIds] = useState<Set<string>>(() => new Set());
  const [cutListOnlyChecked, setCutListOnlyChecked] = useState(false);
  const uiDensity = useUiDensity();
  const [guidedMode, setGuidedMode] = useGuidedMode();

  const [doorsOpen, setDoorsOpen] = useState(false);
  const [drawersOpen, setDrawersOpen] = useState(false);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [showDims, setShowDims] = useState(true);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [saveFlash, setSaveFlash] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(new Date());
  const [quotaWarn, setQuotaWarn] = useState<string | null>(null);
  const [toast, setToast] = useState<(ToastOptions & { tone: "ok" | "warn" | "err"; text: string }) | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<"preset" | "custom">("preset");
  const openWizard = useCallback((mode: "preset" | "custom" = "preset") => {
    setWizardMode(mode);
    setWizardOpen(true);
  }, []);
  const [cornerStudioState, setCornerStudioState] = useState<{ cab: Cabinet; isNew: boolean } | null>(null);
  const { lang, setLang, t } = useI18n();
  const [methodsModalOpen, setMethodsModalOpen] = useState(false);
  const [workshopPackOpen, setWorkshopPackOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [syncConflicts, setSyncConflicts] = useState<SyncConflict[]>([]);
  const lastLocalCabEditRef = useRef<Map<string, number>>(new Map());
  const [globalAuditOpen, setGlobalAuditOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [githubUpdateBanner, setGithubUpdateBanner] = useState<PendingGitHubUpdate | null>(() => loadPendingGitHubUpdate());
  const updateCtrl = useUpdateController();
  const waitingSwRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const initialBuildSigRef = useRef<string | null>(null);
  const [startModeOpen, setStartModeOpen] = useState(false);
  const [startModeIsNew, setStartModeIsNew] = useState(false);
  const startPromptedRef = useRef(false);
  const [viewportSplit, setViewportSplit] = useState<"split" | "2d" | "3d">("split");
  const [cadMenuOpen, setCadMenuOpen] = useState<"file" | "edit" | "view" | "output" | "new" | null>(null);
  const cadMenuRef = useRef<HTMLDivElement>(null);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const newMenuPopupRef = useRef<HTMLDivElement>(null);
  const [newMenuPos, setNewMenuPos] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone?: "danger" | "warn" | "ok";
    onConfirm: () => void;
  } | null>(null);
  const [saveAsDialog, setSaveAsDialog] = useState<{ open: boolean; value: string } | null>(null);
  const [nestSummary, setNestSummary] = useState<{ sheets: number; avgUtil: number } | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudProjectsOpen, setCloudProjectsOpen] = useState(false);
  const [cloudProjects, setCloudProjects] = useState<CloudProjectSummary[]>([]);
  const [cloudBusy, setCloudBusy] = useState(false);
  const uiTheme = useUiTheme();
  const { openContextMenu } = useContextMenu();

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        void ensureUserProfileDoc(user).catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onGithubUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<PendingGitHubUpdate | null>).detail ?? null;
      setGithubUpdateBanner(detail);
    };
    window.addEventListener(GITHUB_UPDATE_EVENT, onGithubUpdate);
    const unsubOpenUpdates = window.cncDesktop?.onOpenUpdatesRequested?.(() => {
      setStage("design");
      setDesignView("settings");
      setFocusUpdatesNonce((n) => n + 1);
    });
    let handledPostUpdate = false;
    const showPostUpdateToast = (info: {
      status: "success" | "rolled_back";
      mode: "setup" | "portable";
      version?: string;
      actualVersion?: string;
      actualCommit?: string;
      verified?: boolean;
      error?: string;
      cleanedUp?: boolean;
    } | null) => {
      if (!info || handledPostUpdate) return;
      handledPostUpdate = true;
      const verLabel = info.actualVersion ? ` v${info.actualVersion}` : info.version ? ` v${info.version}` : "";
      if (info.status === "success") {
        if (info.verified === false) {
          emitToast(
            `Update ran, but the installed version (${verLabel.trim() || "unknown"}) did not match the target (v${info.version || "?"}). Please check Settings → Updates & Audit.`,
            "warn",
          );
        } else {
          emitToast(
            info.cleanedUp === false
              ? `Updated in place to${verLabel} (some temp backup files could not be removed yet).`
              : `Updated in place to${verLabel} — verified & temporary files cleaned up.`,
            "ok",
          );
        }
      } else {
        emitToast(
          `Update failed and was rolled back to the previous version${info.error ? `: ${info.error}` : "."}`,
          "warn",
        );
      }
    };
    const unsubPostUpdate = window.cncDesktop?.onPostUpdateStatus?.((info) => {
      showPostUpdateToast(info);
    });
    void window.cncDesktop?.consumePostUpdateStatus?.().then((info) => {
      showPostUpdateToast(info);
    });

    if (window.location.protocol === "file:") {
      return () => {
        window.removeEventListener(GITHUB_UPDATE_EVENT, onGithubUpdate);
        unsubOpenUpdates?.();
        unsubPostUpdate?.();
      };
    }

    let active = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/v1/health", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { buildSignature?: string };
        if (!active || !data.buildSignature) return;
        if (!initialBuildSigRef.current) {
          initialBuildSigRef.current = data.buildSignature;
        } else if (data.buildSignature !== initialBuildSigRef.current) {
          setUpdateAvailable(true);
        }
      } catch {
        // offline or restricted mode — stay silent
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 90_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVis);
    const onSwUpdate = (ev: Event) => {
      const reg = (ev as CustomEvent<{ reg?: ServiceWorkerRegistration }>).detail?.reg;
      if (reg) waitingSwRegRef.current = reg;
      setUpdateAvailable(true);
    };
    window.addEventListener("cnc:sw-update", onSwUpdate);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("cnc:sw-update", onSwUpdate);
      window.removeEventListener(GITHUB_UPDATE_EVENT, onGithubUpdate);
      unsubOpenUpdates?.();
      unsubPostUpdate?.();
    };
  }, []);

  // Silent online-only startup check for new GitHub releases or newer main commits on Desktop only (15-min cooldown, plane-mode safe).
  useEffect(() => {
    if (typeof window === "undefined" || !window.cncDesktop?.isDesktop) return;
    if (!shouldRunAutoUpdateCheck()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
      void checkForAppUpdates({ silent: true });
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const showToast = useCallback((text: string, tone: "ok" | "warn" | "err" = "ok", options?: ToastOptions) => {
    setToast({ text, tone, ...options });
  }, []);

  useEffect(
    () =>
      onToastEvent((detail) =>
        showToast(detail.text, detail.tone, {
          actionLabel: detail.actionLabel,
          undoGlobal: detail.undoGlobal,
          onAction: detail.onAction,
          durationMs: detail.durationMs,
        }),
      ),
    [showToast],
  );

  useEffect(() => {
    if (!toast) return;
    const ms = toast.durationMs ?? (toast.actionLabel || toast.undoGlobal || toast.onAction ? 6000 : 3600);
    const t = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(t);
  }, [toast]);

  const [gateOpen, setGateOpen] = useState(() => {
    try {
      return localStorage.getItem(SKIP_USER_GATE_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [gateClosable, setGateClosable] = useState(false);

  // Always launch normally in Pro Mode; Easy Mode is entered intentionally from the top bar.
  const [uiMode, setUiMode] = useState<AppUiMode>("pro");
  const [roleChooserOpen, setRoleChooserOpen] = useState<boolean>(false);

  // Trigger StartModeModal automatically on initial empty workspace once user gate & role chooser are cleared
  useEffect(() => {
    if (gateOpen || roleChooserOpen || uiMode === "easy" || startPromptedRef.current) return;
    startPromptedRef.current = true;
    if (cabinets.length === 0 && panels.length === 0) {
      setStartModeIsNew(false);
      setStartModeOpen(true);
    }
  }, [gateOpen, roleChooserOpen, uiMode, cabinets.length, panels.length]);

  useEffect(() => {
    if (!menuOpen && !cadMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuOpen && !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
      if (
        cadMenuOpen &&
        !cadMenuRef.current?.contains(e.target as Node) &&
        !newMenuRef.current?.contains(e.target as Node) &&
        !newMenuPopupRef.current?.contains(e.target as Node)
      ) {
        setCadMenuOpen(null);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [menuOpen, cadMenuOpen]);

  useEffect(() => {
    if (cadMenuOpen !== "new") {
      setNewMenuPos(null);
      return;
    }
    const updatePos = () => {
      const el = newMenuRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const menuW = 208;
      const margin = 8;
      const isRtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
      const top = Math.min(window.innerHeight - 140, rect.bottom + 4);
      if (isRtl) {
        const left = Math.max(margin, Math.min(rect.left, window.innerWidth - menuW - margin));
        setNewMenuPos({ top, left });
      } else {
        const right = Math.max(margin, window.innerWidth - rect.right);
        if (window.innerWidth - right - menuW < margin) {
          setNewMenuPos({ top, left: margin });
        } else {
          setNewMenuPos({ top, right });
        }
      }
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [cadMenuOpen]);

  // Priority-Ordered Global Esc Stack:
  // (1) Lightboxes / zoom previews (defer via data-esc-layer="lightbox")
  // (2) Modals / wizards / dialogs
  // (3) Header menus / popovers
  // (4) Active canvas modes (handled inside tabs)
  // (5) Selection clear fallback
  useEffect(() => {
    const onCaptureEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (typeof document !== "undefined" && document.querySelector('[data-esc-layer="lightbox"]')) {
        return;
      }
      if (confirmDialog) {
        e.preventDefault();
        e.stopPropagation();
        setConfirmDialog(null);
      } else if (saveAsDialog?.open) {
        e.preventDefault();
        e.stopPropagation();
        setSaveAsDialog(null);
      } else if (cloudProjectsOpen) {
        e.preventDefault();
        e.stopPropagation();
        setCloudProjectsOpen(false);
      } else if (methodsModalOpen) {
        e.preventDefault();
        e.stopPropagation();
        setMethodsModalOpen(false);
      } else if (wizardOpen) {
        e.preventDefault();
        e.stopPropagation();
        setWizardOpen(false);
      } else if (startModeOpen) {
        e.preventDefault();
        e.stopPropagation();
        setStartModeOpen(false);
      } else if (gateOpen && gateClosable) {
        e.preventDefault();
        e.stopPropagation();
        setGateOpen(false);
        setGateClosable(false);
      } else if (menuOpen || cadMenuOpen) {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        setCadMenuOpen(null);
      }
    };
    const onBubbleEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (selectedZone) {
        setSelectedZone(null);
      }
    };
    window.addEventListener("keydown", onCaptureEsc, true);
    window.addEventListener("keydown", onBubbleEsc);
    return () => {
      window.removeEventListener("keydown", onCaptureEsc, true);
      window.removeEventListener("keydown", onBubbleEsc);
    };
  }, [
    cadMenuOpen,
    cloudProjectsOpen,
    confirmDialog,
    gateClosable,
    gateOpen,
    menuOpen,
    methodsModalOpen,
    saveAsDialog?.open,
    selectedZone,
    startModeOpen,
    wizardOpen,
  ]);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<string | null>(null);
  const [clipboard, setClipboard] = useState<{ kind: "column"; col: ColumnSpec } | null>(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const shareLinkHandledRef = useRef(false);
  useEffect(() => {
    if (shareLinkHandledRef.current) return;
    const p = shareParamFromUrl();
    if (!p) return;
    shareLinkHandledRef.current = true;
    void decodeProject(p).then((data) => {
      if (!data) return;
      const curUser = activeUserRef.current;
      const activeSettings = stateRef.current.settings;
      const lockedIzzat = isIzzatConstructionLocked(curUser, activeSettings);
      if (Array.isArray(data.cabinets)) {
        const adapted = adaptImportedCabinetsForActiveUser(
          (data.cabinets as Cabinet[]).map(migrateCabinet),
          curUser,
          activeSettings,
        );
        setCabinetsState(adapted);
      }
      if (data.project) setProjectState(sanitizeProject({ ...defaultProject(), ...(data.project as object) }));
      if (Array.isArray(data.customers)) setCustomersState(data.customers as Customer[]);
      if (Array.isArray(data.library))
        setLibraryState([...builtinLibrary(activeSettings), ...(data.library as LibraryItem[]).filter((l) => !l.builtin)]);
      if (data.grain && typeof data.grain === "object") setGrainState(data.grain as GrainOverrides);
      if (data.rotation && typeof data.rotation === "object") setRotationState(data.rotation as RotationOverrides);
      if (data.skipNest && typeof data.skipNest === "object") setSkipNestState(data.skipNest as SkipNestOverrides);
      if (data.sizeOverride && typeof data.sizeOverride === "object") setSizeOverrideState(data.sizeOverride as SizeOverrides);
      setCutListOverridesState(data.cutListOverrides && typeof data.cutListOverrides === "object" ? (data.cutListOverrides as CutListOverrides) : {});
      setManualSheetPlacementsState(data.manualSheetPlacements && typeof data.manualSheetPlacements === "object" ? (data.manualSheetPlacements as ManualSheetPlacementMap) : {});
      clearSavedNesting(userLsKey);
      clearShareParam();
      showToast(
        resolveImportedProjectNotice("shared link", curUser, data.savedByUserId, data.savedByUserName, lockedIzzat),
        "ok",
      );
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userLsKey = userStorageKey(activeUserId, SETTINGS_VERSION);
  const autosaveMountedRef = useRef<string | null>(null);

  useEffect(() => {
    if (autosaveMountedRef.current !== userLsKey) {
      autosaveMountedRef.current = userLsKey;
      return;
    }
    dirtyRef.current = true;
    setIsDirty(true);
    const t = setTimeout(() => {
      try {
        const payload = JSON.stringify({
          settings,
          cabinets,
          project,
          customers,
          library: library.filter((l) => !l.builtin),
          grain,
          rotation,
          skipNest,
          sizeOverride,
          cutListOverrides,
          manualSheetPlacements,
        });
        const res = saveRaw(userLsKey, payload);
        if (!res.ok) {
          if (res.quota) {
            setQuotaWarn(`Storage full (${storageInfo().percent}%). Export your project as .json to free space.`);
            const backs = listBackups(SETTINGS_VERSION, activeUserId);
            if (backs.length > 2) {
              try {
                const oldest = backs[backs.length - 1];
                localStorage.removeItem(oldest.key);
                const retry = saveRaw(userLsKey, payload);
                if (retry.ok) setQuotaWarn(null);
              } catch {}
            }
            void idbSet(userLsKey, payload);
          } else {
            setQuotaWarn(`Save failed: ${res.error}`);
            void idbSet(userLsKey, payload).then((ok) => {
              if (ok) setQuotaWarn("Save failed — a copy was kept in offline fallback storage (IndexedDB).");
            });
          }
        } else {
          setQuotaWarn(null);
          try {
            const last = localStorage.getItem("cnc-last-backup-ts");
            const now = Date.now();
            if (!last || now - parseInt(last, 10) > 60000) {
              rotateBackups(SETTINGS_VERSION, payload, activeUserId);
              localStorage.setItem("cnc-last-backup-ts", String(now));
            }
          } catch {}
          dirtyRef.current = false;
          setIsDirty(false);
          setLastSavedAt(new Date());
        }
      } catch (e: any) {
        setQuotaWarn(`Autosave error: ${String(e?.message || e).slice(0, 200)}`);
        try {
          void idbSet(
            userLsKey,
            JSON.stringify({
              settings,
              cabinets,
              project,
              customers,
              library: library.filter((l) => !l.builtin),
              grain,
              rotation,
              skipNest,
              sizeOverride,
              cutListOverrides,
              manualSheetPlacements,
            }),
          );
        } catch {}
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [settings, cabinets, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides, manualSheetPlacements, userLsKey, activeUserId]);

  const idbRecoveredRef = useRef<string | null>(null);
  useEffect(() => {
    if (idbRecoveredRef.current === userLsKey) return;
    idbRecoveredRef.current = userLsKey;
    void (async () => {
      try {
        if (loadRaw(userLsKey)) return;
        const fb = await idbGet(userLsKey);
        if (!fb) return;
        const parsed = parsePersisted(fb);
        if (!parsed || parsed.cabinets.length === 0) return;
        if (saveRaw(userLsKey, fb).ok) {
          const curUser = activeUserRef.current;
          const methodRes = applyUserLinkedMethod(parsed.settings, curUser, false);
          const nextSettings = applyUserMachineProfile(methodRes.settings, curUser, false);
          const nextCabs = isIzzatConstructionLocked(curUser, nextSettings)
            ? parsed.cabinets.map(enforceIzzatCabinetRule)
            : parsed.cabinets;
          if (methodRes.changed) clearSavedNesting(userLsKey);
          setSettingsState(nextSettings);
          setCabinetsState(nextCabs);
          setProjectState(parsed.project);
          setCustomersState(parsed.customers);
          setLibraryState(parsed.library);
          setGrainState(parsed.grain);
          setRotationState(parsed.rotation);
          setSkipNestState(parsed.skipNest);
          setSizeOverrideState(parsed.sizeOverride);
          setCutListOverridesState(parsed.cutListOverrides);
          setManualSheetPlacementsState(parsed.manualSheetPlacements);
          setSelectedId(parsed.cabinets[0]?.id ?? null);
          setQuotaWarn("Recovered your project from offline fallback storage.");
        }
      } catch {}
    })();
  }, [userLsKey]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const setCabinets = useCallback((fn: (c: Cabinet[]) => Cabinet[]) => setCabinetsState(fn), []);
  const setCustomers = useCallback((fn: (c: Customer[]) => Customer[]) => setCustomersState(fn), []);

  const stateRef = useRef({
    settings,
    cabinets,
    project,
    customers,
    library,
    grain,
    rotation,
    skipNest,
    sizeOverride,
    cutListOverrides,
    manualSheetPlacements,
  });
  stateRef.current = { settings, cabinets, project, customers, library, grain, rotation, skipNest, sizeOverride, cutListOverrides, manualSheetPlacements };

  const activeUser = useMemo(() => users.find((u) => u.id === activeUserId) ?? null, [users, activeUserId]);
  const activeUserRef = useRef<User | null>(activeUser);
  activeUserRef.current = activeUser;
  const izzatLocked = useMemo(() => isIzzatConstructionLocked(activeUser, settings), [activeUser, settings]);
  const activeUserDisplay = activeUser?.name ?? "User";
  const {
    connected: wsConnected,
    presence: wsPresence,
    emitCabinetParams,
    emitRoomMove,
  } = useRealtimeSync(
    project.name || "Untitled Project",
    firebaseUser?.displayName || activeUserDisplay,
    useCallback((remoteCab: Cabinet, meta: RemoteCabinetMeta) => {
      const migrated = migrateCabinet(remoteCab);
      const localCab = stateRef.current.cabinets.find((c) => c.id === migrated.id);
      const lastEdit = lastLocalCabEditRef.current.get(migrated.id) ?? 0;
      const recentlyEditedLocally = Date.now() - lastEdit < 20_000;
      if (localCab && recentlyEditedLocally && cabinetRevisionHash(localCab) !== cabinetRevisionHash(migrated)) {
        setSyncConflicts((prev) => {
          const rest = prev.filter((p) => p.cabinetId !== migrated.id);
          return [
            {
              cabinetId: migrated.id,
              cabinetName: localCab.name || migrated.name,
              senderName: meta.senderName,
              receivedAt: meta.updatedAt,
              localCab,
              remoteCab: migrated,
            },
            ...rest,
          ].slice(0, 5);
        });
        return;
      }
      setCabinetsState((prev) => prev.map((c) => (c.id === migrated.id ? migrated : c)));
    }, []),
    useCallback((cabinetId: string, snappedPlan: { x: number; z: number; rotDeg: number }) => {
      setCabinetsState((prev) =>
        prev.map((c) => (c.id === cabinetId ? { ...c, plan: { ...c.plan, ...snappedPlan } } : c)),
      );
    }, []),
  );

  const revealFinishMode = useCallback(() => {
    setProjectState((prev) => {
      const cur = migrateRoomConfig(prev.room);
      if ((cur.roomColorMode ?? "category") === "finish") return prev;
      return { ...prev, room: { ...cur, roomColorMode: "finish" } };
    });
  }, []);

  const setSettingsFromUi = useCallback(
    (action: Settings | ((prev: Settings) => Settings)) => {
      setSettingsState((prev) => {
        const next = typeof action === "function" ? action(prev) : action;
        const appearanceChanged =
          prev.colorPlywood !== next.colorPlywood ||
          prev.colorMdf !== next.colorMdf ||
          prev.colorBack !== next.colorBack ||
          prev.colorKick !== next.colorKick ||
          prev.opacityPlywood !== next.opacityPlywood ||
          prev.opacityMdf !== next.opacityMdf ||
          prev.opacityBack !== next.opacityBack ||
          prev.opacityKick !== next.opacityKick ||
          prev.mdfFinish !== next.mdfFinish ||
          prev.glassColor !== next.glassColor ||
          prev.glassOpacity !== next.glassOpacity ||
          prev.frameColor !== next.frameColor ||
          prev.defaultPlyId !== next.defaultPlyId ||
          (prev.plyMaterials !== next.plyMaterials &&
            JSON.stringify(prev.plyMaterials ?? []) !== JSON.stringify(next.plyMaterials ?? []));
        if (appearanceChanged) {
          queueMicrotask(revealFinishMode);
        }
        return next;
      });
    },
    [revealFinishMode],
  );

  const updateCabinet = useCallback(
    (id: string, fn: (c: Cabinet) => Cabinet) => {
      const existing = stateRef.current.cabinets.find((c) => c.id === id);
      const lockIzzat = isIzzatConstructionLocked(activeUserRef.current, stateRef.current.settings);
      const applyRule = (nextCab: Cabinet) => (lockIzzat ? enforceIzzatCabinetRule(nextCab) : nextCab);
      const updated = existing ? applyRule(fn(existing)) : null;
      setCabinetsState((prev) => prev.map((c) => (c.id === id ? (updated ?? applyRule(fn(c))) : c)));
      if (updated) {
        lastLocalCabEditRef.current.set(id, Date.now());
        emitCabinetParams(updated, stateRef.current.settings);
        if (updated.plan !== existing?.plan) {
          emitRoomMove(updated, stateRef.current.project.room);
        }
        if (existing) {
          const doorFinishChanged = (a: Cabinet, b: Cabinet) => {
            const sig = (cab: Cabinet) =>
              cab.rows
                .map((r) =>
                  r.columns
                    .map((col) => `${col.door?.material ?? ""}:${col.door?.finish ?? ""}`)
                    .join(","),
                )
                .join("|");
            return sig(a) !== sig(b);
          };
          const materialOrColorChanged =
            existing.matId !== updated.matId ||
            existing.backMaterial !== updated.backMaterial ||
            existing.roomFinishColor !== updated.roomFinishColor ||
            existing.roomFinishScope !== updated.roomFinishScope ||
            (existing.panelOverrides !== updated.panelOverrides &&
              JSON.stringify(existing.panelOverrides ?? {}) !== JSON.stringify(updated.panelOverrides ?? {})) ||
            doorFinishChanged(existing, updated);
          if (materialOrColorChanged) {
            revealFinishMode();
          }
        }
      }
    },
    [emitCabinetParams, emitRoomMove, revealFinishMode],
  );

  // Global bounded undo/redo across cabinet & project mutations (RoomPlanner & CncTab keep their own local undo)
  type GlobalSnap = { cabinets: Cabinet[]; project: ProjectInfo };
  const cloneSnap = (snap: GlobalSnap): GlobalSnap => {
    try {
      return structuredClone(snap);
    } catch {
      return JSON.parse(JSON.stringify(snap)) as GlobalSnap;
    }
  };
  const globalPastRef = useRef<GlobalSnap[]>([]);
  const globalFutureRef = useRef<GlobalSnap[]>([]);
  const settledHistoryRef = useRef<GlobalSnap>({ cabinets: boot.state.cabinets, project: boot.state.project });
  const historyBurstTimerRef = useRef<number | null>(null);
  const skipHistoryRef = useRef(false);
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });

  const resetGlobalHistory = useCallback((nextCabs: Cabinet[], nextProject: ProjectInfo) => {
    if (historyBurstTimerRef.current !== null) {
      window.clearTimeout(historyBurstTimerRef.current);
      historyBurstTimerRef.current = null;
    }
    skipHistoryRef.current = true;
    globalPastRef.current = [];
    globalFutureRef.current = [];
    settledHistoryRef.current = cloneSnap({ cabinets: nextCabs, project: nextProject });
    setHistoryCounts({ past: 0, future: 0 });
  }, []);

  const historyMountedRef = useRef(false);
  useEffect(() => {
    return () => {
      if (historyBurstTimerRef.current !== null) {
        window.clearTimeout(historyBurstTimerRef.current);
        historyBurstTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!historyMountedRef.current) {
      historyMountedRef.current = true;
      settledHistoryRef.current = cloneSnap({ cabinets, project });
      return;
    }
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      settledHistoryRef.current = cloneSnap({ cabinets, project });
      return;
    }
    if (historyBurstTimerRef.current === null) {
      globalPastRef.current = [...globalPastRef.current.slice(-34), settledHistoryRef.current];
      globalFutureRef.current = [];
      setHistoryCounts({ past: globalPastRef.current.length, future: 0 });
    } else {
      window.clearTimeout(historyBurstTimerRef.current);
    }
    historyBurstTimerRef.current = window.setTimeout(() => {
      historyBurstTimerRef.current = null;
      settledHistoryRef.current = cloneSnap({ cabinets, project });
    }, 450);
  }, [cabinets, project]);

  const performGlobalUndo = useCallback(() => {
    if (globalPastRef.current.length === 0) return;
    if (historyBurstTimerRef.current !== null) {
      window.clearTimeout(historyBurstTimerRef.current);
      historyBurstTimerRef.current = null;
    }
    const prevSnap = globalPastRef.current[globalPastRef.current.length - 1];
    const currentSnap = cloneSnap({ cabinets: stateRef.current.cabinets, project: stateRef.current.project });
    globalPastRef.current = globalPastRef.current.slice(0, -1);
    globalFutureRef.current = [currentSnap, ...globalFutureRef.current.slice(0, 34)];
    skipHistoryRef.current = true;
    settledHistoryRef.current = cloneSnap(prevSnap);
    setCabinetsState(prevSnap.cabinets.map(migrateCabinet));
    setProjectState(sanitizeProject(prevSnap.project));
    setSelectedId((cur) => (cur && prevSnap.cabinets.some((c) => c.id === cur) ? cur : (prevSnap.cabinets[0]?.id ?? null)));
    setHistoryCounts({ past: globalPastRef.current.length, future: globalFutureRef.current.length });
    showToast("Undid last change", "ok");
  }, [showToast]);

  const performGlobalRedo = useCallback(() => {
    if (globalFutureRef.current.length === 0) return;
    if (historyBurstTimerRef.current !== null) {
      window.clearTimeout(historyBurstTimerRef.current);
      historyBurstTimerRef.current = null;
    }
    const nextSnap = globalFutureRef.current[0];
    const currentSnap = cloneSnap({ cabinets: stateRef.current.cabinets, project: stateRef.current.project });
    globalFutureRef.current = globalFutureRef.current.slice(1);
    globalPastRef.current = [...globalPastRef.current.slice(-34), currentSnap];
    skipHistoryRef.current = true;
    settledHistoryRef.current = cloneSnap(nextSnap);
    setCabinetsState(nextSnap.cabinets.map(migrateCabinet));
    setProjectState(sanitizeProject(nextSnap.project));
    setSelectedId((cur) => (cur && nextSnap.cabinets.some((c) => c.id === cur) ? cur : (nextSnap.cabinets[0]?.id ?? null)));
    setHistoryCounts({ past: globalPastRef.current.length, future: globalFutureRef.current.length });
    showToast("Redid change", "ok");
  }, [showToast]);

  const deletedUserIdsRef = useRef<Set<string>>(new Set());

  const saveActiveUserNow = useCallback(() => {
    if (deletedUserIdsRef.current.has(activeUserId)) return { ok: false, quota: false, error: "This user was deleted." };
    try {
      const s = stateRef.current;
      const result = saveRaw(
        userStorageKey(activeUserId, SETTINGS_VERSION),
        JSON.stringify({ ...s, library: s.library.filter((l) => !l.builtin) }),
      );
      if (result.ok) dirtyRef.current = false;
      return result;
    } catch (error) {
      return { ok: false, quota: false, error: String((error as Error)?.message || error) };
    }
  }, [activeUserId]);

  const switchToUser = useCallback(
    (id: string) => {
      if (id === activeUserId) return true;
      const saveResult = saveActiveUserNow();
      if (!saveResult.ok && !deletedUserIdsRef.current.has(activeUserId)) {
        setActiveUserId(activeUserId, SETTINGS_VERSION);
        setUsers(listUsers(SETTINGS_VERSION));
        setQuotaWarn(`Cannot switch users because the current user's data could not be saved: ${saveResult.error || "browser storage is unavailable"}`);
        return false;
      }
      setActiveUserId(id, SETTINGS_VERSION);
      const allUsers = listUsers(SETTINGS_VERSION);
      const targetUser = allUsers.find((u) => u.id === id) ?? null;
      const st = loadPersistedForUser(id, targetUser);
      setActiveUserIdState(id);
      setUsers(allUsers);
      resetGlobalHistory(st.cabinets, st.project);
      setSettingsState(st.settings);
      setCabinetsState(st.cabinets);
      setProjectState(st.project);
      setCustomersState(st.customers);
      setLibraryState(st.library);
      setGrainState(st.grain);
      setRotationState(st.rotation);
      setSkipNestState(st.skipNest);
      setSizeOverrideState(st.sizeOverride);
      setCutListOverridesState(st.cutListOverrides);
      setManualSheetPlacementsState(st.manualSheetPlacements);
      setSelectedId(st.cabinets[0]?.id ?? null);
      setSelectedZone(null);
      setStage("design");
      setDesignView(st.cabinets.length > 0 ? "studio" : "project");
      lastFileRef.current = null;
      dirtyRef.current = false;
      setQuotaWarn(null);
      return true;
    },
    [activeUserId, resetGlobalHistory, saveActiveUserNow],
  );

  const handleCreateUser = useCallback(
    (input: NewUserSetupParams | string, legacyDefaultMethodId?: string) => {
      const saveResult = saveActiveUserNow();
      if (!saveResult.ok && !deletedUserIdsRef.current.has(activeUserId)) {
        setQuotaWarn(
          `Cannot create a user because the current user's data could not be saved: ${saveResult.error || "browser storage is unavailable"}`,
        );
        return false;
      }
      const params: NewUserSetupParams =
        typeof input === "string"
          ? { name: input, templateUserId: "clean", defaultMethodId: legacyDefaultMethodId }
          : input;
      const {
        settings: seededSettings,
        resolvedMethodId,
        resolvedMachineProfileId,
      } = buildNewUserSettings(params, SETTINGS_VERSION, users, settings, activeUserId);
      const u = createUser(params.name, SETTINGS_VERSION, resolvedMethodId, resolvedMachineProfileId);
      const seededPayload = {
        settings: seededSettings,
        cabinets: demoCabinets(seededSettings),
        project: defaultProject(),
        customers: [],
        library: [],
        grain: {},
        rotation: {},
        skipNest: {},
        sizeOverride: {},
        cutListOverrides: {},
        manualSheetPlacements: {},
      };
      const writeRes = saveRaw(userStorageKey(u.id, SETTINGS_VERSION), JSON.stringify(seededPayload));
      if (!writeRes.ok) {
        deleteUser(u.id, SETTINGS_VERSION);
        setQuotaWarn(
          `Cannot create "${params.name.trim() || "user"}": ${writeRes.error || "browser storage is unavailable"}`,
        );
        return false;
      }
      setUsers(listUsers(SETTINGS_VERSION));
      return switchToUser(u.id);
    },
    [activeUserId, saveActiveUserNow, settings, switchToUser, users],
  );

  const handleRenameUser = useCallback((id: string, name: string) => {
    renameUser(id, name, SETTINGS_VERSION);
    setUsers(listUsers(SETTINGS_VERSION));
  }, []);

  const handleDeleteUser = useCallback(
    (id: string) => {
      deletedUserIdsRef.current.add(id);
      deleteUser(id, SETTINGS_VERSION);
      const rest = listUsers(SETTINGS_VERSION);
      if (rest.length === 0) {
        const u = createUser("Default", SETTINGS_VERSION);
        setUsers(listUsers(SETTINGS_VERSION));
        switchToUser(u.id);
        return;
      }
      setUsers(rest);
      if (id === activeUserId) switchToUser(rest[0].id);
    },
    [activeUserId, switchToUser],
  );

  const logout = useCallback(() => {
    const saveResult = saveActiveUserNow();
    if (!saveResult.ok) {
      setQuotaWarn(`Cannot switch users because the current user's data could not be saved: ${saveResult.error || "browser storage is unavailable"}`);
      return;
    }
    dirtyRef.current = false;
    setGateClosable(true);
    setGateOpen(true);
  }, [saveActiveUserNow]);

  const settledCabinets = useDebounced(cabinets, 240);
  const settledSettings = useDebounced(settings, 240);
  const settledPanels = useDebounced(panels, 240);
  const settledSizeOverride = useDebounced(sizeOverride, 240);
  const checksPending =
    settledCabinets !== cabinets ||
    settledSettings !== settings ||
    settledPanels !== panels ||
    settledSizeOverride !== sizeOverride;

  const projectPreflight = useMemo(
    () => summarizeProductionIssues(collectProductionIssues(settledCabinets, settledSettings, settledPanels, settledSizeOverride, grain, rotation, skipNest, cutListOverrides)),
    [settledCabinets, settledSettings, settledPanels, settledSizeOverride, grain, rotation, skipNest, cutListOverrides],
  );

  const globalAuditReport = useMemo(
    () =>
      globalAuditOpen
        ? buildUnifiedWorkshopAudit({
            cabinets,
            settings,
            panels,
            sizeOverride,
            grain,
            rotation,
            skipNest,
            cutListOverrides,
          })
        : null,
    [globalAuditOpen, cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides],
  );

  const requestProductionAction = useCallback(
    (label: string, proceed: () => void) => {
      const currentPreflight = checksPending
        ? summarizeProductionIssues(collectProductionIssues(cabinets, settings, panels, sizeOverride, grain, rotation, skipNest, cutListOverrides))
        : projectPreflight;
      if (currentPreflight.blocking === 0) {
        proceed();
        return;
      }
      setConfirmDialog({
        title: `${label} — Preflight Warning`,
        message: `${label} has ${currentPreflight.blocking} blocking preflight error${currentPreflight.blocking === 1 ? "" : "s"}. Continue anyway?`,
        confirmLabel: "Continue Anyway",
        tone: "warn",
        onConfirm: proceed,
      });
    },
    [cabinets, checksPending, cutListOverrides, grain, panels, projectPreflight, rotation, settings, sizeOverride, skipNest],
  );

  const navigateToLegacyTab = useCallback((target: LegacyTabId) => {
    if (target === "project") {
      setStage("design");
      setDesignView("project");
    } else if (target === "edit") {
      setStage("design");
      setDesignView("studio");
    } else if (target === "assembly") {
      setStage("design");
      setDesignView("assembly");
    } else if (target === "drawingImport") {
      setStage("design");
      setDesignView("drawingImport");
    } else if (target === "miter") {
      setStage("design");
      setDesignView("miter");
    } else if (target === "settings") {
      setStage("design");
      setDesignView("settings");
    } else if (target === "view3d" || target === "view2d" || target === "plan" || target === "room3d") {
      setStage("layout");
      setLayoutView(target);
    } else if (target === "cut" || target === "nest" || target === "clamps" || target === "bom" || target === "shop") {
      setStage("nest");
      setNestView(target);
    } else {
      setStage("cam");
      setCamView(target);
    }
  }, []);

  const navigateToProductionIssue = useCallback(
    (issue: ProductionIssue) => {
      if (issue.cabinetId && cabinets.some((cabinet) => cabinet.id === issue.cabinetId)) {
        setSelectedId(issue.cabinetId);
      }
      if (issue.targetTab) navigateToLegacyTab(issue.targetTab);
    },
    [cabinets, navigateToLegacyTab],
  );

  const { stats, healthByCab } = useMemo(() => {
    const health = new Map<string, { err: number; warn: number }>();
    let parts = 0;
    let holes = 0;
    let units = 0;
    for (const c of settledCabinets) {
      const m = getCabinetMetrics(c, settledSettings);
      parts += m.partCount;
      holes += m.holeCount;
      units += Math.max(1, c.qty);
      health.set(c.id, { err: m.err, warn: m.warn });
    }
    return {
      stats: { cabs: settledCabinets.length, parts, holes, units },
      healthByCab: health,
    };
  }, [settledCabinets, settledSettings]);

  useEffect(() => {
    if (cabinets.length === 0 && panels.length === 0) setNestSummary(null);
  }, [cabinets.length, panels.length]);

  const handleDuplicateCabinet = useCallback(
    (id: string) => {
      const src = cabinets.find((c) => c.id === id);
      if (!src) return;
      const srcGroup = src.groupId ? project.cabinetGroups?.find((g) => g.id === src.groupId) : undefined;
      const name = srcGroup
        ? nextGroupCabinetName(
            srcGroup.name,
            src.type,
            cabinets.filter((c) => c.groupId === srcGroup.id),
          )
        : nextCopyName(src.name, cabinets.map((c) => c.name));
      const dup = duplicateCabinet(src, name);
      setCabinetsState((cs) => [...cs, dup]);
      setSelectedId(dup.id);
      setSelectedZone(null);
    },
    [cabinets, project.cabinetGroups],
  );

  const handleDeleteCabinet = useCallback(
    (id: string) => {
      const target = cabinets.find((c) => c.id === id);
      if (!target) return;
      setConfirmDialog({
        title: "Delete Cabinet",
        message: `Delete cabinet "${target.name}"? This removes it from the active project.`,
        confirmLabel: "Delete Cabinet",
        tone: "danger",
        onConfirm: () => {
          setCabinetsState((curr) => {
            const next = curr.filter((c) => c.id !== id);
            if (selectedId === id) {
              setSelectedId(next[0]?.id ?? null);
              setSelectedZone(null);
            }
            return next;
          });
          setCheckedCabinetIds((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
          setProjectState((prev) => {
            if (!prev.cabinetRuns?.some((r) => r.cabinetIds.includes(id) || r.gridCells?.some((c) => c.cabinetId === id))) return prev;
            return {
              ...prev,
              cabinetRuns: prev.cabinetRuns.map((r) => ({
                ...r,
                cabinetIds: r.cabinetIds.filter((cid) => cid !== id),
                gridCells: r.gridCells ? r.gridCells.filter((c) => c.cabinetId !== id) : undefined,
              })),
            };
          });
          showToast(`Deleted ${target.name}`, "warn", { actionLabel: "Undo", undoGlobal: true });
        },
      });
    },
    [cabinets, selectedId, showToast],
  );

  const handleToggleCheckCabinet = useCallback((id: string) => {
    setCheckedCabinetIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleBulkDuplicate = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const sources = cabinets.filter((c) => idSet.has(c.id));
      if (sources.length === 0) return;
      const existingNames = cabinets.map((c) => c.name);
      const occupiedByGroup = new Map<string, { id: string; name: string }[]>();
      const copies: Cabinet[] = [];
      for (const src of sources) {
        const srcGroup = src.groupId ? project.cabinetGroups?.find((g) => g.id === src.groupId) : undefined;
        let name: string;
        if (srcGroup) {
          let occupied = occupiedByGroup.get(srcGroup.id);
          if (!occupied) {
            occupied = cabinets.filter((c) => c.groupId === srcGroup.id).map((c) => ({ id: c.id, name: c.name }));
            occupiedByGroup.set(srcGroup.id, occupied);
          }
          name = nextGroupCabinetName(srcGroup.name, src.type, occupied);
          const dup = duplicateCabinet(src, name);
          occupied.push({ id: dup.id, name });
          existingNames.push(name);
          copies.push(dup);
        } else {
          name = nextCopyName(src.name, existingNames);
          existingNames.push(name);
          copies.push(duplicateCabinet(src, name));
        }
      }
      setCabinetsState((curr) => [...curr, ...copies]);
      setSelectedId(copies[copies.length - 1].id);
      setCheckedCabinetIds(new Set(copies.map((c) => c.id)));
      showToast(`Duplicated ${copies.length} unit${copies.length === 1 ? "" : "s"}`, "ok");
    },
    [cabinets, project.cabinetGroups, showToast],
  );

  const handleBulkDelete = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      const count = cabinets.filter((c) => idSet.has(c.id)).length;
      if (count === 0) return;
      setCabinetsState((curr) => {
        const next = curr.filter((c) => !idSet.has(c.id));
        if (selectedId && idSet.has(selectedId)) {
          setSelectedId(next[0]?.id ?? null);
          setSelectedZone(null);
        }
        return next;
      });
      setCheckedCabinetIds(new Set());
      setCutListOnlyChecked(false);
      showToast(`Deleted ${count} unit${count === 1 ? "" : "s"}`, "warn", { actionLabel: "Undo", undoGlobal: true });
    },
    [cabinets, selectedId, showToast],
  );

  const handleBulkChangeType = useCallback(
    (ids: string[], nextType: CabinetType) => {
      const idSet = new Set(ids);
      const meta = TYPE_META[nextType];
      if (!meta || idSet.size === 0) return;
      setCabinetsState((curr) =>
        curr.map((c) => {
          if (!idSet.has(c.id)) return c;
          const isWall = nextType === "wall" || nextType === "openWall" || nextType === "cornerWall";
          return {
            ...c,
            type: nextType,
            hasToeKick: isWall ? false : c.hasToeKick,
          };
        }),
      );
      showToast(
        `Changed ${idSet.size} unit${idSet.size === 1 ? "" : "s"} to ${getCabinetTypeLabel(nextType)}`,
        "ok",
        { actionLabel: "Undo", undoGlobal: true },
      );
    },
    [showToast],
  );

  const handleCreateGroup = useCallback((customName?: string): string => {
    const newId = uid();
    const fallbackName = typeof customName === "string" ? customName.trim() : "";
    const existingNow = project.cabinetGroups ?? [];
    const predictedName = fallbackName || nextGroupName(existingNow);
    setProjectState((prev) => {
      const existing = prev.cabinetGroups ?? [];
      const name = fallbackName || nextGroupName(existing);
      return {
        ...prev,
        cabinetGroups: [
          ...existing,
          { id: newId, name, collapsed: false, visible: true, order: existing.length },
        ],
      };
    });
    setActiveGroupId(newId);
    showToast(`Created ${predictedName}.`, "ok");
    return newId;
  }, [project.cabinetGroups, showToast]);

  const handleRenameGroup = useCallback((groupId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const oldName = project.cabinetGroups?.find((g) => g.id === groupId)?.name ?? "";
    setProjectState((prev) => ({
      ...prev,
      cabinetGroups: (prev.cabinetGroups ?? []).map((g) =>
        g.id === groupId ? { ...g, name: trimmed } : g,
      ),
    }));
    if (oldName && oldName !== trimmed) {
      setCabinetsState((curr) => renameGroupPrefixOnCabinets(curr, groupId, oldName, trimmed));
    }
  }, [project.cabinetGroups]);

  const handleRenumberGroup = useCallback(
    (groupId: string) => {
      const grp = project.cabinetGroups?.find((g) => g.id === groupId);
      if (!grp) return;
      const res = renumberCabinetsInGroup(cabinets, groupId, project.cabinetGroups);
      if (res.count === 0) return;
      setCabinetsState(res.cabinets);
      showToast(`Renumbered ${res.count} cabinet${res.count === 1 ? "" : "s"} in ${grp.name} starting from 1.`, "ok", {
        actionLabel: "Undo",
        undoGlobal: true,
      });
    },
    [cabinets, project.cabinetGroups, showToast],
  );

  const handleMarkGroupCut = useCallback(
    (groupId: string) => {
      const grp = project.cabinetGroups?.find((g) => g.id === groupId);
      const groupCabs = cabinets.filter((c) => c.groupId === groupId);
      if (!grp || groupCabs.length === 0) return;
      const groupParts = allProjectPartsMerged(groupCabs, settings, project, grain, [], rotation, skipNest, sizeOverride, cutListOverrides);
      if (!groupParts.length) return;
      const allAlreadyCut = groupParts.every((p) => p.skipNest);
      const targetIds = groupParts.map((p) => partToggleId(p));
      const pieces = groupParts.reduce((s, p) => s + p.qty, 0);
      setSkipNestState((prev) => {
        const next = { ...prev };
        for (const id of targetIds) {
          if (allAlreadyCut) delete next[id];
          else next[id] = true;
        }
        return next;
      });
      showToast(
        allAlreadyCut
          ? `Restored ${pieces} piece${pieces === 1 ? "" : "s"} in ${grp.name} to To Cut.`
          : `Marked ${pieces} piece${pieces === 1 ? "" : "s"} in ${grp.name} as Cut.`,
        "ok",
        { actionLabel: "Undo", undoGlobal: true },
      );
    },
    [cabinets, cutListOverrides, grain, project, rotation, settings, showToast, sizeOverride, skipNest],
  );

  const handleToggleGroupCollapse = useCallback((groupId: string) => {
    setProjectState((prev) => {
      const list = prev.cabinetGroups ?? [];
      const target = list.find((g) => g.id === groupId);
      const willExpand = target ? Boolean(target.collapsed) : true;
      return {
        ...prev,
        cabinetGroups: list.map((g) =>
          g.id === groupId
            ? { ...g, collapsed: !willExpand }
            : willExpand
              ? { ...g, collapsed: true }
              : g,
        ),
      };
    });
  }, []);

  const handleToggleGroupVisible = useCallback((groupId: string) => {
    setProjectState((prev) => ({
      ...prev,
      cabinetGroups: (prev.cabinetGroups ?? []).map((g) =>
        g.id === groupId ? { ...g, visible: g.visible === false ? true : false } : g,
      ),
    }));
  }, []);

  const handleSetAllGroupsVisible = useCallback((visible: boolean) => {
    setProjectState((prev) => ({
      ...prev,
      cabinetGroups: (prev.cabinetGroups ?? []).map((g) => ({ ...g, visible })),
    }));
  }, []);

  const handleDeleteGroup = useCallback(
    (groupId: string) => {
      const oldGroupName = project.cabinetGroups?.find((g) => g.id === groupId)?.name;
      setProjectState((prev) => ({
        ...prev,
        cabinetGroups: (prev.cabinetGroups ?? []).filter((g) => g.id !== groupId),
      }));
      setCabinetsState((curr) =>
        curr.map((c) =>
          c.groupId === groupId
            ? { ...c, groupId: null, name: stripGroupPrefix(c.name, project.cabinetGroups, oldGroupName) }
            : c,
        ),
      );
      setActiveGroupId((prev) => (prev === groupId ? null : prev));
      showToast("Deleted group (cabinets moved to Ungrouped).", "warn", {
        actionLabel: "Undo",
        undoGlobal: true,
      });
    },
    [project.cabinetGroups, showToast],
  );

  const handleAssignCabinetGroup = useCallback(
    (cabId: string, groupId: string | null) => {
      setCabinetsState((curr) =>
        assignCabinetsToGroupWithNames(curr, [cabId], groupId, project.cabinetGroups),
      );
    },
    [project.cabinetGroups],
  );

  const handleBulkAssignGroup = useCallback(
    (ids: string[], groupId: string | null) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      setCabinetsState((curr) =>
        assignCabinetsToGroupWithNames(curr, ids, groupId, project.cabinetGroups),
      );
      const grpName = groupId
        ? project.cabinetGroups?.find((g) => g.id === groupId)?.name ?? "group"
        : "Ungrouped";
      showToast(`Moved ${idSet.size} unit${idSet.size === 1 ? "" : "s"} to ${grpName}.`, "ok", {
        actionLabel: "Undo",
        undoGlobal: true,
      });
    },
    [project.cabinetGroups, showToast],
  );

  useEffect(() => {
    setCheckedCabinetIds((prev) => {
      if (prev.size === 0) return prev;
      const live = new Set(cabinets.map((c) => c.id));
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (live.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [cabinets]);

  const withActiveGroup = useCallback(
    (incoming: Cabinet[]): Cabinet[] => {
      const groups = project.cabinetGroups ?? [];
      const validIds = new Set(groups.map((g) => g.id));
      const defaultGroupId = activeGroupId && validIds.has(activeGroupId) ? activeGroupId : null;
      let acc = cabinets;
      const result: Cabinet[] = [];
      for (const cab of incoming) {
        const targetGroupId =
          cab.groupId && validIds.has(cab.groupId) ? cab.groupId : defaultGroupId;
        if (!targetGroupId) {
          acc = [...acc, cab];
          result.push(cab);
          continue;
        }
        const combined = assignCabinetsToGroupWithNames(
          [...acc, cab],
          [cab.id],
          targetGroupId,
          groups,
        );
        const namedCab = combined[combined.length - 1];
        acc = combined;
        result.push(namedCab);
      }
      return result;
    },
    [activeGroupId, cabinets, project.cabinetGroups],
  );

  const addCabinetFromCatalog = useCallback(
    (payload: CatalogDragPayload, opts?: { openStudio?: boolean; placeInLayout?: boolean; placeInRoom?: boolean }) => {
      const rawBuilt = buildFromCatalogPreset(payload.presetId, payload, cabinets, settings);
      if (!rawBuilt) return;
      const built = izzatLocked ? enforceIzzatCabinetRule(rawBuilt) : rawBuilt;
      const [cab] = withActiveGroup([built]);
      if (opts?.placeInRoom) {
        const placement = findRoomPlacement(cab, cabinets, migrateRoomConfig(project.room));
        if (!placement.fits) {
          showToast(`Could not add ${cab.name}: no clear placement fits in the room. Increase the room size or move existing cabinets.`, "warn");
          return;
        }
        const isWallType = cab.type === "wall" || cab.type === "openWall" || cab.type === "cornerWall";
        cab.plan = { x: placement.x, z: placement.z };
        cab.layout = { x: placement.x, y: isWallType ? 1400 : 0 };
        setCabinetsState((current) => [...current, cab]);
        setSelectedId(cab.id);
        setSelectedZone(null);
        showToast(
          `Added ${cab.name} to the room at X ${placement.x}, Z ${placement.z} mm`,
          "ok",
        );
        return;
      }
      const snapFlush = payload.snapFlush !== false;
      const anyLayout = cabinets.some((c) => c.layout);
      const anyPlan = cabinets.some((c) => c.plan);
      const shouldSnap = snapFlush || opts?.placeInLayout || anyLayout || anyPlan;
      if (shouldSnap) {
        const snap = snapCabinetNextInRun(cab, cabinets, snapFlush);
        cab.layout = { x: snap.layoutX, y: snap.layoutY };
        cab.plan = { x: snap.planX, z: snap.planZ };
      }
      setCabinetsState((cs) => {
        if (!shouldSnap || cs.length === 0) return [...cs, cab];
        const autoPos = layoutCabs(cs);
        const posById = new Map(autoPos.map((p) => [p.cab.id, p]));
        const normalized = cs.map((existing) =>
          existing.layout
            ? existing
            : {
                ...existing,
                layout: {
                  x: Math.round(posById.get(existing.id)?.x ?? 0),
                  y: Math.round(posById.get(existing.id)?.y ?? 0),
                },
              },
        );
        return [...normalized, cab];
      });
      setSelectedId(cab.id);
      setSelectedZone(null);
      if (opts?.openStudio) {
        setStage("design");
        setDesignView("studio");
      }
      showToast(`Added ${cab.name} (${cab.width}×${cab.height}×${cab.depth} mm)`, "ok");
    },
    [cabinets, izzatLocked, project.room, settings, showToast, withActiveGroup],
  );

  const handleWizardCreate = useCallback(
    (cab: Cabinet, opts?: { keepOpen?: boolean }) => {
      const normalized = izzatLocked ? enforceIzzatCabinetRule(cab) : cab;
      const [named] = withActiveGroup([normalized]);
      setCabinetsState((cs) => [...cs, named]);
      setSelectedId(named.id);
      setSelectedZone(null);
      if (!opts?.keepOpen) {
        setStage("design");
        setDesignView("studio");
      }
      showToast(`Created ${named.name} (${named.width}×${named.height}×${named.depth} mm)`, "ok", {
        actionLabel: "Undo",
        undoGlobal: true,
      });
    },
    [izzatLocked, showToast, withActiveGroup],
  );

  const handleWizardCreateBatch = useCallback(
    (cabs: Cabinet[]) => {
      if (cabs.length === 0) return;
      const normalized = izzatLocked ? cabs.map(enforceIzzatCabinetRule) : cabs;
      const named = withActiveGroup(normalized);
      setCabinetsState((cs) => [...cs, ...named]);
      setSelectedId(named[named.length - 1].id);
      setSelectedZone(null);
      showToast(`Created ${named.length} cabinets (${named.map((c) => `${c.width}mm`).join(", ")})`, "ok", {
        actionLabel: "Undo",
        undoGlobal: true,
      });
    },
    [izzatLocked, showToast, withActiveGroup],
  );

  const handleSaveCustomTemplate = useCallback(
    (name: string, cab: Cabinet) => {
      const cleanName = name.trim() || cab.name.trim() || "Custom Template";
      const cloned = JSON.parse(JSON.stringify(cab)) as Cabinet;
      const item: LibraryItem = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        cabinet: { ...cloned, name: cleanName },
      };
      setLibraryState((prev) => [...prev, item]);
      showToast(`Saved template "${cleanName}"`, "ok");
    },
    [showToast],
  );

  const handleDeleteCustomTemplate = useCallback(
    (id: string) => {
      setLibraryState((prev) => {
        const target = prev.find((l) => l.id === id);
        if (target && !target.builtin) {
          showToast(`Removed template "${target.name}"`, "warn");
        }
        return prev.filter((l) => l.id !== id || l.builtin);
      });
    },
    [showToast],
  );

  const performNewProject = useCallback(() => {
    const hasWork = cabinets.length > 0 || (project.name && project.name !== "Untitled Project") || panels.length > 0;
    if (hasWork) {
      try {
        rotateBackups(
          SETTINGS_VERSION,
          JSON.stringify({
            version: SETTINGS_VERSION,
            settings,
            cabinets,
            project,
            customers,
            library: library.filter((l) => !l.builtin),
            grain,
            rotation,
            skipNest,
            sizeOverride,
            cutListOverrides,
            manualSheetPlacements,
          }),
          activeUserId,
        );
      } catch {}
    }
    const freshProj = defaultProject();
    resetGlobalHistory([], freshProj);
    setCabinetsState([]);
    setProjectState(freshProj);
    setGrainState({});
    setRotationState({});
    setSkipNestState({});
    setSizeOverrideState({});
    setCutListOverridesState({});
    setManualSheetPlacementsState({});
    clearSavedNesting(userLsKey);
    setSelectedId(null);
    setSelectedZone(null);
    setStage("design");
    setDesignView("project");
    lastFileRef.current = null;
    dirtyRef.current = false;
    setIsDirty(false);
    setLastSavedAt(new Date());
    setMenuOpen(false);
    setCadMenuOpen(null);
    setStartModeIsNew(true);
    setStartModeOpen(true);
  }, [activeUserId, cabinets, customers, cutListOverrides, grain, library, manualSheetPlacements, panels.length, project, resetGlobalHistory, rotation, settings, sizeOverride, skipNest, userLsKey]);

  const newProject = () => {
    const hasWork = cabinets.length > 0 || (project.name && project.name !== "Untitled Project") || panels.length > 0;
    if (!hasWork) {
      performNewProject();
      return;
    }
    setConfirmDialog({
      title: "Start New Project",
      message: "Clear the active workspace and start a new project? Your current project is kept in browser backup history.",
      confirmLabel: "New Project",
      tone: "warn",
      onConfirm: performNewProject,
    });
  };

  const performExportProject = (rawName: string) => {
    const clean = rawName.replace(/[^\w\- ]+/g, "").trim() || "cabinet-project";
    const fname = `${clean}.json`;
    download(
      fname,
      JSON.stringify(
        {
          version: SETTINGS_VERSION,
          savedByUserId: activeUserId,
          savedByUserName: activeUserDisplay,
          settings,
          cabinets,
          project: { ...project, name: rawName.trim() || clean },
          customers,
          library: library.filter((l) => !l.builtin),
          grain,
          rotation,
          skipNest,
          sizeOverride,
          cutListOverrides,
          manualSheetPlacements,
        },
        null,
        2,
      ),
      "application/json",
    );
    lastFileRef.current = fname;
    dirtyRef.current = false;
    setIsDirty(false);
    setLastSavedAt(new Date());
    setSaveFlash(true);
    setTimeout(() => setSaveFlash(false), 1400);
    setMenuOpen(false);
    setCadMenuOpen(null);
    showToast(`Exported ${fname}`, "ok");
  };

  const saveProject = (asNew = false) => {
    requestProductionAction("Saving this project", () => {
      const baseName = ((lastFileRef.current ?? "").replace(/\.json$/i, "") || project.name || "cabinet-project").replace(/[^\w\- ]+/g, "").trim() || "cabinet-project";
      const untitled = !project.name || project.name.trim() === "Untitled Project";
      if (asNew || (untitled && !lastFileRef.current)) {
        setSaveAsDialog({ open: true, value: project.name && !untitled ? project.name : "cabinet-project" });
        return;
      }
      performExportProject(baseName);
    });
  };

  const performShareLink = async (): Promise<boolean> => {
    try {
      const url = await buildShareUrl({
        savedByUserId: activeUserId,
        savedByUserName: activeUserDisplay,
        settings,
        cabinets,
        project,
        customers,
        library: library.filter((l) => !l.builtin),
        grain,
        rotation,
        skipNest,
        sizeOverride,
        cutListOverrides,
        manualSheetPlacements,
      });
      if (url.length > 180000) {
        showToast("This project is too large for a link. Download a .json file to share it instead.", "warn");
        return false;
      }
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast("Share link copied to clipboard", "ok");
      setMenuOpen(false);
      setCadMenuOpen(null);
      if (url.length > 8000) {
        const kb = (url.length / 1024).toFixed(1);
        showToast(`Link copied (${kb} KB) — some chat apps may truncate long URLs. Consider .json export.`, "warn");
      } else {
        showToast("Offline project link copied to clipboard.", "ok");
      }
      return true;
    } catch {
      showToast("Could not create share link. Try downloading the project file instead.", "err");
      return false;
    }
  };

  const shareLink = () => {
    requestProductionAction("Sharing this project", () => {
      void performShareLink();
    });
  };

  const loadProject = async (f: File) => {
    try {
      const data = await readProjectFile(f);
      const curUser = activeUserRef.current;
      const activeSettings = stateRef.current.settings;
      const lockedIzzat = isIzzatConstructionLocked(curUser, activeSettings);
      const loadedCabs = adaptImportedCabinetsForActiveUser(
        (data.cabinets ?? []).map(migrateCabinet),
        curUser,
        activeSettings,
      );
      const loadedProj = sanitizeProject({ ...defaultProject(), ...(data.project ?? {}) });
      resetGlobalHistory(loadedCabs, loadedProj);
      setCabinetsState(loadedCabs);
      setProjectState(loadedProj);
      setCustomersState(data.customers ?? []);
      setGrainState((data.grain ?? {}) as GrainOverrides);
      setRotationState((data.rotation ?? {}) as RotationOverrides);
      setSkipNestState((data.skipNest ?? {}) as SkipNestOverrides);
      setSizeOverrideState((data.sizeOverride ?? {}) as SizeOverrides);
      setCutListOverridesState((data.cutListOverrides ?? {}) as CutListOverrides);
      setManualSheetPlacementsState((data.manualSheetPlacements ?? {}) as ManualSheetPlacementMap);
      setLibraryState([...builtinLibrary(activeSettings), ...((data.library ?? []) as LibraryItem[]).filter((l) => !l.builtin)]);
      clearSavedNesting(userLsKey);
      setSelectedId(loadedCabs[0]?.id ?? null);
      setSelectedZone(null);
      lastFileRef.current = f.name;
      dirtyRef.current = false;
      setIsDirty(false);
      setLastSavedAt(new Date());
      setMenuOpen(false);
      showToast(
        resolveImportedProjectNotice(f.name, curUser, data.savedByUserId, data.savedByUserName, lockedIzzat),
        "ok",
      );
    } catch (e) {
      showToast("Could not load project file: " + (e as Error).message, "err");
    }
  };

  const handleCloudSignIn = useCallback(async () => {
    if (!isCloudSupported()) {
      showToast("Cloud sync requires running over http(s) — local autosave is active.", "warn");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      showToast("You are offline — Cloud sign-in requires internet. Local autosave is active.", "warn");
      return;
    }
    try {
      await signInWithGoogle();
      showToast("Signed in to Cloud workspace.", "ok");
    } catch {
      showToast("Cloud sign-in was cancelled or blocked by popup settings.", "warn");
    }
  }, [showToast]);

  const handleSaveToCloud = useCallback(async () => {
    if (!firebaseUser) {
      await handleCloudSignIn();
      return;
    }
    setCloudBusy(true);
    try {
      await saveProjectToCloud(firebaseUser, project.name || "Untitled Project", project, cabinets, settings, {
        grain,
        rotation,
        skipNest,
        sizeOverride,
        cutListOverrides,
        manualSheetPlacements,
      });
      if (cloudProjectsOpen) {
        const refreshed = await listCloudProjects(firebaseUser);
        setCloudProjects(refreshed);
      }
      showToast(`Saved "${project.name || "Untitled Project"}" to Cloud.`, "ok");
    } catch (err) {
      showToast("Cloud save failed: " + (err instanceof Error ? err.message : String(err)), "err");
    } finally {
      setCloudBusy(false);
    }
  }, [cabinets, cloudProjectsOpen, cutListOverrides, firebaseUser, grain, handleCloudSignIn, manualSheetPlacements, project, rotation, settings, showToast, sizeOverride, skipNest]);

  const handleOpenCloudProjects = useCallback(async () => {
    if (!firebaseUser) {
      await handleCloudSignIn();
      return;
    }
    setCloudBusy(true);
    setCloudProjectsOpen(true);
    try {
      const list = await listCloudProjects(firebaseUser);
      setCloudProjects(list);
    } catch {
      showToast("Could not load Cloud projects.", "err");
    } finally {
      setCloudBusy(false);
    }
  }, [firebaseUser, handleCloudSignIn, showToast]);

  const handleLoadCloudProject = useCallback(
    async (projectId: string) => {
      if (!firebaseUser) return;
      setCloudBusy(true);
      try {
        const res = await loadProjectFromCloud(firebaseUser, projectId);
        if (res) {
          const curUser = activeUserRef.current;
          const activeSettings = stateRef.current.settings;
          const lockedIzzat = isIzzatConstructionLocked(curUser, activeSettings);
          const loadedCabs = adaptImportedCabinetsForActiveUser(
            (res.cabinets ?? []).map(migrateCabinet),
            curUser,
            activeSettings,
          );
          const loadedProj = sanitizeProject({ ...defaultProject(), ...res.project });
          resetGlobalHistory(loadedCabs, loadedProj);
          setCabinetsState(loadedCabs);
          setProjectState(loadedProj);
          setGrainState(res.overrides?.grain ?? {});
          setRotationState(res.overrides?.rotation ?? {});
          setSkipNestState(res.overrides?.skipNest ?? {});
          setSizeOverrideState(res.overrides?.sizeOverride ?? {});
          setCutListOverridesState(res.overrides?.cutListOverrides ?? {});
          setManualSheetPlacementsState(res.overrides?.manualSheetPlacements ?? {});
          clearSavedNesting(userLsKey);
          setSelectedId(loadedCabs[0]?.id ?? null);
          setSelectedZone(null);
          setCloudProjectsOpen(false);
          showToast(
            resolveImportedProjectNotice(`"${res.project.name || projectId}"`, curUser, undefined, undefined, lockedIzzat),
            "ok",
          );
        }
      } catch {
        showToast("Could not load selected Cloud project.", "err");
      } finally {
        setCloudBusy(false);
      }
    },
    [firebaseUser, resetGlobalHistory, showToast],
  );

  const handleDeleteCloudProject = useCallback(
    (cp: CloudProjectSummary) => {
      if (!firebaseUser) return;
      setConfirmDialog({
        title: "Delete Cloud Project",
        message: `Permanently delete "${cp.name}" from your Cloud workspace?`,
        confirmLabel: "Delete Cloud Project",
        tone: "danger",
        onConfirm: () => {
          setCloudBusy(true);
          void deleteCloudProject(firebaseUser, cp.id)
            .then(() => {
              setCloudProjects((prev) => prev.filter((item) => item.id !== cp.id));
              showToast(`Deleted "${cp.name}" from Cloud.`, "ok");
            })
            .catch(() => {
              showToast("Could not delete Cloud project.", "err");
            })
            .finally(() => setCloudBusy(false));
        },
      });
    },
    [firebaseUser, showToast],
  );

  const activeUserName = users.find((u) => u.id === activeUserId)?.name ?? "User";
  const lastSavedLabel = lastSavedAt ? lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
  const showExplorer = stage === "design" || (stage === "layout" && layoutView !== "room3d");
  const activeCab = cabinets.find((c) => c.id === selectedId) ?? cabinets[0] ?? null;

  const openCornerBuilder = useCallback(() => {
    if (activeCab && isCorner(activeCab.type)) {
      setCornerStudioState({ cab: activeCab, isNew: false });
      return;
    }
    const cornerCount = cabinets.filter((c) => isCorner(c.type)).length + 1;
    const draft = makeCabinet("cornerBase", 810, 720, 810, `Corner ${cornerCount}`, settings);
    draft.cornerSpec = {
      ...defaultCornerSpec("diagonal", draft),
      backLeftMm: 810,
      backRightMm: 810,
      backLeftStraightMm: 210,
      backRightStraightMm: 210,
      returnDepthMm: 360,
      returnDepthLeftMm: 360,
      returnDepthRightMm: 360,
      backChamferMm: 600,
    };
    setCornerStudioState({ cab: draft, isNew: true });
  }, [activeCab, cabinets, settings]);

  const activeDocId: LegacyTabId =
    stage === "design"
      ? designView === "studio"
        ? "edit"
        : designView
      : stage === "layout"
        ? layoutView
        : stage === "nest"
          ? nestView
          : camView;

  const isViewportLockedHeight =
    (stage === "design" && (designView === "studio" || designView === "assembly" || designView === "drawingImport" || designView === "miter")) ||
    stage === "layout" ||
    (stage === "nest" && nestView === "nest") ||
    (stage === "cam" && (camView === "drill" || camView === "cnc"));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      const isEditing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
      const k = e.key.toLowerCase();

      // Ctrl/Cmd + K opens the Command Palette from anywhere
      if ((e.ctrlKey || e.metaKey) && k === "k") {
        e.preventDefault();
        setShortcutsOpen(false);
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      // "?" opens keyboard shortcut cheat sheet when not typing
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === "?" && !isEditing) {
        if (!commandPaletteOpen) {
          e.preventDefault();
          setShortcutsOpen((prev) => !prev);
        }
        return;
      }

      if (!(e.ctrlKey || e.metaKey)) return;
      if (gateOpen || wizardOpen || methodsModalOpen || confirmDialog || saveAsDialog?.open || cloudProjectsOpen || commandPaletteOpen || shortcutsOpen || revisionsOpen) return;
      if (activeDocId === "room3d" || activeDocId === "cnc") return;
      if (isEditing) return;
      if (k === "z" && !e.shiftKey) {
        if (globalPastRef.current.length > 0) {
          e.preventDefault();
          performGlobalUndo();
        }
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        if (globalFutureRef.current.length > 0) {
          e.preventDefault();
          performGlobalRedo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDocId, cloudProjectsOpen, commandPaletteOpen, confirmDialog, gateOpen, methodsModalOpen, performGlobalRedo, performGlobalUndo, revisionsOpen, saveAsDialog?.open, shortcutsOpen, wizardOpen]);

  // Global fallback context menu (fires only when no specific surface handled right-click
  // and target is not a native text input / editable / G-code viewer).
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      if (isNativeContextMenuTarget(e.target)) return;
      e.preventDefault();
      openContextMenu({
        x: e.clientX,
        y: e.clientY,
        header: {
          title: "Quick Navigation",
          subtitle: activeDocId.toUpperCase(),
        },
        items: [
          { kind: "label", id: "nav-lbl", label: "Pipeline" },
          {
            id: "nav-design",
            label: "1. Design & Room",
            icon: <Compass size={13} />,
            checked: stage === "layout" && layoutView === "room3d",
            onSelect: () => navigateToLegacyTab("room3d"),
          },
          {
            id: "nav-cut",
            label: "2. Cut List",
            icon: <LayoutList size={13} />,
            checked: stage === "nest" && nestView === "cut",
            onSelect: () => navigateToLegacyTab("cut"),
          },
          {
            id: "nav-nest",
            label: "3. Sheet Nesting",
            icon: <Layers size={13} />,
            checked: stage === "nest" && nestView === "nest",
            onSelect: () => navigateToLegacyTab("nest"),
          },
          {
            id: "nav-cnc",
            label: "4. CNC Output",
            icon: <Cpu size={13} />,
            checked: stage === "cam",
            onSelect: () => navigateToLegacyTab("cnc"),
          },
          { kind: "separator", id: "sep-hist" },
          {
            id: "global-undo",
            label: "Undo",
            icon: <Undo2 size={13} />,
            shortcut: "Ctrl+Z",
            disabled: historyCounts.past === 0,
            disabledReason: "Nothing to undo",
            onSelect: performGlobalUndo,
          },
          {
            id: "global-redo",
            label: "Redo",
            icon: <Redo2 size={13} />,
            shortcut: "Ctrl+Y",
            disabled: historyCounts.future === 0,
            disabledReason: "Nothing to redo",
            onSelect: performGlobalRedo,
          },
          { kind: "separator", id: "sep-tools" },
          {
            id: "cmd-palette",
            label: "Command Palette",
            icon: <Sparkles size={13} />,
            shortcut: "Ctrl+K",
            onSelect: () => setCommandPaletteOpen(true),
          },
          {
            id: "toggle-theme",
            label: uiTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
            icon: uiTheme === "dark" ? <Sun size={13} /> : <Moon size={13} />,
            onSelect: toggleUiTheme,
          },
          {
            id: "shortcuts",
            label: "Keyboard Shortcuts",
            icon: <Settings2 size={13} />,
            shortcut: "?",
            onSelect: () => setShortcutsOpen(true),
          },
        ],
      });
    };
    window.addEventListener("contextmenu", onContextMenu);
    return () => window.removeEventListener("contextmenu", onContextMenu);
  }, [activeDocId, historyCounts.future, historyCounts.past, layoutView, navigateToLegacyTab, nestView, openContextMenu, performGlobalRedo, performGlobalUndo, stage, uiTheme]);

  const commandPaletteItems = useMemo<CommandPaletteItem[]>(() => {
    const navItems: CommandPaletteItem[] = DOC_TABS.map((tab) => ({
      id: `nav-${tab.id}`,
      group: "Navigate",
      label: tab.label,
      sub: tab.stage.toUpperCase(),
      icon: tab.icon,
      keywords: `${tab.id} ${tab.stage} tab view`,
      onSelect: () => navigateToLegacyTab(tab.id),
    }));
    const cabItems: CommandPaletteItem[] = cabinets.map((cab) => ({
      id: `cab-${cab.id}`,
      group: "Cabinets",
      label: cab.name,
      sub: `${cab.width}×${cab.height}×${cab.depth} mm`,
      icon: <Box size={13} />,
      keywords: `${cab.type} cabinet mm`,
      onSelect: () => {
        setSelectedId(cab.id);
        setSelectedZone(null);
        navigateToLegacyTab("edit");
      },
    }));
    const actionItems: CommandPaletteItem[] = [
      {
        id: "act-audit",
        group: "Actions",
        label: "Open Global Audit",
        icon: <ShieldCheck size={13} />,
        keywords: "preflight audit check safety errors warnings",
        onSelect: () => setGlobalAuditOpen(true),
      },
      {
        id: "act-revisions",
        group: "Actions",
        label: "Project Revisions & Diff",
        icon: <History size={13} />,
        keywords: "snapshot history revision version diff compare restore",
        onSelect: () => setRevisionsOpen(true),
      },
      {
        id: "act-pack",
        group: "Actions",
        label: "Export Workshop Pack",
        icon: <FileArchive size={13} />,
        keywords: "zip pdf csv pack export",
        onSelect: () => setWorkshopPackOpen(true),
      },
      {
        id: "act-methods",
        group: "Actions",
        label: "Manufacturing Methods",
        icon: <SlidersHorizontal size={13} />,
        keywords: "polyboard construction method back plinth",
        onSelect: () => setMethodsModalOpen(true),
      },
      {
        id: "act-theme",
        group: "Actions",
        label: `Switch to ${uiTheme === "dark" ? "Light" : "Dark"} Theme`,
        icon: uiTheme === "dark" ? <Sun size={13} /> : <Moon size={13} />,
        keywords: "theme dark light mode appearance",
        onSelect: () => toggleUiTheme(),
      },
      {
        id: "act-density",
        group: "Actions",
        label: `Switch UI Density (${uiDensity === "compact" ? "Comfortable" : "Compact"})`,
        icon: <LayoutGrid size={13} />,
        keywords: "density spacing compact comfortable tablet",
        onSelect: () => toggleUiDensity(),
      },
      {
        id: "act-shortcuts",
        group: "Actions",
        label: "Keyboard Shortcuts",
        shortcut: "?",
        icon: <Compass size={13} />,
        keywords: "help hotkeys keys shortcuts",
        onSelect: () => setShortcutsOpen(true),
      },
    ];
    return [...navItems, ...cabItems, ...actionItems];
  }, [cabinets, navigateToLegacyTab, uiDensity, uiTheme]);

  const toggleTabsHidden = useCallback(() => {
    setTabsHidden((prev) => {
      if (!prev) {
        prevExplorerCollapsedRef.current = explorerCollapsed;
        setExplorerCollapsed(true);
        return true;
      }
      setExplorerCollapsed(prevExplorerCollapsedRef.current);
      return false;
    });
  }, [explorerCollapsed]);

  useEffect(() => {
    if (!tabsHidden) return;
    const onEscRestore = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (gateOpen || wizardOpen || methodsModalOpen || confirmDialog || saveAsDialog?.open || cloudProjectsOpen) return;
      if (document.querySelector('[data-esc-layer], [role="dialog"][aria-modal="true"]')) return;
      e.preventDefault();
      setTabsHidden(false);
      setExplorerCollapsed(prevExplorerCollapsedRef.current);
    };
    window.addEventListener("keydown", onEscRestore);
    return () => window.removeEventListener("keydown", onEscRestore);
  }, [tabsHidden, gateOpen, wizardOpen, methodsModalOpen, confirmDialog, saveAsDialog?.open, cloudProjectsOpen]);

  const selectionBreadcrumb = (() => {
    if (!activeCab) return "No cabinet selected";
    if (selectedZone?.cabinetId === activeCab.id) {
      if (selectedZone.panelKey) return `${activeCab.name} > ${selectedZone.panelKey}`;
      if (selectedZone.rowId) {
        const ri = activeCab.rows.findIndex((r) => r.id === selectedZone.rowId);
        const ci =
          ri >= 0 && selectedZone.colId
            ? activeCab.rows[ri].columns.findIndex((c) => c.id === selectedZone.colId)
            : -1;
        if (ri >= 0) return `${activeCab.name} > R${ri + 1}${ci >= 0 ? ` > C${ci + 1}` : ""}`;
      }
    }
    return `${activeCab.name} (${TYPE_META[activeCab.type].label})`;
  })();

  const handleSelectMode = (mode: AppUiMode, _remember: boolean) => {
    setUiMode(mode);
    setRoleChooserOpen(false);
    if (mode === "easy") {
      showToast("Switched to Easy Mode", "ok");
    }
  };

  if (uiMode === "easy" && !gateOpen && !roleChooserOpen) {
    return (
      <div
        className="relative h-dvh w-screen overflow-hidden"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(CATALOG_DRAG_MIME) || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
        }}
        onDrop={(e) => {
          setDragOver(false);
          if (e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
          const f = e.dataTransfer.files?.[0];
          if (f && f.name.endsWith(".json")) {
            e.preventDefault();
            void loadProject(f);
          }
        }}
      >
        <EasyModeWorkspace
          cabinets={cabinets}
          settings={settings}
          project={project}
          room={migrateRoomConfig(project.room)}
          selectedId={selectedId}
          onSelectCabinet={setSelectedId}
          onSetCabinets={(next) => setCabinetsState(next)}
          onSetProject={(next) => setProjectState(next)}
          onSetSettings={(next) => setSettingsState(next)}
          onSwitchToPro={() => {
            setUiMode("pro");
            showToast("Switched to Pro Workshop", "ok");
          }}
          onSaveProject={() => performExportProject(project.name || "cabinet-project")}
          onOpenProjectFile={() => fileRef.current?.click()}
          onOpenAudit={() => setGlobalAuditOpen(true)}
          onOpenPack={() => setWorkshopPackOpen(true)}
          auditAlertLevel={
            projectPreflight.blocking > 0 ? "err" : projectPreflight.warningCount > 0 ? "warn" : "ok"
          }
          onShareLink={performShareLink}
          onUndo={performGlobalUndo}
          onRedo={performGlobalRedo}
          canUndo={historyCounts.past > 0}
          canRedo={historyCounts.future > 0}
          onToast={(msg, tone) => showToast(msg, tone ?? "ok")}
        />
        <WorkshopPackModal
          open={workshopPackOpen}
          onClose={() => setWorkshopPackOpen(false)}
          cabinets={cabinets}
          settings={settings}
          project={project}
          customers={customers}
          library={library}
          grain={grain}
          rotation={rotation}
          skipNest={skipNest}
          sizeOverride={sizeOverride}
          cutListOverrides={cutListOverrides}
          manualSheetPlacements={manualSheetPlacements}
          savedNestingScope={userLsKey}
          savedByUserId={activeUserId}
          savedByUserName={activeUserDisplay}
          onDone={(msg) => showToast(msg, "ok")}
          onNavigateToIssue={(issue) => {
            setWorkshopPackOpen(false);
            setUiMode("pro");
            if (issue.targetTab === "cnc") {
              setStage("cam");
            } else if (issue.targetTab) {
              navigateToProductionIssue({ ...issue, targetTab: issue.targetTab });
            }
          }}
        />
        {globalAuditReport && (
          <WorkshopAuditModal
            open={globalAuditOpen}
            onClose={() => setGlobalAuditOpen(false)}
            report={globalAuditReport}
            onNavigate={(issue) => {
              setGlobalAuditOpen(false);
              setUiMode("pro");
              if (issue.cabinetId && cabinets.some((c) => c.id === issue.cabinetId)) {
                setSelectedId(issue.cabinetId);
              }
              if (issue.targetTab) navigateToLegacyTab(issue.targetTab);
            }}
          />
        )}
        <CommandPaletteModal
          open={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          items={commandPaletteItems}
        />
        {dragOver && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/90 dark:bg-ink-950/85 pointer-events-none">
            <div className="rounded-md border-2 border-dashed border-sky-500 bg-sky-500/10 px-10 py-12 text-center">
              <FolderOpen size={32} className="mx-auto text-sky-600 dark:text-sky-400 mb-3" />
              <p className="font-display font-bold text-sky-900 dark:text-sky-100">Drop project .json to load</p>
              <p className="text-[11px] text-ink-400 mt-1">Works offline — plane mode safe</p>
            </div>
          </div>
        )}
        {toast && (
          <div
            role="status"
            className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[140] flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg ${
              toast.tone === "err"
                ? "border-red-300 bg-red-50 text-red-900 dark:border-red-400/35 dark:bg-red-950 dark:text-red-100"
                : toast.tone === "warn"
                  ? "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-400/35 dark:bg-orange-950 dark:text-orange-100"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-950 dark:text-emerald-100"
            }`}
          >
            {toast.tone === "err" ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
            <span>{toast.text}</span>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadProject(f);
            e.target.value = "";
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="h-dvh overflow-hidden flex flex-col bg-ink-950"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(CATALOG_DRAG_MIME) || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
      }}
      onDrop={(e) => {
        setDragOver(false);
        if (e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f && f.name.endsWith(".json")) void loadProject(f);
      }}
    >
      <UserSelectModal
        open={gateOpen}
        onClose={() => {
          setGateOpen(false);
          setGateClosable(false);
        }}
        users={users}
        activeUserId={activeUserId}
        activeSettings={settings}
        settingsVersion={SETTINGS_VERSION}
        methods={settings.manufacturingMethods}
        launchMode
        closable={gateClosable}
        onSelect={switchToUser}
        onCreate={handleCreateUser}
      />

      <RoleChooserModal
        open={roleChooserOpen && !gateOpen}
        onClose={() => setRoleChooserOpen(false)}
        onChooseEasy={(remember) => handleSelectMode("easy", remember)}
        onChoosePro={(remember) => handleSelectMode("pro", remember)}
        onOpenProjectFile={() => {
          setRoleChooserOpen(false);
          fileRef.current?.click();
        }}
        closable={cabinets.length > 0}
      />

      <QuickAddWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        existingCabinets={cabinets}
        settings={settings}
        onCreateCabinet={handleWizardCreate}
        onCreateBatch={handleWizardCreateBatch}
        customTemplates={library.filter((l) => !l.builtin)}
        onSaveTemplate={handleSaveCustomTemplate}
        onDeleteTemplate={handleDeleteCustomTemplate}
        groups={project.cabinetGroups ?? []}
        onCreateGroup={handleCreateGroup}
        initialMode={wizardMode}
        izzatLocked={izzatLocked}
      />

      <CustomPartModal
        open={customPartModalOpen}
        settings={settings}
        editingPanel={editingCustomPanel}
        onSave={(item, isEdit) => {
          setPanels((prev) => (isEdit ? prev.map((x) => (x.id === item.id ? item : x)) : [...prev, item]));
          setCustomPartModalOpen(false);
          setEditingCustomPanel(null);
          emitToast(
            isEdit ? `Updated custom part ${item.name}` : `Added custom ${item.shape === "poly" ? "polygon" : "part"} ${item.name}`,
            "ok",
          );
        }}
        onClose={() => {
          setCustomPartModalOpen(false);
          setEditingCustomPanel(null);
        }}
      />

      {cornerStudioState && (
        <CornerShapeEditorModal
          cab={cornerStudioState.cab}
          sheetW={settings.sheetW}
          sheetH={settings.sheetH}
          onClose={() => setCornerStudioState(null)}
          onApply={(nextSpec, nextW, nextD, opts) => {
            const { cab, isNew } = cornerStudioState;
            const roundedW = Math.max(200, Math.round(nextW));
            const roundedD = Math.max(200, Math.round(nextD));
            const stripDoors = (rows: Cabinet["rows"]): Cabinet["rows"] =>
              opts?.openFront
                ? rows.map((r) => ({ ...r, columns: r.columns.map((col) => ({ ...col, door: null })) }))
                : rows;
            if (isNew) {
              const rawCreated: Cabinet = {
                ...cab,
                width: roundedW,
                depth: roundedD,
                hasFronts: opts?.openFront ? false : cab.hasFronts,
                rows: stripDoors(cab.rows),
                cornerSpec: nextSpec,
              };
              const normalizedCreated = izzatLocked ? enforceIzzatCabinetRule(rawCreated) : rawCreated;
              const [created] = withActiveGroup([normalizedCreated]);
              setCabinetsState((cs) => [...cs, created]);
              setSelectedId(created.id);
              setSelectedZone(null);
              setStage("design");
              setDesignView("studio");
              showToast(
                `Created ${created.name} (${roundedW}×${created.height}×${roundedD} mm${opts?.openFront ? " · Open front" : ""})`,
                "ok",
                {
                  actionLabel: "Undo",
                  undoGlobal: true,
                },
              );
            } else {
              updateCabinet(cab.id, (c) => ({
                ...c,
                width: roundedW,
                depth: roundedD,
                hasFronts: opts?.openFront ? false : c.hasFronts,
                rows: stripDoors(c.rows),
                cornerSpec: nextSpec,
              }));
              setSelectedId(cab.id);
              setStage("design");
              setDesignView("studio");
              showToast(
                `Updated ${cab.name} corner shape (${roundedW}×${roundedD} mm${opts?.openFront ? " · Open front" : ""})`,
                "ok",
              );
            }
            setCornerStudioState(null);
          }}
        />
      )}

      <WorkshopPackModal
        open={workshopPackOpen}
        onClose={() => setWorkshopPackOpen(false)}
        cabinets={cabinets}
        settings={settings}
        project={project}
        customers={customers}
        library={library}
        grain={grain}
        rotation={rotation}
        skipNest={skipNest}
        sizeOverride={sizeOverride}
        cutListOverrides={cutListOverrides}
        manualSheetPlacements={manualSheetPlacements}
        savedNestingScope={userLsKey}
        savedByUserId={activeUserId}
        savedByUserName={activeUserDisplay}
        onDone={(msg) => showToast(msg, "ok")}
        onNavigateToIssue={(issue) => {
          setWorkshopPackOpen(false);
          if (issue.targetTab === "cnc") {
            setStage("cam");
          } else if (issue.targetTab) {
            navigateToProductionIssue({ ...issue, targetTab: issue.targetTab });
          }
        }}
      />

      <MethodsModal
        open={methodsModalOpen}
        onClose={() => setMethodsModalOpen(false)}
        settings={settings}
        onUpdateSettings={setSettingsState}
        cabinets={cabinets}
        selectedCabinetId={selectedId}
        activeCabinetName={activeCab?.name ?? null}
        izzatLocked={izzatLocked}
        onApplyToCabinet={(methodId) => {
          if (!selectedId) return;
          updateCabinet(selectedId, (c) => ({ ...c, methodId }));
          showToast("Applied manufacturing method to selected cabinet.", "ok");
        }}
        onApplyToAllCabinets={(methodId) => {
          const effectiveMethodId = izzatLocked ? IZZAT_METHOD_ID : methodId;
          setCabinetsState((cs) =>
            cs.map((c) => {
              const next = { ...c, methodId: izzatLocked ? undefined : effectiveMethodId };
              return izzatLocked ? enforceIzzatCabinetRule(next) : next;
            }),
          );
          showToast("Applied manufacturing method to all cabinets.", "ok");
        }}
        onSyncWorkshopSettings={(method) => {
          setSettingsState((prev) => {
            const synced = applyMethodWorkshopSettings(prev, method);
            return izzatLocked ? applyUserLinkedMethod(synced, activeUserRef.current, true).settings : synced;
          });
          showToast(`Synced workshop thicknesses & boring from "${method.name}".`, "ok");
        }}
      />

      <StartModeModal
        open={startModeOpen}
        isNewProject={startModeIsNew}
        onClose={() => setStartModeOpen(false)}
        onChooseRoomPlanner={() => navigateToLegacyTab("room3d")}
        onChooseCabinetDimensions={() => {
          navigateToLegacyTab("edit");
          openWizard("custom");
        }}
        onOpenProjectFile={() => fileRef.current?.click()}
      />

      {confirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmDialog(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0b1322] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className={confirmDialog.tone === "danger" ? "text-red-500 shrink-0 mt-0.5" : "text-orange-500 shrink-0 mt-0.5"} />
              <div>
                <h3 className="font-display text-[15px] font-bold text-ink-100">{confirmDialog.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-300">{confirmDialog.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Btn size="sm" variant="ghost" onClick={() => setConfirmDialog(null)}>Cancel</Btn>
              <Btn
                size="sm"
                variant={confirmDialog.tone === "danger" ? "danger" : confirmDialog.tone === "warn" ? "warn" : "ok"}
                onClick={() => {
                  const fn = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  fn();
                }}
              >
                {confirmDialog.confirmLabel}
              </Btn>
            </div>
          </div>
        </div>
      )}

      {saveAsDialog?.open && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSaveAsDialog(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            className="max-h-[90dvh] w-full max-w-[420px] overflow-y-auto rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0b1322] p-5 shadow-2xl space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = saveAsDialog.value.trim() || "cabinet-project";
              setProjectState((p) => ({ ...p, name: trimmed }));
              setSaveAsDialog(null);
              performExportProject(trimmed);
            }}
          >
            <div>
              <h3 className="font-display text-[15px] font-bold text-ink-100">Export Project JSON</h3>
              <p className="mt-1 text-[12px] text-ink-400">Name this project file before exporting.</p>
            </div>
            <input
              autoFocus
              className="inp w-full text-[13px]"
              value={saveAsDialog.value}
              onChange={(e) => setSaveAsDialog({ open: true, value: e.target.value })}
            />
            <div className="flex items-center justify-end gap-2">
              <Btn size="sm" variant="ghost" type="button" onClick={() => setSaveAsDialog(null)}>Cancel</Btn>
              <Btn size="sm" variant="ok" type="submit"><Save size={13} /> Export File</Btn>
            </div>
          </form>
        </div>
      )}

      {cloudProjectsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCloudProjectsOpen(false);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0b1322] p-5 shadow-2xl gap-3">
            <div className="flex shrink-0 items-center justify-between">
              <h3 className="font-display text-[15px] font-bold text-ink-100 flex items-center gap-2">
                <Cloud size={16} className="text-sky-600 dark:text-sky-400" />
                Cloud Projects
              </h3>
              <button type="button" aria-label="Close Cloud Projects dialog" onClick={() => setCloudProjectsOpen(false)} className="text-ink-400 hover:text-ink-100">
                <X size={15} />
              </button>
            </div>
            {cloudBusy && <p className="shrink-0 text-[12px] text-ink-400">Syncing with Cloud…</p>}
            {!cloudBusy && cloudProjects.length === 0 && (
              <p className="shrink-0 text-[12px] text-ink-400">No cloud projects saved yet for this account.</p>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-200 dark:divide-white/[0.08] rounded border border-slate-200 dark:border-white/[0.08]">
              {cloudProjects.map((cp) => (
                <div
                  key={cp.id}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 hover:bg-sky-50 dark:hover:bg-sky-400/10"
                >
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void handleLoadCloudProject(cp.id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="text-[12.5px] font-semibold text-ink-100 truncate">{cp.name}</div>
                    <div className="text-[11px] text-ink-400 capitalize">{cp.status} · {cp.cabinetCount} cabinets</div>
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void handleLoadCloudProject(cp.id)}
                    className="shrink-0 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline px-1.5"
                  >
                    Open →
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => handleDeleteCloudProject(cp)}
                    title={`Delete "${cp.name}" from Cloud`}
                    aria-label={`Delete ${cp.name} from Cloud`}
                    className="shrink-0 rounded p-1 text-ink-400 hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Btn size="sm" variant="primary" disabled={cloudBusy} onClick={() => void handleSaveToCloud()}>
                <Cloud size={12} /> Save Current Project
              </Btn>
              <Btn size="sm" variant="ghost" onClick={() => setCloudProjectsOpen(false)}>Close</Btn>
            </div>
          </div>
        </div>
      )}

      {globalAuditReport && (
        <WorkshopAuditModal
          open={globalAuditOpen}
          onClose={() => setGlobalAuditOpen(false)}
          report={globalAuditReport}
          onNavigate={(issue) => {
            setGlobalAuditOpen(false);
            if (issue.cabinetId && cabinets.some((c) => c.id === issue.cabinetId)) {
              setSelectedId(issue.cabinetId);
            }
            if (issue.targetTab) navigateToLegacyTab(issue.targetTab);
          }}
        />
      )}

      {dragOver && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/90 dark:bg-ink-950/85 pointer-events-none">
          <div className="rounded-md border-2 border-dashed border-sky-500 bg-sky-500/10 px-10 py-12 text-center">
            <FolderOpen size={32} className="mx-auto text-sky-600 dark:text-sky-400 mb-3" />
            <p className="font-display font-bold text-sky-900 dark:text-sky-100">Drop project .json to load</p>
            <p className="text-[11px] text-ink-400 mt-1">Works offline — plane mode safe</p>
          </div>
        </div>
      )}

      {/* Floating restore pill when top tabs & header are hidden */}
      {tabsHidden && (
        <button
          type="button"
          onClick={toggleTabsHidden}
          title="Restore top menu, tabs, and sidebar (Esc)"
          aria-label="Show tabs and top bars"
          className="fixed right-3 top-2 z-50 inline-flex items-center gap-1.5 rounded-full border border-slate-300/90 dark:border-white/20 bg-white/90 dark:bg-[#0b1424]/90 px-3 py-1.5 text-[11.5px] font-semibold text-slate-800 dark:text-slate-100 shadow-lg backdrop-blur-sm hover:border-sky-500 hover:text-sky-700 dark:hover:border-sky-400 dark:hover:text-sky-300 transition-colors"
        >
          <Minimize2 size={13} />
          <span>Show Tabs</span>
        </button>
      )}

      {/* POLYBOARD DESKTOP CAD HEADER: Menu Bar + Icon Command Toolbar + Document Tabs */}
      <header className={tabsHidden ? "hidden" : "sticky top-0 lg:static z-40 shrink-0 bg-white dark:bg-[#08101c] select-none"}>
        {updateAvailable && (
          <div className="flex items-center justify-between gap-2 border-b border-sky-300/60 dark:border-sky-400/30 bg-sky-50 dark:bg-sky-500/15 px-3 py-1 text-[11.5px] text-sky-900 dark:text-sky-100">
            <span>A newer version of CNC Cabinet Designer is live on the server.</span>
            <button
              type="button"
              onClick={() => {
                const waiting = waitingSwRegRef.current?.waiting;
                if (waiting) {
                  waiting.postMessage({ type: "SKIP_WAITING" });
                  window.setTimeout(() => window.location.reload(), 250);
                } else {
                  window.location.reload();
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-sky-400/60 bg-white dark:bg-sky-400/20 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-100 hover:bg-sky-100 dark:hover:bg-sky-400/30"
            >
              <RefreshCw size={11} /> Refresh to Latest
            </button>
          </div>
        )}
        {githubUpdateBanner && (() => {
          const isPreparing = githubUpdateBanner.kind === "main_commit";
          const isUpdating = updateCtrl.isBusy;
          const isReady = Boolean(updateCtrl.downloadState?.phase === "ready" || updateCtrl.readyUpdate?.hasReadyUpdate);
          const isQueuedOnClose = isReady && updateCtrl.installOnClose;
          const readyVer = updateCtrl.downloadState?.expectedVersion || updateCtrl.readyUpdate?.version || githubUpdateBanner.version;
          const pct = Math.max(0, Math.min(100, updateCtrl.downloadState?.percent || 0));
          return (
            <div
              role="status"
              aria-live="polite"
              className="border-b border-amber-300/80 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-500/15 text-[11.5px] text-amber-950 dark:text-amber-100"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                  {isUpdating || (isPreparing && updateCtrl.isPolling) ? (
                    <RefreshCw size={13} className="shrink-0 animate-spin text-amber-600 dark:text-amber-400" />
                  ) : (
                    <Sparkles size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  {isUpdating ? (
                    <span className="truncate">{updateCtrl.phaseLabel || "Downloading update..."}</span>
                  ) : isQueuedOnClose ? (
                    <span className="truncate">
                      Update <strong className="font-mono">v{readyVer}</strong> is ready — it will install when you close the app.
                    </span>
                  ) : isReady ? (
                    <span className="truncate">
                      Update <strong className="font-mono">v{readyVer}</strong> downloaded &amp; ready — will not close until you accept.
                    </span>
                  ) : isPreparing ? (
                    <span className="truncate">
                      Preparing update <strong className="font-mono">{githubUpdateBanner.tag}</strong>
                      {githubUpdateBanner.commitMessage ? (
                        <span className="text-[11px] opacity-85"> — {githubUpdateBanner.commitMessage}</span>
                      ) : null}
                      <span className="text-[11px] opacity-80"> (checking automatically until ready)</span>
                    </span>
                  ) : (
                    <span>
                      Update available: <strong className="font-mono">{githubUpdateBanner.tag}</strong>{" "}
                      <span className="font-mono text-[10.5px] opacity-80">
                        (current v{window.cncDesktop?.version || APP_VERSION} → v{githubUpdateBanner.version})
                      </span>
                    </span>
                  )}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  {isUpdating ? (
                    updateCtrl.isDownloading ? (
                      <button
                        type="button"
                        onClick={() => void cancelActiveUpdate()}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-red-400/70 bg-white dark:bg-red-500/20 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-200 hover:bg-red-50"
                      >
                        <X size={11} /> Cancel
                      </button>
                    ) : null
                  ) : isReady && window.cncDesktop?.isDesktop ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openUpdateConfirmPrompt()}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-500/70 bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                      >
                        <RefreshCw size={11} /> Restart &amp; Update
                      </button>
                      {isQueuedOnClose ? (
                        <button
                          type="button"
                          onClick={() => void scheduleUpdateOnClose(false)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/60 bg-white dark:bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-400/30"
                        >
                          Cancel on Close
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void scheduleUpdateOnClose(true)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/60 bg-white dark:bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-400/30"
                        >
                          Update on Close
                        </button>
                      )}
                    </>
                  ) : isPreparing ? (
                    <>
                      <button
                        type="button"
                        disabled={updateCtrl.checkStatus === "checking"}
                        onClick={() => void checkForAppUpdates({ clearDismissed: true })}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-500/70 bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        <RefreshCw size={11} className={updateCtrl.checkStatus === "checking" ? "animate-spin" : ""} /> Check Now
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStage("design");
                          setDesignView("settings");
                          setFocusUpdatesNonce((n) => n + 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/60 bg-white dark:bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-400/30"
                      >
                        Details
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void runOneClickUpdate()}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-500/70 bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                      >
                        <RefreshCw size={11} /> {window.cncDesktop?.isDesktop ? "Download Update" : "Download Installer"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStage("design");
                          setDesignView("settings");
                          setFocusUpdatesNonce((n) => n + 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400/60 bg-white dark:bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-400/30"
                      >
                        Details
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-label="Dismiss update banner"
                    onClick={() => {
                      stopPreparingPoll();
                      dismissPendingGitHubUpdate(githubUpdateBanner);
                    }}
                    className="rounded p-0.5 text-amber-800/80 hover:bg-amber-200/70 dark:text-amber-200 dark:hover:bg-amber-400/20"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
              {isUpdating && (
                <div className="h-1 w-full bg-amber-200/80 dark:bg-amber-400/20 overflow-hidden">
                  <div
                    className={`h-full transition-all ${updateCtrl.isLaunching ? "bg-emerald-500" : "bg-amber-600"}`}
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              )}
            </div>
          );
        })()}
        {/* BAND 1: Classic CAD Desktop Menu Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#091220] px-2.5 py-1">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex items-center gap-1.5 pr-1">
              <div className="flex h-6 w-6 flex-none items-center justify-center rounded-[4px] bg-sky-600 dark:bg-sky-400 shadow-sm">
                <Box size={13} className="text-white dark:text-slate-950" strokeWidth={2.4} />
              </div>
              <span className="hidden lg:inline font-display text-[12.5px] font-bold tracking-tight text-ink-100 whitespace-nowrap">
                CNC <span className="text-sky-700 dark:text-sky-400">Workbench</span>
              </span>
            </div>

            {/* CAD Dropdown Menu Strip */}
            <div ref={cadMenuRef} className="hidden md:flex items-center gap-0.5 pl-1.5 border-l border-slate-300/80 dark:border-white/[0.08] text-[11.5px]">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCadMenuOpen((v) => (v === "file" ? null : "file"))}
                  className={`rounded-[3px] px-2 py-0.5 font-medium transition-colors ${cadMenuOpen === "file" ? "bg-sky-500/18 text-sky-800 dark:text-sky-300" : "text-ink-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-ink-100"}`}
                >
                  File
                </button>
                {cadMenuOpen === "file" && (
                  <div className="absolute left-0 mt-1 w-48 rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1 shadow-xl z-50">
                    <button type="button" onClick={() => { setCadMenuOpen(null); newProject(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FilePlus2 size={13} /> New Project</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); fileRef.current?.click(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FolderOpen size={13} /> Open .json…</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); saveProject(false); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Save size={13} /> Export .json</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); saveProject(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Save size={13} /> Save As…</button>
                    <button
                      type="button"
                      onClick={async () => {
                        setCadMenuOpen(null);
                        try {
                          const r = await fetch("/api/download/group-2-remaining");
                          if (!r.ok) throw new Error(`HTTP ${r.status}`);
                          const text = await r.text();
                          downloadRaw("GROUP_2_S45_S49_REMAINING.json", text, "application/json");
                        } catch {
                          try {
                            const r2 = await fetch("/assets/aistudio/GROUP_2_S45_S49_REMAINING.json");
                            if (!r2.ok) throw new Error(`HTTP ${r2.status}`);
                            const text = await r2.text();
                            downloadRaw("GROUP_2_S45_S49_REMAINING.json", text, "application/json");
                          } catch {
                            showToast("Could not download GROUP_2_S45_S49_REMAINING.json", "err");
                          }
                        }
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    ><FolderDown size={13} /> Download S45–S49 JSON</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); void handleSaveToCloud(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Cloud size={13} /> Save to Cloud</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); void handleOpenCloudProjects(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FolderKanban size={13} /> Cloud Projects…</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); shareLink(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Link2 size={13} /> Copy Share Link</button>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCadMenuOpen((v) => (v === "edit" ? null : "edit"))}
                  className={`rounded-[3px] px-2 py-0.5 font-medium transition-colors ${cadMenuOpen === "edit" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300" : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"}`}
                >
                  Edit
                </button>
                {cadMenuOpen === "edit" && (
                  <div className="absolute left-0 mt-1 w-52 rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1 shadow-xl z-50">
                    <button type="button" onClick={() => { setCadMenuOpen(null); setMethodsModalOpen(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Layers size={13} /> Methods &amp; Joint Priority…</button>
                    {activeCab && (
                      <>
                        <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                        <button type="button" onClick={() => { setCadMenuOpen(null); handleDuplicateCabinet(activeCab.id); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Copy size={13} /> Duplicate {activeCab.name}</button>
                        <button type="button" onClick={() => { setCadMenuOpen(null); handleDeleteCabinet(activeCab.id); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-red-700 dark:text-red-300 hover:bg-red-500/10"><Trash2 size={13} /> Delete {activeCab.name}</button>
                      </>
                    )}
                    <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("project"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FolderKanban size={13} /> Project, Library &amp; Panels</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("settings"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Settings2 size={13} /> Machine &amp; Shop Settings</button>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCadMenuOpen((v) => (v === "view" ? null : "view"))}
                  className={`rounded-[3px] px-2 py-0.5 font-medium transition-colors ${cadMenuOpen === "view" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300" : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"}`}
                >
                  View
                </button>
                {cadMenuOpen === "view" && (
                  <div className="absolute left-0 mt-1 w-52 rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1 shadow-xl z-50">
                    <button type="button" onClick={() => { setCadMenuOpen(null); setExplorerCollapsed((v) => !v); }} className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><span>Left Structure Tree</span><span>{explorerCollapsed ? "Show" : "Hide"}</span></button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); setInspectorCollapsed((v) => !v); }} className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><span>Right Properties Dock</span><span>{inspectorCollapsed ? "Show" : "Hide"}</span></button>
                    <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                    <button type="button" onClick={() => { setCadMenuOpen(null); setGuidedMode(!guidedMode); }} className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><span>Step-by-Step Guide</span><span>{guidedMode ? "Hide" : "Show"}</span></button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); toggleTabsHidden(); }} className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><span>Fullscreen (Hide Bars)</span><span>{tabsHidden ? "Show" : "Hide"}</span></button>
                    <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("settings"); }} className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><span>Display Density…</span><span className="text-[10.5px] capitalize text-ink-400">{uiDensity}</span></button>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCadMenuOpen((v) => (v === "output" ? null : "output"))}
                  className={`rounded-[3px] px-2 py-0.5 font-medium transition-colors ${cadMenuOpen === "output" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300" : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"}`}
                >
                  Output
                </button>
                {cadMenuOpen === "output" && (
                  <div className="absolute left-0 mt-1 w-48 rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1 shadow-xl z-50">
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("cut"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">Cut List</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("nest"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">Sheet Nesting</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("bom"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">BOM & Costing</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("shop"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">Shop Floor Labels</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("drill"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">Drilling Map</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("cnc"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">CNC Toolpath Sim</button>
                    <button type="button" onClick={() => { setCadMenuOpen(null); navigateToLegacyTab("dxf"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">DXF Export & Preflight</button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-white/[0.08]">
              <input
                aria-label="Project name"
                className="inp !w-[140px] sm:!w-[185px] !py-0.5 !px-2 !rounded-[4px] text-[12px] font-medium"
                value={project.name}
                onChange={(e) => setProjectState({ ...project, name: e.target.value })}
              />
              <select
                aria-label="Project status"
                className="inp hidden sm:block !w-[98px] !py-0.5 !px-2 !rounded-[4px] text-[11.5px] capitalize text-ink-200"
                value={project.status}
                onChange={(e) => setProjectState({ ...project, status: e.target.value as ProjectStatus })}
              >
                {(["draft", "quoted", "production", "done"] as const).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">

            <div
              className="inline-flex items-center rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04] p-0.5 text-[10.5px] font-semibold shrink-0"
              role="group"
              aria-label="Interface language"
            >
              <button
                type="button"
                onClick={() => setLang("en")}
                title={t("lang.switchToEn")}
                className={`rounded-[3px] px-1.5 py-0.5 whitespace-nowrap shrink-0 transition-colors ${
                  lang === "en"
                    ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-xs"
                    : "text-ink-400 hover:text-ink-100"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("ar")}
                title={t("lang.switchToAr")}
                className={`rounded-[3px] px-1.5 py-0.5 whitespace-nowrap shrink-0 transition-colors ${
                  lang === "ar"
                    ? "bg-white dark:bg-sky-400 text-slate-900 dark:text-slate-950 shadow-xs"
                    : "text-ink-400 hover:text-ink-100"
                }`}
              >
                عربي
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setUiMode("easy");
                showToast("Switched to Easy Mode", "ok");
              }}
              title="Switch to simplified Easy Mode"
              className="cad-toolbtn !px-2 !py-1 border border-slate-200 dark:border-white/[0.1] text-sky-700 dark:text-sky-300 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal size={13} />
              <span className="hidden sm:inline">Easy Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setGlobalAuditOpen(true)}
              title="Open unified pre-export workshop safety audit"
              className="cad-toolbtn !px-2 !py-1 border border-slate-200 dark:border-white/[0.1] text-ink-200"
            >
              <ShieldCheck size={13} className={projectPreflight.blocking > 0 ? "text-red-500" : projectPreflight.warningCount > 0 ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"} />
              <span className="hidden md:inline">Audit</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkshopPackOpen(true)}
              title={t("pack.subtitle")}
              className="cad-toolbtn !px-2 !py-1 border border-slate-200 dark:border-white/[0.1] text-sky-700 dark:text-sky-300"
            >
              <FileArchive size={13} />
              <span className="hidden sm:inline">{t("action.workshopPack")}</span>
            </button>

            <button
              type="button"
              onClick={toggleUiTheme}
              title={uiTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={uiTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="cad-toolbtn !px-1.5 !py-1 border border-slate-200 dark:border-white/[0.1]"
            >
              {uiTheme === "dark" ? <Sun size={13} className="text-sky-300" /> : <Moon size={13} className="text-slate-700" />}
            </button>

            {wsConnected && (
              <span
                title={`Real-time session synced (${wsPresence.length || 1} active)`}
                className="hidden sm:inline-flex items-center gap-1 rounded-[4px] border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                <Wifi size={11} />
                <span>{wsPresence.length || 1} live</span>
              </span>
            )}

            <Btn
              size="sm"
              variant="ghost"
              onClick={async () => {
                try {
                  const r = await fetch("/api/download/group-2-remaining");
                  if (!r.ok) throw new Error(`HTTP ${r.status}`);
                  const text = await r.text();
                  downloadRaw("GROUP_2_S45_S49_REMAINING.json", text, "application/json");
                } catch {
                  try {
                    const r2 = await fetch("/assets/aistudio/GROUP_2_S45_S49_REMAINING.json");
                    if (!r2.ok) throw new Error(`HTTP ${r2.status}`);
                    const text = await r2.text();
                    downloadRaw("GROUP_2_S45_S49_REMAINING.json", text, "application/json");
                  } catch {
                    showToast("Could not download GROUP_2_S45_S49_REMAINING.json", "err");
                  }
                }
              }}
              title="Download GROUP_2_S45_S49_REMAINING.json"
            >
              <FolderDown size={12} /> S45–S49 JSON
            </Btn>

            <Btn
              size="sm"
              variant="ok"
              onClick={() => saveProject(false)}
              title="Export project JSON file"
            >
              <Save size={12} /> {saveFlash ? "Saved" : "Save"}
            </Btn>

            <div className="relative" ref={menuRef}>
              <Btn
                size="sm"
                onClick={() => setMenuOpen((v) => !v)}
                ariaExpanded={menuOpen}
              >
                <UserRound size={12} className="text-sky-700 dark:text-sky-300" />
                <span className="hidden sm:inline max-w-[90px] truncate">{activeUserName}</span>
                <ChevronDown size={12} />
              </Btn>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1 w-[256px] rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1.5 shadow-xl z-50"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.06] px-2.5 py-2 mb-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink-100 truncate">
                        <UserRound size={12} className="text-sky-700 dark:text-sky-300 shrink-0" />
                        <span className="truncate">{activeUserName}</span>
                      </div>
                      <div className="text-[10.5px] text-ink-400 mt-0.5 font-mono tabular-nums">
                        {isDirty ? "Autosaving…" : `Saved ${lastSavedLabel}`}
                      </div>
                    </div>
                    <OfflineBadge />
                  </div>

                  {!firebaseUser ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void handleSaveToCloud();
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"
                    >
                      <Cloud size={14} className="text-sky-600 dark:text-sky-400" /> Sign in for Cloud Sync
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOutFirebase();
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    >
                      <CloudOff size={14} className="text-ink-400" /> Sign out Cloud
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-red-700 dark:hover:text-red-200"
                  >
                    <LogOut size={14} className="text-ink-400" /> Switch User / Logout
                  </button>

                  {installPrompt && !window.cncDesktop?.isDesktop && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        try {
                          installPrompt.prompt();
                          const choice = await installPrompt.userChoice;
                          if (choice.outcome === "accepted") setInstallPrompt(null);
                        } catch {}
                        setMenuOpen(false);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-[4px] bg-sky-500/12 px-2.5 py-1.5 text-left text-[12px] font-medium text-sky-800 dark:text-sky-200 hover:bg-sky-500/20"
                    >
                      <HardDrive size={14} /> Install Offline PWA
                    </button>
                  )}
                </div>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadProject(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* BAND 2: Polyboard Quick-Action Icon Command Toolbar */}
        {/* BAND 2: Compact Workspace, Contextual Sub-tabs & Studio Tools */}
        <nav
          aria-label="Workbench navigation"
          className="cad-toolbar justify-between flex-nowrap overflow-x-auto gap-1.5"
          style={{ scrollbarWidth: "none" }}
        >
          <div className="flex shrink-0 items-center gap-1">
            <div role="group" aria-label="Workspaces" className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-slate-200/75 p-0.5 dark:bg-white/[0.05]">
              {STAGES.map((workspace) => {
                const active = stage === workspace.id;
                return (
                  <button
                    key={workspace.id}
                    id={`app-stage-${workspace.id}`}
                    data-stage={workspace.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setStage(workspace.id)}
                    className={`cad-workspace-tab !py-0.5 ${active ? "active" : ""}`}
                  >
                    {workspace.icon}
                    <span>{workspace.label}</span>
                  </button>
                );
              })}
            </div>
            <div aria-hidden="true" className="mx-0.5 h-4 w-px shrink-0 bg-slate-300 dark:bg-white/[0.12]" />
            <div className="flex shrink-0 items-center gap-0.5">
              {DOC_TABS.filter((tab) => tab.stage === stage).map((tab) => {
                const active = activeDocId === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`app-doc-${tab.id}`}
                    data-stage={tab.stage}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => navigateToLegacyTab(tab.id)}
                    className={`cad-doctab !py-0.5 ${active ? "active" : ""}`}
                  >
                    {tab.icon}
                    <span>{t(tab.i18nKey)}</span>
                  </button>
                );
              })}
              {stage === "nest" && (
                <button
                  id="app-doc-clamps"
                  data-stage="nest"
                  type="button"
                  aria-current={nestView === "clamps" ? "page" : undefined}
                  onClick={() => navigateToLegacyTab("clamps")}
                  className={`cad-doctab !py-0.5 ${nestView === "clamps" ? "active" : ""}`}
                >
                  <Crosshair size={12} />
                  <span>Clamp Holes</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                disabled={historyCounts.past === 0}
                onClick={performGlobalUndo}
                title="Undo last project change (Ctrl+Z)"
                aria-label="Undo last project change"
                className="cad-toolbtn !px-1.5 disabled:opacity-35 disabled:pointer-events-none"
              >
                <Undo2 size={13} />
              </button>
              <button
                type="button"
                disabled={historyCounts.future === 0}
                onClick={performGlobalRedo}
                title="Redo project change (Ctrl+Y / Ctrl+Shift+Z)"
                aria-label="Redo project change"
                className="cad-toolbtn !px-1.5 disabled:opacity-35 disabled:pointer-events-none"
              >
                <Redo2 size={13} />
              </button>
            </div>

            <div className="relative" ref={newMenuRef}>
              <button
                type="button"
                onClick={() => setCadMenuOpen((v) => (v === "new" ? null : "new"))}
                aria-expanded={cadMenuOpen === "new"}
                className="cad-toolbtn !px-2.5 border border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-200 font-semibold"
                title="Add a new cabinet (Wizard, Custom, or Corner)"
              >
                <Sparkles size={13} className="text-sky-600 dark:text-sky-400" />
                <span>New</span>
                <ChevronDown size={11} />
              </button>
              {cadMenuOpen === "new" && newMenuPos && typeof document !== "undefined" && createPortal(
                <div
                  ref={newMenuPopupRef}
                  role="menu"
                  style={{
                    position: "fixed",
                    top: newMenuPos.top,
                    left: newMenuPos.left,
                    right: newMenuPos.right,
                  }}
                  className="w-52 rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0a111c] p-1 shadow-xl z-[1000]"
                >
                  <button type="button" role="menuitem" onClick={() => { setCadMenuOpen(null); openWizard("preset"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Sparkles size={13} className="text-sky-500" /> Guided Cabinet Wizard…</button>
                  <button type="button" role="menuitem" onClick={() => { setCadMenuOpen(null); openWizard("custom"); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><SlidersHorizontal size={13} /> Custom Cabinet Builder…</button>
                  <button type="button" role="menuitem" onClick={() => { setCadMenuOpen(null); openCornerBuilder(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-teal-700 dark:text-teal-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><PencilRuler size={13} /> Corner Cabinet Studio…</button>
                </div>,
                document.body,
              )}
            </div>

            {stage === "design" && (
              <>
                <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />
                <div className="inline-flex items-center rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-ink-900 dark:bg-[#08101c] p-0.5 text-[11px]">
                  {([
                    { id: "split", label: "2D+3D", icon: <Columns2 size={11} /> },
                    { id: "2d", label: "2D", icon: null },
                    { id: "3d", label: "3D", icon: null },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setStage("design");
                        setDesignView("studio");
                        setViewportSplit(m.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-medium transition-colors ${
                        stage === "design" && designView === "studio" && viewportSplit === m.id
                          ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold"
                          : "text-ink-300 hover:text-ink-100"
                      }`}
                    >
                      {m.icon}
                      {m.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </nav>

        {/* BAND 3: Production Pipeline Strip (5 unified steps for both Izzat & Mohammad) */}
        {(() => {
          const pipelineSteps: Array<{ num: number; label: string; target: LegacyTabId }> = [
            { num: 1, label: "Design & Room", target: "room3d" },
            { num: 2, label: "Cut List", target: "cut" },
            { num: 3, label: "Sheet Nesting", target: "nest" },
            { num: 4, label: "Clamp Holes", target: "clamps" },
            { num: 5, label: "CNC Output", target: "cnc" },
          ];
          const activeNum =
            stage === "cam"
              ? 5
              : stage === "nest"
                ? nestView === "clamps"
                  ? 4
                  : nestView === "nest" || nestView === "bom" || nestView === "shop"
                    ? 3
                    : 2
                : 1;
          const nextStep = pipelineSteps.find((s) => s.num === activeNum + 1) ?? null;
          return (
            <nav
              aria-label="Production pipeline steps"
              className="flex items-center justify-between gap-2 border-t border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-[#08101c] px-2.5 sm:px-3 py-1 overflow-x-auto"
              style={{ scrollbarWidth: "none" }}
            >
              <div className="flex shrink-0 items-center gap-1">
                {pipelineSteps.map((s, idx) => {
                  const isActive = s.num === activeNum;
                  const isDone = s.num < activeNum;
                  return (
                    <div key={s.num} className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-current={isActive ? "step" : undefined}
                        onClick={() => navigateToLegacyTab(s.target)}
                        className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                          isActive
                            ? "bg-sky-600/12 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200 ring-1 ring-sky-500/35 dark:ring-sky-400/35 font-semibold"
                            : isDone
                              ? "text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                              : "text-ink-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] hover:text-ink-100"
                        }`}
                      >
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                            isActive
                              ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                              : isDone
                                ? "bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300"
                                : "bg-slate-200/80 text-ink-400 dark:bg-white/[0.08]"
                          }`}
                        >
                          {isDone ? <Check size={10} /> : s.num}
                        </span>
                        <span>{s.label}</span>
                      </button>
                      {idx < pipelineSteps.length - 1 && (
                        <ArrowRight size={11} className="shrink-0 text-slate-400 dark:text-white/25 rtl:rotate-180" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>
              {nextStep && (
                <button
                  type="button"
                  onClick={() => navigateToLegacyTab(nextStep.target)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-500/20 whitespace-nowrap transition-colors"
                >
                  <span>Next: {nextStep.num}. {nextStep.label}</span>
                  <ArrowRight size={11} className="rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </nav>
          );
        })()}
      </header>

      {/* NON-BLOCKING BANNERS / TOAST */}
      {(quotaWarn || toast) && (
        <div className="shrink-0 border-b border-slate-200 dark:border-white/[0.08] bg-ink-900 dark:bg-[#0b121e] px-3 py-1.5 space-y-1">
          {quotaWarn && (
            <div className="flex items-center gap-2 rounded-[4px] border border-orange-300 bg-orange-50 px-3 py-1.5 text-[11.5px] text-orange-900 dark:border-orange-400/30 dark:bg-orange-400/10 dark:text-orange-200">
              <AlertTriangle size={13} />
              <span>{quotaWarn}</span>
              <Btn size="sm" variant="warn" onClick={() => saveProject(true)} className="ml-auto">
                Export now
              </Btn>
            </div>
          )}
          {toast && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-[11.5px] ${
                toast.tone === "err"
                  ? "border-red-300 bg-red-50 text-red-900 dark:border-red-400/30 dark:bg-red-500/12 dark:text-red-100"
                  : toast.tone === "warn"
                    ? "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-400/30 dark:bg-orange-500/12 dark:text-orange-100"
                    : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-100"
              }`}
            >
              {toast.tone === "err" ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
              <span>{toast.text}</span>
              {(toast.actionLabel || toast.undoGlobal) && (
                <button
                  type="button"
                  onClick={() => {
                    const action = toast.onAction;
                    const doUndo = toast.undoGlobal;
                    setToast(null);
                    if (action) action();
                    else if (doUndo) performGlobalUndo();
                  }}
                  className="ml-auto shrink-0 whitespace-nowrap rounded border border-current/25 bg-white/70 dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold hover:bg-white dark:hover:bg-white/20 transition-colors"
                >
                  {toast.actionLabel || "Undo"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className={`${toast.actionLabel || toast.undoGlobal ? "" : "ml-auto "}rounded p-0.5 text-current/70 hover:text-current`}
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>
      )}

      {guidedMode && !tabsHidden && (
        <GuidedModeBar
          cabinetCount={cabinets.length}
          checkedCount={checkedCabinetIds.size}
          activeTab={
            stage === "design"
              ? designView === "studio"
                ? "edit"
                : designView
              : stage === "layout"
                ? layoutView
                : stage === "nest"
                  ? nestView
                  : camView
          }
          onGoDesign={() => navigateToLegacyTab("edit")}
          onGoLayout={() => navigateToLegacyTab("view2d")}
          onGoCutList={() => navigateToLegacyTab("cut")}
          onGoNesting={() => navigateToLegacyTab("nest")}
          onDismiss={() => setGuidedMode(false)}
        />
      )}

      {/* DOCKED POLYBOARD WORKSPACE: Left Tree | Center Viewport (+ Right Properties) */}
      <main id="app-tab-panel" className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-y-auto lg:overflow-hidden overscroll-y-contain">
        {showExplorer && (
          <ProjectExplorer
            project={project}
            cabinets={cabinets}
            panels={panels}
            settings={settings}
            healthByCab={healthByCab}
            selectedId={selectedId}
            selectedZone={selectedZone}
            collapsed={explorerCollapsed}
            onToggleCollapse={() => setExplorerCollapsed((v) => !v)}
            onSelectCabinet={(id) => {
              setSelectedId(id);
              setSelectedZone(null);
              if (stage === "design" && designView !== "studio") {
                setDesignView("studio");
              }
            }}
            onSelectZone={(zone) => {
              setSelectedId(zone.cabinetId);
              setSelectedZone(zone);
              setStage("design");
              setDesignView("studio");
            }}
            onDuplicateCabinet={handleDuplicateCabinet}
            onDeleteCabinet={handleDeleteCabinet}
            checkedIds={checkedCabinetIds}
            onToggleCheck={handleToggleCheckCabinet}
            onSetCheckedIds={setCheckedCabinetIds}
            onBulkDuplicate={handleBulkDuplicate}
            onBulkDelete={handleBulkDelete}
            onBulkChangeType={handleBulkChangeType}
            onOpenCutListChecked={() => {
              setCutListOnlyChecked(true);
              navigateToLegacyTab("cut");
            }}
            onOpenProjectManager={() => navigateToLegacyTab("project")}
            onOpenSettings={() => navigateToLegacyTab("settings")}
            onOpenRoom={() => navigateToLegacyTab("room3d")}
            onAddFromCatalog={(payload) =>
              addCabinetFromCatalog(payload, {
                openStudio: stage === "design",
                placeInRoom: stage === "layout" && layoutView === "room3d",
                placeInLayout: stage === "layout" && layoutView !== "room3d",
              })
            }
            onOpenWizard={() => openWizard("preset")}
            onOpenCustomBuilder={() => openWizard("custom")}
            onOpenCornerBuilder={openCornerBuilder}
            onAddCustomPart={() => {
              setEditingCustomPanel(null);
              setCustomPartModalOpen(true);
            }}
            onEditCustomPart={(panel) => {
              setEditingCustomPanel(panel);
              setCustomPartModalOpen(true);
            }}
            onDeleteCustomPart={(panelId) => {
              const target = panels.find((x) => x.id === panelId);
              setPanels((prev) => prev.filter((x) => x.id !== panelId));
              emitToast(`Removed panel ${target?.name || ""}`.trim(), "warn", { actionLabel: "Undo", undoGlobal: true });
            }}
            onCreateGroup={handleCreateGroup}
            onRenameGroup={handleRenameGroup}
            onRenumberGroup={handleRenumberGroup}
            onMarkGroupCut={handleMarkGroupCut}
            onToggleGroupCollapse={handleToggleGroupCollapse}
            onToggleGroupVisible={handleToggleGroupVisible}
            onDeleteGroup={handleDeleteGroup}
            onAssignCabinetGroup={handleAssignCabinetGroup}
            onBulkAssignGroup={handleBulkAssignGroup}
            activeGroupId={activeGroupId}
            onSetActiveGroup={setActiveGroupId}
          />
        )}

        <div
          id="app-center-pane"
          className={`flex min-w-0 shrink-0 lg:shrink lg:min-h-0 flex-1 flex-col ${
            isViewportLockedHeight
              ? "lg:overflow-hidden"
              : "lg:overflow-y-auto lg:overscroll-y-contain [&>*]:shrink-0 p-2.5 sm:p-3 lg:p-4"
          }`}
        >
          {stage === "design" && designView === "studio" && (
            cabinets.length === 0 ? (
              <div
                className="cad-pane flex flex-1 flex-col items-center justify-center p-8"
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "copy";
                }}
                onDrop={(e) => {
                  const raw = e.dataTransfer.getData(CATALOG_DRAG_MIME);
                  if (!raw) return;
                  e.preventDefault();
                  e.stopPropagation();
                  try {
                    const payload = JSON.parse(raw) as CatalogDragPayload;
                    if (payload?.presetId && findCatalogPreset(payload.presetId)) {
                      addCabinetFromCatalog(payload, { openStudio: true });
                    }
                  } catch {}
                }}
              >
                <Empty
                  title="No cabinets in this project"
                  sub="Drag any preset from the Catalog sidebar here, launch the 3-step Guided Builder, or open Project & Library."
                  icon={<Box size={28} />}
                />
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Btn variant="primary" onClick={() => openWizard("custom")}>
                    <SlidersHorizontal size={14} /> Custom Cabinet
                  </Btn>
                  <Btn variant="default" onClick={openCornerBuilder} title="Open Corner Cabinet Studio (4/5-Side Calc, Chamfer & Free-Draw)">
                    <PencilRuler size={14} /> Corner Cabinet
                  </Btn>
                  <Btn variant="ok" onClick={() => openWizard("preset")}>
                    <Sparkles size={14} /> Guided Kitchen Builder
                  </Btn>
                  <Btn
                    onClick={() => {
                      const starter = demoCabinets(settings);
                      setCabinetsState(starter);
                      setSelectedId(starter[0]?.id ?? null);
                      showToast("Loaded sample kitchen starter cabinets.", "ok");
                    }}
                  >
                    <Box size={14} /> Sample Kitchen
                  </Btn>
                  <Btn onClick={() => setDesignView("project")}>
                    <Plus size={14} /> Open Project & Library
                  </Btn>
                </div>
              </div>
            ) : (
              <EditTab
                cabinets={cabinets}
                settings={settings}
                selectedId={selectedId}
                setSelectedId={(id) => {
                  setSelectedId(id);
                  setSelectedZone(null);
                }}
                updateCabinet={updateCabinet}
                clipboard={clipboard}
                setClipboard={setClipboard}
                onDuplicate={handleDuplicateCabinet}
                setLibrary={setLibraryState}
                focusedZone={selectedZone}
                onSelectZone={setSelectedZone}
                onDropCatalogPreset={(payload) => addCabinetFromCatalog(payload, { openStudio: true })}
                onOpenMethods={() => setMethodsModalOpen(true)}
                onSaveCabinetAsMethod={(cab) => {
                  const created = extractMethodFromCabinet(cab, settings);
                  setSettingsState((prev) => ({
                    ...prev,
                    manufacturingMethods: [
                      ...(prev.manufacturingMethods ?? defaultManufacturingMethods()),
                      created,
                    ],
                  }));
                  updateCabinet(cab.id, (c) => ({ ...c, methodId: created.id }));
                  showToast(`Saved "${created.name}" & linked it to ${cab.name}.`, "ok");
                }}
                viewportSplit={viewportSplit}
                onViewportSplitChange={setViewportSplit}
                doorsOpen={doorsOpen}
                onToggleDoors={() => setDoorsOpen((v) => !v)}
                drawersOpen={drawersOpen}
                onToggleDrawers={() => setDrawersOpen((v) => !v)}
                explodeAmount={explodeAmount}
                onExplodeChange={setExplodeAmount}
                showDims={showDims}
                onToggleDims={() => setShowDims((v) => !v)}
                inspectorCollapsed={inspectorCollapsed}
                onToggleInspector={() => setInspectorCollapsed((v) => !v)}
                project={project}
                setProject={setProjectState}
                setCabinets={setCabinets}
                onAssignCabinetGroup={handleAssignCabinetGroup}
                izzatLocked={izzatLocked}
              />
            )
          )}

          {stage === "design" && designView === "assembly" && (
            <AssemblyStudioTab
              cabinets={cabinets}
              settings={settings}
              project={project}
              setProject={setProjectState}
              setCabinets={setCabinets}
              selectedCabinetId={selectedId}
              onSelectCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
              }}
              onEditCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
                setDesignView("studio");
              }}
            />
          )}

          {stage === "design" && designView === "drawingImport" && (
            <DrawingImportTab
              cabinets={cabinets}
              setCabinets={setCabinets}
              project={project}
              setProject={setProjectState}
              settings={settings}
              onEditCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
                setDesignView("studio");
              }}
              onOpenAssembly={() => {
                setDesignView("assembly");
              }}
            />
          )}

          {stage === "design" && designView === "miter" && (
            <MiterDesignerTab
              project={project}
              setProject={setProjectState}
              settings={settings}
              onGoToNesting={() => navigateToLegacyTab("nest")}
              onGoToCnc={() => navigateToLegacyTab("cnc")}
            />
          )}

          {stage === "design" && designView === "project" && (
            <ProjectTab
              cabinets={cabinets}
              settings={settings}
              setCabinets={setCabinets}
              project={project}
              setProject={setProjectState}
              customers={customers}
              setCustomers={setCustomers}
              library={library}
              setLibrary={setLibraryState}
              panels={panels}
              setPanels={setPanels}
              onOpenWizard={() => openWizard("preset")}
              onOpenCustomBuilder={() => openWizard("custom")}
              onOpenCornerBuilder={openCornerBuilder}
              onOpenWorkshopPack={() => setWorkshopPackOpen(true)}
              onEdit={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
                setDesignView("studio");
              }}
            />
          )}

          {stage === "design" && designView === "settings" && (
            <SettingsTab
              settings={settings}
              setSettings={setSettingsFromUi}
              onSaveSettings={saveActiveUserNow}
              users={users}
              activeUserId={activeUserId}
              onSwitchUser={switchToUser}
              onCreateUser={handleCreateUser}
              onRenameUser={handleRenameUser}
              onDeleteUser={handleDeleteUser}
              focusUpdatesNonce={focusUpdatesNonce}
            />
          )}

          {stage === "layout" && layoutView === "view3d" && (
            <View3DTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsFromUi}
              setCabinets={setCabinets}
              panels={panels}
              room={project.room ?? null}
              onChangeRoom={(next) => setProjectState((prev) => ({ ...prev, room: next }))}
              selectedId={selectedId}
              onSelectCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
              }}
              onEditCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
                setStage("design");
                setDesignView("studio");
              }}
              onDropCatalogPreset={(payload) => addCabinetFromCatalog(payload, { placeInLayout: true })}
              doorsOpen={doorsOpen}
              onToggleDoors={() => setDoorsOpen((v) => !v)}
              drawersOpen={drawersOpen}
              onToggleDrawers={() => setDrawersOpen((v) => !v)}
              explodeAmount={explodeAmount}
              onExplodeChange={setExplodeAmount}
              showDims={showDims}
              onToggleDims={() => setShowDims((v) => !v)}
              onToggleColorMode={() =>
                setProjectState((prev) => {
                  const cur = migrateRoomConfig(prev.room);
                  return {
                    ...prev,
                    room: {
                      ...cur,
                      roomColorMode: (cur.roomColorMode ?? "category") === "category" ? "finish" : "category",
                    },
                  };
                })
              }
              project={project}
              customers={customers}
              onToggleGroupVisible={handleToggleGroupVisible}
              onSetAllGroupsVisible={handleSetAllGroupsVisible}
              viewGroupFilter={viewGroupFilter}
              onChangeViewGroupFilter={setViewGroupFilter}
            />
          )}

          {stage === "layout" && layoutView === "view2d" && (
            <View2DTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsState}
              setCabinets={setCabinets}
              panels={panels}
              setPanels={setPanels}
              selectedId={selectedId}
              onSelectCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
              }}
              onDropCatalogPreset={(payload) => addCabinetFromCatalog(payload, { placeInLayout: true })}
              project={project}
              onToggleGroupVisible={handleToggleGroupVisible}
              onSetAllGroupsVisible={handleSetAllGroupsVisible}
              viewGroupFilter={viewGroupFilter}
              onChangeViewGroupFilter={setViewGroupFilter}
            />
          )}

          {stage === "layout" && layoutView === "plan" && (
            <PlanTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsFromUi}
              setCabinets={setCabinets}
              panels={panels}
              setPanels={setPanels}
              project={project}
              setProject={setProjectState}
              selectedId={selectedId}
              onSelectCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
              }}
              onDropCatalogPreset={(payload) => addCabinetFromCatalog(payload, { placeInLayout: true })}
              onToggleGroupVisible={handleToggleGroupVisible}
              onSetAllGroupsVisible={handleSetAllGroupsVisible}
              viewGroupFilter={viewGroupFilter}
              onChangeViewGroupFilter={setViewGroupFilter}
            />
          )}

          {stage === "layout" && layoutView === "room3d" && (
            <RoomPlannerTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsFromUi}
              project={project}
              setProject={setProjectState}
              setCabinets={setCabinets}
              selectedId={selectedId}
              onSelectCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
              }}
              onEditCabinet={(id) => {
                setSelectedId(id);
                setSelectedZone(null);
                setStage("design");
                setDesignView("studio");
              }}
              onDropCatalogPreset={(payload) => addCabinetFromCatalog(payload, { placeInRoom: true })}
              onNavigateToManufacturing={() => navigateToLegacyTab("cut")}
              customers={customers}
              onToggleGroupVisible={handleToggleGroupVisible}
              onSetAllGroupsVisible={handleSetAllGroupsVisible}
              viewGroupFilter={viewGroupFilter}
              onChangeViewGroupFilter={setViewGroupFilter}
            />
          )}

          {stage === "nest" && nestView === "cut" && (
            <CutListTab
              cabinets={cabinets}
              settings={settings}
              grain={grain}
              setGrain={setGrainState}
              panels={panels}
              setPanels={setPanels}
              project={project}
              rotation={rotation}
              setRotation={setRotationState}
              skipNest={skipNest}
              setSkipNest={setSkipNestState}
              sizeOverride={sizeOverride}
              setSizeOverride={setSizeOverrideState}
              cutListOverrides={cutListOverrides}
              setCutListOverrides={setCutListOverridesState}
              setSettings={setSettingsState}
              checkedIds={checkedCabinetIds}
              onlyChecked={cutListOnlyChecked}
              onToggleOnlyChecked={setCutListOnlyChecked}
              onNavigateToIssue={navigateToProductionIssue}
              onOpenWorkshopPack={() => setWorkshopPackOpen(true)}
              savedNestingScope={userLsKey}
              onJumpToNestedSheet={(target) => {
                setNestingJumpTarget({ ...target, nonce: Date.now() });
                setStage("nest");
                setNestView("nest");
              }}
            />
          )}

          {stage === "nest" && nestView === "nest" && (
            <NestingTab
              cabinets={cabinets}
              settings={settings}
              grain={grain}
              setSettings={setSettingsState}
              panels={panels}
              project={project}
              setProject={setProjectState}
              rotation={rotation}
              skipNest={skipNest}
              setSkipNest={setSkipNestState}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
              setCutListOverrides={setCutListOverridesState}
              manualSheetPlacements={manualSheetPlacements}
              setManualSheetPlacements={setManualSheetPlacementsState}
              savedNestingScope={userLsKey}
              onSummaryChange={setNestSummary}
              onOpenWorkshopPack={() => setWorkshopPackOpen(true)}
              onOpenCutList={() => {
                setStage("nest");
                setNestView("cut");
              }}
              jumpTarget={nestingJumpTarget}
            />
          )}

          {stage === "nest" && nestView === "clamps" && (
            <ClampHolesTab
              settings={settings}
              setSettings={setSettingsState}
              manualSheetPlacements={manualSheetPlacements}
              setManualSheetPlacements={setManualSheetPlacementsState}
              savedNestingScope={userLsKey}
              onGoToNesting={() => navigateToLegacyTab("nest")}
              onGoToCnc={() => navigateToLegacyTab("cnc")}
            />
          )}

          {stage === "nest" && nestView === "bom" && (
            <BomTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsState}
              panels={panels}
              grain={grain}
              rotation={rotation}
              project={project}
              setProject={setProjectState}
              customers={customers}
              skipNest={skipNest}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
            />
          )}

          {stage === "nest" && nestView === "shop" && (
            <ShopFloorTab
              cabinets={cabinets}
              settings={settings}
              project={project}
              panels={panels}
              grain={grain}
              rotation={rotation}
              skipNest={skipNest}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
              manualSheetPlacements={manualSheetPlacements}
              setSettings={setSettingsState}
              firebaseUser={firebaseUser}
              userId={activeUserId}
            />
          )}

          {stage === "cam" && camView === "drill" && (
            <DrillTab
              cabinets={cabinets}
              settings={settings}
              setSettings={setSettingsState}
              grain={grain}
              panels={panels}
              rotation={rotation}
              skipNest={skipNest}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
              project={project}
              updateCabinet={updateCabinet}
              focusCabinetId={selectedId}
            />
          )}

          {stage === "cam" && camView === "cnc" && (
            <CncTab
              cabinets={cabinets}
              settings={settings}
              grain={grain}
              setSettings={setSettingsState}
              panels={panels}
              rotation={rotation}
              skipNest={skipNest}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
              manualSheetPlacements={manualSheetPlacements}
              setManualSheetPlacements={setManualSheetPlacementsState}
              savedNestingScope={userLsKey}
              project={project}
              setProject={setProjectState}
            />
          )}

          {stage === "cam" && camView === "dxf" && (
            <DxfTab
              cabinets={cabinets}
              settings={settings}
              grain={grain}
              setSettings={setSettingsState}
              panels={panels}
              rotation={rotation}
              skipNest={skipNest}
              sizeOverride={sizeOverride}
              cutListOverrides={cutListOverrides}
              manualSheetPlacements={manualSheetPlacements}
              savedNestingScope={userLsKey}
              project={project}
              onNavigateToIssue={navigateToProductionIssue}
            />
          )}
        </div>
      </main>

      {/* BOTTOM CAD STATUS BAR */}
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#08101c] px-3 py-1 text-[11px] font-mono tabular-nums text-ink-300">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-sans font-semibold text-ink-100 truncate max-w-[260px]">{selectionBreadcrumb}</span>
          {activeCab && (
            <>
              <span className="text-ink-500">·</span>
              <span>{activeCab.width} × {activeCab.height} × {activeCab.depth} mm</span>
            </>
          )}
          <span className="text-ink-500 hidden sm:inline">·</span>
          <span className="hidden sm:inline">{stats.units} units · {stats.parts} parts · {stats.holes} holes</span>
          {nestSummary && (
            <>
              <span className="text-ink-500 hidden md:inline">·</span>
              <span className="hidden md:inline text-sky-700 dark:text-sky-300 font-mono tabular-nums">{nestSummary.sheets} sheets · {(nestSummary.avgUtil <= 1 ? nestSummary.avgUtil * 100 : nestSummary.avgUtil).toFixed(1)}% util</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateToLegacyTab("dxf")}
            className={`hover:underline ${
              checksPending
                ? "text-ink-400"
                : projectPreflight.blocking > 0
                  ? "text-red-700 dark:text-red-300 font-semibold"
                  : projectPreflight.warningCount > 0
                    ? "text-orange-700 dark:text-orange-300 font-semibold"
                    : "text-emerald-700 dark:text-emerald-300 font-semibold"
            }`}
          >
            {checksPending
              ? "Checking preflight…"
              : projectPreflight.blocking > 0
                ? `${projectPreflight.blocking} blocking issue${projectPreflight.blocking === 1 ? "" : "s"}`
                : projectPreflight.warningCount > 0
                  ? `${projectPreflight.warningCount} warning${projectPreflight.warningCount === 1 ? "" : "s"}`
                  : "Preflight ready"}
          </button>
          <span className="text-ink-500">·</span>
          <button
            type="button"
            onClick={() => setRevisionsOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-300/80 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-ink-300 hover:bg-sky-50 hover:text-sky-800 dark:hover:bg-sky-400/15 dark:hover:text-sky-200"
            title="Project Revisions & Diff"
          >
            <History size={10} /> Rev
          </button>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-300/80 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-ink-300 hover:bg-sky-50 hover:text-sky-800 dark:hover:bg-sky-400/15 dark:hover:text-sky-200"
            title="Open Command Palette (Ctrl+K)"
          >
            Ctrl+K
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="hidden sm:inline-flex items-center justify-center rounded border border-slate-300/80 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-ink-300 hover:bg-sky-50 hover:text-sky-800 dark:hover:bg-sky-400/15 dark:hover:text-sky-200"
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard shortcuts"
          >
            ?
          </button>
          <span className="text-ink-500 hidden sm:inline">·</span>
          <span className="text-ink-400">{isDirty ? "Autosaving…" : `Saved ${lastSavedLabel}`}</span>
        </div>
      </footer>

      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        items={commandPaletteItems}
      />
      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      <RevisionHistoryModal
        open={revisionsOpen}
        onClose={() => setRevisionsOpen(false)}
        scope={activeUserId}
        project={project}
        cabinets={cabinets}
        panels={panels}
        settings={settings}
        onRestore={(snap) => {
          if (historyBurstTimerRef.current !== null) {
            window.clearTimeout(historyBurstTimerRef.current);
            historyBurstTimerRef.current = null;
          }
          const currentSnap = cloneSnap({ cabinets: stateRef.current.cabinets, project: stateRef.current.project });
          globalPastRef.current = [...globalPastRef.current.slice(-34), currentSnap];
          globalFutureRef.current = [];
          skipHistoryRef.current = true;
          const curUser = activeUserRef.current;
          const restoredSettings = snap.settings
            ? applyUserLinkedMethod(migrateSettings(snap.settings), curUser, false).settings
            : stateRef.current.settings;
          const rawNextCabs = (snap.cabinets ?? []).map(migrateCabinet);
          const nextCabs = isIzzatConstructionLocked(curUser, restoredSettings)
            ? rawNextCabs.map(enforceIzzatCabinetRule)
            : rawNextCabs;
          const nextProj = sanitizeProject({
            ...defaultProject(),
            ...snap.project,
            panels: Array.isArray(snap.panels) ? snap.panels.map(migratePanel) : (snap.project?.panels ?? []),
          });
          settledHistoryRef.current = cloneSnap({ cabinets: nextCabs, project: nextProj });
          setCabinetsState(nextCabs);
          setProjectState(nextProj);
          if (snap.settings) setSettingsState(restoredSettings);
          setSelectedId((cur) => (cur && nextCabs.some((c) => c.id === cur) ? cur : (nextCabs[0]?.id ?? null)));
          setHistoryCounts({ past: globalPastRef.current.length, future: 0 });
        }}
      />
      <SyncConflictBanner
        conflicts={syncConflicts}
        onKeepLocal={(cabId) => setSyncConflicts((prev) => prev.filter((c) => c.cabinetId !== cabId))}
        onAcceptRemote={(cf) => {
          setCabinetsState((prev) => prev.map((c) => (c.id === cf.cabinetId ? migrateCabinet(cf.remoteCab) : c)));
          lastLocalCabEditRef.current.delete(cf.cabinetId);
          setSyncConflicts((prev) => prev.filter((c) => c.cabinetId !== cf.cabinetId));
          showToast(`Accepted remote changes to ${cf.cabinetName}`, "ok");
        }}
      />
      {updateCtrl.confirmOpen && (updateCtrl.downloadState?.phase === "ready" || updateCtrl.readyUpdate?.hasReadyUpdate) && (() => {
        const curVer = window.cncDesktop?.version || APP_VERSION;
        const targetVer = updateCtrl.downloadState?.expectedVersion || updateCtrl.readyUpdate?.version || githubUpdateBanner?.version || "latest";
        const targetCommit = updateCtrl.downloadState?.targetCommit || updateCtrl.readyUpdate?.targetCommit;
        const checksumStatus = updateCtrl.downloadState?.checksumStatus || updateCtrl.readyUpdate?.checksumStatus;
        return (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-confirm-title"
          >
            <div className="w-full max-w-md rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0f1826] p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="update-confirm-title" className="text-[15px] font-bold text-ink-100">
                    Update Ready to Install
                  </h2>
                  <p className="mt-1 font-mono text-[11.5px] text-sky-700 dark:text-sky-300">
                    v{curVer} → v{targetVer}{targetCommit ? ` · ${targetCommit.slice(0, 7)}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close update prompt"
                  onClick={() => dismissUpdateConfirmPrompt()}
                  className="rounded p-1 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X size={15} />
                </button>
              </div>
              <p className="text-[12.5px] leading-relaxed text-ink-200">
                The new version is downloaded{checksumStatus === "verified" ? " and SHA-256 verified" : ""}.
                Your app will <b>not close until you accept</b>. Choose whether to restart now or install the update automatically when you close the app.
              </p>
              {checksumStatus !== "verified" && (
                <div className="flex items-center gap-2 rounded-[4px] border border-amber-300/70 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                  <AlertTriangle size={13} className="shrink-0" />
                  <span>No checksum file was attached to this release.</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <Btn variant="ghost" onClick={() => dismissUpdateConfirmPrompt()}>
                  Later
                </Btn>
                <Btn onClick={() => void scheduleUpdateOnClose(true)}>
                  Update When I Close
                </Btn>
                <Btn variant="primary" disabled={updateCtrl.isBusy} onClick={() => void acceptAndRestartUpdate()}>
                  <RefreshCw size={13} className={updateCtrl.isLaunching ? "animate-spin" : ""} />
                  Restart &amp; Update Now
                </Btn>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
