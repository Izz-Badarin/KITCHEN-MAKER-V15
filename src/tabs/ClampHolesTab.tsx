import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Grid,
  Inbox,
  Lock,
  Magnet,
  Maximize2,
  Move,
  PackageMinus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ManualSheetPlacementMap, PartMaterial, Settings } from "../types";
import { MATERIAL_LABEL } from "../types";
import {
  clampPilotDepthForProfile,
  isIzzatProfile,
} from "../lib/atcTools";
import {
  QARNAWI_CLAMP_MIN_CENTER_OFFSET,
  clampPilotDiameterForProfile,
  cncSheetPartOrder,
  findClampPilotTool,
  isClampPilotCapableProfile,
  resolveSheetClampHoles,
  validateManualClampHolePlacement,
  type ClampHolePlacementValidation,
  type CncSheetScrewHoleSpec,
} from "../lib/gcode";
import {
  applyManualPlacementsToGroups,
  compareNestGroups,
  effectiveRotDeg,
  evaluateSheetPlacements,
  findFirstClearPlacementOnSheet,
  isSpareToeKickPart,
  minCutBitSpacing,
  nestSheetEdgeMargins,
  resolveSheetCutParams,
  rotatedDims,
  roundMm2,
  type NestGroup,
  type PlacedPart,
  type RotDeg,
  type Sheet,
} from "../lib/nesting";
import { getSavedNesting, hydrateSavedNesting } from "../lib/savedNesting";
import { useUiTheme } from "../lib/theme";
import { Btn } from "../components/ui";

type EditorMode = "move" | "clamps";
type ViewLayout = "sheet" | "grid";

interface SheetEntry {
  flatIndex: number;
  group: NestGroup;
  sheet: Sheet;
  clampKey: string;
  matTitle: string;
  label: string;
  pilotDepth: number;
  pilotDia: number;
  toolLabel: string;
  eligible: boolean;
  hasManualOverride: boolean;
  holes: CncSheetScrewHoleSpec[];
  warnCount: number;
  closestWarnMm: number | null;
  sideLabel: "Bottom" | "Left" | "Manual" | "None";
}

interface UnplacedItem {
  instanceKey: string;
  groupKey: string;
  material: PartMaterial;
  thickness: number;
  matTitle: string;
  name: string;
  cabName: string;
  partNumber?: string | number;
  w: number;
  h: number;
  origSheetIndex: number;
  origX: number;
  origY: number;
  origRotDeg: RotDeg;
  isSpare: boolean;
}

function mirrorRect(x: number, y: number, w: number, h: number, SW: number, SH: number, nestFrom: Settings["nestFrom"]) {
  let mx = x;
  let my = y;
  if (nestFrom.includes("right")) mx = SW - mx - w;
  if (nestFrom.includes("bottom")) my = SH - my - h;
  return { x: mx, y: my };
}

function mirrorPoint(x: number, y: number, SW: number, SH: number, nestFrom: Settings["nestFrom"]) {
  return {
    x: nestFrom.includes("right") ? SW - x : x,
    y: nestFrom.includes("bottom") ? SH - y : y,
  };
}

function mirrorDelta(dx: number, dy: number, nestFrom: Settings["nestFrom"]) {
  return {
    dx: nestFrom.includes("right") ? -dx : dx,
    dy: nestFrom.includes("bottom") ? -dy : dy,
  };
}

export function ClampHolesTab({
  settings,
  setSettings,
  manualSheetPlacements,
  setManualSheetPlacements,
  savedNestingScope,
  onGoToNesting,
  onGoToCnc,
}: {
  settings: Settings;
  setSettings?: (s: Settings) => void;
  manualSheetPlacements: ManualSheetPlacementMap;
  setManualSheetPlacements?: Dispatch<SetStateAction<ManualSheetPlacementMap>>;
  savedNestingScope: string;
  onGoToNesting: () => void;
  onGoToCnc: () => void;
}) {
  const theme = useUiTheme();
  const isDark = theme === "dark";

  const [rawGroups, setRawGroups] = useState<NestGroup[]>(() => getSavedNesting(savedNestingScope)?.groups ?? []);
  const [viewLayout, setViewLayout] = useState<ViewLayout>("sheet");
  const [editorMode, setEditorMode] = useState<EditorMode>("clamps");
  const [activeFlatIndex, setActiveFlatIndex] = useState<number>(0);
  // Sticky Add-Hole mode: preserved across Prev/Next arrows, keyboard arrows, and sheet dropdown.
  const [clampAddMode, setClampAddMode] = useState(false);
  const [selectedPartKey, setSelectedPartKey] = useState<string | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [trayOpen, setTrayOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fitBox, setFitBox] = useState<{ w: number; h: number }>({ w: 960, h: 560 });
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "warn" | "err" } | null>(null);
  const [undoStack, setUndoStack] = useState<ManualSheetPlacementMap[]>([]);

  const zoomViewportRef = useRef<HTMLDivElement>(null);
  const holeDragRef = useRef<{ idx: number; pointerId: number } | null>(null);
  const [holeDragPreview, setHoleDragPreview] = useState<{
    idx: number;
    x: number;
    y: number;
    check: ClampHolePlacementValidation;
  } | null>(null);
  const [holeHoverPreview, setHoleHoverPreview] = useState<{
    x: number;
    y: number;
    check: ClampHolePlacementValidation;
  } | null>(null);
  const partDragRef = useRef<{
    key: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    w: number;
    h: number;
  } | null>(null);
  const [partDragPreview, setPartDragPreview] = useState<{
    key: string;
    x: number;
    y: number;
    blocked: boolean;
    outside: boolean;
  } | null>(null);
  const frozenStageRef = useRef<{ minVx: number; minVy: number; vw: number; vh: number; dispW: number; dispH: number } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showNotice = useCallback((text: string, tone: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const sync = getSavedNesting(savedNestingScope)?.groups ?? [];
    setRawGroups(sync);
    hydrateSavedNesting(savedNestingScope).then((snap) => {
      if (!alive || !snap?.groups?.length) return;
      setRawGroups(snap.groups);
    });
    return () => {
      alive = false;
    };
  }, [savedNestingScope]);

  const activeMachineProfile = useMemo(
    () =>
      settings.machineProfiles?.find((mp) => mp.id === settings.activeMachineProfileId) ??
      settings.machineProfiles?.[0],
    [settings.machineProfiles, settings.activeMachineProfileId],
  );
  const isIzzat = isIzzatProfile(activeMachineProfile);
  const clampCapable = isClampPilotCapableProfile(activeMachineProfile);
  const clampPilotTool = useMemo(() => findClampPilotTool(activeMachineProfile), [activeMachineProfile]);
  const activePilotDia = clampPilotDiameterForProfile(activeMachineProfile);
  const autoEnabled = Boolean(settings.qarnawiBottomClampHolesEnabled);
  const margin = Math.max(0, settings.sheetMargin ?? 0);
  const origin = settings.cncSimulation?.origin ?? "bottom-left";
  const canEditParts = Boolean(setManualSheetPlacements);

  const liveGroups = useMemo(() => {
    if (!rawGroups.length) return [];
    const applied = applyManualPlacementsToGroups(rawGroups, manualSheetPlacements, settings);
    return [...applied].sort(compareNestGroups);
  }, [rawGroups, manualSheetPlacements, settings]);

  // Catalog of all raw placed parts (with stamped instanceKeys) so parked Unplaced parts remain recoverable.
  const rawInstanceCatalog = useMemo(() => {
    const stamped = applyManualPlacementsToGroups(rawGroups, undefined, settings);
    const list: Array<{ group: NestGroup; sheet: Sheet; pp: PlacedPart }> = [];
    for (const g of stamped) {
      for (const s of g.sheets) {
        for (const pp of s.placed) {
          if (pp.instanceKey) list.push({ group: g, sheet: s, pp });
        }
      }
    }
    return list;
  }, [rawGroups, settings]);

  const unplacedItems: UnplacedItem[] = useMemo(() => {
    const out: UnplacedItem[] = [];
    for (const { group, sheet, pp } of rawInstanceCatalog) {
      const key = pp.instanceKey!;
      const ov = manualSheetPlacements[key];
      if (!ov?.unplaced) continue;
      const isSpare = isSpareToeKickPart(pp.part);
      if (isSpare) continue;
      out.push({
        instanceKey: key,
        groupKey: group.key,
        material: sheet.material,
        thickness: sheet.thickness,
        matTitle: MATERIAL_LABEL[sheet.material] ?? sheet.material,
        name: pp.part.name,
        cabName: pp.part.cabName ?? "",
        partNumber: pp.part.partNumber ?? undefined,
        w: pp.part.w,
        h: pp.part.h,
        origSheetIndex: sheet.index,
        origX: pp.x,
        origY: pp.y,
        origRotDeg: effectiveRotDeg(pp),
        isSpare,
      });
    }
    return out;
  }, [rawInstanceCatalog, manualSheetPlacements]);

  const entries: SheetEntry[] = useMemo(() => {
    const out: SheetEntry[] = [];
    for (const group of liveGroups) {
      for (const sheet of group.sheets) {
        const clampKey = `${group.key}::${sheet.index}`;
        const manualList = settings.qarnawiManualClampHolesBySheet?.[clampKey];
        const hasManualOverride = manualList !== undefined;
        const pilotDepth = clampPilotDepthForProfile(activeMachineProfile, sheet.material);
        const toolLabel = clampPilotTool
          ? `T${clampPilotTool.toolNumber} · Ø${activePilotDia}mm · ${pilotDepth}mm`
          : isIzzat
            ? `T5 · Ø${activePilotDia}mm · 3mm (missing)`
            : `T4 · Ø${activePilotDia}mm · ${pilotDepth}mm (missing)`;
        const eligible =
          clampCapable && Boolean(clampPilotTool) && sheet.placed.length > 0 && sheet.thickness > pilotDepth;
        const cutParams = resolveSheetCutParams(sheet, settings);
        const order = cncSheetPartOrder(sheet, [], margin);
        const holes = eligible
          ? resolveSheetClampHoles(
              sheet,
              activeMachineProfile,
              margin,
              order,
              Math.max(5, cutParams.gapMm),
              manualList,
              { autoEnabled },
            )
          : [];
        const warns = holes.filter((h) => h.warnCloseMm !== undefined);
        const closestWarnMm = warns.length ? Math.min(...warns.map((h) => h.warnCloseMm!)) : null;
        const sideLabel: SheetEntry["sideLabel"] = hasManualOverride
          ? "Manual"
          : holes.length === 0
            ? "None"
            : holes.some((h) => h.side === "left")
              ? "Left"
              : "Bottom";
        const matTitle = MATERIAL_LABEL[sheet.material] ?? sheet.material;
        out.push({
          flatIndex: out.length,
          group,
          sheet,
          clampKey,
          matTitle,
          label: `${matTitle} ${sheet.thickness}mm · #${sheet.index + 1}`,
          pilotDepth,
          pilotDia: activePilotDia,
          toolLabel,
          eligible,
          hasManualOverride,
          holes,
          warnCount: warns.length,
          closestWarnMm,
          sideLabel,
        });
      }
    }
    return out;
  }, [liveGroups, settings, clampCapable, clampPilotTool, activePilotDia, isIzzat, activeMachineProfile, margin, autoEnabled]);

  // Keep activeFlatIndex clamped whenever sheet count changes (e.g. creating or removing overflow sheets).
  useEffect(() => {
    if (entries.length === 0) {
      if (activeFlatIndex !== 0) setActiveFlatIndex(0);
    } else if (activeFlatIndex >= entries.length) {
      setActiveFlatIndex(entries.length - 1);
    }
  }, [entries.length, activeFlatIndex]);

  const activeEntry = entries[activeFlatIndex] ?? null;

  // Auto-open tray when a part is parked if tray was closed? Handled in remove action.
  const activeAudit = useMemo(() => {
    if (!activeEntry) return null;
    return evaluateSheetPlacements(activeEntry.sheet, settings);
  }, [activeEntry, settings]);

  const activeCutParams = useMemo(() => {
    if (!activeEntry) return null;
    return resolveSheetCutParams(activeEntry.sheet, settings);
  }, [activeEntry, settings]);

  const activeGapMm = useMemo(() => {
    if (!activeCutParams) return 4.01;
    return minCutBitSpacing(activeCutParams.bitMm, activeCutParams.gapMm);
  }, [activeCutParams]);

  const validateClampPoint = useCallback(
    (entry: SheetEntry, x: number, y: number): ClampHolePlacementValidation => {
      const cp = resolveSheetCutParams(entry.sheet, settings);
      return validateManualClampHolePlacement(entry.sheet, margin, x, y, {
        activeCutBitDiameterMm: cp.bitMm,
        pilotDiameterMm: entry.pilotDia,
      });
    },
    [settings, margin],
  );

  const selectedPlaced = useMemo(() => {
    if (!activeEntry || !selectedPartKey) return null;
    const idx = activeEntry.sheet.placed.findIndex((p) => p.instanceKey === selectedPartKey);
    if (idx < 0) return null;
    return { idx, pp: activeEntry.sheet.placed[idx] };
  }, [activeEntry, selectedPartKey]);

  const groupSheetEntries = useMemo(() => {
    if (!activeEntry) return [];
    return entries.filter((e) => e.group.key === activeEntry.group.key);
  }, [entries, activeEntry]);

  const commitPlacementsWithUndo = useCallback(
    (updater: (prev: ManualSheetPlacementMap) => ManualSheetPlacementMap) => {
      if (!setManualSheetPlacements) return;
      setUndoStack((s) => [...s.slice(-19), { ...manualSheetPlacements }]);
      setManualSheetPlacements(updater);
    },
    [setManualSheetPlacements, manualSheetPlacements],
  );

  const handleUndo = useCallback(() => {
    if (!setManualSheetPlacements || undoStack.length === 0) return;
    const prevSnap = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setManualSheetPlacements(() => prevSnap);
    showNotice("Undid last manual sheet edit.", "ok");
  }, [setManualSheetPlacements, undoStack, showNotice]);

  const commitManualHoles = useCallback(
    (clampKey: string, nextList: Array<{ x: number; y: number; side?: "bottom" | "left" }> | null) => {
      if (!setSettings) return;
      const curMap = settings.qarnawiManualClampHolesBySheet ?? {};
      const nextMap = { ...curMap };
      if (nextList === null) {
        delete nextMap[clampKey];
      } else {
        nextMap[clampKey] = nextList.map((h) => ({
          x: roundMm2(h.x),
          y: roundMm2(h.y),
          ...(h.side ? { side: h.side } : {}),
        }));
      }
      setSettings({ ...settings, qarnawiManualClampHolesBySheet: nextMap });
    },
    [settings, setSettings],
  );

  // Navigate between sheets WITHOUT resetting sticky `clampAddMode`.
  const navigateSheet = useCallback(
    (delta: -1 | 1) => {
      setHoleDragPreview(null);
      setPartDragPreview(null);
      setSelectedPartKey(null);
      setActiveFlatIndex((cur) => {
        const next = cur + delta;
        return next >= 0 && next < entries.length ? next : cur;
      });
    },
    [entries.length],
  );

  const jumpToSheet = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= entries.length) return;
      setHoleDragPreview(null);
      setPartDragPreview(null);
      setSelectedPartKey(null);
      setActiveFlatIndex(nextIndex);
    },
    [entries.length],
  );

  const handleSwitchMode = useCallback((mode: EditorMode) => {
    setEditorMode(mode);
    setHoleDragPreview(null);
    setHoleHoverPreview(null);
    setPartDragPreview(null);
    if (mode === "move") {
      // Prevent accidental hole drops while editing parts.
      setClampAddMode(false);
    } else {
      setSelectedPartKey(null);
      setTrayOpen(false);
    }
  }, []);

  const checkPartClearance = useCallback(
    (sheet: Sheet, ignoreKey: string, x: number, y: number, w: number, h: number, clampAxis: "X" | "Y") => {
      const cutParams = resolveSheetCutParams(sheet, settings);
      const gap = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);
      const margins = sheet.minSheetMarginFallback
        ? { left: 4, right: 4, bottom: 4, top: 4 }
        : nestSheetEdgeMargins(margin, gap, origin, clampAxis);
      const minX = Math.max(0, margins.left - margin);
      const minY = Math.max(0, margins.bottom - margin);
      const maxX = sheet.sheetW - margin - margins.right;
      const maxY = sheet.sheetH - margin - margins.top;
      if (x < minX - 0.01 || y < minY - 0.01 || x + w > maxX + 0.01 || y + h > maxY + 0.01) {
        return { blocked: true, outside: true, gap, minX, minY, maxX, maxY };
      }
      const overlaps = sheet.placed.some((other) => {
        if (other.instanceKey === ignoreKey) return false;
        return !(
          x + w + gap <= other.x + 0.01 ||
          other.x + other.w + gap <= x + 0.01 ||
          y + h + gap <= other.y + 0.01 ||
          other.y + other.h + gap <= y + 0.01
        );
      });
      return { blocked: overlaps, outside: false, gap, minX, minY, maxX, maxY };
    },
    [settings, margin, origin],
  );

  const computeSnappedPos = useCallback(
    (sheet: Sheet, ignoreKey: string, rawX: number, rawY: number, w: number, h: number, clampAxis: "X" | "Y") => {
      const cutParams = resolveSheetCutParams(sheet, settings);
      const gap = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);
      const margins = sheet.minSheetMarginFallback
        ? { left: 4, right: 4, bottom: 4, top: 4 }
        : nestSheetEdgeMargins(margin, gap, origin, clampAxis);
      const minX = roundMm2(Math.max(0, margins.left - margin));
      const minY = roundMm2(Math.max(0, margins.bottom - margin));
      const maxX = roundMm2(sheet.sheetW - margin - margins.right - w);
      const maxY = roundMm2(sheet.sheetH - margin - margins.top - h);
      let x = rawX;
      let y = rawY;
      if (snapEnabled) {
        const thresh = 10;
        const xTargets = [minX, maxX];
        const yTargets = [minY, maxY];
        for (const o of sheet.placed) {
          if (o.instanceKey === ignoreKey) continue;
          xTargets.push(o.x, roundMm2(o.x + o.w + gap), roundMm2(o.x - gap - w));
          yTargets.push(o.y, roundMm2(o.y + o.h + gap), roundMm2(o.y - gap - h));
        }
        let bestDx = thresh + 1;
        let snapX = x;
        for (const tx of xTargets) {
          const d = Math.abs(tx - x);
          if (d < bestDx) {
            bestDx = d;
            snapX = tx;
          }
        }
        let bestDy = thresh + 1;
        let snapY = y;
        for (const ty of yTargets) {
          const d = Math.abs(ty - y);
          if (d < bestDy) {
            bestDy = d;
            snapY = ty;
          }
        }
        x = snapX;
        y = snapY;
      }
      return { x: roundMm2(x), y: roundMm2(y) };
    },
    [settings, margin, origin, snapEnabled],
  );

  const handleNudgeSelected = useCallback(
    (dx: number, dy: number) => {
      if (!activeEntry || !selectedPlaced || !canEditParts) return;
      const { pp } = selectedPlaced;
      const key = pp.instanceKey!;
      const nx = roundMm2(pp.x + dx);
      const ny = roundMm2(pp.y + dy);
      const clampAxis = activeEntry.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      const check = checkPartClearance(activeEntry.sheet, key, nx, ny, pp.w, pp.h, clampAxis);
      const deg = effectiveRotDeg(pp);
      commitPlacementsWithUndo((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] ?? {}),
          sheetIndex: activeEntry.sheet.index,
          x: nx,
          y: ny,
          rotated: deg === 90 || deg === 270,
          rotDeg: deg,
          unplaced: false,
        },
      }));
      if (check.blocked) {
        showNotice(`Moved into tight/blocked zone (min gap ${check.gap.toFixed(2)}mm).`, "warn");
      }
    },
    [activeEntry, selectedPlaced, canEditParts, settings.nestDirection, checkPartClearance, commitPlacementsWithUndo, showNotice],
  );

  const handleRotateSelected = useCallback(() => {
    if (!activeEntry || !selectedPlaced || !canEditParts) return;
    const { pp } = selectedPlaced;
    const key = pp.instanceKey!;
    const curDeg = effectiveRotDeg(pp);
    const nextDeg = (((curDeg + 90) % 360) as RotDeg);
    const nextDims = rotatedDims(pp.part.w, pp.part.h, nextDeg);
    const clampAxis = activeEntry.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
    const cx = pp.x + pp.w / 2;
    const cy = pp.y + pp.h / 2;
    const cutParams = resolveSheetCutParams(activeEntry.sheet, settings);
    const gap = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);
    const margins = activeEntry.sheet.minSheetMarginFallback
      ? { left: 4, right: 4, bottom: 4, top: 4 }
      : nestSheetEdgeMargins(margin, gap, origin, clampAxis);
    const minX = Math.max(0, margins.left - margin);
    const minY = Math.max(0, margins.bottom - margin);
    const maxX = Math.max(minX, activeEntry.sheet.sheetW - margin - margins.right - nextDims.w);
    const maxY = Math.max(minY, activeEntry.sheet.sheetH - margin - margins.top - nextDims.h);
    const nx = roundMm2(Math.max(minX, Math.min(maxX, cx - nextDims.w / 2)));
    const ny = roundMm2(Math.max(minY, Math.min(maxY, cy - nextDims.h / 2)));
    const check = checkPartClearance(activeEntry.sheet, key, nx, ny, nextDims.w, nextDims.h, clampAxis);
    commitPlacementsWithUndo((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {}),
        sheetIndex: activeEntry.sheet.index,
        x: nx,
        y: ny,
        rotated: nextDeg === 90 || nextDeg === 270,
        rotDeg: nextDeg,
        unplaced: false,
      },
    }));
    showNotice(
      check.blocked
        ? `Rotated to ${nextDeg}° — check clearance (min gap ${gap.toFixed(2)}mm).`
        : `Rotated part to ${nextDeg}°.`,
      check.blocked ? "warn" : "ok",
    );
  }, [activeEntry, selectedPlaced, canEditParts, settings, margin, origin, checkPartClearance, commitPlacementsWithUndo, showNotice]);

  const handlePullInside = useCallback(() => {
    if (!activeEntry || !canEditParts) return;
    const clampAxis = activeEntry.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
    const targets = selectedPlaced ? [selectedPlaced.pp] : activeEntry.sheet.placed;
    if (!targets.length) return;
    let moved = 0;
    const nextPatch: ManualSheetPlacementMap = {};
    for (const pp of targets) {
      const key = pp.instanceKey;
      if (!key) continue;
      const cutParams = resolveSheetCutParams(activeEntry.sheet, settings);
      const gap = minCutBitSpacing(cutParams.bitMm, cutParams.gapMm);
      const margins = activeEntry.sheet.minSheetMarginFallback
        ? { left: 4, right: 4, bottom: 4, top: 4 }
        : nestSheetEdgeMargins(margin, gap, origin, clampAxis);
      const minX = roundMm2(Math.max(0, margins.left - margin));
      const minY = roundMm2(Math.max(0, margins.bottom - margin));
      const maxX = roundMm2(Math.max(minX, activeEntry.sheet.sheetW - margin - margins.right - pp.w));
      const maxY = roundMm2(Math.max(minY, activeEntry.sheet.sheetH - margin - margins.top - pp.h));
      const nx = roundMm2(Math.max(minX, Math.min(maxX, pp.x)));
      const ny = roundMm2(Math.max(minY, Math.min(maxY, pp.y)));
      if (Math.abs(nx - pp.x) > 0.01 || Math.abs(ny - pp.y) > 0.01) {
        moved++;
        const deg = effectiveRotDeg(pp);
        nextPatch[key] = {
          ...(manualSheetPlacements[key] ?? {}),
          sheetIndex: activeEntry.sheet.index,
          x: nx,
          y: ny,
          rotated: deg === 90 || deg === 270,
          rotDeg: deg,
          unplaced: false,
        };
      }
    }
    if (moved === 0) {
      showNotice("Already inside safe sheet margins.", "ok");
      return;
    }
    commitPlacementsWithUndo((prev) => ({ ...prev, ...nextPatch }));
    showNotice(`Pulled ${moved} part${moved === 1 ? "" : "s"} inside safe margins.`, "ok");
  }, [activeEntry, canEditParts, selectedPlaced, settings, margin, origin, manualSheetPlacements, commitPlacementsWithUndo, showNotice]);

  const handleMovePartToSheet = useCallback(
    (targetSheetIdx: number, createOverflow = false) => {
      if (!activeEntry || !selectedPlaced || !canEditParts) return;
      const { pp } = selectedPlaced;
      const key = pp.instanceKey!;
      const clampAxis = activeEntry.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      const existingTarget = activeEntry.group.sheets.find((s) => s.index === targetSheetIdx);
      const deg = effectiveRotDeg(pp);
      let nx = roundMm2(Math.max(0, activeGapMm));
      let ny = roundMm2(Math.max(0, activeGapMm));
      let usedFallback = false;
      if (existingTarget) {
        const slot = findFirstClearPlacementOnSheet(existingTarget, pp.w, pp.h, settings, key, clampAxis);
        if (slot) {
          nx = slot.x;
          ny = slot.y;
        } else {
          usedFallback = true;
        }
      } else {
        const margins = nestSheetEdgeMargins(margin, activeGapMm, origin, clampAxis);
        nx = roundMm2(Math.max(0, margins.left - margin));
        ny = roundMm2(Math.max(0, margins.bottom - margin));
      }

      commitPlacementsWithUndo((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] ?? {}),
          sheetIndex: targetSheetIdx,
          x: nx,
          y: ny,
          rotated: deg === 90 || deg === 270,
          rotDeg: deg,
          unplaced: false,
        },
      }));
      if (createOverflow) {
        showNotice(`Moved "${pp.part.name}" to new overflow sheet #${targetSheetIdx + 1}.`, "ok");
      } else if (usedFallback) {
        showNotice(`Moved to Sheet #${targetSheetIdx + 1} — adjust position to clear overlap.`, "warn");
      } else {
        showNotice(`Moved "${pp.part.name}" to Sheet #${targetSheetIdx + 1}.`, "ok");
      }
      // Navigate to the destination sheet on next render frame after entries recompute.
      const targetFlat = entries.find((e) => e.group.key === activeEntry.group.key && e.sheet.index === targetSheetIdx);
      if (targetFlat) {
        setActiveFlatIndex(targetFlat.flatIndex);
        setSelectedPartKey(key);
      } else if (createOverflow) {
        const groupLast = entries.filter((e) => e.group.key === activeEntry.group.key).pop();
        if (groupLast) setActiveFlatIndex(groupLast.flatIndex + 1);
        setSelectedPartKey(key);
      }
    },
    [activeEntry, selectedPlaced, canEditParts, settings, activeGapMm, margin, origin, commitPlacementsWithUndo, entries, showNotice],
  );

  const handleRemoveSelectedToTray = useCallback(() => {
    if (!activeEntry || !selectedPlaced || !canEditParts) return;
    const { pp } = selectedPlaced;
    const key = pp.instanceKey!;
    const deg = effectiveRotDeg(pp);
    const isSpare = isSpareToeKickPart(pp.part);
    commitPlacementsWithUndo((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {}),
        sheetIndex: activeEntry.sheet.index,
        x: pp.x,
        y: pp.y,
        rotated: deg === 90 || deg === 270,
        rotDeg: deg,
        ...(isSpare ? { removed: true } : { unplaced: true }),
      },
    }));
    setSelectedPartKey(null);
    if (!isSpare) {
      setTrayOpen(true);
      showNotice(`Removed "${pp.part.name}" to Unplaced tray.`, "ok");
    } else {
      showNotice(`Deleted bonus spare strip "${pp.part.name}".`, "ok");
    }
  }, [activeEntry, selectedPlaced, canEditParts, commitPlacementsWithUndo, showNotice]);

  const handlePlaceUnplacedOnCurrentSheet = useCallback(
    (item: UnplacedItem) => {
      if (!activeEntry || !canEditParts) return;
      if (item.groupKey !== activeEntry.group.key) {
        showNotice(`Switch to ${item.matTitle} ${item.thickness}mm to place this part.`, "warn");
        return;
      }
      const clampAxis = activeEntry.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");
      let deg: RotDeg = item.origRotDeg;
      let dims = rotatedDims(item.w, item.h, deg);
      let slot = findFirstClearPlacementOnSheet(activeEntry.sheet, dims.w, dims.h, settings, item.instanceKey, clampAxis);
      if (!slot) {
        const altDeg: RotDeg = deg === 90 || deg === 270 ? 0 : 90;
        const altDims = rotatedDims(item.w, item.h, altDeg);
        const altSlot = findFirstClearPlacementOnSheet(activeEntry.sheet, altDims.w, altDims.h, settings, item.instanceKey, clampAxis);
        if (altSlot) {
          deg = altDeg;
          dims = altDims;
          slot = altSlot;
        }
      }
      if (!slot) {
        showNotice(`No clear space on Sheet #${activeEntry.sheet.index + 1} for "${item.name}". Move parts or use an overflow sheet.`, "warn");
        return;
      }
      commitPlacementsWithUndo((prev) => ({
        ...prev,
        [item.instanceKey]: {
          sheetIndex: activeEntry.sheet.index,
          x: slot!.x,
          y: slot!.y,
          rotated: deg === 90 || deg === 270,
          rotDeg: deg,
          unplaced: false,
        },
      }));
      setEditorMode("move");
      setClampAddMode(false);
      setSelectedPartKey(item.instanceKey);
      showNotice(`Placed "${item.name}" on Sheet #${activeEntry.sheet.index + 1}.`, "ok");
    },
    [activeEntry, canEditParts, settings, commitPlacementsWithUndo, showNotice],
  );

  const handleRestoreAllUnplaced = useCallback(() => {
    if (!unplacedItems.length || !canEditParts) return;
    commitPlacementsWithUndo((prev) => {
      const next = { ...prev };
      for (const item of unplacedItems) {
        delete next[item.instanceKey];
      }
      return next;
    });
    showNotice(`Restored ${unplacedItems.length} part${unplacedItems.length === 1 ? "" : "s"} to original sheets.`, "ok");
  }, [unplacedItems, canEditParts, commitPlacementsWithUndo, showNotice]);

  // Keyboard shortcuts: sticky Add-Hole stays ON across ArrowLeft / ArrowRight sheet navigation.
  useEffect(() => {
    if (viewLayout !== "sheet" || !activeEntry) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inInput = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (inInput) return;
      if (e.key === "Escape") {
        if (clampAddMode) setClampAddMode(false);
        else if (selectedPartKey) setSelectedPartKey(null);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if (editorMode === "move" && selectedPlaced) {
        const step = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowLeft" && !e.altKey) {
          e.preventDefault();
          handleNudgeSelected(origin.includes("right") ? step : -step, 0);
          return;
        }
        if (e.key === "ArrowRight" && !e.altKey) {
          e.preventDefault();
          handleNudgeSelected(origin.includes("right") ? -step : step, 0);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          handleNudgeSelected(0, origin.includes("top") ? -step : step);
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          handleNudgeSelected(0, origin.includes("top") ? step : -step);
          return;
        }
        if (e.key.toLowerCase() === "r") {
          e.preventDefault();
          handleRotateSelected();
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          handleRemoveSelectedToTray();
          return;
        }
      }
      if ((e.key === "ArrowLeft" || e.key === "[") && activeEntry.flatIndex > 0) {
        e.preventDefault();
        navigateSheet(-1);
      } else if ((e.key === "ArrowRight" || e.key === "]") && activeEntry.flatIndex < entries.length - 1) {
        e.preventDefault();
        navigateSheet(1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [
    viewLayout,
    activeEntry,
    clampAddMode,
    selectedPartKey,
    selectedPlaced,
    editorMode,
    origin,
    entries.length,
    undoStack.length,
    navigateSheet,
    handleUndo,
    handleNudgeSelected,
    handleRotateSelected,
    handleRemoveSelectedToTray,
  ]);

  useEffect(() => {
    if (viewLayout !== "sheet" || !activeEntry) return;
    const el = zoomViewportRef.current;
    if (!el) return;
    const measure = () => {
      setFitBox({
        w: Math.max(240, el.clientWidth - 28),
        h: Math.max(220, el.clientHeight - 28),
      });
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [viewLayout, activeEntry, trayOpen, editorMode]);

  const clientToCanon = (svg: SVGSVGElement | null, entry: SheetEntry, clientX: number, clientY: number) => {
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const SW = entry.sheet.sheetW;
    const SH = entry.sheet.sheetH;
    const p = mirrorPoint(svgPt.x, svgPt.y, SW, SH, settings.nestFrom);
    return { x: roundMm2(p.x), y: roundMm2(p.y) };
  };

  const clientDeltaToCanon = (svg: SVGSVGElement | null, dxClient: number, dyClient: number) => {
    if (!svg) return { dx: 0, dy: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { dx: 0, dy: 0 };
    const inv = ctm.inverse();
    const dxSvg = dxClient * inv.a + dyClient * inv.c;
    const dySvg = dxClient * inv.b + dyClient * inv.d;
    return mirrorDelta(dxSvg, dySvg, settings.nestFrom);
  };

  const sheetsWithHoles = entries.filter((e) => e.holes.length > 0).length;
  const totalWarnSheets = entries.filter((e) => e.warnCount > 0).length;
  const activeClampAxis: "X" | "Y" =
    activeEntry?.group.clampAxis ?? (settings.nestDirection === "Y" ? "Y" : "X");

  if (entries.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-slate-50/70 dark:bg-[#070b12]">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-4 py-3">
          <div className="flex items-center gap-2">
            <Crosshair size={15} className="text-sky-600 dark:text-sky-400 shrink-0" />
            <h1 className="font-display text-[15px] font-semibold text-ink-100">Sheet &amp; Clamp Holes</h1>
          </div>
          <div className="flex items-center gap-2">
            <Btn size="sm" variant="default" onClick={onGoToNesting}>
              <ArrowLeft size={12} /> Sheet Nesting
            </Btn>
            <Btn size="sm" variant="ok" onClick={onGoToCnc}>
              CNC Output <ArrowRight size={12} />
            </Btn>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] p-8 text-center">
            <Crosshair size={28} className="mx-auto mb-3 text-ink-400" />
            <h2 className="text-[15px] font-semibold text-ink-100">No Nested Sheets Yet</h2>
            <p className="mt-1.5 text-[12.5px] text-ink-400">
              Run Sheet Nesting first to review sheets one by one, move or re-nest parts by hand, and place clamp holes before CNC Output.
            </p>
            <div className="mt-5 flex justify-center">
              <Btn variant="ok" onClick={onGoToNesting}>
                Go to Sheet Nesting
              </Btn>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50/70 dark:bg-[#070b12]">
      {/* PRIMARY HEADER & SHEET NAVIGATION BAR */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {viewLayout === "sheet" && activeEntry ? (
            <>
              <div className="inline-flex items-center rounded-[4px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateSheet(-1)}
                  disabled={activeEntry.flatIndex <= 0}
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.1] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  aria-label="Previous sheet"
                  title="Previous sheet (Left Arrow)"
                >
                  <ArrowLeft size={13} />
                </button>
                <select
                  aria-label="Select sheet"
                  value={activeEntry.flatIndex}
                  onChange={(e) => jumpToSheet(Number(e.target.value))}
                  className="h-6 bg-transparent px-1.5 font-mono text-[11px] font-semibold tabular-nums text-ink-100 outline-none cursor-pointer"
                >
                  {entries.map((e) => (
                    <option key={e.clampKey} value={e.flatIndex} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      Sheet {e.flatIndex + 1}/{entries.length} · {e.matTitle} {e.sheet.thickness}mm #{e.sheet.index + 1}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => navigateSheet(1)}
                  disabled={activeEntry.flatIndex >= entries.length - 1}
                  className="flex h-6 w-6 items-center justify-center rounded-[3px] text-ink-200 hover:bg-white dark:hover:bg-white/[0.1] disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  aria-label="Next sheet"
                  title="Next sheet (Right Arrow)"
                >
                  <ArrowRight size={13} />
                </button>
              </div>
              <span className="text-[12px] font-mono tabular-nums text-ink-300 whitespace-nowrap">
                <strong className="font-sans font-semibold text-ink-100">{activeEntry.label}</strong>
                {" · "}
                {activeEntry.sheet.sheetW}×{activeEntry.sheet.sheetH}mm
                {" · "}
                {activeEntry.sheet.placed.length} part{activeEntry.sheet.placed.length === 1 ? "" : "s"}
                {" · "}
                {activeEntry.holes.length} hole{activeEntry.holes.length === 1 ? "" : "s"}
              </span>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Crosshair size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <h1 className="font-display text-[14px] font-semibold text-ink-100 whitespace-nowrap">Sheet &amp; Clamp Holes</h1>
              <span className="font-mono text-[11px] tabular-nums text-ink-400 whitespace-nowrap">
                {entries.length} sheets · {sheetsWithHoles} with holes
                {totalWarnSheets > 0 ? ` · ${totalWarnSheets} warning${totalWarnSheets === 1 ? "" : "s"}` : ""}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Segmented Mode Toggle */}
          <div
            role="tablist"
            aria-label="Sheet editor mode"
            className="inline-flex items-center rounded-[4px] border border-slate-200 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.04] p-0.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={editorMode === "move"}
              onClick={() => {
                setViewLayout("sheet");
                handleSwitchMode("move");
              }}
              className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                editorMode === "move"
                  ? "bg-white dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 shadow-sm"
                  : "text-ink-300 hover:text-ink-100"
              }`}
            >
              <Move size={12} /> Move Parts
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={editorMode === "clamps"}
              onClick={() => {
                setViewLayout("sheet");
                handleSwitchMode("clamps");
              }}
              className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                editorMode === "clamps"
                  ? "bg-white dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 shadow-sm"
                  : "text-ink-300 hover:text-ink-100"
              }`}
            >
              <Crosshair size={12} /> Clamp Holes
            </button>
          </div>

          <button
            type="button"
            aria-expanded={trayOpen}
            onClick={() => setTrayOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              unplacedItems.length > 0
                ? "border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                : trayOpen
                  ? "border-sky-500/45 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                  : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] text-ink-200 hover:bg-slate-50 dark:hover:bg-white/[0.08]"
            }`}
            title={trayOpen ? "Fold Unplaced Parts tray" : "Unfold Unplaced Parts tray"}
          >
            <Inbox size={12} /> Unplaced <span className="font-mono tabular-nums">({unplacedItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewLayout((v) => (v === "sheet" ? "grid" : "sheet"))}
            className="inline-flex items-center gap-1 rounded-[4px] border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-ink-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
            title={viewLayout === "sheet" ? "View all sheets grid" : "Return to sheet-by-sheet view"}
          >
            {viewLayout === "sheet" ? <Grid size={12} /> : <Maximize2 size={12} />}
            {viewLayout === "sheet" ? "All Sheets" : "Sheet View"}
          </button>

          <span className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-white/[0.12] hidden sm:inline-block" />

          <Btn size="sm" variant="default" onClick={onGoToNesting} className="whitespace-nowrap">
            <ArrowLeft size={12} /> Nesting
          </Btn>
          <Btn size="sm" variant="ok" onClick={onGoToCnc} className="whitespace-nowrap">
            CNC Output <ArrowRight size={12} />
          </Btn>
        </div>
      </div>

      {/* CONTEXTUAL SUB-TOOLBAR (Sheet-by-sheet mode) */}
      {viewLayout === "sheet" && activeEntry && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#08101c] px-3 py-1.5">
          {editorMode === "clamps" ? (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {activeEntry.eligible && setSettings && (
                <Btn
                  size="sm"
                  variant={clampAddMode ? "warn" : "ok"}
                  onClick={() => setClampAddMode((v) => !v)}
                  title="Sticky mode: stays ON when moving between sheets with ←/→"
                  className="whitespace-nowrap"
                >
                  <Plus size={12} /> {clampAddMode ? "Add Hole: ON (Sticky)" : "Add Hole"}
                </Btn>
              )}
              {setSettings && clampCapable && (
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-200 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={autoEnabled}
                    onChange={(e) => setSettings({ ...settings, qarnawiBottomClampHolesEnabled: e.target.checked })}
                    className="accent-sky-600"
                  />
                  Auto Clamps
                </label>
              )}
              {activeEntry.hasManualOverride && setSettings && (
                <Btn
                  size="sm"
                  variant="ghost"
                  onClick={() => commitManualHoles(activeEntry.clampKey, null)}
                  className="whitespace-nowrap"
                >
                  <RotateCcw size={11} /> Reset Clamps
                </Btn>
              )}
              <span className="font-mono text-[11px] tabular-nums text-ink-300 whitespace-nowrap">
                {activeEntry.toolLabel}
              </span>
              {isIzzat && (
                <span className="text-[11px] text-ink-400 whitespace-nowrap">
                  · 3mm all materials · single T5 phase
                </span>
              )}
              {!clampPilotTool && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap">
                  <AlertTriangle size={12} />
                  {isIzzat
                    ? "Enable T5 Ø4.9mm drill in Settings → Tools to emit holes"
                    : "Enable T4 Ø4mm in Settings → Tools to emit holes"}
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Btn
                size="sm"
                variant="default"
                disabled={!selectedPlaced || !canEditParts}
                onClick={handleRotateSelected}
                title="Rotate selected part 90° (R)"
                className="whitespace-nowrap"
              >
                <RotateCw size={12} /> Rotate 90°
              </Btn>
              <button
                type="button"
                onClick={() => setSnapEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  snapEnabled
                    ? "border-sky-500/45 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                    : "border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] text-ink-300"
                }`}
                title="Snap to margins and adjacent parts"
              >
                <Magnet size={12} /> Snap
              </button>
              <Btn
                size="sm"
                variant="default"
                disabled={!canEditParts}
                onClick={handlePullInside}
                title="Clamp selected part (or all parts) inside safe sheet margins"
                className="whitespace-nowrap"
              >
                Pull Inside
              </Btn>
              {selectedPlaced && canEditParts && (
                <select
                  aria-label="Move selected part to sheet"
                  value=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    if (val === "__new__") {
                      const maxIdx = activeEntry.group.sheets.reduce((m, s) => Math.max(m, s.index), -1);
                      handleMovePartToSheet(maxIdx + 1, true);
                    } else {
                      handleMovePartToSheet(Number(val), false);
                    }
                  }}
                  className="h-7 rounded-[4px] border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0d1522] px-2 text-[11px] font-medium text-ink-100 outline-none cursor-pointer"
                >
                  <option value="">Move to Sheet…</option>
                  {groupSheetEntries
                    .filter((ge) => ge.sheet.index !== activeEntry.sheet.index)
                    .map((ge) => (
                      <option key={ge.clampKey} value={ge.sheet.index}>
                        Sheet #{ge.sheet.index + 1} ({ge.sheet.placed.length} parts)
                      </option>
                    ))}
                  <option value="__new__">+ New Overflow Sheet</option>
                </select>
              )}
              <Btn
                size="sm"
                variant="danger"
                disabled={!selectedPlaced || !canEditParts}
                onClick={handleRemoveSelectedToTray}
                title="Remove part to Unplaced tray (Delete)"
                className="whitespace-nowrap"
              >
                <PackageMinus size={12} /> Remove to Tray
              </Btn>
              <Btn
                size="sm"
                variant="ghost"
                disabled={undoStack.length === 0 || !canEditParts}
                onClick={handleUndo}
                title="Undo last manual edit (Ctrl+Z)"
                className="whitespace-nowrap"
              >
                <Undo2 size={12} /> Undo
              </Btn>
            </div>
          )}

          {/* Right side: notice + zoom */}
          <div className="flex items-center gap-1.5 shrink-0">
            {toast && (
              <span
                className={`text-[11px] font-medium whitespace-nowrap mr-1 ${
                  toast.tone === "warn"
                    ? "text-amber-700 dark:text-amber-300"
                    : toast.tone === "err"
                      ? "text-red-700 dark:text-red-300"
                      : "text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {toast.text}
              </span>
            )}
            <button
              type="button"
              onClick={() => setZoom((v) => Math.max(0.5, Math.round((v - 0.25) * 100) / 100))}
              disabled={zoom <= 0.5}
              className="rounded border border-slate-300 dark:border-white/15 p-1 text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut size={13} />
            </button>
            <span className="min-w-[38px] text-center font-mono text-[11px] tabular-nums text-ink-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((v) => Math.min(4, Math.round((v + 0.25) * 100) / 100))}
              disabled={zoom >= 4}
              className="rounded border border-slate-300 dark:border-white/15 p-1 text-ink-200 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn size={13} />
            </button>
            <Btn size="sm" variant="default" onClick={() => setZoom(1)}>
              Fit
            </Btn>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {viewLayout === "grid" ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {entries.map((entry) => {
                const SW = entry.sheet.sheetW;
                const SH = entry.sheet.sheetH;
                const isCurrent = entry.flatIndex === activeFlatIndex;
                return (
                  <button
                    key={entry.clampKey}
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setSelectedPartKey(null);
                      setActiveFlatIndex(entry.flatIndex);
                      setViewLayout("sheet");
                      // Sticky clampAddMode is intentionally preserved!
                    }}
                    className={`flex flex-col text-left overflow-hidden rounded-lg border bg-white dark:bg-[#0a0f18] p-3 transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-sky-500 ring-1 ring-sky-500/40"
                        : entry.warnCount > 0
                          ? "border-amber-500/55 dark:border-amber-400/50"
                          : "border-slate-200 dark:border-white/10 hover:border-sky-500/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[12.5px] font-semibold text-ink-100 truncate">{entry.label}</span>
                      <span className="font-mono text-[10.5px] text-ink-400 tabular-nums shrink-0">
                        {entry.flatIndex + 1}/{entries.length}
                      </span>
                    </div>
                    <div className="rounded border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-[#060a11] p-1.5">
                      <svg viewBox={`0 0 ${SW} ${SH}`} className="block w-full h-36" aria-label={`Sheet ${entry.flatIndex + 1} preview`}>
                        <rect
                          x={0}
                          y={0}
                          width={SW}
                          height={SH}
                          fill={isDark ? "#111827" : "#faf7f2"}
                          stroke={isDark ? "#334155" : "#cbd5e1"}
                          strokeWidth={4}
                        />
                        {entry.sheet.placed.map((p, i) => {
                          const pos = mirrorRect(p.x + margin, p.y + margin, p.w, p.h, SW, SH, settings.nestFrom);
                          return (
                            <rect
                              key={i}
                              x={pos.x}
                              y={pos.y}
                              width={p.w}
                              height={p.h}
                              fill={isDark ? "rgba(148,163,184,0.24)" : "rgba(100,116,139,0.2)"}
                              stroke={isDark ? "#475569" : "#94a3b8"}
                              strokeWidth={2}
                            />
                          );
                        })}
                        {entry.holes.map((h, hi) => {
                          const pt = mirrorPoint(h.x, h.y, SW, SH, settings.nestFrom);
                          const isWarn = h.warnCloseMm !== undefined;
                          const col = isWarn ? "#ea580c" : h.pilotMode === "t5-pilot" ? "#0284c7" : "#ef4444";
                          return (
                            <g key={hi}>
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={Math.max(18, (h.markerDiameter ?? 10) * 1.8)}
                                fill={col}
                                fillOpacity={isWarn ? 0.28 : 0.16}
                                stroke={col}
                                strokeWidth={5}
                              />
                              <circle cx={pt.x} cy={pt.y} r={10} fill={col} />
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-300 font-mono tabular-nums">
                      <span>{entry.sheet.placed.length} parts</span>
                      <span aria-hidden="true" className="text-ink-400">·</span>
                      <span className={entry.holes.length > 0 ? "text-ink-100 font-semibold" : "text-ink-400"}>
                        {entry.holes.length} hole{entry.holes.length === 1 ? "" : "s"}
                      </span>
                      <span aria-hidden="true" className="text-ink-400">·</span>
                      <span className="text-ink-400">{SW}×{SH}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          activeEntry && (
            <div className="flex flex-1 min-w-0 min-h-0 flex-col">
              {/* Interactive Canvas */}
              <div
                ref={zoomViewportRef}
                className="flex-1 min-h-0 overflow-auto bg-slate-100/85 dark:bg-[#060a11] p-3 flex items-center justify-center"
              >
                {(() => {
                  const SW = activeEntry.sheet.sheetW;
                  const SH = activeEntry.sheet.sheetH;
                  const pad = 80;
                  let minVx = 0;
                  let minVy = 0;
                  let maxVx = SW;
                  let maxVy = SH;
                  let hasOutsideParts = Boolean(activeAudit && activeAudit.outOfBoundsIndices.size > 0);
                  for (const pp of activeEntry.sheet.placed) {
                    const pos = mirrorRect(pp.x + margin, pp.y + margin, pp.w, pp.h, SW, SH, settings.nestFrom);
                    if (pos.x < -0.5 || pos.y < -0.5 || pos.x + pp.w > SW + 0.5 || pos.y + pp.h > SH + 0.5) {
                      hasOutsideParts = true;
                    }
                    if (pos.x - pad < minVx) minVx = pos.x - pad;
                    if (pos.y - pad < minVy) minVy = pos.y - pad;
                    if (pos.x + pp.w + pad > maxVx) maxVx = pos.x + pp.w + pad;
                    if (pos.y + pp.h + pad > maxVy) maxVy = pos.y + pp.h + pad;
                  }
                  const computedVw = Math.ceil(maxVx - minVx);
                  const computedVh = Math.ceil(maxVy - minVy);
                  const fitScale = Math.min(fitBox.w / computedVw, fitBox.h / computedVh);
                  const computedDispW = Math.max(180, Math.round(computedVw * fitScale * zoom));
                  const computedDispH = Math.max(180, Math.round(computedVh * fitScale * zoom));

                  // Freeze scale/viewBox during active part drag so cursor-to-part motion never jitters.
                  const isActivelyDraggingPart = Boolean(partDragPreview);
                  const stage =
                    isActivelyDraggingPart && frozenStageRef.current
                      ? frozenStageRef.current
                      : {
                          minVx: Math.floor(minVx),
                          minVy: Math.floor(minVy),
                          vw: computedVw,
                          vh: computedVh,
                          dispW: computedDispW,
                          dispH: computedDispH,
                        };
                  if (!isActivelyDraggingPart) {
                    frozenStageRef.current = stage;
                  }
                  const anyOutsideLive = hasOutsideParts || Boolean(partDragPreview?.outside);
                  return (
                    <div
                      className={`shrink-0 rounded shadow-md ring-1 ring-slate-300/70 dark:ring-white/12 ${
                        isActivelyDraggingPart ? "overflow-visible relative z-20" : "overflow-hidden"
                      }`}
                      style={{ width: stage.dispW, height: stage.dispH }}
                    >
                      <svg
                        viewBox={`${stage.minVx} ${stage.minVy} ${stage.vw} ${stage.vh}`}
                        width={stage.dispW}
                        height={stage.dispH}
                        className={`block touch-none select-none ${
                          isActivelyDraggingPart ? "overflow-visible" : ""
                        } ${
                          editorMode === "clamps" && clampAddMode
                            ? holeHoverPreview && !holeHoverPreview.check.ok
                              ? "cursor-not-allowed"
                              : "cursor-crosshair"
                            : ""
                        }`}
                        onPointerMove={(e) => {
                          if (editorMode === "clamps" && clampAddMode && activeEntry.eligible && !holeDragRef.current) {
                            const pt = clientToCanon(e.currentTarget, activeEntry, e.clientX, e.clientY);
                            if (pt) {
                              setHoleHoverPreview({ x: pt.x, y: pt.y, check: validateClampPoint(activeEntry, pt.x, pt.y) });
                            }
                          }
                        }}
                        onPointerLeave={() => {
                          if (holeHoverPreview) setHoleHoverPreview(null);
                        }}
                        onClick={(e) => {
                          if (editorMode === "clamps") {
                            if (!clampAddMode || !activeEntry.eligible || !setSettings) return;
                            const pt = clientToCanon(e.currentTarget, activeEntry, e.clientX, e.clientY);
                            if (!pt) return;
                            const check = validateClampPoint(activeEntry, pt.x, pt.y);
                            if (!check.ok) {
                              showNotice(check.message ?? "Blocked clamp-hole location.", "err");
                              return;
                            }
                            const next = activeEntry.holes.map((h) => ({
                              x: h.x,
                              y: h.y,
                              ...(h.side ? { side: h.side } : {}),
                            }));
                            next.push({ x: pt.x, y: pt.y, side: pt.x <= pt.y ? "left" : "bottom" });
                            commitManualHoles(activeEntry.clampKey, next);
                          } else {
                            setSelectedPartKey(null);
                          }
                        }}
                      >
                        {/* Neutral outer staging apron */}
                        {(anyOutsideLive || stage.minVx < 0 || stage.minVy < 0 || stage.vw > SW || stage.vh > SH) && (
                          <rect
                            x={stage.minVx}
                            y={stage.minVy}
                            width={stage.vw}
                            height={stage.vh}
                            fill={isDark ? "#060a11" : "#f1f5f9"}
                          />
                        )}
                        {/* Sheet board outline */}
                        <rect
                          x={0}
                          y={0}
                          width={SW}
                          height={SH}
                          fill={isDark ? "#0f172a" : "#fcfaf6"}
                          stroke={anyOutsideLive ? "#ef4444" : isDark ? "#475569" : "#94a3b8"}
                          strokeWidth={anyOutsideLive ? 5 : 3}
                          strokeDasharray={anyOutsideLive ? "10 6" : undefined}
                        />

                        {/* Parts Layer: interactive in Move Parts mode, locked in Clamp Holes mode */}
                        <g pointerEvents={editorMode === "move" ? "auto" : "none"} opacity={editorMode === "move" ? 1 : 0.7}>
                          {activeEntry.sheet.placed.map((pp, i) => {
                            const key = pp.instanceKey ?? `p-${i}`;
                            const isSelected = editorMode === "move" && key === selectedPartKey;
                            const isDragging = partDragPreview?.key === key;
                            const drawX = isDragging ? partDragPreview!.x : pp.x;
                            const drawY = isDragging ? partDragPreview!.y : pp.y;
                            const pos = mirrorRect(drawX + margin, drawY + margin, pp.w, pp.h, SW, SH, settings.nestFrom);
                            const isOut =
                              (isDragging && partDragPreview!.outside) ||
                              Boolean(activeAudit?.outOfBoundsIndices.has(i));
                            const isBad =
                              isOut ||
                              (isDragging && partDragPreview!.blocked) ||
                              Boolean(activeAudit?.collidingIndices.has(i));
                            const fill = isOut
                              ? "rgba(239,68,68,0.28)"
                              : isBad
                                ? isDark ? "rgba(239,68,68,0.28)" : "rgba(239,68,68,0.2)"
                                : isSelected
                                  ? isDark ? "rgba(56,189,248,0.28)" : "rgba(14,165,233,0.22)"
                                  : isDark ? "rgba(100,116,139,0.26)" : "rgba(148,163,184,0.22)";
                            const stroke = isBad
                              ? "#ef4444"
                              : isSelected
                                ? isDark ? "#38bdf8" : "#0284c7"
                                : "#64748b";
                            return (
                              <g
                                key={key}
                                style={{ cursor: editorMode === "move" && canEditParts ? (isDragging ? "grabbing" : "grab") : "default" }}
                                onClick={(e) => {
                                  if (editorMode !== "move") return;
                                  e.stopPropagation();
                                  setSelectedPartKey(key);
                                }}
                                onPointerDown={(e) => {
                                  if (editorMode !== "move" || !canEditParts || e.button !== 0) return;
                                  e.stopPropagation();
                                  setSelectedPartKey(key);
                                  e.currentTarget.setPointerCapture?.(e.pointerId);
                                  frozenStageRef.current = stage;
                                  partDragRef.current = {
                                    key,
                                    pointerId: e.pointerId,
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: pp.x,
                                    origY: pp.y,
                                    w: pp.w,
                                    h: pp.h,
                                  };
                                  const initCheck = checkPartClearance(activeEntry.sheet, key, pp.x, pp.y, pp.w, pp.h, activeClampAxis);
                                  setPartDragPreview({ key, x: pp.x, y: pp.y, blocked: initCheck.blocked, outside: initCheck.outside });
                                }}
                                onPointerMove={(e) => {
                                  const d = partDragRef.current;
                                  if (!d || d.key !== key || d.pointerId !== e.pointerId) return;
                                  e.stopPropagation();
                                  const delta = clientDeltaToCanon(
                                    e.currentTarget.ownerSVGElement,
                                    e.clientX - d.startClientX,
                                    e.clientY - d.startClientY,
                                  );
                                  const snapped = computeSnappedPos(
                                    activeEntry.sheet,
                                    key,
                                    d.origX + delta.dx,
                                    d.origY + delta.dy,
                                    d.w,
                                    d.h,
                                    activeClampAxis,
                                  );
                                  const check = checkPartClearance(activeEntry.sheet, key, snapped.x, snapped.y, d.w, d.h, activeClampAxis);
                                  setPartDragPreview({ key, x: snapped.x, y: snapped.y, blocked: check.blocked, outside: check.outside });
                                }}
                                onPointerUp={(e) => {
                                  const d = partDragRef.current;
                                  if (!d || d.key !== key || d.pointerId !== e.pointerId) return;
                                  e.stopPropagation();
                                  try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch {}
                                  const delta = clientDeltaToCanon(
                                    e.currentTarget.ownerSVGElement,
                                    e.clientX - d.startClientX,
                                    e.clientY - d.startClientY,
                                  );
                                  const snapped = computeSnappedPos(
                                    activeEntry.sheet,
                                    key,
                                    d.origX + delta.dx,
                                    d.origY + delta.dy,
                                    d.w,
                                    d.h,
                                    activeClampAxis,
                                  );
                                  const check = checkPartClearance(activeEntry.sheet, key, snapped.x, snapped.y, d.w, d.h, activeClampAxis);
                                  partDragRef.current = null;
                                  setPartDragPreview(null);
                                  if (Math.abs(snapped.x - d.origX) > 0.05 || Math.abs(snapped.y - d.origY) > 0.05) {
                                    const deg = effectiveRotDeg(pp);
                                    commitPlacementsWithUndo((prev) => ({
                                      ...prev,
                                      [key]: {
                                        ...(prev[key] ?? {}),
                                        sheetIndex: activeEntry.sheet.index,
                                        x: snapped.x,
                                        y: snapped.y,
                                        rotated: deg === 90 || deg === 270,
                                        rotDeg: deg,
                                        unplaced: false,
                                      },
                                    }));
                                    if (check.outside) {
                                      showNotice("Part parked outside sheet — return inside before CNC export.", "err");
                                    } else if (check.blocked) {
                                      showNotice(`Clearance conflict (min gap ${check.gap.toFixed(2)}mm).`, "warn");
                                    }
                                  }
                                }}
                              >
                                <rect
                                  x={pos.x}
                                  y={pos.y}
                                  width={pp.w}
                                  height={pp.h}
                                  fill={fill}
                                  stroke={stroke}
                                  strokeWidth={isSelected || isOut ? 4 : 2}
                                  strokeDasharray={isBad ? "10 6" : undefined}
                                />
                                <text
                                  x={pos.x + pp.w / 2}
                                  y={pos.y + pp.h / 2}
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fill={isOut ? "#b91c1c" : isDark ? "#e2e8f0" : "#1e293b"}
                                  fontSize={Math.max(12, Math.min(28, Math.min(pp.w, pp.h) * 0.14))}
                                  fontFamily="JetBrains Mono, monospace"
                                  pointerEvents="none"
                                >
                                  {pp.part.partNumber ? `#${pp.part.partNumber} ` : ""}
                                  {pp.part.name.slice(0, 18)}
                                </text>
                                {isOut && (
                                  <g pointerEvents="none">
                                    <rect
                                      x={pos.x + pp.w / 2 - 28}
                                      y={pos.y - 26}
                                      width={56}
                                      height={22}
                                      rx={4}
                                      fill="#ef4444"
                                    />
                                    <text
                                      x={pos.x + pp.w / 2}
                                      y={pos.y - 11}
                                      textAnchor="middle"
                                      fill="#ffffff"
                                      fontSize={13}
                                      fontWeight="800"
                                      fontFamily="JetBrains Mono, monospace"
                                    >
                                      OUT
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          })}
                        </g>

                        {/* Clamp Holes Layer: interactive in Clamp Holes mode, subtle reference in Move Parts mode */}
                        <g pointerEvents={editorMode === "clamps" ? "auto" : "none"} opacity={editorMode === "clamps" ? 1 : 0.45}>
                          {activeEntry.holes.map((h, idx) => {
                            const isHoleDragging = holeDragPreview?.idx === idx;
                            const liveX = isHoleDragging ? holeDragPreview!.x : h.x;
                            const liveY = isHoleDragging ? holeDragPreview!.y : h.y;
                            const pt = mirrorPoint(liveX, liveY, SW, SH, settings.nestFrom);
                            const dragBlocked = isHoleDragging && !holeDragPreview!.check.ok;
                            const isWarn = h.warnCloseMm !== undefined;
                            const col = dragBlocked
                              ? "#ef4444"
                              : isWarn
                                ? "#ea580c"
                                : h.pilotMode === "t5-pilot"
                                  ? "#0284c7"
                                  : "#ef4444";
                            const outerR = Math.max(8, (h.markerDiameter ?? 10) / 2);
                            const innerR = Math.max(2, h.diameter / 2);
                            return (
                              <g
                                key={`hole-${idx}`}
                                style={{
                                  cursor: editorMode === "clamps"
                                    ? clampAddMode
                                      ? "crosshair"
                                      : dragBlocked
                                        ? "not-allowed"
                                        : "grab"
                                    : "default",
                                }}
                                onPointerDown={(e) => {
                                  if (editorMode !== "clamps" || clampAddMode || !setSettings || e.button !== 0) return;
                                  e.stopPropagation();
                                  e.currentTarget.setPointerCapture?.(e.pointerId);
                                  holeDragRef.current = { idx, pointerId: e.pointerId };
                                  setHoleDragPreview({ idx, x: h.x, y: h.y, check: validateClampPoint(activeEntry, h.x, h.y) });
                                }}
                                onPointerMove={(e) => {
                                  const d = holeDragRef.current;
                                  if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                                  e.stopPropagation();
                                  const nextPt = clientToCanon(e.currentTarget.ownerSVGElement, activeEntry, e.clientX, e.clientY);
                                  if (nextPt) {
                                    setHoleDragPreview({ idx, x: nextPt.x, y: nextPt.y, check: validateClampPoint(activeEntry, nextPt.x, nextPt.y) });
                                  }
                                }}
                                onPointerUp={(e) => {
                                  const d = holeDragRef.current;
                                  if (!d || d.idx !== idx || d.pointerId !== e.pointerId) return;
                                  e.stopPropagation();
                                  try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch {}
                                  const nextPt = clientToCanon(e.currentTarget.ownerSVGElement, activeEntry, e.clientX, e.clientY);
                                  holeDragRef.current = null;
                                  setHoleDragPreview(null);
                                  if (nextPt) {
                                    const check = validateClampPoint(activeEntry, nextPt.x, nextPt.y);
                                    if (!check.ok) {
                                      showNotice(`${check.message ?? "Blocked clamp-hole location"} — reverted.`, "err");
                                      return;
                                    }
                                    const base = activeEntry.holes.map((ch) => ({
                                      x: ch.x,
                                      y: ch.y,
                                      ...(ch.side ? { side: ch.side } : {}),
                                    }));
                                    base[idx] = { ...base[idx], x: nextPt.x, y: nextPt.y };
                                    commitManualHoles(activeEntry.clampKey, base);
                                  }
                                }}
                                onContextMenu={(e) => {
                                  if (editorMode !== "clamps" || !setSettings) return;
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const next = activeEntry.holes
                                    .filter((_, i) => i !== idx)
                                    .map((ch) => ({ x: ch.x, y: ch.y, ...(ch.side ? { side: ch.side } : {}) }));
                                  commitManualHoles(activeEntry.clampKey, next);
                                }}
                              >
                                <title>
                                  {isWarn
                                    ? `Hole #${idx + 1}: ${h.warnCloseMm!.toFixed(1)}mm center offset (<${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm) · Drag to move, right-click to delete`
                                    : `Hole #${idx + 1} (${Math.round(h.x)}, ${Math.round(h.y)}) · Drag to move, right-click to delete`}
                                </title>
                                <circle cx={pt.x} cy={pt.y} r={Math.max(outerR + 8, 20)} fill="transparent" />
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={outerR}
                                  fill={col}
                                  fillOpacity={dragBlocked || isWarn ? 0.28 : 0.14}
                                  stroke={col}
                                  strokeWidth={dragBlocked ? 3.5 : 2.5}
                                  strokeDasharray="4 3"
                                />
                                {dragBlocked ? (
                                  <g stroke="#ef4444" strokeWidth={3} strokeLinecap="round" pointerEvents="none">
                                    <line x1={pt.x - 7} y1={pt.y - 7} x2={pt.x + 7} y2={pt.y + 7} />
                                    <line x1={pt.x + 7} y1={pt.y - 7} x2={pt.x - 7} y2={pt.y + 7} />
                                  </g>
                                ) : (
                                  <circle cx={pt.x} cy={pt.y} r={innerR} fill={col} />
                                )}
                                <text
                                  x={pt.x + outerR + 6}
                                  y={pt.y + 4}
                                  fill={col}
                                  fontSize={14}
                                  fontWeight="700"
                                  fontFamily="JetBrains Mono, monospace"
                                  pointerEvents="none"
                                >
                                  #{idx + 1}
                                </text>
                              </g>
                            );
                          })}
                          {/* Live Add-Hole Hover Preview Ring */}
                          {editorMode === "clamps" && clampAddMode && holeHoverPreview && !holeDragPreview && (() => {
                            const pt = mirrorPoint(holeHoverPreview.x, holeHoverPreview.y, SW, SH, settings.nestFrom);
                            const valid = holeHoverPreview.check.ok;
                            const col = valid ? "#10b981" : "#ef4444";
                            const outerR = Math.max(12, holeHoverPreview.check.requiredMm);
                            return (
                              <g pointerEvents="none">
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={outerR}
                                  fill={col}
                                  fillOpacity={valid ? 0.16 : 0.22}
                                  stroke={col}
                                  strokeWidth={2.5}
                                  strokeDasharray={valid ? undefined : "6 4"}
                                />
                                {valid ? (
                                  <circle cx={pt.x} cy={pt.y} r={3.5} fill={col} />
                                ) : (
                                  <g stroke="#ef4444" strokeWidth={3} strokeLinecap="round">
                                    <line x1={pt.x - 6} y1={pt.y - 6} x2={pt.x + 6} y2={pt.y + 6} />
                                    <line x1={pt.x + 6} y1={pt.y - 6} x2={pt.x - 6} y2={pt.y + 6} />
                                  </g>
                                )}
                                {!valid && holeHoverPreview.check.message && (
                                  <g>
                                    <rect
                                      x={pt.x + outerR + 8}
                                      y={pt.y - 12}
                                      width={Math.max(96, holeHoverPreview.check.message.length * 7.5 + 16)}
                                      height={22}
                                      rx={4}
                                      fill="#ef4444"
                                    />
                                    <text
                                      x={pt.x + outerR + 16}
                                      y={pt.y + 3}
                                      fill="#ffffff"
                                      fontSize={12}
                                      fontWeight="700"
                                      fontFamily="JetBrains Mono, monospace"
                                    >
                                      {holeHoverPreview.check.message}
                                    </text>
                                  </g>
                                )}
                              </g>
                            );
                          })()}
                        </g>
                      </svg>
                    </div>
                  );
                })()}
              </div>

              {/* BOTTOM READOUT STRIP */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18] px-3 py-1.5 text-[11px]">
                {editorMode === "clamps" ? (
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 text-ink-400 whitespace-nowrap">
                      <Lock size={11} /> Parts locked
                    </span>
                    <span aria-hidden="true" className="text-ink-400">·</span>
                    {activeEntry.holes.length === 0 ? (
                      <span className="text-ink-400">
                        {activeEntry.eligible
                          ? clampAddMode
                            ? "Click anywhere on the sheet to add a clamp hole. Switching sheets keeps Add Hole ON."
                            : "No clamp holes yet. Click Add Hole to place holes by hand."
                          : !clampPilotTool
                            ? isIzzat
                              ? "Enable T5 Ø4.9mm drill in Settings → Tools."
                              : "Enable T4 Ø4mm tool in Settings → Tools."
                            : `Sheet thickness (${activeEntry.sheet.thickness}mm) must exceed ${activeEntry.pilotDepth}mm depth.`}
                      </span>
                    ) : (
                      activeEntry.holes.map((h, idx) => {
                        const isWarn = h.warnCloseMm !== undefined;
                        return (
                          <span
                            key={`hole-row-${idx}`}
                            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono tabular-nums ${
                              isWarn
                                ? "border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                                : "border-slate-200 bg-slate-50 text-ink-200 dark:border-white/12 dark:bg-white/[0.04]"
                            }`}
                          >
                            <strong>#{idx + 1}</strong>
                            <span>X{Math.round(h.x)} Y{Math.round(h.y)}</span>
                            {isWarn && <span title={`Closer than ${QARNAWI_CLAMP_MIN_CENTER_OFFSET}mm`}>⚠{h.warnCloseMm!.toFixed(1)}mm</span>}
                            {setSettings && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = activeEntry.holes
                                    .filter((_, i) => i !== idx)
                                    .map((ch) => ({ x: ch.x, y: ch.y, ...(ch.side ? { side: ch.side } : {}) }));
                                  commitManualHoles(activeEntry.clampKey, next);
                                }}
                                className="text-red-600 hover:text-red-700 dark:text-red-400 cursor-pointer"
                                aria-label={`Delete hole ${idx + 1}`}
                                title="Delete hole"
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-ink-300 min-w-0">
                    {selectedPlaced ? (
                      <>
                        <span className="font-sans font-semibold text-ink-100 truncate max-w-[200px]">
                          {selectedPlaced.pp.part.partNumber ? `#${selectedPlaced.pp.part.partNumber} ` : ""}
                          {selectedPlaced.pp.part.name}
                        </span>
                        <span aria-hidden="true" className="text-ink-400">·</span>
                        <span>X{roundMm2(selectedPlaced.pp.x)} Y{roundMm2(selectedPlaced.pp.y)}</span>
                        <span aria-hidden="true" className="text-ink-400">·</span>
                        <span>{roundMm2(selectedPlaced.pp.w)}×{roundMm2(selectedPlaced.pp.h)}mm</span>
                        <span aria-hidden="true" className="text-ink-400">·</span>
                        <span>{effectiveRotDeg(selectedPlaced.pp)}°</span>
                      </>
                    ) : (
                      <span className="font-sans text-ink-400">
                        Select any part to drag, nudge (Arrows), rotate (R), move across sheets, or remove to tray.
                      </span>
                    )}
                    <span aria-hidden="true" className="text-ink-400">·</span>
                    <span
                      className={
                        activeAudit && activeAudit.outOfBoundsIndices.size > 0
                          ? "text-red-700 dark:text-red-400 font-semibold"
                          : activeAudit && activeAudit.collidingIndices.size > 0
                            ? "text-amber-700 dark:text-amber-300 font-semibold"
                            : "text-emerald-700 dark:text-emerald-300"
                      }
                    >
                      {activeAudit && activeAudit.outOfBoundsIndices.size > 0
                        ? `${activeAudit.outOfBoundsIndices.size} outside sheet — return inside before CNC export`
                        : activeAudit && activeAudit.collidingIndices.size > 0
                          ? `${activeAudit.collidingIndices.size} overlap`
                          : `Clearance ≥${activeGapMm.toFixed(2)}mm OK`}
                    </span>
                  </div>
                )}

                <span className="text-ink-400 font-mono tabular-nums whitespace-nowrap hidden md:inline">
                  {activeEntry.flatIndex + 1}/{entries.length}
                </span>
              </div>
            </div>
          )
        )}

        {/* COLLAPSIBLE UNPLACED PARTS TRAY */}
        {!trayOpen && editorMode === "move" && (
          <button
            type="button"
            onClick={() => setTrayOpen(true)}
            aria-label={`Unfold Unplaced Parts (${unplacedItems.length})`}
            title={`Unfold Unplaced Parts (${unplacedItems.length})`}
            className={`w-9 shrink-0 flex flex-col items-center justify-center gap-2 border-l border-slate-200 dark:border-white/10 cursor-pointer transition-colors ${
              unplacedItems.length > 0
                ? "bg-amber-50/90 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/60"
                : "bg-white text-ink-300 hover:bg-slate-50 hover:text-ink-100 dark:bg-[#0a0f18] dark:hover:bg-white/[0.05]"
            }`}
          >
            <ChevronLeft size={14} className="shrink-0" />
            <Inbox size={13} className="shrink-0" />
            <span className="text-[11px] font-semibold whitespace-nowrap tracking-wide [writing-mode:vertical-rl] rotate-180">
              Unplaced ({unplacedItems.length})
            </span>
          </button>
        )}
        {trayOpen && (
          <aside className="w-72 shrink-0 flex flex-col border-l border-slate-200 dark:border-white/10 bg-white dark:bg-[#0a0f18]">
            <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-3 py-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Inbox size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-[12.5px] font-semibold text-ink-100 whitespace-nowrap">
                  Unplaced Parts <span className="font-mono tabular-nums text-ink-400">({unplacedItems.length})</span>
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {unplacedItems.length > 0 && canEditParts && (
                  <button
                    type="button"
                    onClick={handleRestoreAllUnplaced}
                    className="text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Restore All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTrayOpen(false)}
                  aria-label="Fold Unplaced Parts tray"
                  title="Fold Unplaced Parts tray"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-slate-200 dark:border-white/10 text-ink-300 hover:bg-slate-100 hover:text-ink-100 dark:hover:bg-white/[0.08] cursor-pointer transition-colors"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
              {unplacedItems.length === 0 ? (
                <div className="p-4 text-[12px] text-ink-400">
                  No parked parts. Select a part in <strong className="text-ink-200">Move Parts</strong> mode and click{" "}
                  <strong className="text-ink-200">Remove to Tray</strong> to re-nest it by hand onto any sheet.
                </div>
              ) : (
                unplacedItems.map((item) => {
                  const compatible = activeEntry ? item.groupKey === activeEntry.group.key : false;
                  const matchingSheet = entries.find((e) => e.group.key === item.groupKey);
                  return (
                    <div key={item.instanceKey} className="p-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-semibold text-ink-100 truncate">
                            {item.partNumber ? `#${item.partNumber} ` : ""}
                            {item.name}
                          </div>
                          <div className="font-mono text-[10.5px] tabular-nums text-ink-400">
                            {item.w}×{item.h}mm · {item.matTitle} {item.thickness}mm
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {compatible && activeEntry ? (
                          <Btn
                            size="sm"
                            variant="ok"
                            disabled={!canEditParts}
                            onClick={() => handlePlaceUnplacedOnCurrentSheet(item)}
                            className="w-full justify-center whitespace-nowrap"
                          >
                            Place on Sheet #{activeEntry.sheet.index + 1}
                          </Btn>
                        ) : matchingSheet ? (
                          <Btn
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setViewLayout("sheet");
                              jumpToSheet(matchingSheet.flatIndex);
                            }}
                            className="w-full justify-center whitespace-nowrap"
                          >
                            Go to {item.matTitle} {item.thickness}mm
                          </Btn>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
