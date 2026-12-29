import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Columns3,
  Copy,
  FolderPlus,
  Palette,
  Plus,
  Rows3,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  Cabinet,
  CabinetGroup,
  CabinetHandleFinish,
  CabinetHandleStyle,
  CabinetType,
  ColumnSpec,
  CoverPanel,
  DoorSpec,
  RowSpec,
  Settings,
} from "../types";
import type { LibraryItem } from "../lib/defaults";
import {
  buildBatchCabinetsFromTemplate,
  getCustomCabinetSanityWarnings,
  nextAvailableCabinetName,
  parseBatchWidths,
  QUICK_BATCH_WIDTHS,
  summarizeCabinetParts,
} from "../lib/customBuilder";
import {
  AVAILABLE_DRAWER_DEPTHS,
  DEFAULT_CUTS,
  defaultPlyId,
  makeCabinet,
  mkColumn,
  mkDoor,
  mkDrawer,
  nextCopyName,
  plyMaterialById,
  plyMaterialOf,
  plyMaterialsOf,
  recommendedShelves,
  selectableDrawerProfiles,
  slideDepthForCabinet,
  TYPE_META,
  uid,
} from "../lib/defaults";
import {
  backThkOf,
  boxHeight,
  carcassDepth,
  coverPanelDims,
  coverSpanWidth,
  DEFAULT_SINK_RAIL_DEPTH_MM,
  DEFAULT_STRETCHER_RAIL_DEPTH_MM,
  effectiveDrawerHoleY,
  frontThk,
  isNarrowEmptyCabinet,
  isNotched,
  kickH,
  resolveHiddenDrawerBox,
  resolvedBottomRailDepth,
  resolvedTopRailDepth,
  validateCabinet,
} from "../lib/model";
import { assignDrawerProfile, isLastDrawerSelected, toggleDrawerLastRule } from "../lib/drawerHardware";
import { applyCabinetFinishColor, CABINET_FINISH_PRESETS } from "../lib/cabinetFinishes";
import { defaultManufacturingMethods, IZZAT_METHOD_ID, resolveCabinetMethod, resolveCabinetShelfSettings, solveCarcassJoints } from "../lib/polyboard";
import { remainingSectionHeight, resizeRowsToTarget } from "../lib/editCabinet";
import {
  CATALOG_CATEGORIES,
  CATALOG_PRESETS,
  type CatalogCategory,
  evenDrawerHeights,
  getCatalogCategoryLabel,
  getPresetDisplayName,
  getPresetDisplaySubtitle,
  proportionedKitchenDrawerHeights,
} from "../lib/catalog";
import { useI18n } from "../lib/i18n";
import { CatalogThumb } from "./CatalogThumb";
import { CabinetFaceSchematic } from "./CabinetFaceSchematic";
import { CabinetDrawerSideBlueprint } from "./DrawerDrillingBlueprint";
import { Btn, Field, Num } from "./ui";

type WizardMode = "preset" | "custom";

type FrontChoice =
  | "preset"
  | "drawers-2"
  | "drawers-3"
  | "drawers-4"
  | "mdf-double"
  | "mdf-single"
  | "glass-double"
  | "hidden-3"
  | "rail"
  | "open";

type ColumnContentKind =
  | "open"
  | "door-left"
  | "door-right"
  | "door-double"
  | "door-sliding"
  | "door-glass"
  | "drawers"
  | "hidden-drawers"
  | "rail"
  | "fixed";

function detectColumnKind(col: ColumnSpec): ColumnContentKind {
  if (col.fixed) return "fixed";
  if (col.drawers.length > 0 && col.drawers.some((d) => d.hidden)) return "hidden-drawers";
  if (col.drawers.length > 0) return "drawers";
  if (col.rail && col.rail !== "off") return "rail";
  if (col.door) {
    if (col.door.material === "glass") return "door-glass";
    if (col.door.type === "sliding") return "door-sliding";
    if (col.door.type === "double") return "door-double";
    return col.door.swing === "right" ? "door-right" : "door-left";
  }
  return "open";
}

function buildInitialCustomCabinet(existingCabinets: Cabinet[], settings: Settings): Cabinet {
  const name = nextCopyName("Custom-01", existingCabinets.map((c) => c.name));
  const kick = TYPE_META.custom.kick ? settings.kickHeight : 0;
  const base = makeCabinet("custom", 600, 720 + kick, 560, name, settings, { kickHeight: kick, hasToeKick: kick > 0 });
  return {
    ...base,
    hasFronts: false,
    hasBack: true,
    backMaterial: "veneer",
    matId: defaultPlyId(settings),
    methodId: settings.activeMethodId,
  };
}

export function QuickAddWizardModal({
  open,
  onClose,
  existingCabinets,
  settings,
  onCreateCabinet,
  onCreateBatch,
  customTemplates = [],
  onSaveTemplate,
  onDeleteTemplate,
  groups = [],
  onCreateGroup,
  initialMode = "preset",
  izzatLocked = false,
}: {
  open: boolean;
  onClose: () => void;
  existingCabinets: Cabinet[];
  settings: Settings;
  onCreateCabinet: (cab: Cabinet, opts?: { keepOpen?: boolean }) => void;
  onCreateBatch?: (cabs: Cabinet[]) => void;
  customTemplates?: LibraryItem[];
  onSaveTemplate?: (name: string, cab: Cabinet) => void;
  onDeleteTemplate?: (id: string) => void;
  groups?: CabinetGroup[];
  onCreateGroup?: (customName?: string) => string;
  initialMode?: WizardMode;
  izzatLocked?: boolean;
}) {
  const { lang } = useI18n();
  const [mode, setMode] = useState<WizardMode>(initialMode);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<CatalogCategory | "all">("base");
  const [presetId, setPresetId] = useState<string>(CATALOG_PRESETS[0].id);
  const [width, setWidth] = useState<number>(CATALOG_PRESETS[0].defaultDims[0]);
  const [boxH, setBoxH] = useState<number>(
    Math.max(120, CATALOG_PRESETS[0].defaultDims[1] - (CATALOG_PRESETS[0].defaultToeKick ? settings.kickHeight : 0)),
  );
  const [presetKickH, setPresetKickH] = useState<number>(
    CATALOG_PRESETS[0].defaultToeKick && TYPE_META[CATALOG_PRESETS[0].type].kick ? settings.kickHeight : 0,
  );
  const [depth, setDepth] = useState<number>(CATALOG_PRESETS[0].defaultDims[2]);
  const [qty, setQty] = useState<number>(1);
  const [name, setName] = useState<string>(CATALOG_PRESETS[0].name);
  const [isKitchen, setIsKitchen] = useState<boolean>(CATALOG_PRESETS[0].defaultKitchen);
  const [frontChoice, setFrontChoice] = useState<FrontChoice>("preset");
  const [shelves, setShelves] = useState<number>(1);
  const [finish, setFinish] = useState<"white" | "oak">(settings.mdfFinish ?? "white");
  const [presetMethodId, setPresetMethodId] = useState<string>(settings.activeMethodId ?? "");
  const [presetMatId, setPresetMatId] = useState<string>(defaultPlyId(settings));

  // Full custom cabinet builder state
  const [customCab, setCustomCab] = useState<Cabinet>(() => buildInitialCustomCabinet(existingCabinets, settings));
  const [selectedRowId, setSelectedRowId] = useState<string>("");
  const [selectedColId, setSelectedColId] = useState<string>("");
  const [sessionCreatedNames, setSessionCreatedNames] = useState<string[]>([]);
  const [sessionCount, setSessionCount] = useState<number>(0);
  const [lastCreatedLabel, setLastCreatedLabel] = useState<string | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string>("");
  const [newGroupName, setNewGroupName] = useState<string>("");
  const [builderTab, setBuilderTab] = useState<"structure" | "insides" | "style" | "batch">("structure");
  const [tplName, setTplName] = useState<string>("");
  const [batchRaw, setBatchRaw] = useState<string>("400, 600, 800");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const methods = useMemo(
    () => (settings.manufacturingMethods?.length ? settings.manufacturingMethods : defaultManufacturingMethods()),
    [settings.manufacturingMethods],
  );
  const plyMaterials = useMemo(() => plyMaterialsOf(settings), [settings]);
  const drawerProfiles = useMemo(() => selectableDrawerProfiles(settings.drawerProfiles ?? []), [settings.drawerProfiles]);

  const preset = useMemo(
    () => CATALOG_PRESETS.find((p) => p.id === presetId) ?? CATALOG_PRESETS[0],
    [presetId],
  );

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setStep(1);
    setFrontChoice("preset");
    setPresetMethodId(settings.activeMethodId ?? methods[0]?.id ?? "");
    setPresetMatId(defaultPlyId(settings));
    setSessionCreatedNames([]);
    setSessionCount(0);
    setLastCreatedLabel(null);
    setNewGroupName("");
    setBuilderTab("structure");
    setTplName("");
    const freshCustom = buildInitialCustomCabinet(existingCabinets, settings);
    setCustomCab(freshCustom);
    setSelectedRowId(freshCustom.rows[0]?.id ?? "");
    setSelectedColId(freshCustom.rows[0]?.columns[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode]);

  const selectPreset = (id: string) => {
    const p = CATALOG_PRESETS.find((item) => item.id === id);
    if (!p) return;
    const defaultKick = p.defaultToeKick && TYPE_META[p.type].kick ? settings.kickHeight : 0;
    setPresetId(p.id);
    setWidth(p.defaultDims[0]);
    setBoxH(Math.max(120, p.defaultDims[1] - defaultKick));
    setPresetKickH(defaultKick);
    setDepth(p.defaultDims[2]);
    setIsKitchen(p.defaultKitchen);
    setName(p.name);
    setFrontChoice("preset");
  };

  const effPresetKick = TYPE_META[preset.type].kick ? Math.max(0, Math.round(presetKickH * 10) / 10) : 0;
  const presetTotalH = Math.max(120, Math.round(boxH + effPresetKick));
  const presetHasToeKick = effPresetKick > 0;

  const draftCabinet = useMemo<Cabinet>(() => {
    const base = {
      ...preset.build(
        {
          width,
          height: presetTotalH,
          depth,
          name,
          qty,
          isKitchen,
          hasToeKick: presetHasToeKick,
          kickHeight: effPresetKick,
          doorFinish: finish,
          methodId: presetMethodId || settings.activeMethodId,
        },
        settings,
      ),
      methodId: presetMethodId || settings.activeMethodId,
      matId: presetMatId || defaultPlyId(settings),
    };

    if (frontChoice === "preset") {
      return base;
    }

    const BH = boxHeight(base, settings);
    const netDepth = carcassDepth(base, settings);
    const slideRaw = slideDepthForCabinet(netDepth, base.isKitchen);
    const slideCm = AVAILABLE_DRAWER_DEPTHS.includes(slideRaw) ? slideRaw : 45;

    const mkDoorSpec = (type: DoorSpec["type"], material: DoorSpec["material"]) =>
      mkDoor(type, { material, finish, mdfThk: settings.mdfThk });

    let col: ColumnSpec = mkColumn({ shelves: Math.max(0, shelves) });
    let hasFronts = false;

    if (frontChoice === "open") {
      col = mkColumn({ shelves: Math.max(0, shelves) });
      hasFronts = false;
    } else if (frontChoice === "drawers-2" || frontChoice === "drawers-3" || frontChoice === "drawers-4") {
      const cnt = frontChoice === "drawers-2" ? 2 : frontChoice === "drawers-3" ? 3 : 4;
      const hs = base.isKitchen ? proportionedKitchenDrawerHeights(BH, cnt) : evenDrawerHeights(BH, cnt);
      col = mkColumn({
        drawers: hs.map((fh) => mkDrawer(fh, { slideDepthCm: slideCm, frontMdf: false })),
      });
    } else if (frontChoice === "mdf-double" || frontChoice === "mdf-single" || frontChoice === "glass-double") {
      const door =
        frontChoice === "mdf-double"
          ? mkDoorSpec("double", "mdf")
          : frontChoice === "mdf-single"
            ? mkDoorSpec("single", "mdf")
            : mkDoorSpec("double", "glass");
      col = mkColumn({ shelves: Math.max(0, shelves), door });
    } else if (frontChoice === "hidden-3") {
      const bankH = Math.min(540, Math.round(BH * 0.45));
      col = mkColumn({
        shelves: Math.max(1, shelves),
        splitter: true,
        splitterShelves: Math.max(1, shelves),
        door: mkDoorSpec(width >= 550 ? "double" : "single", "mdf"),
        drawers: evenDrawerHeights(bankH, 3).map((fh) =>
          mkDrawer(fh, { slideDepthCm: slideCm, hidden: true, frontMdf: false }),
        ),
      });
    } else if (frontChoice === "rail") {
      col = mkColumn({
        rail: "suits",
        railShelf: true,
        railShelfMode: "auto",
        door: mkDoorSpec(width >= 550 ? "double" : "single", "mdf"),
      });
    }

    return {
      ...base,
      hasFronts,
      rows: [{ id: uid(), h: BH, columns: [col] }],
    };
  }, [preset, width, presetTotalH, depth, name, qty, isKitchen, presetHasToeKick, effPresetKick, finish, frontChoice, shelves, settings, presetMethodId, presetMatId]);

  const activeRow = useMemo(
    () => customCab.rows.find((r) => r.id === selectedRowId) ?? customCab.rows[0] ?? null,
    [customCab.rows, selectedRowId],
  );
  const activeCol = useMemo(
    () => activeRow?.columns.find((c) => c.id === selectedColId) ?? activeRow?.columns[0] ?? null,
    [activeRow, selectedColId],
  );

  const customJoint = useMemo(() => {
    const bh = boxHeight(customCab, settings);
    const method = resolveCabinetMethod(customCab, settings);
    return {
      method,
      bh,
      joint: solveCarcassJoints(customCab, settings, method, bh, frontThk(customCab, settings), backThkOf(customCab, settings)),
    };
  }, [customCab, settings]);

  const allTakenNames = useMemo(
    () => [...existingCabinets.map((c) => c.name), ...sessionCreatedNames],
    [existingCabinets, sessionCreatedNames],
  );
  const customValidation = useMemo(() => validateCabinet(customCab, settings), [customCab, settings]);
  const customPartSummary = useMemo(() => summarizeCabinetParts(customCab, settings), [customCab, settings]);
  const sanityNotes = useMemo(
    () => getCustomCabinetSanityWarnings(customCab, settings, allTakenNames),
    [customCab, settings, allTakenNames],
  );
  const parsedBatch = useMemo(() => parseBatchWidths(batchRaw), [batchRaw]);
  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );

  const handleCreateCustomRef = useRef<(after: "copy" | "new") => void>(() => {});
  useEffect(() => {
    if (!open || mode !== "custom") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleCreateCustomRef.current(e.shiftKey ? "new" : "copy");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, mode, onClose]);

  if (!open) return null;

  const filteredPresets =
    category === "all" ? CATALOG_PRESETS : CATALOG_PRESETS.filter((p) => p.category === category);

  const updateCustom = (mutator: (prev: Cabinet) => Cabinet) => {
    setCustomCab((prev) => mutator(prev));
  };

  const setCustomBoxHeight = (nextBoxH: number) => {
    updateCustom((prev) => {
      const targetBH = Math.max(80, Math.round(nextBoxH));
      const curKick = kickH(prev, settings);
      return {
        ...prev,
        height: targetBH + curKick,
        rows: resizeRowsToTarget(prev.rows, targetBH),
      };
    });
  };

  const setCustomKickHeight = (nextKickH: number, nextType: CabinetType = customCab.type) => {
    updateCustom((prev) => {
      const curBH = boxHeight(prev, settings);
      const effKick = TYPE_META[nextType].kick ? Math.max(0, Math.round(nextKickH * 10) / 10) : 0;
      return {
        ...prev,
        type: nextType,
        kickHeight: effKick,
        hasToeKick: effKick > 0,
        height: curBH + effKick,
      };
    });
  };

  const addRowRemaining = Math.round(
    remainingSectionHeight(
      boxHeight(customCab, settings),
      customCab.rows.map((r) => r.h),
    ),
  );

  const handleAddRow = () => {
    const targetBH = boxHeight(customCab, settings);
    const rem = Math.round(
      remainingSectionHeight(
        targetBH,
        customCab.rows.map((r) => r.h),
      ),
    );
    if (rem < 1) return;
    const newRow: RowSpec = {
      id: uid(),
      h: rem,
      columns: [mkColumn({ shelves: 1 })],
    };
    setCustomCab((prev) => ({
      ...prev,
      rows: [...prev.rows, newRow],
    }));
    setSelectedRowId(newRow.id);
    setSelectedColId(newRow.columns[0]!.id);
  };

  const handleBalanceRows = () => {
    updateCustom((prev) => {
      const targetBH = boxHeight(prev, settings);
      if (!prev.rows.length) return prev;
      const each = Math.floor(targetBH / prev.rows.length);
      let rem = targetBH - each * prev.rows.length;
      return {
        ...prev,
        rows: prev.rows.map((r) => {
          const extra = rem > 0 ? 1 : 0;
          if (rem > 0) rem -= 1;
          return { ...r, h: each + extra };
        }),
      };
    });
  };

  const handleRemoveRow = (rowId: string) => {
    updateCustom((prev) => {
      if (prev.rows.length <= 1) return prev;
      const targetBH = boxHeight(prev, settings);
      const kept = prev.rows.filter((r) => r.id !== rowId);
      const nextRows = resizeRowsToTarget(kept, targetBH);
      if (selectedRowId === rowId) {
        setSelectedRowId(nextRows[0]?.id ?? "");
        setSelectedColId(nextRows[0]?.columns[0]?.id ?? "");
      }
      return { ...prev, rows: nextRows };
    });
  };

  const handleSplitColumn = (rowId: string) => {
    updateCustom((prev) => {
      const targetRow = prev.rows.find((r) => r.id === rowId);
      if (!targetRow || targetRow.columns.length >= 6) return prev;
      const newCol = mkColumn({ shelves: 1 });
      setSelectedColId(newCol.id);
      return {
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId ? { ...r, columns: [...r.columns, newCol] } : r,
        ),
      };
    });
  };

  const handleRemoveColumn = (rowId: string, colId: string) => {
    updateCustom((prev) => {
      const targetRow = prev.rows.find((r) => r.id === rowId);
      if (!targetRow || targetRow.columns.length <= 1) return prev;
      const remaining = targetRow.columns.filter((c) => c.id !== colId);
      if (selectedColId === colId) setSelectedColId(remaining[0]?.id ?? "");
      return {
        ...prev,
        rows: prev.rows.map((r) => (r.id === rowId ? { ...r, columns: remaining } : r)),
      };
    });
  };

  const updateActiveCol = (patch: Partial<ColumnSpec> | ((col: ColumnSpec, row: RowSpec) => ColumnSpec)) => {
    if (!activeRow || !activeCol) return;
    updateCustom((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.id !== activeRow.id
          ? r
          : {
              ...r,
              columns: r.columns.map((c) => {
                if (c.id !== activeCol.id) return c;
                return typeof patch === "function" ? patch(c, r) : { ...c, ...patch };
              }),
            },
      ),
    }));
  };

  const applyColumnKind = (kind: ColumnContentKind) => {
    if (!activeRow || !activeCol) return;
    const netDepth = carcassDepth(customCab, settings);
    const slideRaw = slideDepthForCabinet(netDepth, customCab.isKitchen);
    const slideCm = AVAILABLE_DRAWER_DEPTHS.includes(slideRaw) ? slideRaw : 45;
    const defaultProfId = customJoint.method.defaultDrawerProfileId || settings.defaultDrawerProfileId;

    const cabS = resolveCabinetShelfSettings(customCab, settings);

    updateActiveCol((col, row) => {
      if (kind === "open") {
        return {
          ...col,
          fixed: false,
          door: null,
          drawers: [],
          rail: "off",
          splitter: false,
          shelves: Math.max(1, col.shelves || recommendedShelves(row.h, cabS)),
        };
      }
      if (kind === "fixed") {
        return { ...col, fixed: true, door: null, drawers: [], rail: "off", shelves: 0 };
      }
      if (kind === "door-left" || kind === "door-right" || kind === "door-double" || kind === "door-sliding" || kind === "door-glass") {
        const doorType: DoorSpec["type"] =
          kind === "door-double" || kind === "door-glass" ? "double" : kind === "door-sliding" ? "sliding" : "single";
        const swing: DoorSpec["swing"] = kind === "door-right" ? "right" : "left";
        const material: DoorSpec["material"] = kind === "door-glass" ? "glass" : "mdf";
        return {
          ...col,
          fixed: false,
          drawers: [],
          rail: "off",
          shelves: Math.max(1, col.shelves || recommendedShelves(row.h, cabS)),
          door: mkDoor(doorType, {
            swing,
            material,
            finish,
            mdfThk: settings.mdfThk,
          }),
        };
      }
      if (kind === "drawers") {
        const cnt = col.drawers.length > 0 ? col.drawers.length : Math.max(2, Math.min(4, Math.round(row.h / 220)));
        const hs = customCab.isKitchen ? proportionedKitchenDrawerHeights(row.h, cnt) : evenDrawerHeights(row.h, cnt);
        return {
          ...col,
          fixed: false,
          door: null,
          rail: "off",
          shelves: 0,
          splitter: false,
          drawers: hs.map((fh) =>
            mkDrawer(fh, {
              slideDepthCm: slideCm,
              frontMdf: false,
              hidden: false,
              ...(defaultProfId ? assignDrawerProfile(defaultProfId, settings) : {}),
            }),
          ),
        };
      }
      if (kind === "hidden-drawers") {
        const bankH = Math.min(Math.round(row.h * 0.55), 540);
        const hs = evenDrawerHeights(bankH, 3);
        return {
          ...col,
          fixed: false,
          rail: "off",
          shelves: Math.max(1, col.shelves || 2),
          splitter: true,
          splitterShelves: Math.max(1, col.shelves || 2),
          door: mkDoor(customCab.width >= 550 ? "double" : "single", { finish, mdfThk: settings.mdfThk }),
          drawers: hs.map((fh) =>
            mkDrawer(fh, {
              slideDepthCm: slideCm,
              frontMdf: false,
              hidden: true,
              ...(defaultProfId ? assignDrawerProfile(defaultProfId, settings) : {}),
            }),
          ),
        };
      }
      // rail
      return {
        ...col,
        fixed: false,
        drawers: [],
        shelves: 0,
        rail: "suits",
        railShelf: true,
        railShelfMode: "auto",
      };
    });
  };

  const handleCreateBuilderGroup = () => {
    if (!onCreateGroup) return;
    const desired = newGroupName.trim() || undefined;
    const newId = onCreateGroup(desired);
    if (newId) setActiveGroupId(newId);
    setNewGroupName("");
  };

  const handleDuplicateDraft = () => {
    const bumped = nextAvailableCabinetName(customCab.name, allTakenNames);
    const cloned = JSON.parse(JSON.stringify(customCab)) as Cabinet;
    setCustomCab({ ...cloned, id: uid(), name: bumped });
  };

  const handleCreateCustom = (after: "copy" | "new") => {
    const finalName = nextAvailableCabinetName(customCab.name, allTakenNames);
    const created: Cabinet = {
      ...(JSON.parse(JSON.stringify(customCab)) as Cabinet),
      id: uid(),
      name: finalName,
      qty: Math.max(1, Math.round(customCab.qty || 1)),
      groupId: activeGroupId || undefined,
    };
    onCreateCabinet(created, { keepOpen: true });

    const nextTaken = [...allTakenNames, finalName];
    setSessionCreatedNames((prev) => [...prev, finalName]);
    setSessionCount((c) => c + 1);
    setLastCreatedLabel(
      `${finalName} (${created.width}×${created.height}×${created.depth})${activeGroup ? ` → ${activeGroup.name}` : ""}`,
    );

    if (after === "copy") {
      const bumpedName = nextAvailableCabinetName(finalName, nextTaken);
      setCustomCab((prev) => ({ ...prev, name: bumpedName }));
    } else {
      const fresh = buildInitialCustomCabinet(
        [...existingCabinets, ...nextTaken.map((n) => ({ name: n } as Cabinet))],
        settings,
      );
      setCustomCab(fresh);
      setSelectedRowId(fresh.rows[0]?.id ?? "");
      setSelectedColId(fresh.rows[0]?.columns[0]?.id ?? "");
      window.setTimeout(() => nameInputRef.current?.focus(), 0);
    }
  };
  handleCreateCustomRef.current = handleCreateCustom;

  const handleCreateBatch = () => {
    if (parsedBatch.widths.length === 0) return;
    const stampedTemplate: Cabinet = { ...customCab, groupId: activeGroupId || undefined };
    const batch = buildBatchCabinetsFromTemplate(stampedTemplate, parsedBatch.widths, allTakenNames);
    if (onCreateBatch) {
      onCreateBatch(batch);
    } else {
      for (const cab of batch) onCreateCabinet(cab, { keepOpen: true });
    }
    const createdNames = batch.map((c) => c.name);
    const nextTaken = [...allTakenNames, ...createdNames];
    setSessionCreatedNames((prev) => [...prev, ...createdNames]);
    setSessionCount((c) => c + batch.length);
    setLastCreatedLabel(
      `${batch.length} units (${parsedBatch.widths.join(", ")}mm)${activeGroup ? ` → ${activeGroup.name}` : ""}`,
    );
    const bumpedName = nextAvailableCabinetName(customCab.name, nextTaken);
    setCustomCab((prev) => ({ ...prev, name: bumpedName }));
  };

  const handleLoadTemplate = (item: LibraryItem) => {
    const cloned = JSON.parse(JSON.stringify(item.cabinet)) as Cabinet;
    const nextName = nextAvailableCabinetName(item.name || cloned.name, allTakenNames);
    const loaded: Cabinet = { ...cloned, id: uid(), name: nextName };
    setCustomCab(loaded);
    setSelectedRowId(loaded.rows[0]?.id ?? "");
    setSelectedColId(loaded.rows[0]?.columns[0]?.id ?? "");
    setBuilderTab("structure");
  };

  const handleSaveCurrentTemplate = () => {
    if (!onSaveTemplate) return;
    const label = tplName.trim() || customCab.name.trim() || "Custom Template";
    onSaveTemplate(label, customCab);
    setTplName("");
  };

  const toggleQuickWidth = (w: number) => {
    const current = parseBatchWidths(batchRaw).widths;
    const next = current.includes(w) ? current.filter((x) => x !== w) : [...current, w].sort((a, b) => a - b);
    setBatchRaw(next.join(", "));
  };

  const handleFinish = () => {
    if (mode === "custom") {
      handleCreateCustom("copy");
      return;
    }
    const taken = existingCabinets.map((c) => c.name);
    const trimmed = draftCabinet.name.trim() || "Custom-01";
    const finalName = taken.includes(trimmed) ? nextCopyName(trimmed, taken) : trimmed;
    onCreateCabinet({
      ...draftCabinet,
      id: uid(),
      name: finalName,
      qty: Math.max(1, Math.round(draftCabinet.qty || 1)),
      groupId: activeGroupId || undefined,
    });
    onClose();
  };

  const transferPresetToCustom = () => {
    const taken = existingCabinets.map((c) => c.name);
    const desiredName = draftCabinet.name.trim() || "Custom-01";
    const copy: Cabinet = {
      ...JSON.parse(JSON.stringify(draftCabinet)),
      name: taken.includes(desiredName) ? nextCopyName(desiredName, taken) : desiredName,
      backMaterial: draftCabinet.backMaterial ?? "veneer",
      matId: draftCabinet.matId ?? presetMatId,
      methodId: draftCabinet.methodId ?? presetMethodId,
    };
    setCustomCab(copy);
    setSelectedRowId(copy.rows[0]?.id ?? "");
    setSelectedColId(copy.rows[0]?.columns[0]?.id ?? "");
    setMode("custom");
  };

  const colKind = activeCol ? detectColumnKind(activeCol) : "open";
  const selectedPly = plyMaterialOf(settings, customCab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-title"
    >
      <div className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0a111c] shadow-2xl ${mode === "custom" ? "max-w-5xl" : "max-w-3xl"}`}>
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.07] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
              {mode === "custom" ? <SlidersHorizontal size={16} /> : <Sparkles size={16} />}
            </div>
            <div>
              <h2 id="wizard-title" className="font-display text-[15px] font-bold text-ink-100">
                {mode === "custom" ? "Custom Cabinet Builder" : "Guided Kitchen & Wardrobe Builder"}
              </h2>
              {mode === "preset" ? (
                <div className="flex items-center gap-2 text-[11px] text-ink-400">
                  <span className={step === 1 ? "text-amber-700 dark:text-amber-300 font-semibold" : ""}>1. Role & Preset</span>
                  <span>·</span>
                  <span className={step === 2 ? "text-amber-700 dark:text-amber-300 font-semibold" : ""}>2. Size & Rules</span>
                  <span>·</span>
                  <span className={step === 3 ? "text-amber-700 dark:text-amber-300 font-semibold" : ""}>3. Interior & Preview</span>
                </div>
              ) : (
                <p className="text-[11px] text-ink-400">
                  Configure exact dimensions, construction method, rows, columns, doors, shelves & drawers before adding.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-[#070d16] p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => setMode("custom")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  mode === "custom"
                    ? "bg-white dark:bg-[#132033] text-sky-700 dark:text-sky-300 shadow-sm font-semibold"
                    : "text-ink-400 hover:text-ink-100"
                }`}
              >
                Custom Cabinet
              </button>
              <button
                type="button"
                onClick={() => setMode("preset")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  mode === "preset"
                    ? "bg-white dark:bg-[#132033] text-sky-700 dark:text-sky-300 shadow-sm font-semibold"
                    : "text-ink-400 hover:text-ink-100"
                }`}
              >
                Catalog Presets
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"
              aria-label="Close cabinet builder"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5">
          {mode === "custom" ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
              {/* Left configuration form */}
              <div className="space-y-3.5">
                {/* Pinned Project Group Bar */}
                <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#08101b] p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-300">
                      Project Group
                    </span>
                    <span className="text-[11px] text-ink-400 tabular-nums">
                      {activeGroup ? `Adding new cabinets to "${activeGroup.name}"` : "No group selected (ungrouped)"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveGroupId("")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        activeGroupId === ""
                          ? "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold"
                          : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300 hover:border-sky-400"
                      }`}
                    >
                      No Group
                    </button>
                    {groups.map((g) => {
                      const count = existingCabinets.filter((c) => c.groupId === g.id).length;
                      const active = activeGroupId === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setActiveGroupId(g.id)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "border-amber-500 bg-amber-500/15 text-amber-900 dark:text-amber-100 font-semibold"
                              : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300 hover:border-amber-400"
                          }`}
                        >
                          <span>{g.name}</span>
                          <span className="font-mono text-[10px] opacity-80">({count})</span>
                        </button>
                      );
                    })}
                    {onCreateGroup && (
                      <div className="inline-flex items-center gap-1 ml-auto">
                        <input
                          className="inp !w-32 !py-1 !px-2 text-[11px]"
                          placeholder="New group name..."
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleCreateBuilderGroup();
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleCreateBuilderGroup}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                        >
                          <FolderPlus size={12} /> + Group
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 4-Tab Bar */}
                <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-white/[0.08] pb-2">
                  {([
                    { id: "structure", label: "Structure", icon: Rows3 },
                    { id: "insides", label: "Insides & Drawers", icon: Columns3 },
                    { id: "style", label: "Style & Covers", icon: Palette },
                    { id: "batch", label: "Batch & Save", icon: Bookmark },
                  ] as const).map(({ id, label, icon: Icon }) => {
                    const active = builderTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBuilderTab(id)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? "border-sky-500/60 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold"
                            : "border-transparent text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-ink-100"
                        }`}
                      >
                        <Icon size={12.5} /> {label}
                      </button>
                    );
                  })}
                  <span className="ml-auto hidden sm:inline text-[10.5px] text-ink-400 tabular-nums whitespace-nowrap">
                    Ctrl+Enter add · Ctrl+Shift+Enter new
                  </span>
                </div>

                {/* TAB 1: STRUCTURE */}
                <div className={builderTab === "structure" ? "space-y-4" : "hidden"}>
                {/* 1. Identity, Role & Overall Dimensions */}
                <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">1. Size, Role & Quantity</span>
                    <button
                      type="button"
                      onClick={() => {
                        const fresh = buildInitialCustomCabinet(
                          [...existingCabinets, ...sessionCreatedNames.map((n) => ({ name: n } as Cabinet))],
                          settings,
                        );
                        setCustomCab(fresh);
                        setSelectedRowId(fresh.rows[0]?.id ?? "");
                        setSelectedColId(fresh.rows[0]?.columns[0]?.id ?? "");
                      }}
                      className="text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                    >
                      Reset blank
                    </button>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-[1.2fr_1fr_80px]">
                    <Field label="Cabinet name">
                      <input
                        ref={nameInputRef}
                        className="inp"
                        value={customCab.name}
                        onChange={(e) => updateCustom((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="Custom-01"
                      />
                    </Field>
                    <Field label="Cabinet role / geometry">
                      <select
                        className="inp"
                        value={customCab.type}
                        onChange={(e) => {
                          const nextType = e.target.value as CabinetType;
                          const nextKick = TYPE_META[nextType].kick
                            ? (customCab.kickHeight ?? (customCab.hasToeKick ? settings.kickHeight : settings.kickHeight))
                            : 0;
                          setCustomKickHeight(nextKick, nextType);
                        }}
                      >
                        {Object.entries(TYPE_META).map(([k, meta]) => (
                          <option key={k} value={k}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Qty">
                      <Num
                        min={1}
                        value={customCab.qty}
                        onChange={(v) => updateCustom((prev) => ({ ...prev, qty: Math.max(1, Math.round(v)) }))}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <Field label="Width (mm)">
                      <Num
                        min={40}
                        value={customCab.width}
                        onChange={(v) => updateCustom((prev) => ({ ...prev, width: Math.max(40, Math.round(v)) }))}
                      />
                    </Field>
                    <Field label="Box Height (mm)">
                      <Num
                        min={80}
                        value={boxHeight(customCab, settings)}
                        onChange={(v) => setCustomBoxHeight(v)}
                      />
                    </Field>
                    <Field label="Toe Kick (mm)">
                      <Num
                        min={0}
                        allowEmptyZero
                        placeholder="0"
                        disabled={!TYPE_META[customCab.type].kick}
                        value={kickH(customCab, settings)}
                        onChange={(v) => setCustomKickHeight(v)}
                      />
                    </Field>
                    <Field label="Depth (mm)">
                      <Num
                        min={40}
                        value={customCab.depth}
                        onChange={(v) => updateCustom((prev) => ({ ...prev, depth: Math.max(40, Math.round(v)) }))}
                      />
                    </Field>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-ink-400 mr-1">Quick W:</span>
                    {[400, 450, 600, 800, 900, 1000].map((qw) => (
                      <button
                        key={qw}
                        type="button"
                        onClick={() => updateCustom((prev) => ({ ...prev, width: qw }))}
                        className={`rounded border px-2 py-0.5 font-mono tabular-nums ${
                          customCab.width === qw
                            ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold"
                            : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                        }`}
                      >
                        {qw}
                      </button>
                    ))}
                    <span className="text-ink-400 ml-2 mr-1">Box H:</span>
                    {[720, 800, 900, 2100].map((qh) => (
                      <button
                        key={qh}
                        type="button"
                        onClick={() => setCustomBoxHeight(qh)}
                        className={`rounded border px-2 py-0.5 font-mono tabular-nums ${
                          Math.round(boxHeight(customCab, settings)) === qh
                            ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold"
                            : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                        }`}
                      >
                        {qh}
                      </button>
                    ))}
                    <span className="ml-auto font-mono text-[11px] tabular-nums text-sky-700 dark:text-sky-300">
                      Total H: {Math.round(customCab.height)} mm
                    </span>
                  </div>

                  {isNotched(customCab.type) && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-slate-200 dark:border-white/[0.06] pt-2.5">
                      {customCab.type === "L" ? (
                        <>
                          <Field label="L notch W (mm)">
                            <Num min={5} value={customCab.lCutW ?? DEFAULT_CUTS.lCutW} onChange={(v) => updateCustom((p) => ({ ...p, lCutW: Math.max(0, v) }))} />
                          </Field>
                          <Field label="L notch H (mm)">
                            <Num min={5} value={customCab.lCutH ?? DEFAULT_CUTS.lCutH} onChange={(v) => updateCustom((p) => ({ ...p, lCutH: Math.max(0, v) }))} />
                          </Field>
                        </>
                      ) : (
                        <>
                          <Field label="C notch W">
                            <Num min={5} value={customCab.cCutW ?? DEFAULT_CUTS.cCutW} onChange={(v) => updateCustom((p) => ({ ...p, cCutW: Math.max(0, v) }))} />
                          </Field>
                          <Field label="C top H">
                            <Num min={0} value={customCab.cCutTopH ?? DEFAULT_CUTS.cCutTopH} onChange={(v) => updateCustom((p) => ({ ...p, cCutTopH: Math.max(0, v) }))} />
                          </Field>
                          <Field label="C mid H">
                            <Num min={0} value={customCab.cCutMidH ?? DEFAULT_CUTS.cCutMidH} onChange={(v) => updateCustom((p) => ({ ...p, cCutMidH: Math.max(0, v) }))} />
                          </Field>
                          <Field label="Mid offset Y">
                            <Num min={0} value={customCab.cCutOffsetFromBottom ?? DEFAULT_CUTS.cCutOffsetFromBottom} onChange={(v) => updateCustom((p) => ({ ...p, cCutOffsetFromBottom: Math.max(0, v) }))} />
                          </Field>
                        </>
                      )}
                    </div>
                  )}
                </section>

                {/* 2. Method, Materials & Options */}
                <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">2. Construction Method, Materials & Flags</div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <Field label="Manufacturing Method">
                      <select
                        className="inp"
                        disabled={izzatLocked}
                        title={izzatLocked ? "Locked to Izzat's standard (W−33 boxes / H−33 polygon corners)" : undefined}
                        value={izzatLocked ? (settings.activeMethodId ?? methods[0]?.id ?? "") : (customCab.methodId ?? settings.activeMethodId ?? methods[0]?.id ?? "")}
                        onChange={(e) => {
                          if (izzatLocked) return;
                          updateCustom((prev) => ({ ...prev, methodId: e.target.value }));
                        }}
                      >
                        {methods.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Carcass Plywood">
                      <select
                        className="inp"
                        value={selectedPly.id}
                        onChange={(e) => updateCustom((prev) => ({ ...prev, matId: e.target.value }))}
                      >
                        {plyMaterials.map((pm) => (
                          <option key={pm.id} value={pm.id}>
                            {pm.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Front Finish">
                      <select
                        className="inp"
                        value={finish}
                        onChange={(e) => {
                          const f = e.target.value as "white" | "oak";
                          setFinish(f);
                          updateCustom((prev) => ({
                            ...prev,
                            rows: prev.rows.map((r) => ({
                              ...r,
                              columns: r.columns.map((c) => (c.door ? { ...c, door: { ...c.door, finish: f } } : c)),
                            })),
                          }));
                        }}
                      >
                        <option value="white">White Matt MDF</option>
                        <option value="oak">Oak Veneer (banded)</option>
                      </select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11.5px] ${TYPE_META[customCab.type].kick ? "" : "opacity-50"} border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900`}>
                      <span>Toe kick</span>
                      <span className="font-mono text-[11px] tabular-nums text-sky-700 dark:text-sky-300">
                        {kickH(customCab, settings) > 0 ? `${kickH(customCab, settings)}mm` : "Off"}
                      </span>
                    </div>
                    <label className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 px-2.5 py-1.5 text-[11.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk !h-3.5 !w-3.5"
                        checked={customCab.hasFronts !== false}
                        onChange={(e) => updateCustom((prev) => ({ ...prev, hasFronts: e.target.checked }))}
                      />
                      <span>Fronts ({settings.mdfThk}mm)</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 px-2.5 py-1.5 text-[11.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk !h-3.5 !w-3.5"
                        checked={customCab.hasBack !== false}
                        onChange={(e) => updateCustom((prev) => ({ ...prev, hasBack: e.target.checked }))}
                      />
                      <span>Back panel</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 px-2.5 py-1.5 text-[11.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        className="chk !h-3.5 !w-3.5"
                        checked={customCab.isKitchen}
                        onChange={(e) => updateCustom((prev) => ({ ...prev, isKitchen: e.target.checked }))}
                      />
                      <span>Kitchen mode</span>
                    </label>
                  </div>

                  {(() => {
                    const resolved = resolveCabinetMethod(customCab, settings);
                    const isSink = customCab.boxType === "sink";
                    const isBottom =
                      !isSink &&
                      resolved.structure.topPriority === "overpass" &&
                      resolved.structure.bottomPriority === "overpass";
                    const isTop =
                      !isSink &&
                      resolved.structure.topPriority === "underpass" &&
                      resolved.structure.bottomPriority === "underpass";
                    return (
                      <div className="space-y-2 text-[11.5px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-ink-400">Box type:</span>
                          <button
                            type="button"
                            disabled={izzatLocked}
                            title={izzatLocked ? "Izzat always uses W−33 for standard cabinets (H−33 is for polygon corners only)." : undefined}
                            onClick={() => {
                              if (izzatLocked) return;
                              updateCustom((prev) => ({
                                ...prev,
                                boxType: "bottom",
                                structureOverride: { ...(prev.structureOverride ?? {}), topPriority: "overpass", bottomPriority: "overpass" },
                              }));
                            }}
                            className={`rounded border px-2.5 py-0.5 text-[11px] font-medium ${
                              izzatLocked
                                ? "cursor-not-allowed border-slate-200 dark:border-white/[0.06] bg-slate-100/60 dark:bg-white/[0.02] text-slate-400 dark:text-slate-600"
                                : isBottom
                                  ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200"
                                  : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                            }`}
                          >
                            Bottom Kitchen (H−33 · Y−16.5)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCustom((prev) => ({
                                ...prev,
                                boxType: "top",
                                structureOverride: { ...(prev.structureOverride ?? {}), topPriority: "underpass", bottomPriority: "underpass" },
                              }))
                            }
                            className={`rounded border px-2.5 py-0.5 text-[11px] font-medium ${
                              isTop
                                ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200"
                                : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                            }`}
                          >
                            Top Kitchen (W−33 · Y−0)
                          </button>
                          <button
                            type="button"
                            title={
                              (customCab.methodId ?? settings.activeMethodId) === IZZAT_METHOD_ID
                                ? "Izzat Kitchen Sink: Sides full height (H), Bottom W − 33mm, Top = 3× (W − 33) × 80mm."
                                : "Kitchen Sink: Bottom full width (W), Sides H − 16.5mm, Top = 3× (W − 33) × 80mm."
                            }
                            onClick={() =>
                              updateCustom((prev) => {
                                const isIzzatBase = (prev.methodId ?? settings.activeMethodId) === IZZAT_METHOD_ID;
                                return {
                                  ...prev,
                                  boxType: "sink",
                                  topRailDepth: prev.topRailDepth ?? DEFAULT_SINK_RAIL_DEPTH_MM,
                                  structureOverride: {
                                    ...(prev.structureOverride ?? {}),
                                    topPriority: "underpass",
                                    bottomPriority: isIzzatBase ? "underpass" : "overpass",
                                  },
                                };
                              })
                            }
                            className={`rounded border px-2.5 py-0.5 text-[11px] font-medium ${
                              isSink
                                ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                            }`}
                          >
                            Kitchen Sink (3×80 Top)
                          </button>
                          {izzatLocked && (
                            <span className="text-[10.5px] text-sky-700 dark:text-sky-300">
                              Izzat uses W−33 (H−33 for polygon corners)
                            </span>
                          )}
                          {isNarrowEmptyCabinet(customCab) && (
                            <span className="rounded border border-amber-500/40 bg-amber-50 dark:bg-amber-400/10 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 dark:text-amber-200">
                              &lt; 200mm W or D: empty cabinet, no back
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-ink-400">Top:</span>
                            {isSink ? (
                              <>
                                <span className="font-mono text-amber-700 dark:text-amber-300">3×</span>
                                <Num
                                  className="!w-[56px] !py-0.5 !text-[11px]"
                                  min={40}
                                  value={resolvedTopRailDepth(customCab)}
                                  onChange={(v) => updateCustom((prev) => ({ ...prev, topRailDepth: Math.max(40, Math.round(v)) }))}
                                />
                                <span className="text-ink-400">mm</span>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateCustom((prev) => ({ ...prev, topPanelMode: "full" }))}
                                  className={`rounded border px-2 py-0.5 ${customCab.topPanelMode !== "rails" ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200" : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"}`}
                                >
                                  Full
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateCustom((prev) => ({ ...prev, topPanelMode: "rails", topRailDepth: prev.topRailDepth ?? DEFAULT_STRETCHER_RAIL_DEPTH_MM }))}
                                  className={`rounded border px-2 py-0.5 ${customCab.topPanelMode === "rails" ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200" : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"}`}
                                >
                                  2 Rails
                                </button>
                                {customCab.topPanelMode === "rails" && (
                                  <Num
                                    className="!w-[56px] !py-0.5 !text-[11px]"
                                    min={40}
                                    value={resolvedTopRailDepth(customCab)}
                                    onChange={(v) => updateCustom((prev) => ({ ...prev, topRailDepth: Math.max(40, Math.round(v)) }))}
                                  />
                                )}
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-ink-400">Bottom:</span>
                            <button
                              type="button"
                              onClick={() => updateCustom((prev) => ({ ...prev, bottomPanelMode: "full" }))}
                              className={`rounded border px-2 py-0.5 ${customCab.bottomPanelMode !== "rails" ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200" : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"}`}
                            >
                              Full
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCustom((prev) => ({ ...prev, bottomPanelMode: "rails", bottomRailDepth: prev.bottomRailDepth ?? DEFAULT_STRETCHER_RAIL_DEPTH_MM }))}
                              className={`rounded border px-2 py-0.5 ${customCab.bottomPanelMode === "rails" ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200" : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"}`}
                            >
                              2 Rails
                            </button>
                            {customCab.bottomPanelMode === "rails" && (
                              <Num
                                className="!w-[56px] !py-0.5 !text-[11px]"
                                min={40}
                                value={resolvedBottomRailDepth(customCab)}
                                onChange={(v) => updateCustom((prev) => ({ ...prev, bottomRailDepth: Math.max(40, Math.round(v)) }))}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {customCab.hasBack !== false && !isNarrowEmptyCabinet(customCab) && (
                    <div className="flex items-center gap-2 text-[11.5px]">
                      <span className="text-ink-400">Back sheet:</span>
                      {(["veneer", "plywood"] as const).map((bm) => (
                        <button
                          key={bm}
                          type="button"
                          onClick={() => updateCustom((prev) => ({ ...prev, backMaterial: bm }))}
                          className={`rounded border px-2.5 py-0.5 text-[11px] font-medium ${
                            (customCab.backMaterial ?? "veneer") === bm
                              ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200"
                              : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                          }`}
                        >
                          {bm === "veneer" ? `Veneer (${settings.backThk}mm)` : `Full Plywood (${settings.bodyThk}mm)`}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
                </div>

                {/* TAB 2: INSIDES & DRAWERS */}
                <div className={builderTab === "insides" ? "space-y-4" : "hidden"}>
                {/* 3. Rows, Columns & Interior Builder */}
                <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                      3. Rows, Columns & Interior Zones
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleBalanceRows}
                        className="rounded border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 px-2 py-0.5 text-[11px] text-ink-200 hover:border-sky-400"
                      >
                        Balance Rows
                      </button>
                      <button
                        type="button"
                        onClick={handleAddRow}
                        disabled={addRowRemaining < 1}
                        title={
                          addRowRemaining < 1
                            ? "No remaining cabinet height left. Lower a row height first to add another row."
                            : `Add a new row using the remaining ${addRowRemaining}mm height`
                        }
                        className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/12 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-200 hover:bg-sky-500/20 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Rows3 size={12} /> + Add Row
                      </button>
                    </div>
                  </div>
                  {addRowRemaining > 0 && (
                    <div className="text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-300">
                      {addRowRemaining}mm remaining — click + Add Row to fill it
                    </div>
                  )}

                  {/* Row selector */}
                  <div className="flex flex-wrap gap-1.5">
                    {customCab.rows.map((r, ri) => {
                      const active = activeRow?.id === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSelectedRowId(r.id);
                            setSelectedColId(r.columns[0]?.id ?? "");
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] font-mono tabular-nums transition-colors ${
                            active
                              ? "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold"
                              : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-ink-300"
                          }`}
                        >
                          <span>R{ri + 1}</span>
                          <span>{Math.round(r.h)}mm</span>
                          {r.columns.length > 1 && <span className="text-ink-400">({r.columns.length}c)</span>}
                        </button>
                      );
                    })}
                  </div>

                  {activeRow && (
                    <div className="rounded-md border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#0a1322] p-3 space-y-3">
                      {/* Active Row Controls + Column Strip */}
                      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 dark:border-white/[0.06] pb-2.5">
                        <div className="flex items-end gap-2">
                          <Field label="Row Height (mm)">
                            <Num
                              className="!w-[86px]"
                              min={40}
                              value={activeRow.h}
                              onChange={(v) =>
                                updateCustom((prev) => ({
                                  ...prev,
                                  rows: prev.rows.map((r) => (r.id === activeRow.id ? { ...r, h: Math.max(40, Math.round(v)) } : r)),
                                }))
                              }
                            />
                          </Field>
                          {customCab.rows.length > 1 && (
                            <Btn
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                const bh = boxHeight(customCab, settings);
                                const others = customCab.rows.filter((r) => r.id !== activeRow.id).reduce((s, r) => s + r.h, 0);
                                const rem = Math.max(40, Math.round(bh - others));
                                updateCustom((prev) => ({
                                  ...prev,
                                  rows: prev.rows.map((r) => (r.id === activeRow.id ? { ...r, h: rem } : r)),
                                }));
                              }}
                              title="Fill remaining carcass height"
                            >
                              Fit Remaining
                            </Btn>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSplitColumn(activeRow.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-ink-900 px-2 py-1 text-[11px] font-medium text-ink-200 hover:border-sky-400"
                          >
                            <Columns3 size={12} /> + Split Col
                          </button>
                          {customCab.rows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(activeRow.id)}
                              className="inline-flex items-center gap-1 rounded border border-red-300/60 dark:border-red-500/30 px-2 py-1 text-[11px] text-red-700 dark:text-red-300 hover:bg-red-500/10"
                              title="Remove this row"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Column Selector */}
                      {activeRow.columns.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeRow.columns.map((c, ci) => {
                            const active = activeCol?.id === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedColId(c.id)}
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-mono ${
                                  active
                                    ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold"
                                    : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-900 text-ink-300"
                                }`}
                              >
                                <span>Col {ci + 1}</span>
                                <span>{c.width > 0 ? `${Math.round(c.width)}mm` : "auto"}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Active Column Editor */}
                      {activeCol && (
                        <div className="space-y-2.5">
                          <div className="grid gap-2.5 sm:grid-cols-[120px_1fr_auto]">
                            <Field label="Col Width (0 = auto)">
                              <Num
                                min={0}
                                value={activeCol.width}
                                onChange={(v) => updateActiveCol({ width: Math.max(0, Math.round(v)) })}
                              />
                            </Field>
                            <Field label="Interior & Front Type">
                              <select
                                className="inp"
                                value={colKind}
                                onChange={(e) => applyColumnKind(e.target.value as ColumnContentKind)}
                              >
                                <option value="open">Open Compartment + Shelves</option>
                                <option value="door-left">Single MDF Door (Left Hinge)</option>
                                <option value="door-right">Single MDF Door (Right Hinge)</option>
                                <option value="door-double">Double MDF Doors</option>
                                <option value="door-sliding">Sliding Doors (2 leaves)</option>
                                <option value="door-glass">Glass Display Doors</option>
                                <option value="drawers">Drawer Bank</option>
                                <option value="hidden-drawers">Door + Inner Hidden Drawers</option>
                                <option value="rail">Wardrobe Hanging Rail + Shelves</option>
                                <option value="fixed">Fixed Decorative Panel</option>
                              </select>
                            </Field>
                            {activeRow.columns.length > 1 && (
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveColumn(activeRow.id, activeCol.id)}
                                  className="inline-flex items-center gap-1 rounded border border-red-300/60 dark:border-red-500/30 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-300 hover:bg-red-500/10"
                                  title="Delete column"
                                >
                                  <Trash2 size={12} /> Del Col
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Shelves / Rail controls */}
                          {(colKind === "open" ||
                            colKind === "door-left" ||
                            colKind === "door-right" ||
                            colKind === "door-double" ||
                            colKind === "door-sliding" ||
                            colKind === "door-glass" ||
                            colKind === "hidden-drawers") && (
                            <div className="flex flex-wrap items-center gap-3">
                              <Field label="Shelves in zone">
                                <Num
                                  className="!w-[82px]"
                                  min={0}
                                  max={12}
                                  value={activeCol.shelves}
                                  onChange={(v) => {
                                    const cnt = Math.max(0, Math.round(v));
                                    updateActiveCol({
                                      shelves: cnt,
                                      ...(activeCol.splitter ? { splitterShelves: cnt } : {}),
                                    });
                                  }}
                                />
                              </Field>
                            </div>
                          )}

                          {colKind === "rail" && (
                            <div className="flex flex-wrap items-center gap-3">
                              <Field label="Rail style">
                                <select
                                  className="inp"
                                  value={activeCol.rail ?? "suits"}
                                  onChange={(e) => updateActiveCol({ rail: e.target.value as ColumnSpec["rail"] })}
                                >
                                  <option value="suits">Suits (Top rail)</option>
                                  <option value="dresses">Long Dresses</option>
                                  <option value="double">Double Hanging Rails</option>
                                </select>
                              </Field>
                              <label className="flex items-center gap-1.5 pt-4 text-[11.5px] cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="chk !h-3.5 !w-3.5"
                                  checked={!!activeCol.railShelf}
                                  onChange={(e) => updateActiveCol({ railShelf: e.target.checked })}
                                />
                                <span>Shelf above rail</span>
                              </label>
                            </div>
                          )}

                          {/* Drawers Editor */}
                          {(colKind === "drawers" || colKind === "hidden-drawers") && (
                            <div className="space-y-2 rounded-md border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08101b] p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-ink-200">
                                  Drawers ({activeCol.drawers.length}) · Σ{" "}
                                  {Math.round(activeCol.drawers.reduce((s, d) => s + d.frontHeight, 0))}mm /{" "}
                                  {Math.round(activeRow.h)}mm
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const count = Math.max(1, activeCol.drawers.length);
                                      const hs = customCab.isKitchen
                                        ? proportionedKitchenDrawerHeights(activeRow.h, count)
                                        : evenDrawerHeights(activeRow.h, count);
                                      updateActiveCol({
                                        drawers: activeCol.drawers.map((d, i) => ({
                                          ...d,
                                          frontHeight: hs[i] ?? d.frontHeight,
                                        })),
                                      });
                                    }}
                                    className="rounded border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 px-2 py-0.5 text-[10.5px] text-ink-300"
                                  >
                                    Auto-fit heights
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const slideRaw = slideDepthForCabinet(carcassDepth(customCab, settings), customCab.isKitchen);
                                      const slideCm = AVAILABLE_DRAWER_DEPTHS.includes(slideRaw) ? slideRaw : 45;
                                      const defaultProfId = customJoint.method.defaultDrawerProfileId || settings.defaultDrawerProfileId;
                                      updateActiveCol({
                                        drawers: [
                                          ...activeCol.drawers,
                                          mkDrawer(180, {
                                            slideDepthCm: slideCm,
                                            frontMdf: false,
                                            hidden: colKind === "hidden-drawers",
                                            ...(defaultProfId ? assignDrawerProfile(defaultProfId, settings) : {}),
                                          }),
                                        ],
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-sky-800 dark:text-sky-200"
                                  >
                                    <Plus size={11} /> Add drawer
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                {activeCol.drawers.map((dr, di) => (
                                  <div key={dr.id} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-mono text-ink-500 w-4">#{di + 1}</span>
                                    <Num
                                      className="!w-[64px] !py-1 !px-1.5"
                                      min={60}
                                      value={dr.frontHeight}
                                      onChange={(v) =>
                                        updateActiveCol({
                                          drawers: activeCol.drawers.map((x) =>
                                            x.id === dr.id ? { ...x, frontHeight: Math.max(60, Math.round(v)) } : x,
                                          ),
                                        })
                                      }
                                    />
                                    <span className="text-[10px] text-ink-500">mm</span>
                                    <select
                                      className="inp !w-auto !py-1 !px-1.5 text-[11px]"
                                      value={dr.slideDepthCm}
                                      onChange={(e) =>
                                        updateActiveCol({
                                          drawers: activeCol.drawers.map((x) =>
                                            x.id === dr.id ? { ...x, slideDepthCm: Number(e.target.value) } : x,
                                          ),
                                        })
                                      }
                                    >
                                      {AVAILABLE_DRAWER_DEPTHS.map((cm) => (
                                        <option key={cm} value={cm}>
                                          {cm * 10}mm
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      className="inp !w-auto max-w-[140px] !py-1 !px-1.5 text-[11px]"
                                      value={dr.profileId ?? ""}
                                      onChange={(e) => {
                                        const profId = e.target.value;
                                        const patch = profId
                                          ? assignDrawerProfile(profId, settings)
                                          : { profileId: undefined, profileSnapshot: undefined, pinnedProfileSig: undefined };
                                        updateActiveCol({
                                          drawers: activeCol.drawers.map((x) => (x.id === dr.id ? { ...x, ...patch } : x)),
                                        });
                                      }}
                                    >
                                      <option value="">Method default slide</option>
                                      {drawerProfiles.map((pr) => (
                                        <option key={pr.id} value={pr.id}>
                                          {pr.brand} · {pr.model}
                                        </option>
                                      ))}
                                    </select>
                                    <label className="flex items-center gap-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        className="chk !h-3 !w-3"
                                        checked={!!dr.frontMdf}
                                        onChange={(e) =>
                                          updateActiveCol({
                                            drawers: activeCol.drawers.map((x) =>
                                              x.id === dr.id ? { ...x, frontMdf: e.target.checked } : x,
                                            ),
                                          })
                                        }
                                      />
                                      <span className="text-[10.5px]">MDF</span>
                                    </label>
                                    <label className="flex items-center gap-1 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        className="chk !h-3 !w-3"
                                        checked={dr.hidden}
                                        onChange={(e) =>
                                          updateActiveCol({
                                            drawers: activeCol.drawers.map((x) =>
                                              x.id === dr.id ? { ...x, hidden: e.target.checked } : x,
                                            ),
                                          })
                                        }
                                      />
                                      <span className="text-[10.5px]">Hidden</span>
                                    </label>
                                    {customCab.isKitchen && (() => {
                                      const isLast = isLastDrawerSelected(activeCol.drawers, di);
                                      const yVal = Math.round(effectiveDrawerHoleY(dr, activeCol.drawers, true, di, settings, customCab));
                                      return (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateActiveCol({
                                              drawers: toggleDrawerLastRule(activeCol.drawers, dr.id),
                                            })
                                          }
                                          className={`px-1.5 py-0.5 rounded-[3px] border text-[10px] font-mono tabular-nums ${
                                            isLast
                                              ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                              : "border-slate-300 dark:border-white/15 bg-white dark:bg-ink-900 text-ink-400"
                                          }`}
                                          title="Toggle Last Drawer kitchen hole-offset rule"
                                        >
                                          {isLast ? "Last" : "Std"} · Y{yVal}
                                        </button>
                                      );
                                    })()}
                                    {activeCol.drawers.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateActiveCol({
                                            drawers: activeCol.drawers.filter((x) => x.id !== dr.id),
                                          })
                                        }
                                        className="ml-auto rounded p-0.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                                        title="Delete drawer"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Hidden Drawer Box (محمد قرناوي only) — hidden for Izzat */}
                          {(customCab.methodId ?? settings.activeMethodId) !== IZZAT_METHOD_ID && (() => {
                            const hbMode = activeCol.hiddenDrawerBox ?? "off";
                            const hbActive = hbMode !== "off";
                            const hbCount =
                              hbMode === "5" ? 5 :
                              hbMode === "4" ? 4 :
                              hbMode === "3" ? 3 :
                              hbMode === "2" ? 2 :
                              Math.max(1, Math.min(12, Math.round(activeCol.hiddenDrawerBoxCount ?? 2)));
                            const hbDesiredH =
                              hbMode === "5" ? 1250 :
                              hbMode === "4" ? 1000 :
                              hbMode === "3" ? 750 :
                              hbMode === "2" ? 500 :
                              Math.max(120, Math.round(activeCol.hiddenDrawerBoxHeight ?? hbCount * 250));
                            const hbHeight = Math.max(120, Math.min(activeRow.h, hbDesiredH));
                            const hbDepth = hbMode === "custom" ? Math.max(120, Math.min(customCab.depth, Math.round(activeCol.hiddenDrawerBoxDepth ?? 470))) : 470;
                            const hbIsKitchen = activeCol.hiddenDrawerBoxKitchen ?? false;
                            const hBoxResolved = resolveHiddenDrawerBox(activeCol, customCab, settings, activeRow.h);
                            return (
                              <div className="rounded-md border border-sky-500/25 bg-sky-500/5 p-2.5 space-y-2 text-[11px]">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-sky-900 dark:text-sky-200">
                                    Hidden Drawer Box (Open Top/Bottom)
                                  </span>
                                  <select
                                    className="inp !w-auto !py-0.5 !px-2 text-[11px]"
                                    value={hbMode}
                                    onChange={(e) => {
                                      const next = e.target.value as NonNullable<ColumnSpec["hiddenDrawerBox"]>;
                                      if (next === "off") updateActiveCol({ hiddenDrawerBox: "off" });
                                      else if (next === "custom") {
                                        updateActiveCol({
                                          hiddenDrawerBox: "custom",
                                          hiddenDrawerBoxCount: hbCount,
                                          hiddenDrawerBoxHeight: hbHeight,
                                          hiddenDrawerBoxDepth: hbDepth,
                                        });
                                      } else {
                                        const c = Number(next);
                                        updateActiveCol({
                                          hiddenDrawerBox: next,
                                          hiddenDrawerBoxCount: c,
                                          hiddenDrawerBoxHeight: c * 250,
                                          hiddenDrawerBoxDepth: 470,
                                        });
                                      }
                                    }}
                                  >
                                    <option value="off">Off</option>
                                    <option value="2">2× (500×470)</option>
                                    <option value="3">3× (750×470)</option>
                                    <option value="4">4× (1000×470)</option>
                                    <option value="5">5× (1250×470)</option>
                                    <option value="custom">Custom</option>
                                  </select>
                                </div>
                                {hbActive && (
                                  <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <label className="flex items-center gap-1 text-ink-300">
                                        Count
                                        <Num
                                          className="!w-14 !py-0.5 !px-1.5"
                                          min={1}
                                          max={12}
                                          value={hbCount}
                                          onChange={(v) => {
                                            const nc = Math.max(1, Math.min(12, Math.round(v || 1)));
                                            updateActiveCol({
                                              hiddenDrawerBox: "custom",
                                              hiddenDrawerBoxCount: nc,
                                              hiddenDrawerBoxHeight: Math.max(120, Math.min(activeRow.h, nc * 250)),
                                              hiddenDrawerBoxDepth: hbDepth,
                                            });
                                          }}
                                        />
                                      </label>
                                      <label className="flex items-center gap-1 text-ink-300">
                                        H
                                        <Num
                                          className="!w-16 !py-0.5 !px-1.5"
                                          min={120}
                                          value={hbHeight}
                                          onChange={(v) =>
                                            updateActiveCol({
                                              hiddenDrawerBox: "custom",
                                              hiddenDrawerBoxCount: hbCount,
                                              hiddenDrawerBoxHeight: Math.max(120, Math.min(activeRow.h, Math.round(v || hbHeight))),
                                              hiddenDrawerBoxDepth: hbDepth,
                                            })
                                          }
                                        />
                                      </label>
                                      <label className="flex items-center gap-1 text-ink-300">
                                        D
                                        <Num
                                          className="!w-16 !py-0.5 !px-1.5"
                                          min={120}
                                          value={hbDepth}
                                          onChange={(v) =>
                                            updateActiveCol({
                                              hiddenDrawerBox: "custom",
                                              hiddenDrawerBoxCount: hbCount,
                                              hiddenDrawerBoxHeight: hbHeight,
                                              hiddenDrawerBoxDepth: Math.max(120, Math.min(customCab.depth, Math.round(v || hbDepth))),
                                            })
                                          }
                                        />
                                      </label>
                                      <span className="font-mono text-[10.5px] text-sky-700 dark:text-sky-300">
                                        {hBoxResolved.boxW}×{hBoxResolved.boxH}×{hBoxResolved.boxD}mm
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-sky-500/15">
                                      <span className="text-ink-400">Rule:</span>
                                      {(["standard", "kitchen"] as const).map((rule) => (
                                        <button
                                          key={rule}
                                          type="button"
                                          onClick={() => updateActiveCol({ hiddenDrawerBoxKitchen: rule === "kitchen" })}
                                          className={`rounded border px-2 py-0.5 text-[10.5px] font-medium ${
                                            (rule === "kitchen") === hbIsKitchen
                                              ? "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100"
                                              : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300"
                                          }`}
                                        >
                                          {rule === "kitchen" ? "Kitchen" : "Standard"}
                                        </button>
                                      ))}
                                      <select
                                        className="inp !w-auto !py-0.5 !px-1.5 text-[10.5px]"
                                        value={activeCol.hiddenDrawerBoxSlideDepthCm ?? 0}
                                        onChange={(e) => {
                                          const n = Number(e.target.value);
                                          updateActiveCol({ hiddenDrawerBoxSlideDepthCm: n > 0 ? n : undefined });
                                        }}
                                      >
                                        <option value={0}>Slide Auto ({hBoxResolved.slideDepthCm}cm)</option>
                                        {[30, 35, 40, 45, 50].map((cm) => (
                                          <option key={cm} value={cm}>Slide {cm}cm</option>
                                        ))}
                                      </select>
                                      {hbIsKitchen && (
                                        <>
                                          <input
                                            type="number"
                                            placeholder={`Start Y (${settings.kitchenHoleYStart ?? 50})`}
                                            className="inp !w-24 !py-0.5 !px-1.5 text-[10.5px] font-mono"
                                            value={activeCol.hiddenDrawerBoxYOffset ?? ""}
                                            onChange={(e) =>
                                              updateActiveCol({
                                                hiddenDrawerBoxYOffset: e.target.value === "" ? undefined : Number(e.target.value),
                                              })
                                            }
                                          />
                                          <input
                                            type="number"
                                            placeholder={`Last off (${settings.kitchenHoleLastOffset ?? 45})`}
                                            className="inp !w-24 !py-0.5 !px-1.5 text-[10.5px] font-mono"
                                            value={activeCol.hiddenDrawerBoxLastOffset ?? ""}
                                            onChange={(e) =>
                                              updateActiveCol({
                                                hiddenDrawerBoxLastOffset: e.target.value === "" ? undefined : Number(e.target.value),
                                              })
                                            }
                                          />
                                        </>
                                      )}
                                    </div>
                                    {hbIsKitchen && hBoxResolved.effectiveDrawers.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {hBoxResolved.effectiveDrawers.map((hd, hdi) => {
                                          const isLast = isLastDrawerSelected(hBoxResolved.effectiveDrawers, hdi);
                                          const yVal = Math.round(
                                            effectiveDrawerHoleY(
                                              hd,
                                              hBoxResolved.effectiveDrawers,
                                              true,
                                              hdi,
                                              hBoxResolved.effectiveSettings,
                                              customCab,
                                              hBoxResolved.holeOverrides,
                                            ),
                                          );
                                          return (
                                            <button
                                              key={hd.id}
                                              type="button"
                                              onClick={() => {
                                                if (activeCol.drawers.length > 0) {
                                                  updateActiveCol({ drawers: toggleDrawerLastRule(activeCol.drawers, hd.id) });
                                                } else {
                                                  const nextFlags = hBoxResolved.effectiveDrawers.map((_, idx) =>
                                                    idx === hdi ? !isLast : isLastDrawerSelected(hBoxResolved.effectiveDrawers, idx),
                                                  );
                                                  updateActiveCol({ hiddenDrawerBoxLastFlags: nextFlags });
                                                }
                                              }}
                                              className={`px-2 py-0.5 rounded-[3px] border text-[10px] font-mono tabular-nums ${
                                                isLast
                                                  ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                                                  : "border-slate-300 dark:border-white/15 bg-white dark:bg-ink-900 text-ink-400"
                                              }`}
                                            >
                                              D{hdi + 1}: {isLast ? "Last" : "Std"} · Y{yVal}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Sub-sections (col.sub) editor */}
                          <div className="rounded-md border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#08101b] p-2.5 space-y-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-ink-200">
                                Sub-sections ({(activeCol.sub ?? []).length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveCol({
                                    sub: [...(activeCol.sub ?? []), mkColumn({ shelves: 1 })],
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-sky-800 dark:text-sky-200"
                              >
                                <Plus size={11} /> Add Sub-section
                              </button>
                            </div>
                            {(activeCol.sub ?? []).length > 0 && (
                              <div className="space-y-1.5">
                                {(activeCol.sub ?? []).map((sub, si) => {
                                  const subType = sub.drawers.length > 0 ? "drawers" : sub.fixed ? "fixed" : "shelves";
                                  return (
                                    <div key={sub.id} className="flex flex-wrap items-center gap-2 rounded border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-ink-900/60 px-2 py-1">
                                      <span className="font-mono text-ink-400">S{si + 1}</span>
                                      <select
                                        className="inp !w-auto !py-0.5 !px-1.5 text-[10.5px]"
                                        value={subType}
                                        onChange={(e) => {
                                          const nt = e.target.value;
                                          const nextSubs = (activeCol.sub ?? []).map((s, idx) => {
                                            if (idx !== si) return s;
                                            if (nt === "drawers") {
                                              const slideCm = slideDepthForCabinet(carcassDepth(customCab, settings), customCab.isKitchen);
                                              return { ...s, fixed: false, shelves: 0, drawers: [mkDrawer(180, { slideDepthCm: slideCm })] };
                                            }
                                            if (nt === "fixed") return { ...s, fixed: true, shelves: 0, drawers: [] };
                                            return { ...s, fixed: false, shelves: Math.max(1, s.shelves || 1), drawers: [] };
                                          });
                                          updateActiveCol({ sub: nextSubs });
                                        }}
                                      >
                                        <option value="shelves">Shelves</option>
                                        <option value="drawers">Drawers</option>
                                        <option value="fixed">Fixed panel</option>
                                      </select>
                                      {subType === "shelves" && (
                                        <label className="flex items-center gap-1 text-ink-400">
                                          Qty
                                          <Num
                                            className="!w-12 !py-0.5 !px-1 text-[10.5px]"
                                            min={0}
                                            max={8}
                                            value={sub.shelves}
                                            onChange={(v) =>
                                              updateActiveCol({
                                                sub: (activeCol.sub ?? []).map((s, idx) =>
                                                  idx === si ? { ...s, shelves: Math.max(0, Math.round(v)) } : s,
                                                ),
                                              })
                                            }
                                          />
                                        </label>
                                      )}
                                      {subType === "drawers" && (
                                        <span className="font-mono text-[10px] text-ink-400">
                                          {sub.drawers.length} drw
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateActiveCol({
                                            sub: (activeCol.sub ?? []).filter((_, idx) => idx !== si),
                                          })
                                        }
                                        className="ml-auto rounded p-0.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                                        title="Remove sub-section"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
                </div>

                {/* TAB 3: STYLE & COVERS */}
                <div className={builderTab === "style" ? "space-y-4" : "hidden"}>
                  <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                        Door &amp; Front Finish Color
                      </span>
                      <div className="inline-flex rounded border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 p-0.5 text-[10.5px]">
                        {(["fronts", "all"] as const).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() =>
                              updateCustom((prev) =>
                                prev.roomFinishColor
                                  ? applyCabinetFinishColor(prev, prev.roomFinishColor, sc)
                                  : { ...prev, roomFinishScope: sc },
                              )
                            }
                            className={`rounded px-2 py-0.5 font-medium ${
                              (customCab.roomFinishScope ?? "fronts") === sc
                                ? "bg-sky-500/20 text-sky-900 dark:text-sky-100"
                                : "text-ink-400"
                            }`}
                          >
                            {sc === "fronts" ? "Fronts only" : "Entire cabinet"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(["matte", "wood", "satin"] as const).map((cat) => (
                      <div key={cat} className="space-y-1.5">
                        <div className="text-[10.5px] uppercase tracking-wider text-ink-400">{cat}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {CABINET_FINISH_PRESETS.filter((p) => p.category === cat).map((presetItem) => {
                            const active =
                              customCab.roomFinishColor?.toLowerCase() === presetItem.color.toLowerCase();
                            return (
                              <button
                                key={presetItem.id}
                                type="button"
                                onClick={() =>
                                  updateCustom((prev) =>
                                    applyCabinetFinishColor(prev, presetItem.color, prev.roomFinishScope ?? "fronts"),
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                                  active
                                    ? "border-amber-500 bg-amber-500/15 text-ink-100 font-semibold"
                                    : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300 hover:border-sky-400"
                                }`}
                              >
                                <span
                                  className="h-3.5 w-3.5 rounded-sm border border-black/15 shrink-0"
                                  style={{ backgroundColor: presetItem.color }}
                                />
                                <span>{presetItem.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </section>

                  <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                      Handles &amp; Hardware Style
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Handle style">
                        <div className="flex flex-wrap gap-1.5">
                          {(["bar", "knob", "rail", "none"] as CabinetHandleStyle[]).map((hs) => (
                            <button
                              key={hs}
                              type="button"
                              onClick={() => updateCustom((prev) => ({ ...prev, handleStyle: hs }))}
                              className={`rounded border px-2.5 py-1 text-[11px] capitalize ${
                                (customCab.handleStyle ?? "bar") === hs
                                  ? "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold"
                                  : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300"
                              }`}
                            >
                              {hs}
                            </button>
                          ))}
                        </div>
                      </Field>
                      <Field label="Handle finish">
                        <div className="flex flex-wrap gap-1.5">
                          {(["steel", "black", "brass", "champagne"] as CabinetHandleFinish[]).map((hf) => (
                            <button
                              key={hf}
                              type="button"
                              onClick={() => updateCustom((prev) => ({ ...prev, handleFinish: hf }))}
                              className={`rounded border px-2.5 py-1 text-[11px] capitalize ${
                                (customCab.handleFinish ?? "steel") === hf
                                  ? "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold"
                                  : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-ink-900 text-ink-300"
                              }`}
                            >
                              {hf}
                            </button>
                          ))}
                        </div>
                      </Field>
                    </div>
                  </section>

                  <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-3">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                      Cover Panels (Exterior L / R / T / B)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["L", "R", "T", "B"] as const).map((side) => {
                        const exists = (customCab.covers ?? []).some((cv) => cv.side === side);
                        const label = side === "L" ? "Left" : side === "R" ? "Right" : side === "T" ? "Top" : "Bottom";
                        return (
                          <button
                            key={side}
                            type="button"
                            disabled={exists}
                            onClick={() =>
                              updateCustom((prev) => {
                                const cur = prev.covers ?? [];
                                return {
                                  ...prev,
                                  covers: [
                                    ...cur,
                                    {
                                      id: uid(),
                                      side,
                                      w: side === "T" || side === "B" ? coverSpanWidth(prev, settings, cur) : prev.depth,
                                      h: side === "T" || side === "B" ? prev.depth : prev.height,
                                      thk: 0,
                                      mat: "mdf",
                                    },
                                  ],
                                };
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                              exists
                                ? "border-slate-200 dark:border-white/[0.06] opacity-40 cursor-not-allowed text-ink-400"
                                : "border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-200 hover:bg-sky-500/20"
                            }`}
                          >
                            <Plus size={11} /> {label}
                          </button>
                        );
                      })}
                    </div>
                    {(customCab.covers ?? []).length > 0 && (
                      <div className="space-y-2">
                        {(customCab.covers ?? []).map((cv) => {
                          const dims = coverPanelDims(customCab, settings, cv);
                          return (
                            <div key={cv.id} className="flex flex-wrap items-center gap-2 rounded border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900/60 px-2.5 py-1.5 text-[11px]">
                              <span className="font-semibold text-sky-700 dark:text-sky-300 w-11">
                                {cv.side === "L" ? "Left" : cv.side === "R" ? "Right" : cv.side === "T" ? "Top" : "Bottom"}
                              </span>
                              <select
                                className="inp !w-auto !py-0.5 !px-1.5 text-[10.5px]"
                                value={cv.mat ?? "mdf"}
                                onChange={(e) =>
                                  updateCustom((prev) => ({
                                    ...prev,
                                    covers: (prev.covers ?? []).map((x) =>
                                      x.id === cv.id ? { ...x, mat: e.target.value as CoverPanel["mat"] } : x,
                                    ),
                                  }))
                                }
                              >
                                <option value="mdf">MDF</option>
                                <option value="plywood">Plywood</option>
                              </select>
                              {cv.mat === "mdf" ? (
                                <select
                                  className="inp !w-auto !py-0.5 !px-1.5 text-[10.5px]"
                                  value={cv.finish ?? settings.mdfFinish ?? "white"}
                                  onChange={(e) =>
                                    updateCustom((prev) => ({
                                      ...prev,
                                      covers: (prev.covers ?? []).map((x) =>
                                        x.id === cv.id ? { ...x, finish: e.target.value as CoverPanel["finish"] } : x,
                                      ),
                                    }))
                                  }
                                >
                                  <option value="white">White</option>
                                  <option value="oak">Oak</option>
                                </select>
                              ) : (
                                <select
                                  className="inp !w-[130px] !py-0.5 !px-1.5 text-[10.5px]"
                                  value={cv.matId ?? ""}
                                  onChange={(e) =>
                                    updateCustom((prev) => ({
                                      ...prev,
                                      covers: (prev.covers ?? []).map((x) =>
                                        x.id === cv.id ? { ...x, matId: e.target.value || null } : x,
                                      ),
                                    }))
                                  }
                                >
                                  <option value="">Default — {plyMaterialById(settings, null).name}</option>
                                  {plyMaterialsOf(settings).map((m) => (
                                    <option key={m.id} value={m.id}>{m.name}</option>
                                  ))}
                                </select>
                              )}
                              <label className="flex items-center gap-1 text-ink-400">
                                Thk
                                <Num
                                  className="!w-12 !py-0.5 !px-1 text-[10.5px]"
                                  min={0}
                                  value={cv.thk ?? 0}
                                  onChange={(v) =>
                                    updateCustom((prev) => ({
                                      ...prev,
                                      covers: (prev.covers ?? []).map((x) =>
                                        x.id === cv.id ? { ...x, thk: Math.max(0, Math.round(v)) } : x,
                                      ),
                                    }))
                                  }
                                />
                              </label>
                              <span className="font-mono text-[10px] text-ink-400">
                                {Math.round(dims.w)}×{Math.round(dims.h)}mm
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCustom((prev) => ({
                                    ...prev,
                                    covers: (prev.covers ?? []).filter((x) => x.id !== cv.id),
                                  }))
                                }
                                className="ml-auto rounded p-0.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* TAB 4: BATCH & SAVE */}
                <div className={builderTab === "batch" ? "space-y-4" : "hidden"}>
                  <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                          Active Group &amp; Draft
                        </div>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          Target group:{" "}
                          <span className="font-semibold text-ink-100">
                            {activeGroup ? activeGroup.name : "No Group (ungrouped)"}
                          </span>
                        </p>
                      </div>
                      <Btn size="sm" variant="default" onClick={handleDuplicateDraft}>
                        <Copy size={12} /> Duplicate Draft
                      </Btn>
                    </div>
                  </section>

                  <section className="rounded-lg border border-amber-300/60 dark:border-amber-400/30 bg-amber-50/70 dark:bg-amber-500/[0.07] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-semibold text-ink-100">Batch Create Multiple Widths</span>
                      <span className="font-mono tabular-nums text-[11px] text-ink-400">
                        {parsedBatch.widths.length} cabinet{parsedBatch.widths.length === 1 ? "" : "s"} · ~{parsedBatch.widths.length * customPartSummary.total} parts
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {QUICK_BATCH_WIDTHS.map((w) => {
                        const active = parsedBatch.widths.includes(w);
                        return (
                          <button
                            key={w}
                            type="button"
                            onClick={() => toggleQuickWidth(w)}
                            className={`rounded border px-2 py-0.5 font-mono tabular-nums text-[11px] transition-colors ${
                              active
                                ? "border-amber-500 bg-amber-500/20 text-amber-900 dark:text-amber-200 font-semibold"
                                : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0b1320] text-ink-300 hover:text-ink-100"
                            }`}
                          >
                            {w}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className="inp flex-1 min-w-[180px] font-mono tabular-nums"
                        value={batchRaw}
                        onChange={(e) => setBatchRaw(e.target.value)}
                        placeholder="e.g. 400, 600, 800"
                        aria-label="Batch cabinet widths in millimeters"
                      />
                      <Btn size="sm" variant="ok" disabled={parsedBatch.widths.length === 0} onClick={handleCreateBatch}>
                        <Plus size={12} /> Create {parsedBatch.widths.length} Cabinet{parsedBatch.widths.length === 1 ? "" : "s"}
                        {activeGroup ? ` → ${activeGroup.name}` : ""}
                      </Btn>
                    </div>
                    {parsedBatch.invalidTokens.length > 0 && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        Skipped invalid widths (40–3600mm): {parsedBatch.invalidTokens.join(", ")}
                      </p>
                    )}
                  </section>

                  <section className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#08101b] p-3.5 space-y-2.5">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-300">
                      Saved Templates ({customTemplates.length})
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className="inp flex-1 min-w-[160px]"
                        value={tplName}
                        onChange={(e) => setTplName(e.target.value)}
                        placeholder={`Template name (default: ${customCab.name || "Custom Template"})`}
                      />
                      {onSaveTemplate && (
                        <Btn size="sm" variant="ok" onClick={handleSaveCurrentTemplate}>
                          <BookmarkPlus size={12} /> Save template
                        </Btn>
                      )}
                    </div>
                    {customTemplates.length === 0 ? (
                      <p className="text-[11px] text-ink-400">
                        No saved custom templates yet. Save your current cabinet setup to reuse it across projects.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 dark:divide-white/[0.06] max-h-48 overflow-y-auto">
                        {customTemplates.map((tpl) => (
                          <div key={tpl.id} className="flex items-center justify-between gap-2 py-1.5 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => handleLoadTemplate(tpl)}
                              className="flex-1 text-left hover:text-sky-700 dark:hover:text-sky-300 truncate"
                              title="Load this template into the builder"
                            >
                              <span className="font-medium text-ink-100">{tpl.name}</span>
                              <span className="ml-2 font-mono tabular-nums text-[11px] text-ink-400">
                                {tpl.cabinet.width}×{tpl.cabinet.height}×{tpl.cabinet.depth} mm
                              </span>
                            </button>
                            {onDeleteTemplate && (
                              <button
                                type="button"
                                onClick={() => onDeleteTemplate(tpl.id)}
                                className="rounded p-1 text-ink-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-300"
                                aria-label={`Delete template ${tpl.name}`}
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>

              {/* Right live schematic + exact carcass cut breakdown */}
              <div className="space-y-3">
                <CabinetFaceSchematic
                  cabinet={customCab}
                  settings={settings}
                  selectedRowId={activeRow?.id}
                  selectedColId={activeCol?.id}
                  onSelectZone={(zone) => {
                    if (zone.rowId) setSelectedRowId(zone.rowId);
                    if (zone.colId) setSelectedColId(zone.colId);
                  }}
                  onUpdateCabinet={(mutator) => setCustomCab((prev) => mutator(prev))}
                />

                {Boolean(activeCol && (activeCol.drawers.length > 0 || (activeCol.sub ?? []).some((s) => s.drawers.length > 0))) && (
                  <CabinetDrawerSideBlueprint
                    cabinet={customCab}
                    settings={settings}
                    activeRow={activeRow}
                    activeCol={activeCol}
                  />
                )}

                {/* Exact Cut Sizes Breakdown for Selected Method */}
                <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#08101b] p-3 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.06] pb-1.5">
                    <span className="font-semibold text-ink-200">Live Carcass Cut Sizes</span>
                    <span className="font-mono text-sky-700 dark:text-sky-300 truncate max-w-[155px]">
                      {customJoint.method.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono tabular-nums text-ink-300">
                    <span>Top / Bottom:</span>
                    <span className="text-right font-semibold text-ink-100">
                      {Math.round(customJoint.joint.topW * 10) / 10} × {Math.round(customJoint.joint.depthMm * 10) / 10} mm
                    </span>
                    <span>Sides L / R:</span>
                    <span className="text-right font-semibold text-ink-100">
                      {Math.round(customJoint.joint.sideH * 10) / 10} × {Math.round(customJoint.joint.depthMm * 10) / 10} mm
                    </span>
                    {customCab.hasBack !== false && (
                      <>
                        <span>Back ({customJoint.joint.backMode}):</span>
                        <span className="text-right text-ink-200">
                          {Math.round(customJoint.joint.backW * 10) / 10} × {Math.round(customJoint.joint.backH * 10) / 10} mm
                        </span>
                      </>
                    )}
                    <span>Kick / Box H:</span>
                    <span className="text-right text-ink-200">
                      {kickH(customCab, settings)} / {Math.round(customJoint.bh)} mm
                    </span>
                  </div>
                </div>

                {/* Live Cut-Part Count (unboxed typographic summary) */}
                <div className="border-t border-slate-200 dark:border-white/[0.07] pt-2 text-[11px] font-mono tabular-nums text-ink-300">
                  <span className="font-semibold text-ink-100">{customPartSummary.total} parts</span>
                  <span aria-hidden="true"> · </span>
                  <span>{customPartSummary.plywood} Plywood</span>
                  {customPartSummary.mdf > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{customPartSummary.mdf} MDF</span>
                    </>
                  )}
                  {customPartSummary.back > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{customPartSummary.back} Back</span>
                    </>
                  )}
                  {customPartSummary.glass > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{customPartSummary.glass} Glass</span>
                    </>
                  )}
                </div>

                {/* Live Validation & Sanity Summary */}
                {(() => {
                  const hasErr =
                    customValidation.some((v) => v.level === "err") || sanityNotes.some((n) => n.level === "err");
                  const hasWarn =
                    customValidation.some((v) => v.level !== "err") || sanityNotes.some((n) => n.level === "warn");
                  const combined = [
                    ...customValidation.map((v) => ({ level: v.level === "err" ? "err" : "warn", text: v.msg })),
                    ...sanityNotes.map((n) => ({ level: n.level, text: n.message })),
                  ];
                  return (
                    <div
                      className={`rounded-lg border p-2.5 text-[11px] ${
                        hasErr
                          ? "border-red-300 dark:border-red-400/35 bg-red-50 dark:bg-red-500/10 text-red-900 dark:text-red-200"
                          : hasWarn
                            ? "border-amber-300 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200"
                            : "border-emerald-300 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                      }`}
                    >
                      {combined.length === 0 ? (
                        <div className="flex items-center gap-1.5 font-medium">
                          <CheckCircle2 size={13} className="shrink-0" />
                          <span>Dimensions, geometry & drill bounds look good.</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {combined.slice(0, 4).map((v, idx) => (
                            <div key={idx} className="flex items-start gap-1.5">
                              <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                              <span>{v.text}</span>
                            </div>
                          ))}
                          {combined.length > 4 && (
                            <div className="text-[10.5px] opacity-80">+{combined.length - 4} more note(s)</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {CATALOG_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          category === cat.id
                            ? "border-amber-500/50 bg-amber-glow text-slate-950 font-semibold"
                            : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-900/70 text-ink-200 hover:text-ink-100"
                        }`}
                      >
                        {getCatalogCategoryLabel(cat.id, lang)}
                      </button>
                    ))}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredPresets.map((p) => {
                      const active = p.id === presetId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => selectPreset(p.id)}
                          className={`flex items-center gap-3 rounded-xl border p-3 text-start transition-all ${
                            active
                              ? "border-amber-500/60 bg-amber-50 dark:bg-amber-400/10"
                              : "border-slate-200 dark:border-white/[0.07] bg-slate-50/80 dark:bg-ink-950/60 hover:border-slate-300 dark:hover:border-white/20"
                          }`}
                        >
                          <CatalogThumb kind={p.preview} className="h-12 w-10" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[12.5px] font-semibold text-ink-100">{getPresetDisplayName(p, lang)}</div>
                            <div className="truncate text-[11px] text-ink-400">{getPresetDisplaySubtitle(p, lang)}</div>
                            <div className="mt-1 font-mono text-[10.5px] tabular-nums text-sky-700 dark:text-cyan-300">
                              {p.defaultDims[0]}×{p.defaultDims[1]}×{p.defaultDims[2]}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-950/60 p-3">
                    <CatalogThumb kind={preset.preview} className="h-12 w-10" />
                    <div>
                      <div className="text-[13px] font-semibold text-ink-100">{getPresetDisplayName(preset, lang)}</div>
                      <div className="text-[11.5px] text-ink-400">{getPresetDisplaySubtitle(preset, lang)}</div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Cabinet name">
                      <input
                        className="inp"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={preset.name}
                      />
                    </Field>
                    <Field label="Quantity">
                      <Num min={1} value={qty} onChange={(v) => setQty(Math.max(1, Math.round(v)))} />
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Field label="Width (mm)">
                      <Num min={40} value={width} onChange={(v) => setWidth(Math.max(40, Math.round(v)))} />
                    </Field>
                    <Field label="Box Height (mm)">
                      <Num min={80} value={boxH} onChange={(v) => setBoxH(Math.max(80, Math.round(v)))} />
                    </Field>
                    <Field label="Toe Kick (mm)">
                      <Num
                        min={0}
                        allowEmptyZero
                        placeholder="0"
                        disabled={!TYPE_META[preset.type].kick}
                        value={effPresetKick}
                        onChange={(v) => setPresetKickH(Math.max(0, v))}
                      />
                    </Field>
                    <Field label="Depth (mm)">
                      <Num min={40} value={depth} onChange={(v) => setDepth(Math.max(40, Math.round(v)))} />
                    </Field>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Manufacturing Method">
                      <select className="inp" value={presetMethodId} onChange={(e) => setPresetMethodId(e.target.value)}>
                        {methods.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Plywood Material">
                      <select className="inp" value={presetMatId} onChange={(e) => setPresetMatId(e.target.value)}>
                        {plyMaterials.map((pm) => (
                          <option key={pm.id} value={pm.id}>
                            {pm.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div>
                    <div className="field-label">Standard Widths (one click)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...preset.quickWidths, 450, 600, 800, 900])).sort((a, b) => a - b).map((qw) => (
                        <button
                          key={qw}
                          type="button"
                          onClick={() => setWidth(qw)}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-[11.5px] tabular-nums transition-colors ${
                            width === qw
                              ? "border-amber-500 bg-amber-glow text-slate-950 font-semibold"
                              : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-900 text-ink-200 hover:text-ink-100"
                          }`}
                        >
                          {qw} mm
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 ${isKitchen ? "border-emerald-500/45 bg-emerald-50 dark:border-emerald-400/40 dark:bg-emerald-400/10" : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-950/60"}`}>
                      <div>
                        <div className="text-[12.5px] font-semibold text-ink-100">Kitchen Mode</div>
                        <div className="text-[11px] text-ink-400">Auto 450/500mm slides & kitchen drawer rules</div>
                      </div>
                      <input type="checkbox" className="chk" checked={isKitchen} onChange={(e) => setIsKitchen(e.target.checked)} />
                    </label>

                    <div className={`flex items-center justify-between rounded-xl border p-3 ${presetHasToeKick ? "border-amber-500/45 bg-amber-50 dark:border-amber-400/40 dark:bg-amber-400/10" : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-950/60"}`}>
                      <div>
                        <div className="text-[12.5px] font-semibold text-ink-100">
                          Total Height: {presetTotalH} mm
                        </div>
                        <div className="text-[11px] text-ink-400">
                          {TYPE_META[preset.type].kick
                            ? presetHasToeKick
                              ? `Box ${boxH}mm + Toe kick ${effPresetKick}mm`
                              : "Toe kick disabled (enter > 0 to enable)"
                            : "Wall unit — no toe kick"}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="grid gap-5 md:grid-cols-[1fr_290px]">
                  <div className="space-y-4">
                    <div>
                      <div className="field-label">Fronts & Interior Configuration</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([
                          ["preset", `Preset (${preset.name.split(" ")[0]})`],
                          ["drawers-2", "2 Deep Drawers"],
                          ["drawers-3", "3 Kitchen Drawers"],
                          ["drawers-4", "4 Drawers"],
                          ["mdf-double", "Double MDF Doors"],
                          ["mdf-single", "Single MDF Door"],
                          ["glass-double", "Glass Display Doors"],
                          ["hidden-3", "Door + 3 Inner Drawers"],
                          ["rail", "Wardrobe Rail + Shelf"],
                          ["open", "Open Shelves Only"],
                        ] as const).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setFrontChoice(val);
                              if (val === "mdf-double" || val === "mdf-single" || val === "glass-double" || val === "open" || val === "hidden-3") {
                                const cabS = resolveCabinetShelfSettings({ methodId: presetMethodId || settings.activeMethodId }, settings);
                                setShelves(Math.max(1, recommendedShelves(Math.max(200, boxH), cabS)));
                              }
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-left text-[11.5px] font-medium transition-colors ${
                              frontChoice === val
                                ? "border-amber-500/60 bg-amber-glow text-slate-950 font-semibold"
                                : "border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-ink-950/60 text-ink-200 hover:border-slate-300 dark:hover:border-white/25"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {frontChoice !== "preset" && frontChoice !== "drawers-2" && frontChoice !== "drawers-3" && frontChoice !== "drawers-4" && (
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Interior Shelves">
                          <Num min={0} max={12} value={shelves} onChange={(v) => setShelves(Math.max(0, Math.round(v)))} />
                        </Field>
                        <Field label="Front Finish">
                          <select className="inp" value={finish} onChange={(e) => setFinish(e.target.value as "white" | "oak")}>
                            <option value="white">White Matt MDF</option>
                            <option value="oak">Oak Veneer (banded)</option>
                          </select>
                        </Field>
                      </div>
                    )}

                    {frontChoice === "preset" && (
                      <Field label="Front Finish">
                        <select className="inp" value={finish} onChange={(e) => setFinish(e.target.value as "white" | "oak")}>
                          <option value="white">White Matt MDF</option>
                          <option value="oak">Oak Veneer (banded)</option>
                        </select>
                      </Field>
                    )}

                    <div className="pt-1">
                      <Btn size="sm" variant="default" onClick={transferPresetToCustom}>
                        <SlidersHorizontal size={12} /> Customize Rows & Columns Further →
                      </Btn>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <CabinetFaceSchematic cabinet={draftCabinet} settings={settings} />
                    <div className="rounded-lg border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-ink-950/60 px-3 py-2 text-[11px] font-mono tabular-nums text-ink-300">
                      {draftCabinet.name} · {draftCabinet.width}×{draftCabinet.height}×{draftCabinet.depth} mm
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-ink-950/70 px-5 py-3">
          {mode === "custom" ? (
            <>
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <Btn variant="ghost" onClick={onClose} className="whitespace-nowrap shrink-0">
                  Close
                </Btn>
                {sessionCount > 0 && (
                  <span className="text-[11.5px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300 truncate">
                    {sessionCount} created this session{lastCreatedLabel ? ` · Last: ${lastCreatedLabel}` : ""}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Btn variant="default" onClick={() => handleCreateCustom("new")} className="whitespace-nowrap shrink-0" title="Create cabinet and reset to a blank form (Ctrl+Shift+Enter)">
                  <Plus size={14} /> Create &amp; New
                </Btn>
                <Btn variant="ok" onClick={() => handleCreateCustom("copy")} className="whitespace-nowrap shrink-0" title="Create cabinet and keep settings for the next copy (Ctrl+Enter)">
                  <Copy size={14} /> {activeGroup ? "Add to Group & Build Another" : "Create & Copy"}
                </Btn>
              </div>
            </>
          ) : (
            <>
              <Btn variant="ghost" onClick={step === 1 ? onClose : () => setStep((s) => (s === 3 ? 2 : 1))}>
                {step === 1 ? (
                  "Cancel"
                ) : (
                  <>
                    <ArrowLeft size={14} /> Back
                  </>
                )}
              </Btn>

              <div className="flex items-center gap-2">
                {step < 3 ? (
                  <Btn variant="ok" onClick={() => setStep((s) => (s === 1 ? 2 : 3))}>
                    Next <ArrowRight size={14} />
                  </Btn>
                ) : (
                  <Btn variant="ok" onClick={handleFinish}>
                    <Check size={14} /> Create & Open in Studio
                  </Btn>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
