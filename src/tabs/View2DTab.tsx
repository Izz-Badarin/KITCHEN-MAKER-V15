import { useEffect, useMemo, useRef, useState } from "react";
import { AlignHorizontalJustifyStart, AlertTriangle, Eye, EyeOff, FileImage, Layers2, Maximize2, Paintbrush, RotateCcw, RotateCw, Ruler, X, ZoomIn, ZoomOut } from "lucide-react";
import type { Cabinet, CabinetRun, PanelItem, ProjectInfo, Settings } from "../types";
import { appliedBackThickness, appliedFrontThickness, backThkOf, boxHeight, collectDoorObstacleBands, columnFaceWidth, columnHasDrawers, columnLayout, coverPanelDims, doorDims, drawerBank, effectiveHasBack, effectiveHingeCount, hingeCupYs, isCorner, isNarrowEmptyCabinet, kickH, mdfBanded, railShelfYs, resolveCabinetBackPlan, resolveHiddenDrawerBox, resolvedBottomRailDepth, resolvedTopRailDepth, solveMdfHingePositions, stackOn, stackedHeights, totalCabinetDepth } from "../lib/model";
import { manualShelfPositions } from "../lib/editCabinet";
import { resolveCabinetShelfSettings } from "../lib/polyboard";
import { computeGridRunShelfAlignment } from "../lib/cabinetGrid";
import { filterVisibleCabinets, getCabinetGroups } from "../lib/cabinetGroups";
import { Btn, Empty } from "../components/ui";
import { CabinetMaterialStudio } from "../components/CabinetMaterialStudio";
import { downloadRaw, frontElevationDxf, frontElevationHtml, openPrintWindow } from "../lib/export";
import { layoutCabs, panelPositions, type CabPos } from "../lib/layout2d";
import { CATALOG_DRAG_MIME, findCatalogPreset, type CatalogDragPayload } from "../lib/catalog";
import { useDebounced } from "../lib/useDebounced";
import { useUiTheme, type UiTheme } from "../lib/theme";
import { sanitizeSvgMarkup } from "../lib/sanitizeSvg";
import { plyMaterialOf } from "../lib/defaults";
import { getCabinetTypeInfo, getCabinetTypeLabel, getCabinetTypePrintLabel } from "../lib/workshopTypes";
import { contrastTextForHex, findCabinetFinishPreset, primaryCabinetDoorMaterial } from "../lib/cabinetFinishes";
import { resolveElevationMove, type Box2D } from "../lib/cabinetCollision";
import {
  clientToSvgPoint,
  computeSectionClearGaps,
  computeZoomedViewBox,
  DEFAULT_SVG_ZOOM,
  extractSvgBaseViewBox,
  getMeetMapping,
  rewriteSvgViewBox,
  zoomSvgAtClientPoint,
  type SvgZoomState,
} from "../lib/svgZoom";

/* layout math (shared by the renderer, drag hit-testing AND the dimensioned
   elevation export) — pure functions live in lib/layout2d, re-exported here
   for existing importers and the geometry tests */
export { layoutCabs, panelPositions, type CabPos };

type DragGuides = { vx?: number; vy?: number; label?: string };

interface ViewMetrics {
  W: number;
  H: number;
  sc: number; // px per mm
  base: number; // svg y of the floor
  left: number; // svg x of minX
  minX: number; // leftmost mm
}

function viewMetrics(pos: CabPos[], extra?: { maxX?: number; maxH?: number }): ViewMetrics {
  const padL = 110, padB = 110, padT = 70, W = 1400, H = 720;
  // any NaN here (corrupt panel/cab layout) would NaN the whole viewBox —
  // non-finite extras are ignored, and the result is clamped to finite
  const fx = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const minXRaw = Math.min(...pos.map((p) => p.x), 0);
  const maxXRaw = Math.max(...pos.map((p) => p.x + p.cab.width), fx(extra?.maxX), 1);
  const maxHRaw = Math.max(...pos.map((p) => p.cab.height), fx(extra?.maxH), 1);
  const minX = Number.isFinite(minXRaw) ? minXRaw : 0;
  const maxX = Number.isFinite(maxXRaw) ? maxXRaw : 1000;
  const maxH = Number.isFinite(maxHRaw) ? maxHRaw : 1000;
  const totalW = Math.max(1, maxX - minX);
  const sc = Math.min((W - padL - 60) / Math.max(totalW, 1), (H - padT - padB) / maxH);
  const base = H - padB;
  const left = padL + (W - padL - 60 - totalW * sc) / 2;
  return { W, H, sc, base, left, minX };
}

/** Controlled mm input that stays in sync with drags/sticks and has ±5 steppers. */
function PosInput({ value, onCommit, label }: { value: number; onCommit: (n: number) => void; label: string }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  return (
    <span className="inline-flex items-center gap-0.5">
      <span className="text-ink-400">{label}</span>
      <input
        className="!w-[56px] !py-0 !px-1 text-[10.5px]"
        value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const n = parseFloat(e.target.value);
          if (isFinite(n)) onCommit(n);
        }}
      />
      <span className="inline-flex flex-col leading-none">
        <button className="text-[8px] text-ink-300 hover:text-amber-600 dark:hover:text-amber-300" onClick={() => onCommit(value + 5)}>▲</button>
        <button className="text-[8px] text-ink-300 hover:text-amber-600 dark:hover:text-amber-300" onClick={() => onCommit(Math.max(0, value - 5))}>▼</button>
      </span>
    </span>
  );
}

export function View2DTab({
  cabinets,
  settings,
  setSettings,
  setCabinets,
  panels = [],
  setPanels,
  selectedId = null,
  onSelectCabinet,
  onDropCatalogPreset,
  project,
  onToggleGroupVisible,
  onSetAllGroupsVisible,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  setCabinets: (fn: (c: Cabinet[]) => Cabinet[]) => void;
  panels?: PanelItem[];
  setPanels?: (fn: (p: PanelItem[]) => PanelItem[]) => void;
  selectedId?: string | null;
  onSelectCabinet?: (id: string) => void;
  onDropCatalogPreset?: (payload: CatalogDragPayload) => void;
  project?: ProjectInfo;
  onToggleGroupVisible?: (groupId: string) => void;
  onSetAllGroupsVisible?: (visible: boolean) => void;
}) {
  const [tick, setTick] = useState(0);
  const [mode, setMode] = useState<"front" | "side">("front");
  const [sel, setSel] = useState<string[]>([]); // ordered: [0] = A (mover), [1] = B (target)
  const [sideLine, setSideLine] = useState<"bottom" | "top">("bottom");
  const [preview, setPreview] = useState<{ id: string; x: number; y: number; pushed?: Record<string, { x: number; y: number }> } | null>(null);
  const [guides, setGuides] = useState<DragGuides | null>(null);
  const [catalogDragOver, setCatalogDragOver] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [showRunDatums, setShowRunDatums] = useState(true);
  const [viewXform, setViewXform] = useState<SvgZoomState>(DEFAULT_SVG_ZOOM);
  const [spacePan, setSpacePan] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ x0: number; y0: number; panX0: number; panY0: number; unitsPerPx: number; moved: boolean; clearOnClick: boolean } | null>(null);
  const baseVbRef = useRef<{ w: number; h: number }>({ w: 1000, h: 600 });
  useEffect(() => {
    if (selectedId && cabinets.some((c) => c.id === selectedId)) {
      setSel((prev) => (prev[0] === selectedId ? prev : [selectedId]));
    }
  }, [selectedId, cabinets]);
  const selectedCab = useMemo(
    () => cabinets.find((c) => c.id === (sel[0] ?? selectedId)) ?? null,
    [cabinets, sel, selectedId],
  );
  const previewRef = useRef(preview);
  previewRef.current = preview;
  const drag = useRef<{ id: string; x0: number; y0: number; vx0: number; vy0: number; moved: boolean } | null>(null);

  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const svgEl = viewportRef.current?.querySelector("svg") ?? null;
    const rect = svgEl ? svgEl.getBoundingClientRect() : viewportRef.current?.getBoundingClientRect() ?? null;
    const { w: baseW, h: baseH } = baseVbRef.current;
    setViewXform((prev) => zoomSvgAtClientPoint(prev, factor, baseW, baseH, rect, clientX, clientY));
  };
  const resetZoom = () => setViewXform(DEFAULT_SVG_ZOOM);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [cabinets.length, panels.length, mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.code === "Space" && !e.repeat) setSpacePan(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePan(false);
    };
    const onBlur = () => setSpacePan(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
  const dSettings = useDebounced(settings, 160);
  const theme = useUiTheme();
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const visibleCabinets = useMemo(
    () => filterVisibleCabinets(cabinets, project?.cabinetGroups),
    [cabinets, project?.cabinetGroups],
  );
  const pos = useMemo(() => layoutCabs(visibleCabinets), [visibleCabinets]);
  const pposMemo = useMemo(() => panelPositions(visibleCabinets, panels), [visibleCabinets, panels]);
  const vm = useMemo(() => viewMetrics(pos, pposMemo.length ? { maxX: Math.max(...pposMemo.map(p=>p.x+p.pn.w)), maxH: Math.max(...pposMemo.map(p=>(p.y??0)+p.pn.h)) } : undefined), [pos, pposMemo]);
  const anyLayout = visibleCabinets.some((c) => c.layout);
  // during a drag the preview position (plus any pushed neighbors) is overlaid
  // straight into the SVG so cabinets never visually merge; commit happens on release
  const curPos = useMemo(
    () =>
      preview
        ? pos.map((p) => {
            if (p.cab.id === preview.id) return { ...p, x: preview.x, y: preview.y };
            const pushed = preview.pushed?.[p.cab.id];
            return pushed ? { ...p, x: pushed.x, y: pushed.y } : p;
          })
        : pos,
    [pos, preview],
  );
  // overlap detection over cabinets AND raw panels (Phase 8) — the dragged
  // preview position is included so the banner updates live while moving
  const allBoxes = useMemo(
    () => [
      ...curPos.map((p) => ({
        id: p.cab.id,
        name: p.cab.name,
        x: p.x,
        y: p.y,
        w: p.cab.width,
        h: p.cab.height,
        z: p.cab.plan && Number.isFinite(p.cab.plan.z) ? p.cab.plan.z : 0,
      })),
      ...pposMemo.map((pp) => ({
        id: pp.pn.id,
        name: pp.pn.name,
        x: pp.x,
        y: pp.y ?? 0,
        w: pp.pn.w,
        h: pp.pn.h,
        z: pp.pn.plan && Number.isFinite(pp.pn.plan.z) ? pp.pn.plan.z : 0,
      })),
    ].filter((b) => Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h)),
    [curPos, pposMemo],
  );
  const overlaps = useMemo(() => overlapBoxes(allBoxes), [allBoxes]);
  const warn = useMemo(() => overlaps.flatMap((o) => [o.a, o.b]), [overlaps]);
  const svg = useMemo(
    () =>
      buildFrontSvg(
        visibleCabinets,
        dSettings,
        {
          override: preview,
          sel,
          guides,
          warn,
          cabinetRuns: project?.cabinetRuns,
          showRunDatums,
        },
        panels,
        theme,
      ),
    [visibleCabinets, dSettings, preview, sel, guides, warn, panels, theme, tick, project?.cabinetRuns, showRunDatums],
  );
  // depth (side) view — read-only true-depth profile of the same arrangement
  const sideSvg = useMemo(() => buildSideSvg(visibleCabinets, dSettings, panels, theme), [visibleCabinets, dSettings, panels, theme, tick]);
  const rawActiveSvg = mode === "front" ? svg : sideSvg;
  const activeBaseVb = useMemo(() => extractSvgBaseViewBox(rawActiveSvg), [rawActiveSvg]);
  baseVbRef.current = activeBaseVb;
  const activeVb = useMemo(
    () => computeZoomedViewBox(activeBaseVb.w, activeBaseVb.h, viewXform),
    [activeBaseVb.w, activeBaseVb.h, viewXform],
  );
  const displaySvg = useMemo(() => rewriteSvgViewBox(rawActiveSvg, activeVb), [rawActiveSvg, activeVb]);
  const safeDisplaySvg = useMemo(() => sanitizeSvgMarkup(displaySvg), [displaySvg]);

  const toElevBoxes = (sourcePos: CabPos[]): Box2D[] =>
    sourcePos.map((p) => ({
      id: p.cab.id,
      x: p.x,
      y: p.y,
      w: p.cab.width,
      h: p.cab.height,
      z: p.cab.plan && Number.isFinite(p.cab.plan.z) ? p.cab.plan.z : 0,
    }));

  const moveCab = (id: string, x: number, y: number, precomputedPushed?: Record<string, { x: number; y: number }>) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return; // a NaN commit blanks 3D
    setCabinets((prev) => {
      const prevPos = layoutCabs(prev);
      const mover = prevPos.find((p) => p.cab.id === id);
      if (!mover) return prev;
      if (precomputedPushed) {
        return prev.map((c) => {
          if (c.id === id) return { ...c, layout: { x: Math.round(x), y: Math.max(0, Math.round(y)) } };
          const pu = precomputedPushed[c.id];
          if (pu) return { ...c, layout: { x: Math.round(pu.x), y: Math.max(0, Math.round(pu.y)) } };
          return c;
        });
      }
      const boxes = toElevBoxes(prevPos);
      const moverBox = boxes.find((b) => b.id === id)!;
      const res = resolveElevationMove(
        moverBox,
        Math.round(x),
        Math.max(0, Math.round(y)),
        boxes.filter((b) => b.id !== id),
        { minY: 0, allowPush: false },
      );
      return prev.map((c) => {
        if (c.id === id) return { ...c, layout: { x: res.x, y: res.y } };
        const pu = res.pushed[c.id];
        if (pu) return { ...c, layout: { x: pu.x, y: pu.y } };
        return c;
      });
    });
  };
  const movePanel = (id: string, x: number, y: number) => {
    if (!setPanels) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return; // a NaN commit blanks 3D
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, layout: { x: Math.round(x), y: Math.round(y) } } : p)));
  };

  const resetAuto = () => {
    setSel([]);
    setPreview(null);
    setGuides(null);
    setCabinets((prev) => prev.map((c) => ({ ...c, layout: null })));
    if (setPanels) setPanels((prev) => prev.map((p) => ({ ...p, layout: null })));
  };
  const floorAll = () => {
    setCabinets((prev) => prev.map((c) => (c.layout ? { ...c, layout: { ...c.layout, y: 0 } } : c)));
    if (setPanels) setPanels((prev) => prev.map((p) => (p.layout ? { ...p, layout: { ...p.layout, y: 0 } } : p)));
  };

  if (cabinets.length === 0 && panels.length === 0)
    return (
      <div className="flex flex-1 min-h-0 flex-col items-center justify-center p-6 bg-ink-900 dark:bg-[#0b121e]">
        <Empty title="No cabinets" sub="Add cabinets (or raw panels) to see the front elevation drawing." icon={<Layers2 size={26} />} />
      </div>
    );

  /* ---- pointer helpers: client px → active zoomed viewBox coords ---- */
  const toView = (e: React.PointerEvent) => {
    const svgEl = (e.currentTarget as HTMLElement).querySelector("svg");
    if (!svgEl) return null;
    const pt = clientToSvgPoint(e.clientX, e.clientY, svgEl.getBoundingClientRect(), activeVb);
    return { vx: pt.x, vy: pt.y };
  };
  const cabAt = (vx: number, vy: number) =>
    pos.find((p) => {
      const sx = vm.left + (p.x - vm.minX) * vm.sc;
      const floorY = vm.base - p.y * vm.sc;
      const topY = floorY - p.cab.height * vm.sc;
      return vx >= sx && vx <= sx + p.cab.width * vm.sc && vy >= topY && vy <= floorY;
    });
  const panelAt = (vx: number, vy: number) => {
    // use pposMemo for hit test
    return pposMemo.find((pp) => {
      const px = vm.left + (pp.x - vm.minX) * vm.sc;
      const py = vm.base - (pp.y ?? 0) * vm.sc - pp.pn.h * vm.sc;
      return vx >= px && vx <= px + pp.pn.w * vm.sc && vy >= py && vy <= py + pp.pn.h * vm.sc;
    });
  };

  const snapDrag = (id: string, nx: number, ny: number): { x: number; y: number; g: DragGuides } => {
    const cab = cabinets.find((c) => c.id === id);
    const pn = panels.find((p) => p.id === id);
    const isPanel = !!pn && !cab;
    const width = isPanel ? pn!.w : cab?.width ?? 0;
    const height = isPanel ? pn!.h : cab?.height ?? 0;
    if (!cab && !pn) return { x: nx, y: ny, g: {} };
    const GRID = 5;
    const TH = 12 / vm.sc; // 12 px snap threshold expressed in mm
    // --- X candidates: edges of other cabinets, then the 5 mm grid ---
    const xc: { v: number; e: number; d: number }[] = [];
    pos.forEach((p) => {
      if (p.cab.id === id) return;
      [p.x, p.x + p.cab.width].forEach((e) => {
        const d1 = Math.abs(nx - e);
        if (d1 <= TH) xc.push({ v: e, e, d: d1 });
        const d2 = Math.abs(nx + width - e);
        if (d2 <= TH) xc.push({ v: e - width, e, d: d2 });
      });
    });
    // also snap to panel edges
    pposMemo.forEach((pp) => {
      if (pp.pn.id === id) return;
      [pp.x, pp.x + pp.pn.w].forEach((e) => {
        const d1 = Math.abs(nx - e);
        if (d1 <= TH) xc.push({ v: e, e, d: d1 });
        const d2 = Math.abs(nx + width - e);
        if (d2 <= TH) xc.push({ v: e - width, e, d: d2 });
      });
    });
    const gx = Math.round(nx / GRID) * GRID;
    if (Math.abs(nx - gx) <= TH) xc.push({ v: gx, e: gx, d: Math.abs(nx - gx) });
    // --- Y candidates: floor touch, stack on top, hang under, edge-align ---
    const yc: { v: number; d: number; kind: "floor" | "stack" | "under" | "edge" }[] = [];
    const tryY = (v: number, kind: "floor" | "stack" | "under" | "edge") => {
      const d = Math.abs(ny - v);
      if (d <= TH) yc.push({ v, d, kind });
    };
    tryY(0, "floor");
    pos.forEach((p) => {
      if (p.cab.id === id) return;
      tryY(p.y + p.cab.height, "stack");
      tryY(p.y - height, "under");
      tryY(p.y, "edge");
      tryY(p.y + p.cab.height - height, "edge");
    });
    pposMemo.forEach((pp) => {
      if (pp.pn.id === id) return;
      const py = pp.y ?? 0;
      tryY(py + pp.pn.h, "stack");
      tryY(py - height, "under");
      tryY(py, "edge");
      tryY(py + pp.pn.h - height, "edge");
    });
    const bx = xc.length ? xc.reduce((m, c) => (c.d < m.d ? c : m)) : null;
    const by = yc.length ? yc.reduce((m, c) => (c.d < m.d ? c : m)) : null;
    // --- one axis by intent: strong touch snaps (floor / stack / under) win,
    //     otherwise the axis with the smaller correction wins, so lifting a
    //     cabinet never yanks it sideways ---
    const strongY = by !== null && by.kind !== "edge";
    let applyX = false;
    let applyY = false;
    if (bx && by) {
      if (strongY) applyY = true;
      else if (bx.d <= by.d) applyX = true;
      else applyY = true;
    } else if (bx) applyX = true;
    else if (by) applyY = true;
    const g: DragGuides = {};
    let x = nx;
    let y = Math.max(0, ny);
    if (applyX && bx) {
      x = bx.v;
      g.vx = bx.e;
    }
    if (applyY && by) {
      y = Math.max(0, by.v);
      g.vy = by.kind === "under" ? by.v + height : by.v;
      g.label = by.kind === "floor" ? "floor" : by.kind === "stack" ? "stack" : by.kind === "under" ? "under" : undefined;
    }
    return { x, y, g };
  };

  const beginPan = (e: React.PointerEvent, clearOnClick: boolean) => {
    const svgEl = (e.currentTarget as HTMLElement).querySelector("svg");
    const rect = svgEl ? svgEl.getBoundingClientRect() : (e.currentTarget as HTMLElement).getBoundingClientRect();
    const { unitsPerPx } = getMeetMapping(rect, activeVb);
    panRef.current = { x0: e.clientX, y0: e.clientY, panX0: viewXform.panX, panY0: viewXform.panY, unitsPerPx, moved: false, clearOnClick };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // Middle mouse or Space+left always pans
    if (e.button === 1 || (e.button === 0 && (spacePan || mode === "side"))) {
      e.preventDefault();
      beginPan(e, false);
      return;
    }
    if (e.button !== 0) return;
    const v = toView(e);
    if (!v) return;
    const hitCab = cabAt(v.vx, v.vy);
    const hitPan = !hitCab ? panelAt(v.vx, v.vy) : null;
    if (!hitCab && !hitPan) {
      // Allow panning by dragging empty canvas; clear selection only on plain click
      beginPan(e, true);
      return;
    }
    if (hitPan) {
      // panel drag – no selection logic for cabinets, but allow dragging
      drag.current = { id: hitPan.pn.id, x0: hitPan.x, y0: hitPan.y ?? 0, vx0: v.vx, vy0: v.vy, moved: false } as any;
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
      return;
    }
    const hit = hitCab!;
    // click = select (A first pick amber, B second pick cyan); the same press
    // also arms a drag which only starts after a 3 px move threshold
    onSelectCabinet?.(hit.cab.id);
    setSel((prev) => {
      if (prev.includes(hit.cab.id)) return prev[0] === hit.cab.id && prev.length === 2 ? [prev[1]] : [];
      return prev.length >= 2 ? [hit.cab.id] : [...prev, hit.cab.id];
    });
    drag.current = { id: hit.cab.id, x0: hit.x, y0: hit.y, vx0: v.vx, vy0: v.vy, moved: false };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture unsupported — drag still works while hovered */
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const pState = panRef.current;
    if (pState) {
      const dx = e.clientX - pState.x0;
      const dy = e.clientY - pState.y0;
      if (!pState.moved && Math.hypot(dx, dy) >= 3) pState.moved = true;
      if (pState.moved) {
        setViewXform((prev) => ({
          ...prev,
          panX: pState.panX0 - dx * pState.unitsPerPx,
          panY: pState.panY0 - dy * pState.unitsPerPx,
        }));
      }
      return;
    }
    const d = drag.current;
    if (!d) return;
    const v = toView(e);
    if (!v) return;
    if (!d.moved) {
      if (Math.hypot(v.vx - d.vx0, v.vy - d.vy0) < 3) return; // still a click
      d.moved = true;
    }
    const dxMm = (v.vx - d.vx0) / vm.sc;
    const dyMm = (v.vy - d.vy0) / vm.sc;
    const s = snapDrag(d.id, d.x0 + dxMm, d.y0 + dyMm);
    const isPanel = panels.some((pp) => pp.id === d.id);
    if (!isPanel) {
      const boxes = toElevBoxes(pos);
      const moverBox = boxes.find((b) => b.id === d.id);
      if (moverBox) {
        const resolved = resolveElevationMove(
          moverBox,
          s.x,
          s.y,
          boxes.filter((b) => b.id !== d.id),
          { minY: 0, allowPush: false },
        );
        const nextGuides: DragGuides = resolved.blocked ? { ...s.g, label: s.g.label ?? "flush stop" } : s.g;
        setPreview({ id: d.id, x: resolved.x, y: resolved.y, pushed: resolved.pushed });
        setGuides(nextGuides);
        return;
      }
    }
    setPreview({ id: d.id, x: s.x, y: s.y });
    setGuides(s.g);
  };
  const endDrag = () => {
    const pState = panRef.current;
    if (pState) {
      panRef.current = null;
      if (!pState.moved && pState.clearOnClick) {
        setSel([]);
      }
      return;
    }
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      const p = previewRef.current;
      if (p && p.id === d.id) {
        const isPanel = panels.some((pp) => pp.id === p.id);
        if (isPanel) movePanel(p.id, p.x, p.y);
        else moveCab(d.id, p.x, p.y, p.pushed);
      }
      setPreview(null);
      setGuides(null);
    }
  };

  /* ---- keyboard: arrows nudge the first selected cabinet, Esc clears ---- */
  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  onKeyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === "Escape") {
      if (materialsOpen) {
        setMaterialsOpen(false);
      } else {
        setSel([]);
      }
      return;
    }
    if (!sel[0]) return;
    const p = pos.find((q) => q.cab.id === sel[0]);
    if (!p) return;
    const step = e.shiftKey ? 50 : 5;
    const nudge: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const n = nudge[e.key];
    if (n) {
      e.preventDefault();
      moveCab(sel[0], p.x + n[0], p.y + n[1]);
    }
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  /* ---- stick operations: A (= sel[0]) is placed against B (= sel[1]) ---- */
  type Box = { x: number; y: number; w: number; h: number };
  const posOf = (id: string) => pos.find((p) => p.cab.id === id);
  const stickWith = (fn: (a: Box, b: Box) => { x: number; y: number }) => {
    const a = posOf(sel[0]);
    const b = posOf(sel[1]);
    if (!a || !b) return;
    const r = fn(
      { x: a.x, y: a.y, w: a.cab.width, h: a.cab.height },
      { x: b.x, y: b.y, w: b.cab.width, h: b.cab.height },
    );
    moveCab(sel[0], r.x, r.y);
  };
  const stickAbove = (a: Box, b: Box) => ({ x: Math.round(b.x + b.w / 2 - a.w / 2), y: b.y + b.h });
  const stickBelow = (a: Box, b: Box) => ({ x: Math.round(b.x + b.w / 2 - a.w / 2), y: Math.max(0, b.y - a.h) });
  const stickLeft = (a: Box, b: Box) => ({ x: b.x - a.w, y: sideLine === "bottom" ? b.y : b.y + b.h - a.h });
  const stickRight = (a: Box, b: Box) => ({ x: b.x + b.w, y: sideLine === "bottom" ? b.y : b.y + b.h - a.h });
  const stickFloor = () => {
    const p = posOf(sel[0]);
    if (p) moveCab(sel[0], Math.round(p.x / 5) * 5, 0);
  };
  const alignLR = (mode: "l" | "r") => {
    const a = posOf(sel[0]);
    if (!a) return;
    let best: CabPos | null = null;
    let bd = Infinity;
    pos.forEach((p) => {
      if (p.cab.id === a.cab.id) return;
      const overlap = Math.min(a.x + a.cab.width, p.x + p.cab.width) - Math.max(a.x, p.x);
      if (overlap <= 0) return;
      const d = Math.abs(a.x - p.x) + Math.abs(a.y - p.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    });
    const t = best as CabPos | null;
    if (!t) return;
    moveCab(a.cab.id, mode === "l" ? t.x : t.x + t.cab.width - a.cab.width, a.y);
  };

return (
    <div
      className={`relative flex flex-1 min-h-0 flex-col lg:overflow-hidden bg-ink-900 dark:bg-[#0b121e] ${catalogDragOver ? "ring-2 ring-sky-400/70" : ""}`}
      onDragOver={(e) => {
        if (!onDropCatalogPreset || !e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
        if (!catalogDragOver) setCatalogDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setCatalogDragOver(false);
        }
      }}
      onDrop={(e) => {
        if (!onDropCatalogPreset) return;
        const raw = e.dataTransfer.getData(CATALOG_DRAG_MIME);
        if (!raw) return;
        e.preventDefault();
        e.stopPropagation();
        setCatalogDragOver(false);
        try {
          const payload = JSON.parse(raw) as CatalogDragPayload;
          if (payload?.presetId && findCatalogPreset(payload.presetId)) {
            onDropCatalogPreset(payload);
          }
        } catch {}
      }}
    >
      {catalogDragOver && (
        <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-[5px] border-2 border-dashed border-sky-500 dark:border-sky-400 bg-sky-500/10">
          <span className="rounded-[4px] border border-sky-500/40 dark:border-sky-400/40 bg-white/95 dark:bg-[#0a111c]/95 px-3.5 py-2 text-[12px] font-semibold text-sky-800 dark:text-sky-200 shadow-lg">
            Drop preset to place in elevation
          </span>
        </div>
      )}
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex items-center gap-2 min-w-0 normal-case tracking-normal">
          <Layers2 size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
          <h2 className="font-display text-[13px] font-bold text-ink-100 truncate">
            2D Elevation — {mode === "front" ? "Front View" : "Depth (Side) Profile"}
          </h2>
          <span className="hidden xl:inline text-[11px] text-ink-400 font-normal">
            {mode === "front" ? "Drag · snap 5mm · click A then B to align" : "True-depth read-only profile"}
          </span>
        </div>
        <div className="flex gap-1.5 flex-wrap normal-case tracking-normal">
          <div className="inline-flex overflow-hidden rounded-[4px] border border-slate-200 dark:border-white/10">
            <Btn size="sm" variant={mode === "front" ? "primary" : "default"} className="!rounded-none !border-0" onClick={() => setMode("front")} title="Front elevation (width × height)">Front</Btn>
            <Btn size="sm" variant={mode === "side" ? "primary" : "default"} className="!rounded-none !border-0" onClick={() => setMode("side")} title="Depth view (depth × height) — side profile">Depth</Btn>
          </div>
          <div className="inline-flex items-center overflow-hidden rounded-[4px] border border-slate-200 dark:border-white/10 bg-white dark:bg-ink-900">
            <Btn size="sm" className="!rounded-none !border-0 !px-1.5" onClick={() => zoomAt(1 / 1.25)} title="Zoom out (scroll wheel)"><ZoomOut size={13} /></Btn>
            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom to Fit (100%)"
              className="px-2 py-1 font-mono text-[11px] font-semibold text-ink-200 hover:bg-ink-800/70 min-w-[46px] text-center"
            >
              {Math.round(viewXform.zoom * 100)}%
            </button>
            <Btn size="sm" className="!rounded-none !border-0 !px-1.5" onClick={() => zoomAt(1.25)} title="Zoom in (scroll wheel)"><ZoomIn size={13} /></Btn>
            <Btn size="sm" className="!rounded-none !border-0 !border-l !border-slate-200 dark:!border-white/10 !px-1.5" onClick={resetZoom} title="Fit drawing to view"><Maximize2 size={12} /> Fit</Btn>
          </div>
          {anyLayout && <Btn size="sm" variant="danger" onClick={resetAuto}><RotateCcw size={13} /> Reset auto</Btn>}
          {anyLayout && <Btn size="sm" onClick={floorAll}>Floor all</Btn>}
          <Btn size="sm" onClick={() => downloadRaw(mode === "front" ? "front-elevation.svg" : "depth-view.svg", mode === "front" ? svg : sideSvg, "image/svg+xml")}><FileImage size={13} /> SVG</Btn>
          <Btn
            size="sm"
            variant="ok"
            title={mode === "front" ? "Dimensioned front elevation — floor line, per-cabinet W×H, chain dimension, overall + height dims" : "Print the depth (side) view — true depth profiles with dims"}
            onClick={() =>
              mode === "front"
                ? openPrintWindow(frontElevationHtml(cabinets, panels))
                : openPrintWindow(`<!doctype html><html><head><meta charset="utf-8"><title>Depth view</title><style>body{margin:0;padding:16px;background:#fff}</style></head><body>${sideSvg}<script>window.onload=()=>window.print()</script></body></html>`)
            }
          >
            <Ruler size={13} /> {mode === "front" ? "Print" : "Print Depth"}
          </Btn>
          {mode === "front" && (
            <Btn
              size="sm"
              title="Dimensioned front elevation as DXF (FLOOR / ELEVATION / DIMENSION / LABEL layers, real mm)"
              onClick={() => downloadRaw("front-elevation-dims.dxf", frontElevationDxf(cabinets, panels), "application/dxf")}
            >
              <Ruler size={13} /> DXF
            </Btn>
          )}
          {mode === "front" && (project?.cabinetRuns?.length ?? 0) > 0 && (
            <Btn
              size="sm"
              variant={showRunDatums ? "primary" : "default"}
              onClick={() => setShowRunDatums((v) => !v)}
              title="Toggle horizontal shared floor-datum guide lines for side-by-side cabinet runs"
            >
              <AlignHorizontalJustifyStart size={13} /> Run Datum Lines
            </Btn>
          )}
          <Btn
            size="sm"
            variant={materialsOpen ? "primary" : "default"}
            onClick={() => setMaterialsOpen((v) => !v)}
            title="Choose cabinet finishes, door materials & carcass boards"
          >
            <Paintbrush size={13} /> Materials &amp; Colors
          </Btn>
          <Btn size="sm" onClick={() => setTick((t) => t + 1)}><RotateCw size={13} /> Refresh</Btn>
        </div>
      </div>

      {projectGroups.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-1.5 text-[11px]">
          <span className="font-semibold text-ink-400 mr-0.5">Groups:</span>
          {onSetAllGroupsVisible && (
            <button
              type="button"
              onClick={() => onSetAllGroupsVisible(true)}
              className={`rounded-[4px] border px-2 py-0.5 font-semibold transition-colors ${
                projectGroups.every((g) => g.visible !== false)
                  ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                  : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-ink-300 hover:text-ink-100"
              }`}
            >
              Show All
            </button>
          )}
          {projectGroups.map((g) => {
            const isVis = g.visible !== false;
            const count = cabinets.filter((c) => c.groupId === g.id).length;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onToggleGroupVisible?.(g.id)}
                title={isVis ? `Hide ${g.name} in 2D & 3D` : `Show ${g.name} in 2D & 3D`}
                className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-medium transition-colors ${
                  isVis
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-100"
                    : "border-amber-400/45 bg-amber-50/70 text-amber-800 opacity-75 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200"
                }`}
              >
                {isVis ? <Eye size={11} /> : <EyeOff size={11} />}
                <span>{g.name}</span>
                <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
          {visibleCabinets.length < cabinets.length && (
            <span className="ml-auto font-mono text-[10.5px] text-amber-700 dark:text-amber-300">
              Showing {visibleCabinets.length} of {cabinets.length}
            </span>
          )}
        </div>
      )}

      {overlaps.length > 0 && (
        <div className={`shrink-0 border-b px-3 py-1.5 ${preview ? "border-amber-500/40 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-400/[0.06]" : "border-red-500/40 dark:border-red-400/40 bg-red-50 dark:bg-red-500/[0.08]"}`}>
          <div className={`text-[11.5px] font-bold flex items-center gap-2 ${preview ? "text-amber-900 dark:text-amber-200" : "text-red-800 dark:text-red-200"}`}>
            <AlertTriangle size={13} className={preview ? "text-amber-600 dark:text-amber-300" : "text-red-600 dark:text-red-300"} />
            {preview
              ? "Overlapping — keep moving to a free spot or drop here to fix later"
              : `${overlaps.length} overlap${overlaps.length > 1 ? "s" : ""} — adjust position or set different Z in Plan View:`}
            <span className="font-mono font-normal text-[11px] text-ink-200">
              {overlaps.map((o) => `${o.wa}↔${o.wb} (${o.ow}×${o.oh})`).join(" · ")}
            </span>
          </div>
        </div>
      )}

      {(anyLayout || pposMemo.length > 0) && (
        <div className="shrink-0 flex flex-wrap gap-1.5 items-center border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-1.5">
          <span className="text-[11px] text-cyan-800 dark:text-cyan-200 font-semibold">Positions:</span>
          {pos.map((p) => (
            <span key={p.cab.id} className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] bg-white dark:bg-[#0b121e] border border-slate-200 dark:border-white/[0.08] inline-flex items-center gap-1">
              <span className="text-sky-700 dark:text-sky-300 font-semibold">{p.cab.name}</span>
              <span className="text-[10px] font-semibold text-ink-400">{getCabinetTypeLabel(p.cab.type)}</span>
              <PosInput label="X" value={p.x} onCommit={(n) => moveCab(p.cab.id, n, p.y)} />
              <PosInput label="Y" value={p.y} onCommit={(n) => moveCab(p.cab.id, p.x, n)} />
              <span
                className="inline-flex items-center gap-0.5"
                title="Z (depth) from Plan View"
              >
                <span className="text-ink-400">Z</span>
                <span className="text-cyan-700 dark:text-cyan-300">{p.cab.plan && Number.isFinite(p.cab.plan.z) ? p.cab.plan.z : 0}</span>
              </span>
            </span>
          ))}
          {pposMemo.map((pp) => (
            <span key={pp.pn.id} className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] bg-white dark:bg-[#0b121e] border border-cyan-500/30 dark:border-cyan-400/25 inline-flex items-center gap-1">
              <span className="text-cyan-700 dark:text-cyan-300">{pp.pn.name}</span>
              <PosInput label="X" value={pp.x} onCommit={(n) => movePanel(pp.pn.id, n, pp.y ?? 0)} />
              <PosInput label="Y" value={pp.y ?? 0} onCommit={(n) => movePanel(pp.pn.id, pp.x, n)} />
              <span className="inline-flex items-center gap-0.5">
                <span className="text-ink-400">Z</span>
                <span className="text-cyan-700 dark:text-cyan-300">{pp.pn.plan && Number.isFinite(pp.pn.plan.z) ? pp.pn.plan.z : 0}</span>
              </span>
            </span>
          ))}
        </div>
      )}

      {mode === "front" && sel.length > 0 && (() => {
        const a = posOf(sel[0]);
        const b = sel[1] ? posOf(sel[1]) : null;
        if (!a) return null;
        return (
          <div className="shrink-0 flex flex-wrap gap-1.5 items-center border-b border-sky-500/30 bg-sky-50/70 dark:bg-sky-400/[0.06] px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-sky-900 dark:text-sky-200">
              <span>A: {a.cab.name}</span>
              <span className={`cab-type-chip ${getCabinetTypeInfo(a.cab.type).badgeClass}`}>{getCabinetTypeLabel(a.cab.type)}</span>
            </span>
            {b && (
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-teal-800 dark:text-teal-200">
                <span>B: {b.cab.name}</span>
                <span className={`cab-type-chip ${getCabinetTypeInfo(b.cab.type).badgeClass}`}>{getCabinetTypeLabel(b.cab.type)}</span>
              </span>
            )}
            {b && <Btn size="sm" onClick={() => setSel([sel[1], sel[0]])}>Swap A⇄B</Btn>}
            <Btn size="sm" onClick={stickFloor}>Floor</Btn>
            <Btn size="sm" onClick={() => alignLR("l")}>Align ⟨</Btn>
            <Btn size="sm" onClick={() => alignLR("r")}>Align ⟩</Btn>
            {b && (
              <>
                <Btn size="sm" variant="ok" onClick={() => stickWith(stickAbove)}>A on top of B ▲</Btn>
                <Btn size="sm" variant="ok" onClick={() => stickWith(stickBelow)}>A below B ▼</Btn>
                <Btn size="sm" variant="ok" onClick={() => stickWith(stickLeft)}>A left of B ⟨</Btn>
                <Btn size="sm" variant="ok" onClick={() => stickWith(stickRight)}>A right of B ⟩</Btn>
                <Btn size="sm" variant={sideLine === "top" ? "ok" : "default"} onClick={() => setSideLine(sideLine === "bottom" ? "top" : "bottom")}>
                  {sideLine === "bottom" ? "bottoms level" : "tops level"}
                </Btn>
              </>
            )}
            {!b && <span className="text-[10.5px] text-ink-400">Pick a second cabinet to align/stick A to B</span>}
          </div>
        );
      })()}

      <div className="relative flex flex-1 min-h-0 flex-col lg:flex-row lg:overflow-hidden">
        <div
          ref={viewportRef}
          className={`relative h-[400px] sm:h-[480px] lg:h-auto lg:flex-1 lg:min-h-0 overflow-hidden bg-[#eef2f7] dark:bg-[#070b12] p-2 select-none ${
            spacePan || mode === "side" ? "cursor-grab active:cursor-grabbing" : "cursor-move"
          }`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onAuxClick={(e) => { if (e.button === 1) e.preventDefault(); }}
          style={{ touchAction: "none" }}
        >
          <div
            className="h-full w-full"
            dangerouslySetInnerHTML={{ __html: safeDisplaySvg }}
          />
          {viewXform.zoom !== 1 && (
            <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white tabular-nums">
              {Math.round(viewXform.zoom * 100)}% · Vector Zoom · Drag background to pan
            </div>
          )}
        </div>

        {materialsOpen && (
          <aside className="w-full lg:w-[310px] shrink-0 overflow-y-auto overscroll-contain border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0c1523] p-3 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-200">
                Cabinet Material &amp; Color Studio
              </span>
              <button
                type="button"
                aria-label="Close Material Studio"
                onClick={() => setMaterialsOpen(false)}
                className="rounded p-0.5 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-ink-100"
              >
                <X size={13} />
              </button>
            </div>
            <CabinetMaterialStudio
              cabinets={cabinets}
              selectedCabinet={selectedCab}
              onSelectCabinet={(id) => {
                setSel([id]);
                onSelectCabinet?.(id);
              }}
              settings={settings}
              onChangeSettings={setSettings}
              onUpdateCabinet={(id, fn) => setCabinets((prev) => prev.map((c) => (c.id === id ? fn(c) : c)))}
              onUpdateAllCabinets={(fn) => setCabinets((prev) => prev.map(fn))}
              compact
            />
          </aside>
        )}
      </div>
    </div>
  );
}

export interface SvgOpts {
  override?: { id: string; x: number; y: number; pushed?: Record<string, { x: number; y: number }> } | null;
  sel?: string[];
  guides?: { vx?: number; vy?: number; label?: string } | null;
  /** cabinet ids currently overlapping another cabinet — drawn with a warning outline */
  warn?: string[];
  cabinetRuns?: CabinetRun[];
  showRunDatums?: boolean;
}

export interface WarnBox {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** plan-view Z (mm). Different Z means they sit on different depth planes — no 2D overlap. */
  z?: number;
}

/** pairwise rectangle intersections (>1mm in BOTH axes) — exactly touching edges are NOT overlap.
 *  Different plan Z (from Plan View) also means no overlap. */
export function overlapBoxes(boxes: WarnBox[]) {
  const out: { a: string; b: string; wa: string; wb: string; ow: number; oh: number }[] = [];
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i], B = boxes[j];
      const zA = Number.isFinite(A.z) ? (A.z as number) : 0;
      const zB = Number.isFinite(B.z) ? (B.z as number) : 0;
      if (Math.abs(zA - zB) > 1) continue;
      const ow = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
      const oh = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      if (ow > 1 && oh > 1)
        out.push({ a: A.id, b: B.id, wa: A.name, wb: B.name, ow: Math.round(ow), oh: Math.round(oh) });
    }
  return out;
}

/** cabinets-only wrapper (legacy signature — tests / other importers) */
export function overlapPairs(pos: CabPos[]) {
  return overlapBoxes(pos.map((p) => ({ id: p.cab.id, name: p.cab.name, x: p.x, y: p.y, w: p.cab.width, h: p.cab.height })));
}

function elevPalette(theme: UiTheme) {
  if (theme === "light") {
    return {
      bg: "#faf8f4",
      grid: "#e8e1d6",
      floor: "#6b6154",
      hatchBg: "#f2ede5",
      hatchStripe: "#d8cfc1",
      kickStroke: "#9a8f80",
      carcassFill: "#fdfbf8",
      carcassStroke: "#a85b14",
      warn: "#b45309",
      selB: "#0f766e",
      badgeText: "#ffffff",
      colDividerFill: "#d6cdc0",
      colDividerStroke: "#6d6255",
      mdfBackFill: "#d9b991",
      mdfBackText: "#5a3c1d",
      innerFill: "#efeae2",
      innerMdfFill: "#e2d9cb",
      innerStroke: "#5c5246",
      innerText: "#29241f",
      frontMdfFill: "#ebe5db",
      frontMdfStroke: "#5c5246",
      boxFill: "#f6f2eb",
      boxStroke: "#74685b",
      boxText: "#3b352e",
      splitStroke: "#a85b14",
      shelfStroke: "#786b5c",
      glassFill: "rgba(44,122,123,0.16)",
      glassStroke: "#0f766e",
      doorFill: "#eee7dc",
      doorOverlayFill: "rgba(238,231,220,0.68)",
      doorStroke: "#5c5246",
      doorText: "#29241f",
      handleFill: "#3d3730",
      fixedFill: "#ede7dc",
      fixedStroke: "#74685b",
      openFill: "#faf7f2",
      openStroke: "#a39787",
      subLine: "#a85b14",
      railColor: "#0f766e",
      jointBg: "#faf8f4",
      jointText: "#5c5246",
      coverOakFill: "#d9b991",
      coverOakStroke: "#7c4a1d",
      coverWhiteFill: "#eee9e1",
      coverWhiteStroke: "#5c5246",
      coverPlyFill: "#e2d3bc",
      coverPlyStroke: "#5c4a32",
      titleColor: "#a85b14",
      subLabelColor: "#5c5246",
      dimMain: "#a85b14",
      dimHeight: "#0f766e",
      guideV: "#a85b14",
      guideH: "#0f766e",
      panelMdfOak: "#d9b991",
      panelMdfWhite: "#ebe5db",
      panelBack: "#d4e6e2",
      panelPly: "#f2e7d6",
      panelStroke: "#0f766e",
      panelDimText: "#1a1612",
      sideTitle: "#1a1612",
      sideSub: "#5c5246",
      backStrip: "#d8cfc2",
    };
  }
  return {
    bg: "#161411",
    grid: "#26221d",
    floor: "#6b6154",
    hatchBg: "#1c1916",
    hatchStripe: "#2d2822",
    kickStroke: "#4a433a",
    carcassFill: "#201d19",
    carcassStroke: "#e0a458",
    warn: "#e89b63",
    selB: "#4fd1c5",
    badgeText: "#161411",
    colDividerFill: "#332e27",
    colDividerStroke: "#786c5c",
    mdfBackFill: "#6b4a2c",
    mdfBackText: "#f0d7b4",
    innerFill: "#26221c",
    innerMdfFill: "#363028",
    innerStroke: "#a89882",
    innerText: "#e8dfd2",
    frontMdfFill: "#2d2822",
    frontMdfStroke: "#9e8e79",
    boxFill: "#211e1a",
    boxStroke: "#786c5c",
    boxText: "#bfb3a2",
    splitStroke: "#e0a458",
    shelfStroke: "#8f806d",
    glassFill: "rgba(79,209,197,0.18)",
    glassStroke: "#4fd1c5",
    doorFill: "#322c25",
    doorOverlayFill: "rgba(50,44,37,0.58)",
    doorStroke: "#a89882",
    doorText: "#e8dfd2",
    handleFill: "#d6cdc0",
    fixedFill: "#28241e",
    fixedStroke: "#7a6e5e",
    openFill: "#1c1915",
    openStroke: "#595045",
    subLine: "#4fd1c5",
    railColor: "#e0a458",
    jointBg: "#161411",
    jointText: "#9f9282",
    coverOakFill: "#6b4a2c",
    coverOakStroke: "#b88a55",
    coverWhiteFill: "#4a443c",
    coverWhiteStroke: "#9a8e7e",
    coverPlyFill: "#5a4a36",
    coverPlyStroke: "#9d8663",
    titleColor: "#e0a458",
    subLabelColor: "#9c9183",
    dimMain: "#e0a458",
    dimHeight: "#4fd1c5",
    guideV: "#e0a458",
    guideH: "#4fd1c5",
    panelMdfOak: "#4d3822",
    panelMdfWhite: "#38322b",
    panelBack: "#223634",
    panelPly: "#584835",
    panelStroke: "#4fd1c5",
    panelDimText: "#e2f5f2",
    sideTitle: "#e8dfd2",
    sideSub: "#9c9183",
    backStrip: "#191613",
  };
}

export function buildFrontSvg(cabs: Cabinet[], S: Settings, opts?: SvgOpts, panels: PanelItem[] = [], theme: UiTheme = "dark"): string {
  const pal = elevPalette(theme);
  const pos = layoutCabs(cabs);
  // raw project panels — labeled rectangles (manual layout or auto-flow
  // after the rightmost cabinet); they extend the drawing bounds
  const ppos = panelPositions(cabs, panels);
  const extra = ppos.length
    ? { maxX: Math.max(...ppos.map((p) => p.x + p.pn.w)), maxH: Math.max(...ppos.map((p) => (p.y ?? 0) + p.pn.h)) }
    : undefined;
  // metrics are computed WITHOUT the drag override so the canvas never
  // rescales mid-drag; the override is applied only for drawing
  const { W, H, sc, base, left, minX } = viewMetrics(pos, extra);
  const draw = opts?.override
    ? pos.map((p) => {
        if (p.cab.id === opts.override!.id) return { ...p, x: opts.override!.x, y: opts.override!.y };
        const pu = opts.override!.pushed?.[p.cab.id];
        return pu ? { ...p, x: pu.x, y: pu.y } : p;
      })
    : pos;
  const arranged = cabs.some((c) => c.layout);

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="JetBrains Mono, monospace">`;
  out += `<defs><pattern id="kickhatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${pal.hatchBg}"/><rect width="2" height="6" fill="${pal.hatchStripe}"/></pattern></defs>`;
  out += `<rect width="${W}" height="${H}" fill="${pal.bg}"/>`;
  for (let gy = 70; gy <= H; gy += 50) out += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="${pal.grid}"/>`;
  for (let gx = 0; gx <= W; gx += 50) out += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="${pal.grid}"/>`;
  out += `<line x1="0" y1="${base}" x2="${W}" y2="${base}" stroke="${pal.floor}" stroke-width="2"/>`;
  out += `<g transform="translate(16,14)">
    <rect x="0" y="0" width="388" height="22" rx="4" fill="${pal.jointBg}" stroke="${pal.grid}"/>
    <line x1="10" y1="11" x2="26" y2="11" stroke="#d97706" stroke-width="2.4"/>
    <text x="31" y="14" fill="${pal.subLabelColor}" font-size="9">Oak/Ply Banded</text>
    <circle cx="132" cy="11" r="4.5" fill="none" stroke="#0284c7" stroke-width="1.3"/>
    <circle cx="136" cy="7.5" r="1.4" fill="#e11d48"/>
    <circle cx="136" cy="14.5" r="1.4" fill="#e11d48"/>
    <text x="144" y="14" fill="${pal.subLabelColor}" font-size="9">MDF Ø35 + 2 Screws (0 on Polyboard)</text>
  </g>`;

  const drawBandingIndicator = (bx: number, by: number, bw: number, bh: number, color: string) => {
    const pad = Math.min(2.2, bw * 0.08, bh * 0.08);
    if (bw <= 6 || bh <= 6) return "";
    return `<rect x="${f(bx + pad)}" y="${f(by + pad)}" width="${f(bw - 2 * pad)}" height="${f(bh - 2 * pad)}" fill="none" stroke="${color}" stroke-width="1.7" stroke-dasharray="6 2" opacity="0.9"/>`;
  };

  const drawMdfHinges = (
    leafX: number,
    leafTop: number,
    leafW: number,
    leafHpx: number,
    ddH: number,
    cupYs: number[],
    hingedLeft: boolean,
  ) => {
    let hs = "";
    const edgePx = Math.min(leafW * 0.35, Math.max(4, S.hingeCupEdge * sc));
    const cupX = hingedLeft ? leafX + edgePx : leafX + leafW - edgePx;
    const cupR = Math.max(3, Math.min(7.5, (S.hingeCupDiameter / 2) * sc));
    const screwDx = (hingedLeft ? 1 : -1) * Math.max(2.5, Math.min(5.5, 9.5 * sc));
    const screwDy = Math.max(3.5, Math.min(9.5, 22.5 * sc));
    cupYs.forEach((cupMm) => {
      const cy = leafTop + leafHpx - (cupMm / Math.max(1, ddH)) * leafHpx;
      hs += `<circle cx="${f(cupX)}" cy="${f(cy)}" r="${f(cupR)}" fill="none" stroke="#0284c7" stroke-width="1.3" opacity="0.95"/>`;
      hs += `<circle cx="${f(cupX + screwDx)}" cy="${f(cy - screwDy)}" r="1.5" fill="#e11d48"/>`;
      hs += `<circle cx="${f(cupX + screwDx)}" cy="${f(cy + screwDy)}" r="1.5" fill="#e11d48"/>`;
    });
    return hs;
  };

  draw.forEach((p, ci) => {
    const cab = p.cab;
    const kick = kickH(cab, S);
    const x = left + (p.x - minX) * sc;
    const floor = base - p.y * sc; // this cabinet's floor line (lifted when stacked)
    const cw = cab.width * sc;
    const ch = cab.height * sc;
    const top = floor - ch;
    const g = S.doorGap * sc;
    // column indices that carry a full-height door — suppress non-full doors in
    // those columns so we don't draw one door per box.
    const fullDoorCols = new Set<number>();
    cab.rows.forEach((r) => r.columns.forEach((c, ci) => {
      if (c.door && c.door.full) fullDoorCols.add(ci);
    }));
    const selA = opts?.sel?.[0] === cab.id;
    const selB = opts?.sel?.[1] === cab.id;
    const warnOv = !!opts?.warn?.includes(cab.id);
    const customFinish = cab.roomFinishColor || cab.plan?.finishColor;
    const finishScope = cab.roomFinishScope ?? "all";
    const plyColor = plyMaterialOf(S, cab).color;
    const frontMat = primaryCabinetDoorMaterial(cab);
    const preset = findCabinetFinishPreset(customFinish);
    const cabBoxFill =
      customFinish && finishScope === "all"
        ? customFinish
        : cab.matId
          ? plyColor
          : pal.carcassFill;
    const cabDoorFill =
      customFinish
        ? customFinish
        : frontMat === "poly"
          ? plyColor
          : preset?.color ?? pal.doorFill;
    const hasCustomCabTint = !!(customFinish && finishScope === "all") || !!cab.matId;
    const hasCustomDoorTint = !!customFinish || frontMat === "poly";
    const cabDoorText = hasCustomDoorTint ? contrastTextForHex(cabDoorFill, pal.doorText) : pal.doorText;
    if (p.y > 0)
      out += `<line x1="${f(x - 12)}" y1="${f(floor)}" x2="${f(x - 12)}" y2="${f(base)}" stroke="${pal.floor}" stroke-width="1" stroke-dasharray="4 3"/>`;
    out += `<rect x="${f(x)}" y="${f(top)}" width="${f(cw)}" height="${f(ch)}" fill="${cabBoxFill}" stroke="${warnOv ? pal.warn : selB ? pal.selB : pal.carcassStroke}" stroke-width="${warnOv ? 3 : selA || selB ? 3 : 1.6}"${warnOv ? ' stroke-dasharray="7 4"' : ""}/>`;
    if (warnOv)
      out += `<text x="${f(x + cw / 2)}" y="${f(top - 5)}" fill="${pal.warn}" font-size="10" text-anchor="middle" font-weight="700">⚠ overlap</text>`;
    if (selA || selB)
      out += `<rect x="${f(x + 4)}" y="${f(top + 4)}" width="18" height="18" rx="4" fill="${selA ? pal.carcassStroke : pal.selB}"/><text x="${f(x + 13)}" y="${f(top + 18)}" fill="${pal.badgeText}" font-size="12" font-weight="700" text-anchor="middle">${selA ? "A" : "B"}</text>`;
    if (kick > 0) out += `<rect x="${f(x)}" y="${f(floor - kick * sc)}" width="${f(cw)}" height="${f(kick * sc)}" fill="url(#kickhatch)" stroke="${pal.kickStroke}"/>`;
    const isPolyCorner = isCorner(cab.type) && cab.cornerSpec?.style !== "blindBase";
    const isCornerH33 = isPolyCorner && cab.cornerSpec?.constructionMethod === "h-minus-33";

    let y0 = 0;
    cab.rows.forEach((row, ri) => {
      const rowTopY = floor - (kick + y0 + row.h) * sc;
      const rowH = row.h * sc;
      const lays = columnLayout(cab, row, S);
      lays.forEach((lay, ci) => {
        const colX = x + (S.bodyThk + lay.x) * sc;
        const colW = lay.w * sc;
        const col = lay.col;
        // suppress a non-full door if another row/box has a full door in the
        // same column index (the full door spans the whole carcass)
        const suppressed = fullDoorCols.has(ci) && col.door && !col.door.full;
        if (!lay.last) out += `<rect x="${f(colX + colW)}" y="${f(rowTopY)}" width="${f(S.bodyThk * sc)}" height="${f(rowH)}" fill="${hasCustomCabTint ? cabBoxFill : pal.colDividerFill}" stroke="${pal.colDividerStroke}" stroke-width="0.8"/>`;

        // decorative MDF back panel — drawn first so drawers/doors render on top
        if (col.mdfBack) {
          out += `<rect x="${f(colX)}" y="${f(rowTopY)}" width="${f(colW)}" height="${f(rowH)}" fill="${pal.mdfBackFill}" opacity="0.9"/>`;
          out += `<text x="${f(colX + colW / 2)}" y="${f(rowTopY + 12)}" fill="${pal.mdfBackText}" font-size="7.5" text-anchor="middle" opacity="0.9">MDF BACK</text>`;
        } else if (cab.hasBack !== false && col.hasBack === false) {
          out += `<rect x="${f(colX + 2)}" y="${f(rowTopY + 2)}" width="${f(Math.max(4, colW - 4))}" height="${f(Math.max(4, rowH - 4))}" fill="none" stroke="${pal.subLabelColor}" stroke-width="0.9" stroke-dasharray="4 3" opacity="0.72"/>`;
          if (colW >= 42 && rowH >= 20) {
            out += `<text x="${f(colX + colW / 2)}" y="${f(rowTopY + 12)}" fill="${pal.subLabelColor}" font-size="7" font-family="monospace" text-anchor="middle" opacity="0.85">OPEN BACK</text>`;
          }
        }

          const isNarrowCab = isNarrowEmptyCabinet(cab);
          if (columnHasDrawers(col) && !isNarrowCab) {
          // drawers sit where the bank dictates (bottom / top / custom); shelves go in the zone left over
          const bank = drawerBank(col, row.h, S);
          let dy = bank.y;
          col.drawers.forEach((d) => {
            const fh = d.frontHeight * sc;
            const yy = floor - (kick + y0 + dy + d.frontHeight) * sc;
            const inset = Math.min((S.hiddenFrontInset || 30) * sc, colW / 3);
            if (d.hidden) {
              const fill = d.frontMdf ? (customFinish ?? pal.innerMdfFill) : pal.innerFill;
              out += `<rect x="${f(colX + inset)}" y="${f(yy + g)}" width="${f(Math.max(4, colW - 2 * inset))}" height="${f(fh - 2 * g)}" fill="${fill}" stroke="${pal.innerStroke}" stroke-dasharray="5 3" rx="2"/>`;
              if (d.frontMdf && mdfBanded(S)) {
                out += drawBandingIndicator(colX + inset, yy + g, Math.max(4, colW - 2 * inset), fh - 2 * g, "#d97706");
              }
              out += `<text x="${f(colX + colW / 2)}" y="${f(yy + fh / 2 + 4)}" fill="${d.frontMdf && customFinish ? contrastTextForHex(customFinish, pal.innerText) : pal.innerText}" font-size="9" font-weight="700" text-anchor="middle">${d.frontMdf ? "INNER+MDF" : "INNER"} · ${Math.round(d.frontHeight)}</text>`;
            } else if (d.frontMdf) {
              out += `<rect x="${f(colX + g)}" y="${f(yy + g)}" width="${f(colW - 2 * g)}" height="${f(fh - 2 * g)}" fill="${customFinish ?? pal.frontMdfFill}" stroke="${pal.frontMdfStroke}" rx="2"/>`;
              if (mdfBanded(S)) {
                out += drawBandingIndicator(colX + g, yy + g, colW - 2 * g, fh - 2 * g, "#d97706");
              }
              if (fh >= 16 && colW >= 34) {
                const lbl = `${Math.round(d.frontHeight)}mm`;
                const bw = Math.max(30, lbl.length * 5.6 + 8);
                out += `<rect x="${f(colX + colW / 2 - bw / 2)}" y="${f(yy + fh / 2 - 7)}" width="${f(bw)}" height="14" rx="3" fill="${pal.jointBg}" opacity="0.88" stroke="${pal.frontMdfStroke}" stroke-width="0.6"/>`;
                out += `<text x="${f(colX + colW / 2)}" y="${f(yy + fh / 2 + 3.5)}" fill="${pal.innerText}" font-size="8.5" font-weight="700" text-anchor="middle">${lbl}</text>`;
              }
            } else {
              out += `<rect x="${f(colX + inset)}" y="${f(yy + g)}" width="${f(Math.max(4, colW - 2 * inset))}" height="${f(fh - 2 * g)}" fill="${pal.boxFill}" stroke="${pal.boxStroke}" stroke-dasharray="4 3" rx="2"/>`;
              out += `<text x="${f(colX + colW / 2)}" y="${f(yy + fh / 2 + 4)}" fill="${pal.boxText}" font-size="8.5" font-weight="700" text-anchor="middle">BOX · ${Math.round(d.frontHeight)}</text>`;
            }
            dy += d.frontHeight;
          });

          const cabS = resolveCabinetShelfSettings(cab, S);
          const aboveBank = col.drawerAlign !== "top";
          const shelfZoneStart = aboveBank ? bank.y + bank.h : 0;
          const shelfH = aboveBank ? row.h - bank.y - bank.h : bank.y;
          const above = col.shelves > 0 ? col.shelves : col.splitter ? col.splitterShelves ?? 0 : 0;
          if (shelfH > 20 && (col.shelves > 0 || col.splitter)) {
            const splitY = floor - (kick + y0 + (aboveBank ? bank.y + bank.h : bank.y)) * sc;
            out += `<line x1="${f(colX)}" y1="${f(splitY)}" x2="${f(colX + colW)}" y2="${f(splitY)}" stroke="${pal.splitStroke}" stroke-width="2"/>`;
            const isManualShelf = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
            const shelfYsMm = isManualShelf
              ? manualShelfPositions(shelfH, above, col.shelfPositions ?? [])
              : Array.from({ length: above }, (_, k) => (shelfH * (k + 1)) / (above + 1));
            const nPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
            const pinR = Math.max(1.1, Math.min(2.1, cabS.holeDiameter * sc * 0.45));
            for (const mm of shelfYsMm) {
              const sy = floor - (kick + y0 + shelfZoneStart + mm) * sc;
              out += `<line x1="${f(colX + 3)}" y1="${f(sy)}" x2="${f(colX + colW - 3)}" y2="${f(sy)}" stroke="${pal.shelfStroke}" stroke-width="${isManualShelf ? "1.4" : "1.1"}" stroke-dasharray="${isManualShelf ? "none" : "3 4"}"/>`;
              if (!isNarrowCab && colW >= 18) {
                for (let j = 0; j < nPins; j++) {
                  const py = floor - (kick + y0 + shelfZoneStart + mm + (j - (nPins - 1) / 2) * cabS.shelfHoleSpacing) * sc;
                  out += `<circle cx="${f(colX + 3.5)}" cy="${f(py)}" r="${f(pinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                  out += `<circle cx="${f(colX + colW - 3.5)}" cy="${f(py)}" r="${f(pinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                }
              }
            }
          }
          if (col.door && col.drawers.every((d) => d.hidden) && !col.door.full && !suppressed) {
            const n = col.door.type === "double" || col.door.type === "sliding" ? 2 : 1;
            const glass = col.door.material === "glass";
            const thisDoorFill = glass ? pal.glassFill : customFinish ? customFinish : col.door.material === "poly" ? plyColor : pal.doorOverlayFill;
            const thisDoorText = glass ? pal.doorText : hasCustomDoorTint ? contrastTextForHex(thisDoorFill, pal.doorText) : pal.doorText;
            const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
            const dd = doorDims(faceW, row.h, col.door, S);
            const mdfHingeCount = col.door.material === "mdf" ? effectiveHingeCount(col.door, dd.h) : 0;
            const cupYs = mdfHingeCount > 0
              ? solveMdfHingePositions(
                  dd.h,
                  hingeCupYs(dd.h, mdfHingeCount),
                  collectDoorObstacleBands(cab, S, col, y0, row.h, false),
                  S.hingeCupDiameter,
                  S.doorGap,
                  y0,
                ).ys
              : [];
            const isBandedDoor = col.door.material === "poly" || (col.door.material === "mdf" && mdfBanded(S, col.door.finish));
            const bandColor = col.door.material === "poly" ? "#0f766e" : "#d97706";
            for (let j = 0; j < n; j++) {
              const dw = colW / n;
              const lx = colX + j * dw + g;
              const ly = rowTopY + g;
              const lw = dw - 2 * g;
              const lh = rowH - 2 * g;
              out += `<rect x="${f(lx)}" y="${f(ly)}" width="${f(lw)}" height="${f(lh)}" fill="${thisDoorFill}" stroke="${glass ? pal.glassStroke : pal.doorStroke}" stroke-width="1.4"/>`;
              if (isBandedDoor) out += drawBandingIndicator(lx, ly, lw, lh, bandColor);
              if (cupYs.length > 0) {
                const hingedLeft = n === 1 ? col.door.swing === "left" : j === 0;
                out += drawMdfHinges(lx, ly, lw, lh, dd.h, cupYs, hingedLeft);
              }
              const hx = n === 2 && j === 0 ? colX + dw - g - 9 : colX + j * dw + g + 9;
              out += `<circle cx="${f(hx)}" cy="${f(rowTopY + rowH - 40)}" r="2.4" fill="${pal.handleFill}"/>`;
            }
            out += `<text x="${f(colX + colW / 2)}" y="${f(rowTopY + 14)}" fill="${thisDoorText}" font-size="8.5" text-anchor="middle">${glass ? "GLASS DOOR" : col.door.material === "poly" ? "PLY DOOR" : "MDF DOOR"}</text>`;
          }
        } else if (col.fixed) {
          out += `<rect x="${f(colX + g)}" y="${f(rowTopY + g)}" width="${f(colW - 2 * g)}" height="${f(rowH - 2 * g)}" fill="${customFinish ?? pal.fixedFill}" stroke="${pal.fixedStroke}" stroke-dasharray="6 3"/>`;
          if (mdfBanded(S)) out += drawBandingIndicator(colX + g, rowTopY + g, colW - 2 * g, rowH - 2 * g, "#d97706");
        } else if (col.door && !col.door.full && !suppressed) {
          const n = col.door.type === "double" || col.door.type === "sliding" ? 2 : 1;
          const glass = col.door.material === "glass";
          const thisDoorFill = glass ? pal.glassFill : customFinish ? customFinish : col.door.material === "poly" ? plyColor : pal.doorFill;
          const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
          const dd = doorDims(faceW, row.h, col.door, S);
          const mdfHingeCount = col.door.material === "mdf" ? effectiveHingeCount(col.door, dd.h) : 0;
          const cupYs = mdfHingeCount > 0
            ? solveMdfHingePositions(
                dd.h,
                hingeCupYs(dd.h, mdfHingeCount),
                collectDoorObstacleBands(cab, S, col, y0, row.h, false),
                S.hingeCupDiameter,
                S.doorGap,
                y0,
              ).ys
            : [];
          const isBandedDoor = col.door.material === "poly" || (col.door.material === "mdf" && mdfBanded(S, col.door.finish));
          const bandColor = col.door.material === "poly" ? "#0f766e" : "#d97706";
          for (let j = 0; j < n; j++) {
            const dw = colW / n;
            const lx = colX + j * dw + g;
            const ly = rowTopY + g;
            const lw = dw - 2 * g;
            const lh = rowH - 2 * g;
            out += `<rect x="${f(lx)}" y="${f(ly)}" width="${f(lw)}" height="${f(lh)}" fill="${thisDoorFill}" stroke="${glass ? pal.glassStroke : pal.doorStroke}" stroke-width="${glass ? 2 : 1}"/>`;
            if (isBandedDoor) out += drawBandingIndicator(lx, ly, lw, lh, bandColor);
            if (cupYs.length > 0) {
              const hingedLeft = n === 1 ? col.door.swing === "left" : j === 0;
              out += drawMdfHinges(lx, ly, lw, lh, dd.h, cupYs, hingedLeft);
            }
            const hx = n === 2 && j === 0 ? colX + dw - g - 9 : colX + j * dw + g + 9;
            out += `<circle cx="${f(hx)}" cy="${f(rowTopY + rowH - 40)}" r="2.4" fill="${pal.handleFill}"/>`;
          }
          const cabS = resolveCabinetShelfSettings(cab, S);
          const isManualDoorShelf = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
          const doorShelfCenters =
            col.shelves > 0
              ? isManualDoorShelf
                ? manualShelfPositions(row.h, col.shelves, col.shelfPositions ?? [])
                : Array.from({ length: col.shelves }, (_, k) => (row.h * (k + 1)) / (col.shelves + 1))
              : [];
          const nDoorPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
          const doorPinR = Math.max(1.1, Math.min(2.1, cabS.holeDiameter * sc * 0.45));
          for (const mm of doorShelfCenters) {
            const sy = floor - (kick + y0 + mm) * sc;
            out += `<line x1="${f(colX + 3)}" y1="${f(sy)}" x2="${f(colX + colW - 3)}" y2="${f(sy)}" stroke="${pal.shelfStroke}" stroke-dasharray="3 4" opacity="0.75"/>`;
            if (!isNarrowCab && colW >= 18) {
              for (let j = 0; j < nDoorPins; j++) {
                const py = floor - (kick + y0 + mm + (j - (nDoorPins - 1) / 2) * cabS.shelfHoleSpacing) * sc;
                out += `<circle cx="${f(colX + 3.5)}" cy="${f(py)}" r="${f(doorPinR)}" fill="${pal.dimMain}" opacity="0.7"/>`;
                out += `<circle cx="${f(colX + colW - 3.5)}" cy="${f(py)}" r="${f(doorPinR)}" fill="${pal.dimMain}" opacity="0.7"/>`;
              }
            }
          }
          // Inner clear vertical gap callouts (after top/bottom panels + shelf gaps)
          if (!isNarrowCab && colW >= 32) {
            const botDeduct = ri === 0 ? S.bodyThk : S.bodyThk / 2;
            const topDeduct = ri === cab.rows.length - 1 ? S.bodyThk : S.bodyThk / 2;
            const { segments } = computeSectionClearGaps(row.h, botDeduct, topDeduct, col.shelves, S.bodyThk, doorShelfCenters);
            const gx = colX + colW - Math.min(18, colW * 0.24);
            segments.forEach((sg) => {
              const gTop = floor - (kick + y0 + sg.toMm) * sc;
              const gBot = floor - (kick + y0 + sg.fromMm) * sc;
              if (gBot - gTop >= 18 && sg.gapMm >= 25) {
                out += `<line x1="${f(gx)}" y1="${f(gTop + 1)}" x2="${f(gx)}" y2="${f(gBot - 1)}" stroke="${pal.dimMain}" stroke-width="0.85" stroke-dasharray="2 2" opacity="0.85"/>`;
                out += `<line x1="${f(gx - 3)}" y1="${f(gTop + 1)}" x2="${f(gx + 3)}" y2="${f(gTop + 1)}" stroke="${pal.dimMain}" stroke-width="0.85" opacity="0.85"/>`;
                out += `<line x1="${f(gx - 3)}" y1="${f(gBot - 1)}" x2="${f(gx + 3)}" y2="${f(gBot - 1)}" stroke="${pal.dimMain}" stroke-width="0.85" opacity="0.85"/>`;
                const gLbl = `${sg.gapMm}`;
                const gw = Math.max(22, gLbl.length * 4.8 + 7);
                out += `<rect x="${f(gx - gw / 2)}" y="${f((gTop + gBot) / 2 - 5.5)}" width="${f(gw)}" height="11" rx="2" fill="${pal.jointBg}" opacity="0.92" stroke="${pal.dimMain}" stroke-width="0.55"/>`;
                out += `<text x="${f(gx)}" y="${f((gTop + gBot) / 2 + 2.8)}" fill="${pal.dimMain}" font-size="7" font-weight="700" text-anchor="middle">${gLbl}</text>`;
              }
            });
          }
        } else {
          out += `<rect x="${f(colX)}" y="${f(rowTopY)}" width="${f(colW)}" height="${f(rowH)}" fill="${hasCustomCabTint ? cabBoxFill : pal.openFill}" stroke="${pal.openStroke}" stroke-dasharray="4 3"/>`;
          const cabS = resolveCabinetShelfSettings(cab, S);
          const isManualOpenShelf = col.shelfMode === "manual" && (col.shelfPositions?.length ?? 0) > 0;
          const openShelfCenters =
            !isNarrowCab && col.shelves > 0
              ? isManualOpenShelf
                ? manualShelfPositions(row.h, col.shelves, col.shelfPositions ?? [])
                : Array.from({ length: col.shelves }, (_, k) => (row.h * (k + 1)) / (col.shelves + 1))
              : [];
          if (openShelfCenters.length > 0) {
            const nOpenPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
            const openPinR = Math.max(1.2, Math.min(2.2, cabS.holeDiameter * sc * 0.45));
            for (const mm of openShelfCenters) {
              const sy = floor - (kick + y0 + mm) * sc;
              out += `<line x1="${f(colX + 3)}" y1="${f(sy)}" x2="${f(colX + colW - 3)}" y2="${f(sy)}" stroke="${pal.shelfStroke}" stroke-width="1.3" stroke-dasharray="${isManualOpenShelf ? "none" : "4 3"}"/>`;
              if (colW >= 18) {
                for (let j = 0; j < nOpenPins; j++) {
                  const py = floor - (kick + y0 + mm + (j - (nOpenPins - 1) / 2) * cabS.shelfHoleSpacing) * sc;
                  out += `<circle cx="${f(colX + 3.5)}" cy="${f(py)}" r="${f(openPinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                  out += `<circle cx="${f(colX + colW - 3.5)}" cy="${f(py)}" r="${f(openPinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                }
              }
            }
          }
          // Clear inner vertical gap callouts after top/bottom panels (+ shelf-to-shelf openings)
          if (!isNarrowCab && colW >= 32) {
            const botDeduct = ri === 0 ? S.bodyThk : S.bodyThk / 2;
            const topDeduct = ri === cab.rows.length - 1 ? S.bodyThk : S.bodyThk / 2;
            const { segments } = computeSectionClearGaps(row.h, botDeduct, topDeduct, col.shelves, S.bodyThk, openShelfCenters);
            const gx = colX + colW - Math.min(18, colW * 0.25);
            segments.forEach((sg) => {
              const gTop = floor - (kick + y0 + sg.toMm) * sc;
              const gBot = floor - (kick + y0 + sg.fromMm) * sc;
              if (gBot - gTop >= 18 && sg.gapMm >= 25) {
                out += `<line x1="${f(gx)}" y1="${f(gTop + 1)}" x2="${f(gx)}" y2="${f(gBot - 1)}" stroke="${pal.dimMain}" stroke-width="0.9" opacity="0.85"/>`;
                out += `<line x1="${f(gx - 3)}" y1="${f(gTop + 1)}" x2="${f(gx + 3)}" y2="${f(gTop + 1)}" stroke="${pal.dimMain}" stroke-width="0.9" opacity="0.85"/>`;
                out += `<line x1="${f(gx - 3)}" y1="${f(gBot - 1)}" x2="${f(gx + 3)}" y2="${f(gBot - 1)}" stroke="${pal.dimMain}" stroke-width="0.9" opacity="0.85"/>`;
                const gLbl = `${sg.gapMm}`;
                const gw = Math.max(24, gLbl.length * 4.9 + 8);
                out += `<rect x="${f(gx - gw / 2)}" y="${f((gTop + gBot) / 2 - 6)}" width="${f(gw)}" height="12" rx="2.5" fill="${pal.jointBg}" stroke="${pal.dimMain}" stroke-width="0.6"/>`;
                out += `<text x="${f(gx)}" y="${f((gTop + gBot) / 2 + 3)}" fill="${pal.dimMain}" font-size="7.5" font-weight="700" text-anchor="middle">${gLbl}</text>`;
              }
            });
          }
        }
        // ---- column clear width badge (for multi-column or open zones) ----
        if (colW >= 34 && rowH >= 28 && !col.door && !columnHasDrawers(col)) {
          const wLbl = `${Math.round(lay.w)}`;
          const bw = Math.max(24, wLbl.length * 5.6 + 8);
          out += `<rect x="${f(colX + colW / 2 - bw / 2)}" y="${f(rowTopY + 5)}" width="${f(bw)}" height="12" rx="3" fill="${pal.jointBg}" opacity="0.9" stroke="${pal.dimHeight}" stroke-width="0.6"/>`;
          out += `<text x="${f(colX + colW / 2)}" y="${f(rowTopY + 13.5)}" fill="${pal.dimHeight}" font-size="8" font-weight="700" text-anchor="middle">${wLbl}</text>`;
        }
        // ---- auto-generated hidden drawer inner box (when column has no manual drawers) ----
        const hBox2D = !isNarrowCab && !columnHasDrawers(col) ? resolveHiddenDrawerBox(col, cab, S, row.h) : null;
        if (hBox2D?.enabled && hBox2D.effectiveDrawers.length > 0) {
          const insetPx = Math.min(colW * 0.25, hBox2D.sideInset * sc);
          const bx = colX + insetPx;
          const bw = Math.max(8, colW - insetPx * 2);
          const bTopY = floor - (kick + y0 + hBox2D.boxH) * sc;
          const bBotY = floor - (kick + y0) * sc;
          out += `<line x1="${f(bx)}" y1="${f(bTopY)}" x2="${f(bx)}" y2="${f(bBotY)}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 2"/>`;
          out += `<line x1="${f(bx + bw)}" y1="${f(bTopY)}" x2="${f(bx + bw)}" y2="${f(bBotY)}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 2"/>`;
          let hdy = 0;
          hBox2D.effectiveDrawers.forEach((hd, hdi) => {
            const dTop = floor - (kick + y0 + hdy + hd.frontHeight) * sc;
            const dH = Math.max(3, hd.frontHeight * sc - 2);
            out += `<rect x="${f(bx + 2)}" y="${f(dTop + 1)}" width="${f(Math.max(4, bw - 4))}" height="${f(dH)}" fill="${pal.innerFill}" stroke="#0284c7" stroke-dasharray="4 2" rx="1"/>`;
            if (dH >= 12) {
              out += `<text x="${f(bx + bw / 2)}" y="${f(dTop + dH / 2 + 3)}" fill="#0284c7" font-size="7.5" text-anchor="middle">H${hdi + 1} · ${Math.round(hd.frontHeight)}</text>`;
            }
            hdy += hd.frontHeight;
          });
          out += `<text x="${f(bx + bw / 2)}" y="${f(bTopY - 4)}" fill="#0284c7" font-size="7.5" text-anchor="middle">BOX ${Math.round(hBox2D.boxW)}×${Math.round(hBox2D.boxH)}×${Math.round(hBox2D.boxD)}</text>`;
        }
        void cabDoorText;

        // ---- sub-sections: stacked drawers / shelves / fixed panels ----
        const subs = col.sub ?? [];
        if (subs.length > 0) {
          const subMm = row.h / subs.length;
          subs.forEach((sub, si) => {
            const yBase = y0 + si * subMm;
            const yTop = floor - (kick + yBase + subMm) * sc;
            const hPx = subMm * sc;
            if (si > 0) {
              const dY = floor - (kick + yBase) * sc;
              out += `<line x1="${f(colX)}" y1="${f(dY)}" x2="${f(colX + colW)}" y2="${f(dY)}" stroke="${pal.subLine}" stroke-width="1.6"/>`;
            }
            if (sub.drawers.length > 0) {
              let sdy = 0;
              sub.drawers.forEach((sd) => {
                const dh = sd.frontHeight * sc;
                const dyTop = floor - (kick + yBase + sdy + sd.frontHeight) * sc;
                out += `<rect x="${f(colX + 6)}" y="${f(dyTop + 1)}" width="${f(colW - 12)}" height="${f(Math.max(2, dh - 2))}" fill="${pal.frontMdfFill}" stroke="${pal.frontMdfStroke}" stroke-dasharray="4 2" rx="2"/>`;
                sdy += sd.frontHeight;
              });
            } else if (sub.fixed) {
              out += `<rect x="${f(colX + 4)}" y="${f(yTop + 2)}" width="${f(colW - 8)}" height="${f(Math.max(2, hPx - 4))}" fill="${pal.fixedFill}" stroke="${pal.fixedStroke}" stroke-dasharray="6 3"/>`;
            } else if (sub.shelves > 0) {
              for (let k = 0; k < sub.shelves; k++) {
                const sy = floor - (kick + yBase + (subMm * (k + 1)) / (sub.shelves + 1)) * sc;
                out += `<line x1="${f(colX + 5)}" y1="${f(sy)}" x2="${f(colX + colW - 5)}" y2="${f(sy)}" stroke="${pal.shelfStroke}" stroke-dasharray="3 4"/>`;
              }
            }
          });
        }
        // ---- hanging rail (suits / dresses) ----
        const rail = col.rail ?? "off";
        if (rail !== "off") {
          const railY = (railH: number) => floor - (kick + y0 + railH) * sc;
          const drawRail = (h: number, label: string) => {
            const ry = railY(h);
            out += `<line x1="${f(colX + 6)}" y1="${f(ry)}" x2="${f(colX + colW - 6)}" y2="${f(ry)}" stroke="${pal.railColor}" stroke-width="2.5"/>`;
            out += `<circle cx="${f(colX + 6)}" cy="${f(ry)}" r="3" fill="${pal.railColor}"/>`;
            out += `<circle cx="${f(colX + colW - 6)}" cy="${f(ry)}" r="3" fill="${pal.railColor}"/>`;
            out += `<text x="${f(colX + colW / 2)}" y="${f(ry - 4)}" fill="${pal.railColor}" font-size="7.5" text-anchor="middle">${label}</text>`;
          };
          const rh = col.railHeight ?? (rail === "suits" ? S.railSuitsH : rail === "dresses" ? S.railDressesH : S.railDouble1);
          if (rail === "suits") drawRail(rh, "SUITS");
          else if (rail === "dresses") drawRail(rh, "DRESSES");
          else if (rail === "double") { drawRail(rh, "SUITS"); drawRail(S.railDouble2, "DRESSES"); }

          // shelves above the rail (auto = max count with gap ≥ railShelfMinGap, evenly spaced; manual = Y positions)
          if (col.railShelf) {
            const cabS = resolveCabinetShelfSettings(cab, S);
            const nRailPins = Math.max(1, Math.round(cabS.shelfHolesPerSide));
            const railPinR = Math.max(1.1, Math.min(2.1, cabS.holeDiameter * sc * 0.45));
            railShelfYs(col, cabS, row.h).forEach((shelfY) => {
              const sy = floor - (kick + y0 + shelfY) * sc;
              out += `<line x1="${f(colX + 3)}" y1="${f(sy)}" x2="${f(colX + colW - 3)}" y2="${f(sy)}" stroke="${pal.shelfStroke}" stroke-width="1.2" stroke-dasharray="${col.railShelfMode === "manual" ? "none" : "3 4"}"/>`;
              if (!isNarrowCab && colW >= 18) {
                for (let j = 0; j < nRailPins; j++) {
                  const py = floor - (kick + y0 + shelfY + (j - (nRailPins - 1) / 2) * cabS.shelfHoleSpacing) * sc;
                  out += `<circle cx="${f(colX + 3.5)}" cy="${f(py)}" r="${f(railPinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                  out += `<circle cx="${f(colX + colW - 3.5)}" cy="${f(py)}" r="${f(railPinR)}" fill="${pal.dimMain}" opacity="0.85"/>`;
                }
              }
            });
          }
        }
      });
      y0 += row.h;
    });

    // ---- stacked boxes: draw the joint line between each pair of boxes ----
    if (stackOn(cab)) {
      const kick0 = kick;
      let cum = 0;
      stackedHeights(cab).forEach((bh, bi) => {
        cum += bi === 0 ? bh - kick0 : bh;
        if (bi < stackedHeights(cab).length - 1) {
          const jy = floor - (kick0 + cum) * sc;
          out += `<line x1="${f(x)}" y1="${f(jy)}" x2="${f(x + cw)}" y2="${f(jy)}" stroke="${pal.jointBg}" stroke-width="3"/>`;
          out += `<line x1="${f(x)}" y1="${f(jy)}" x2="${f(x + cw)}" y2="${f(jy)}" stroke="${pal.floor}" stroke-width="1" stroke-dasharray="8 4"/>`;
          out += `<text x="${f(x + cw - 6)}" y="${f(jy - 5)}" fill="${pal.jointText}" font-size="9" text-anchor="end">box ${bi + 1} / box ${bi + 2} joint</text>`;
        }
      });
    }

    // ---- full-height doors: one long door spanning the whole carcass ----
    const fullBodyH = stackOn(cab) ? stackedHeights(cab).reduce((a, h) => a + h, 0) - kick : cab.height - kick;
    // cabinet-level full door (Boxes control) — supports mdf-left/right/double etc
    if (cab.fullDoor && cab.fullDoor !== "off") {
      const fd = cab.fullDoor as string;
      const glass = fd.startsWith("glass");
      const isPolyFull = fd.startsWith("poly") || fd.startsWith("ply");
      const suffix = fd.includes("-") ? fd.split("-")[1] : "";
      const doorH = fullBodyH * sc;
      const doorTopY = floor - (kick + fullBodyH) * sc;
      const n = suffix === "double" ? 2 : suffix === "left" || suffix === "right" ? 1 : (cab.width > 620 ? 2 : 1);
      const thisFullFill = glass ? pal.glassFill : customFinish ?? pal.doorFill;
      const thisFullText = glass ? pal.doorText : hasCustomDoorTint ? contrastTextForHex(thisFullFill, pal.doorText) : pal.doorText;
      const fdType = n === 2 ? "double" : "single";
      const fdSwing = suffix === "right" ? "right" : "left";
      const fdSpec: any = { type: fdType, style: "overlay", swing: fdSwing, material: glass ? "glass" : isPolyFull ? "poly" : "mdf", mdfThk: S.mdfThk, hingeBrand: "Universal 35mm", hasHandle: true, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges };
      const dd = doorDims(cab.width, fullBodyH, fdSpec, S);
      const nH = !glass && !isPolyFull ? effectiveHingeCount(fdSpec, dd.h) : 0;
      const cupYs = nH > 0
        ? solveMdfHingePositions(
            dd.h,
            hingeCupYs(dd.h, nH),
            collectDoorObstacleBands(cab, S, null, 0, fullBodyH, true),
            S.hingeCupDiameter,
            S.doorGap,
            0,
          ).ys
        : [];
      const isBandedFull = isPolyFull || (!glass && mdfBanded(S));
      const fullBandCol = isPolyFull ? "#0f766e" : "#d97706";
      for (let j = 0; j < n; j++) {
        const dw = cw / n;
        const lx = x + j * dw + g;
        const ly = doorTopY + g;
        const lw = dw - 2 * g;
        const lh = doorH - 2 * g;
        out += `<rect x="${f(lx)}" y="${f(ly)}" width="${f(lw)}" height="${f(lh)}" fill="${thisFullFill}" stroke="${glass ? pal.glassStroke : pal.doorStroke}" stroke-width="${glass ? 2 : 1.4}"/>`;
        if (isBandedFull) out += drawBandingIndicator(lx, ly, lw, lh, fullBandCol);
        if (cupYs.length > 0) {
          const hingedLeft = n === 1 ? fdSwing === "left" : j === 0;
          out += drawMdfHinges(lx, ly, lw, lh, dd.h, cupYs, hingedLeft);
        }
        [doorTopY + doorH * 0.2, doorTopY + doorH * 0.8].forEach((cy) => {
          const hx = n === 2 && j === 0 ? x + dw - g - 9 : x + j * dw + g + 9;
          out += `<circle cx="${f(hx)}" cy="${f(cy)}" r="2.4" fill="${pal.handleFill}"/>`;
        });
      }
      out += `<text x="${f(x + cw / 2)}" y="${f(doorTopY + 16)}" fill="${thisFullText}" font-size="9" text-anchor="middle">${glass ? "GLASS / ALU · FULL CABINET" : "FULL-CABINET DOOR"}</text>`;
    } else {
      cab.rows.forEach((row) => {
        const lays = columnLayout(cab, row, S);
        lays.forEach((lay) => {
          const col = lay.col;
          if (!col.door?.full || col.fixed) return;
          if (columnHasDrawers(col) && !col.drawers.every((d) => d.hidden)) return;
          const colX = x + (S.bodyThk + lay.x) * sc;
          const colW = lay.w * sc;
          const n = col.door.type === "double" || col.door.type === "sliding" ? 2 : 1;
          const glass = col.door.material === "glass";
          const doorH = fullBodyH * sc;
          const doorTopY = floor - (kick + fullBodyH) * sc;
          const thisFullFill = glass ? pal.glassFill : customFinish ? customFinish : col.door.material === "poly" ? plyColor : pal.doorFill;
          const thisFullText = glass ? pal.doorText : hasCustomDoorTint ? contrastTextForHex(thisFullFill, pal.doorText) : pal.doorText;
          const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, S);
          const dd = doorDims(faceW, fullBodyH, col.door, S);
          const nH = col.door.material === "mdf" ? effectiveHingeCount(col.door, dd.h) : 0;
          const cupYs = nH > 0
            ? solveMdfHingePositions(
                dd.h,
                hingeCupYs(dd.h, nH),
                collectDoorObstacleBands(cab, S, col, 0, fullBodyH, true),
                S.hingeCupDiameter,
                S.doorGap,
                0,
              ).ys
            : [];
          const isBandedFull = col.door.material === "poly" || (col.door.material === "mdf" && mdfBanded(S, col.door.finish));
          const fullBandCol = col.door.material === "poly" ? "#0f766e" : "#d97706";
          for (let j = 0; j < n; j++) {
            const dw = colW / n;
            const lx = colX + j * dw + g;
            const ly = doorTopY + g;
            const lw = dw - 2 * g;
            const lh = doorH - 2 * g;
            out += `<rect x="${f(lx)}" y="${f(ly)}" width="${f(lw)}" height="${f(lh)}" fill="${thisFullFill}" stroke="${glass ? pal.glassStroke : pal.doorStroke}" stroke-width="${glass ? 2 : 1.4}"/>`;
            if (isBandedFull) out += drawBandingIndicator(lx, ly, lw, lh, fullBandCol);
            if (cupYs.length > 0) {
              const hingedLeft = n === 1 ? col.door.swing === "left" : j === 0;
              out += drawMdfHinges(lx, ly, lw, lh, dd.h, cupYs, hingedLeft);
            }
            [doorTopY + doorH * 0.2, doorTopY + doorH * 0.8].forEach((cy) => {
              const hx = n === 2 && j === 0 ? colX + dw - g - 9 : colX + j * dw + g + 9;
              out += `<circle cx="${f(hx)}" cy="${f(cy)}" r="2.4" fill="${pal.handleFill}"/>`;
            });
          }
          out += `<text x="${f(colX + colW / 2)}" y="${f(doorTopY + 16)}" fill="${thisFullText}" font-size="9" text-anchor="middle">${glass ? "GLASS / ALU · FULL HEIGHT" : "FULL-HEIGHT DOOR"}</text>`;
        });
      });
    }

    // ---- polygon corner W−33 / H−33 joint frame + badge layered above closed doors ----
    if (isPolyCorner) {
      const Tpx = Math.max(2.2, S.bodyThk * sc);
      const boxTopY = top;
      const boxBotY = floor - kick * sc;
      const boxHpx = Math.max(8, boxBotY - boxTopY);
      const boxH = Math.max(40, Math.round((cab.height - kick) * 10) / 10);
      const d2T = Math.round(S.bodyThk * 2 * 10) / 10;
      const sideH = Math.max(40, Math.round((boxH - d2T) * 10) / 10);
      const capColor = isCornerH33 ? "#0284c7" : "#64748b";
      const capFill = isCornerH33 ? "rgba(14,165,233,0.34)" : "rgba(100,116,139,0.22)";
      const wallColor = isCornerH33 ? "#d97706" : "#059669";
      const wallFill = isCornerH33 ? "rgba(245,158,11,0.26)" : "rgba(16,185,129,0.22)";
      if (isCornerH33) {
        out += `<rect x="${f(x)}" y="${f(boxTopY)}" width="${f(cw)}" height="${f(Tpx)}" fill="${capFill}" stroke="${capColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x)}" y="${f(boxBotY - Tpx)}" width="${f(cw)}" height="${f(Tpx)}" fill="${capFill}" stroke="${capColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x)}" y="${f(boxTopY + Tpx)}" width="${f(Tpx)}" height="${f(Math.max(2, boxHpx - 2 * Tpx))}" fill="${wallFill}" stroke="${wallColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x + cw - Tpx)}" y="${f(boxTopY + Tpx)}" width="${f(Tpx)}" height="${f(Math.max(2, boxHpx - 2 * Tpx))}" fill="${wallFill}" stroke="${wallColor}" stroke-width="1.3"/>`;
      } else {
        out += `<rect x="${f(x)}" y="${f(boxTopY)}" width="${f(Tpx)}" height="${f(boxHpx)}" fill="${wallFill}" stroke="${wallColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x + cw - Tpx)}" y="${f(boxTopY)}" width="${f(Tpx)}" height="${f(boxHpx)}" fill="${wallFill}" stroke="${wallColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x + Tpx)}" y="${f(boxTopY)}" width="${f(Math.max(4, cw - 2 * Tpx))}" height="${f(Tpx)}" fill="${capFill}" stroke="${capColor}" stroke-width="1.3"/>`;
        out += `<rect x="${f(x + Tpx)}" y="${f(boxBotY - Tpx)}" width="${f(Math.max(4, cw - 2 * Tpx))}" height="${f(Tpx)}" fill="${capFill}" stroke="${capColor}" stroke-width="1.3"/>`;
      }
      if (cw >= 74 && boxHpx >= 60) {
        const badgeLbl = isCornerH33 ? `H−${d2T} · SIDES ${sideH}` : `W−${d2T} · SIDES ${boxH}`;
        const bw = Math.min(cw - 12, Math.max(76, badgeLbl.length * 5.8 + 12));
        const by = boxTopY + Tpx + 8;
        out += `<rect x="${f(x + cw / 2 - bw / 2)}" y="${f(by)}" width="${f(bw)}" height="16" rx="3" fill="${pal.jointBg}" stroke="${isCornerH33 ? capColor : wallColor}" stroke-width="1.1" opacity="0.96"/>`;
        out += `<text x="${f(x + cw / 2)}" y="${f(by + 11.2)}" fill="${isCornerH33 ? capColor : wallColor}" font-size="8.5" font-weight="700" text-anchor="middle">${badgeLbl}</text>`;
      }
    }

    // ---- cover panels (L / R only in the FRONT view) ----
    // Top/Bottom covers are horizontal panels (width × DEEP) — they are NOT
    // visible in a front elevation, so they are not drawn here (they still
    // appear in 3D, the cut list, nesting and DXF).
    (cab.covers ?? []).forEach((cv) => {
      if (cv.side !== "L" && cv.side !== "R") return;
      const label = cv.side === "L" ? "L" : "R";
      // thk 0 = auto (ply 16.5 / MDF 19) — same rule as the model
      const cvThk = cv.thk > 0 ? cv.thk : cv.mat === "plywood" ? S.bodyThk : S.mdfThk;
      const pthk = Math.max(2, cvThk * sc);
      const finish = cv.finish ?? "white";
      const mdf = cv.mat !== "plywood";
      const fill = mdf ? (finish === "oak" ? pal.coverOakFill : pal.coverWhiteFill) : pal.coverPlyFill;
      const stroke = mdf ? (finish === "oak" ? pal.coverOakStroke : pal.coverWhiteStroke) : pal.coverPlyStroke;
      if (cv.side === "L") {
        out += `<rect x="${f(x - pthk)}" y="${f(top)}" width="${f(pthk)}" height="${f(ch)}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
        out += `<text x="${f(x - pthk / 2)}" y="${f(top + 12)}" fill="${stroke}" font-size="7" text-anchor="middle" transform="rotate(-90,${f(x - pthk / 2)},${f(top + 12)})">COVER ${label} ${Math.round(cv.w)}×${Math.round(cv.h)}</text>`;
      } else {
        out += `<rect x="${f(x + cw)}" y="${f(top)}" width="${f(pthk)}" height="${f(ch)}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
        out += `<text x="${f(x + cw + pthk / 2)}" y="${f(top + 12)}" fill="${stroke}" font-size="7" text-anchor="middle" transform="rotate(-90,${f(x + cw + pthk / 2)},${f(top + 12)})">COVER ${label} ${Math.round(cv.w)}×${Math.round(cv.h)}</text>`;
      }
    });

    const isSinkTag = cab.boxType === "sink";
    const railTag = isSinkTag
      ? ` · SINK 3×${Math.round(resolvedTopRailDepth(cab))}`
      : cab.topPanelMode === "rails" || cab.bottomPanelMode === "rails"
        ? ` · ${cab.topPanelMode === "rails" ? `T2×${Math.round(resolvedTopRailDepth(cab))}` : ""}${cab.topPanelMode === "rails" && cab.bottomPanelMode === "rails" ? "/" : ""}${cab.bottomPanelMode === "rails" ? `B2×${Math.round(resolvedBottomRailDepth(cab))}` : ""}`
        : "";
    const backPlan = resolveCabinetBackPlan(cab, S);
    const noBackTag =
      backPlan.mode === "none"
        ? " · NO BACK"
        : backPlan.mode === "partial"
          ? ` · PARTIAL BACK (${backPlan.enabledDivisions}/${backPlan.totalDivisions})`
          : "";
    const typeTag = getCabinetTypePrintLabel(cab.type);
    const cornerMethodTag = isPolyCorner
      ? ` · ${isCornerH33 ? `H−${Math.round(S.bodyThk * 2 * 10) / 10} (full T/B)` : `W−${Math.round(S.bodyThk * 2 * 10) / 10} (inset T/B)`}`
      : "";
    const cabKick = Math.round(kickH(cab, S) * 10) / 10;
    const cabBoxH = Math.round(boxHeight(cab, S) * 10) / 10;
    const backAddElev = Math.round(appliedBackThickness(cab, S) * 10) / 10;
    const frontAddElev = Math.round(appliedFrontThickness(cab, S) * 10) / 10;
    const totalDElev = Math.round(totalCabinetDepth(cab, S) * 10) / 10;
    const kickTag = cabKick > 0 ? ` + kick ${cabKick}` : "";
    const depthTag = backAddElev > 0 || frontAddElev > 0
      ? ` (D ${totalDElev}: ${cab.depth}${backAddElev > 0 ? `+${backAddElev}B` : ""}${frontAddElev > 0 ? `+${frontAddElev}F` : ""})`
      : "";
    out += `<text x="${f(x + cw / 2)}" y="${f(top - 26)}" fill="${pal.titleColor}" font-size="13" font-weight="700" text-anchor="middle">${esc(cab.name)}${cab.qty > 1 ? ` ×${cab.qty}` : ""} · ${esc(typeTag)}</text>`;
    out += `<text x="${f(x + cw / 2)}" y="${f(top - 10)}" fill="${pal.subLabelColor}" font-size="9.5" text-anchor="middle">${cab.width}×${cabBoxH}×${cab.depth}${kickTag}${depthTag}${cab.isKitchen ? " · K" : ""}${cornerMethodTag}${railTag}${noBackTag}${cab.type === "L" || cab.type === "C" ? ` · ${cab.type}-notch` : ""}</text>`;
    out += dim(x, floor + 30, x + cw, floor + 30, `${cab.width}`, pal.dimMain);
    if (!arranged && ci === pos.length - 1) out += dim(x + cw + 24, floor, x + cw + 24, top, `${cabBoxH}${cabKick > 0 ? ` (+${cabKick})` : ""}`, pal.dimHeight, "v");
    if (arranged) out += dim(x + cw + 18, floor, x + cw + 18, top, `${cabBoxH}${cabKick > 0 ? ` (+${cabKick})` : ""}`, pal.dimHeight, "v");
  });

  // ---- Inter-cabinet horizontal GAP dimensions (between adjacent non-overlapping cabinets) ----
  const sortedByX = [...draw].sort((a, b) => a.x - b.x);
  for (let i = 0; i < sortedByX.length - 1; i++) {
    const a = sortedByX[i]!;
    const b = sortedByX[i + 1]!;
    const gapMm = Math.round(b.x - (a.x + a.cab.width));
    if (gapMm >= 2) {
      const gx1 = left + (a.x + a.cab.width - minX) * sc;
      const gx2 = left + (b.x - minX) * sc;
      const gy = base + 56;
      out += dim(gx1, gy, gx2, gy, `gap ${gapMm}`, pal.warn);
      out += `<line x1="${f(gx1)}" y1="${f(base)}" x2="${f(gx1)}" y2="${f(gy)}" stroke="${pal.warn}" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.6"/>`;
      out += `<line x1="${f(gx2)}" y1="${f(base)}" x2="${f(gx2)}" y2="${f(gy)}" stroke="${pal.warn}" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.6"/>`;
    }
  }
  const gu = opts?.guides;
  if (gu) {
    if (gu.vx !== undefined)
      out += `<line x1="${f(left + (gu.vx - minX) * sc)}" y1="40" x2="${f(left + (gu.vx - minX) * sc)}" y2="${f(base)}" stroke="${pal.guideV}" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.85"/>`;
    if (gu.vy !== undefined) {
      const gy = base - gu.vy * sc;
      out += `<line x1="30" y1="${f(gy)}" x2="${f(W - 30)}" y2="${f(gy)}" stroke="${pal.guideH}" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.85"/>`;
      if (gu.label) out += `<text x="${f(W - 34)}" y="${f(gy - 6)}" fill="${pal.guideH}" font-size="11" text-anchor="end">${gu.label}</text>`;
    }
  }
  if (opts?.showRunDatums && opts.cabinetRuns?.length) {
    const drawById = new Map(draw.map((d) => [d.cab.id, d]));
    opts.cabinetRuns.forEach((run) => {
      const solved = computeGridRunShelfAlignment(run, cabs, S);
      solved.rowPlans.forEach((rp) => {
        if (rp.cabinetIds.length < 2) return;
        const members = rp.cabinetIds
          .map((id) => drawById.get(id))
          .filter((m): m is (typeof draw)[number] => !!m);
        if (members.length < 2) return;
        const xMinMm = Math.min(...members.map((m) => m.x));
        const xMaxMm = Math.max(...members.map((m) => m.x + m.cab.width));
        const lx1 = left + (xMinMm - minX) * sc - 14;
        const lx2 = left + (xMaxMm - minX) * sc + 14;
        const stroke = rp.row === 0 ? "#0284c7" : "#0891b2";
        rp.plan.datums.forEach((d) => {
          if (d.cabIds.length < 2 && d.alignedZoneCount < 2) return;
          const gy = base - d.floorY * sc;
          const label = solved.rowPlans.length > 1 ? `R${rp.row + 1} Y${Math.round(d.floorY)}` : `Y${Math.round(d.floorY)}`;
          out += `<line x1="${f(lx1)}" y1="${f(gy)}" x2="${f(lx2)}" y2="${f(gy)}" stroke="${stroke}" stroke-width="1.15" stroke-dasharray="6 3" opacity="0.82"/>`;
          out += `<text x="${f(lx2 + 4)}" y="${f(gy + 3)}" fill="${stroke}" font-size="8.5" font-family="monospace" font-weight="700">${label}</text>`;
        });
      });
    });
  }
  // raw project panels — cyan dashed labeled rectangles on the floor row
  ppos.forEach(({ pn, x, y }) => {
    const pw = pn.w * sc;
    const ph = pn.h * sc;
    const px = left + (x - minX) * sc;
    const py = base - (y + pn.h) * sc;
    const thk = pn.thk > 0 ? pn.thk : pn.material === "plywood" ? S.bodyThk : pn.material === "back" ? S.backThk : S.mdfThk;
    const fill =
      pn.material === "mdf" ? (pn.finish === "oak" ? pal.panelMdfOak : pal.panelMdfWhite) : pn.material === "back" ? pal.panelBack : pal.panelPly;
    const warnPn = !!opts?.warn?.includes(pn.id);
    out += `<rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}" rx="2" fill="${fill}" stroke="${warnPn ? pal.warn : pal.panelStroke}" stroke-width="${warnPn ? 2.5 : 1.5}" stroke-dasharray="7 4"/>`;
    if (warnPn)
      out += `<text x="${f(px + pw / 2)}" y="${f(py - 22)}" fill="${pal.warn}" font-size="10" text-anchor="middle" font-weight="700">⚠ overlap</text>`;
    out += `<text x="${f(px + pw / 2)}" y="${f(py - 8)}" fill="${warnPn ? pal.warn : pal.panelStroke}" font-size="11" font-weight="700" text-anchor="middle">${esc(pn.name)}</text>`;
    out += `<text x="${f(px + pw / 2)}" y="${f(py + ph / 2 + 4)}" fill="${pal.panelDimText}" font-size="10" text-anchor="middle">${Math.round(pn.w)}×${Math.round(pn.h)}×${thk}</text>`;
  });
  out += "</svg>";
  return out;

  function dim(x1: number, y1: number, x2: number, y2: number, label: string, color: string, o: "h" | "v" = "h") {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const len = o === "h" ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
    const aw = Math.min(5.5, Math.max(2.5, len / 6));
    const pw = Math.max(28, label.length * 6.4 + 10);
    const ph = 16;
    let s = `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${color}" stroke-width="1.3"/>`;
    if (o === "h") {
      const lx = Math.min(x1, x2), rx = Math.max(x1, x2);
      s += `<line x1="${f(lx)}" y1="${f(y1 - 6)}" x2="${f(lx)}" y2="${f(y1 + 6)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<line x1="${f(rx)}" y1="${f(y2 - 6)}" x2="${f(rx)}" y2="${f(y2 + 6)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<polygon points="${f(lx)},${f(y1)} ${f(lx + aw)},${f(y1 - aw * 0.55)} ${f(lx + aw)},${f(y1 + aw * 0.55)}" fill="${color}"/>`;
      s += `<polygon points="${f(rx)},${f(y2)} ${f(rx - aw)},${f(y2 - aw * 0.55)} ${f(rx - aw)},${f(y2 + aw * 0.55)}" fill="${color}"/>`;
      s += `<rect x="${f(mx - pw / 2)}" y="${f(my - ph / 2)}" width="${f(pw)}" height="${ph}" rx="4" fill="${pal.jointBg}" stroke="${color}" stroke-width="1"/>`;
      s += `<text x="${f(mx)}" y="${f(my + 3.8)}" fill="${color}" font-size="10.5" font-weight="700" text-anchor="middle">${label}</text>`;
    } else {
      const ty = Math.min(y1, y2), by = Math.max(y1, y2);
      s += `<line x1="${f(x1 - 6)}" y1="${f(ty)}" x2="${f(x1 + 6)}" y2="${f(ty)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<line x1="${f(x2 - 6)}" y1="${f(by)}" x2="${f(x2 + 6)}" y2="${f(by)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<polygon points="${f(x1)},${f(ty)} ${f(x1 - aw * 0.55)},${f(ty + aw)} ${f(x1 + aw * 0.55)},${f(ty + aw)}" fill="${color}"/>`;
      s += `<polygon points="${f(x2)},${f(by)} ${f(x2 - aw * 0.55)},${f(by - aw)} ${f(x2 + aw * 0.55)},${f(by - aw)}" fill="${color}"/>`;
      s += `<g transform="rotate(-90 ${f(mx)} ${f(my)})">`;
      s += `<rect x="${f(mx - pw / 2)}" y="${f(my - ph / 2)}" width="${f(pw)}" height="${ph}" rx="4" fill="${pal.jointBg}" stroke="${color}" stroke-width="1"/>`;
      s += `<text x="${f(mx)}" y="${f(my + 3.8)}" fill="${color}" font-size="10.5" font-weight="700" text-anchor="middle">${label}</text>`;
      s += `</g>`;
    }
    return s;
  }
}

/**
 * DEPTH (side) view — every cabinet drawn in true depth profile.
 * Horizontal axis = depth (rear at LEFT, front at RIGHT), vertical = height.
 * Shows: carcass, veneer back, toe-kick recess, overlay front (door/drawer
 * plane), stacked-box joints and cover panels (L cover = the side you see).
 * Raw panels are edge-on slabs (thk × h). Read-only — positions come from the
 * front view / plan view.
 */
export function buildSideSvg(cabs: Cabinet[], S: Settings, panels: PanelItem[] = [], theme: UiTheme = "dark"): string {
  const pal = elevPalette(theme);
  const pos = layoutCabs(cabs).filter((p) => Number.isFinite(p.cab.depth) && p.cab.depth > 0);
  const ppos = panelPositions(cabs, panels);
  const thkOf = (pn: PanelItem) =>
    (Number.isFinite(pn.thk) && pn.thk > 0 ? pn.thk : pn.material === "mdf" ? S.mdfThk : pn.material === "back" ? S.backThk : S.bodyThk);

  // metrics — horizontal extent = depths (cabinets) + panel thicknesses
  const W = 1400, H = 720, padL = 110, padR = 130, padT = 96, padB = 110;
  const minXRaw = Math.min(...pos.map((p) => p.x - appliedBackThickness(p.cab, S)), ...ppos.map((p) => p.x), 0);
  const maxXRaw = Math.max(...pos.map((p) => p.x + p.cab.depth), ...ppos.map((p) => p.x + thkOf(p.pn)), 1);
  const maxHRaw = Math.max(...pos.map((p) => p.y + p.cab.height), ...ppos.map((p) => (p.y ?? 0) + p.pn.h), 1);
  const minX = Number.isFinite(minXRaw) ? minXRaw : 0;
  const maxX = Number.isFinite(maxXRaw) ? maxXRaw : 1000;
  const maxH = Number.isFinite(maxHRaw) ? maxHRaw : 1000;
  const totalW = Math.max(1, maxX - minX);
  const sc = Math.min((W - padL - padR) / totalW, (H - padT - padB) / maxH);
  const base = H - padB;
  const left = padL + (W - padL - padR - totalW * sc) / 2;

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="JetBrains Mono, monospace">`;
  out += `<defs><pattern id="kickhatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${pal.hatchBg}"/><rect width="2" height="6" fill="${pal.hatchStripe}"/></pattern></defs>`;
  out += `<rect width="${W}" height="${H}" fill="${pal.bg}"/>`;
  for (let gy = 70; gy <= H; gy += 50) out += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="${pal.grid}"/>`;
  for (let gx = 0; gx <= W; gx += 50) out += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="${pal.grid}"/>`;
  out += `<line x1="0" y1="${base}" x2="${W}" y2="${base}" stroke="${pal.floor}" stroke-width="2"/>`;
  out += `<text x="${W / 2}" y="26" fill="${pal.sideTitle}" font-size="15" font-weight="700" text-anchor="middle">DEPTH (SIDE) VIEW — rear at LEFT · front at RIGHT · true depth</text>`;
  out += `<text x="${W / 2}" y="44" fill="${pal.sideSub}" font-size="10" text-anchor="middle">left side viewed · kick recess, veneer back (+total depth), overlay front and covers shown to scale</text>`;

  pos.forEach((p, ci) => {
    const cab = p.cab;
    const kick = kickH(cab, S);
    const D = cab.depth;
    const backAdd = appliedBackThickness(cab, S);
    const frontThk = cab.hasFronts !== false ? S.mdfThk : 0;
    const Hc = cab.height;
    const bodyD = D;
    const x = left + (p.x - minX) * sc;
    const floor = base - p.y * sc;
    const top = floor - Hc * sc;
    const dw = D * sc;
    const bodyW = bodyD * sc;

    // silhouette (carcass) — exact entered carcass depth (e.g. 575mm)
    out += `<rect x="${f(x)}" y="${f(top)}" width="${f(dw)}" height="${f(Hc * sc)}" fill="${pal.carcassFill}" stroke="${pal.carcassStroke}" stroke-width="1.6"/>`;
    // back at the rear — applied veneer adds behind the carcass (total = 575 + 5 = 580mm)
    if (effectiveHasBack(cab)) {
      const backT = backThkOf(cab, S);
      const backX = backAdd > 0 ? x - backT * sc : x;
      out += `<rect x="${f(backX)}" y="${f(top)}" width="${f(backT * sc)}" height="${f((Hc - kick) * sc)}" fill="${pal.backStrip}" stroke="${pal.floor}" stroke-width="0.7"/>`;
    }
    // structural top/bottom cross-section (Full / 2-Rail Stretchers / 3-Part Kitchen Sink)
    {
      const Tpx = Math.max(1.5, S.bodyThk * sc);
      const bodyTop = top;
      const bodyBot = floor - kick * sc;
      const isSinkSide = cab.boxType === "sink";
      const topR = Math.min(bodyD, resolvedTopRailDepth(cab)) * sc;
      const botR = Math.min(bodyD, resolvedBottomRailDepth(cab)) * sc;
      if (isSinkSide) {
        out += `<rect x="${f(x)}" y="${f(bodyTop)}" width="${f(topR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
        out += `<rect x="${f(x + bodyW - topR)}" y="${f(bodyTop)}" width="${f(topR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
        out += `<rect x="${f(x + bodyW - Tpx)}" y="${f(bodyTop + Tpx)}" width="${f(Tpx)}" height="${f(topR)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
      } else if (cab.topPanelMode === "rails") {
        out += `<rect x="${f(x)}" y="${f(bodyTop)}" width="${f(topR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
        out += `<rect x="${f(x + bodyW - topR)}" y="${f(bodyTop)}" width="${f(topR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
      } else {
        const isSidePolyCorner = isCorner(cab.type) && cab.cornerSpec?.style !== "blindBase";
        const isSideH33 = isSidePolyCorner && cab.cornerSpec?.constructionMethod === "h-minus-33";
        const capFill = isSideH33 ? "rgba(14,165,233,0.34)" : pal.colDividerFill;
        const capStroke = isSideH33 ? "#0284c7" : pal.carcassStroke;
        const capX = isSidePolyCorner && !isSideH33 ? x + Tpx : x;
        const capW = isSidePolyCorner && !isSideH33 ? Math.max(4, bodyW - 2 * Tpx) : bodyW;
        out += `<rect x="${f(capX)}" y="${f(bodyTop)}" width="${f(capW)}" height="${f(Tpx)}" fill="${capFill}" stroke="${capStroke}" stroke-width="${isSidePolyCorner ? "1.1" : "0.9"}"/>`;
      }
      if (cab.bottomPanelMode === "rails") {
        out += `<rect x="${f(x)}" y="${f(bodyBot - Tpx)}" width="${f(botR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
        out += `<rect x="${f(x + bodyW - botR)}" y="${f(bodyBot - Tpx)}" width="${f(botR)}" height="${f(Tpx)}" fill="${pal.colDividerFill}" stroke="${pal.carcassStroke}" stroke-width="1"/>`;
      } else {
        const isSidePolyCorner = isCorner(cab.type) && cab.cornerSpec?.style !== "blindBase";
        const isSideH33 = isSidePolyCorner && cab.cornerSpec?.constructionMethod === "h-minus-33";
        const capFill = isSideH33 ? "rgba(14,165,233,0.34)" : pal.colDividerFill;
        const capStroke = isSideH33 ? "#0284c7" : pal.carcassStroke;
        const capX = isSidePolyCorner && !isSideH33 ? x + Tpx : x;
        const capW = isSidePolyCorner && !isSideH33 ? Math.max(4, bodyW - 2 * Tpx) : bodyW;
        out += `<rect x="${f(capX)}" y="${f(bodyBot - Tpx)}" width="${f(capW)}" height="${f(Tpx)}" fill="${capFill}" stroke="${capStroke}" stroke-width="${isSidePolyCorner ? "1.1" : "0.9"}"/>`;
        if (isSidePolyCorner) {
          const wallColor = isSideH33 ? "#d97706" : "#059669";
          const wallY = isSideH33 ? bodyTop + Tpx : bodyTop;
          const wallH = isSideH33 ? Math.max(4, bodyBot - bodyTop - 2 * Tpx) : Math.max(4, bodyBot - bodyTop);
          const boxH = Math.max(40, Math.round((Hc - kick) * 10) / 10);
          const sideH = isSideH33 ? Math.max(40, Math.round((boxH - 2 * S.bodyThk) * 10) / 10) : boxH;
          out += `<line x1="${f(x + bodyW - Tpx / 2)}" y1="${f(wallY)}" x2="${f(x + bodyW - Tpx / 2)}" y2="${f(wallY + wallH)}" stroke="${wallColor}" stroke-width="2" stroke-dasharray="${isSideH33 ? "none" : "5 3"}"/>`;
          if (bodyW >= 68 && wallH >= 48) {
            const lbl = isSideH33 ? `H−${Math.round(S.bodyThk * 2 * 10) / 10} · Wall ${sideH}` : `W−${Math.round(S.bodyThk * 2 * 10) / 10} · Wall ${sideH}`;
            const bw = Math.min(bodyW - 10, Math.max(76, lbl.length * 5.6 + 10));
            const by = wallY + wallH / 2 - 8;
            out += `<rect x="${f(x + bodyW / 2 - bw / 2)}" y="${f(by)}" width="${f(bw)}" height="16" rx="3" fill="${pal.jointBg}" stroke="${wallColor}" stroke-width="1" opacity="0.94"/>`;
            out += `<text x="${f(x + bodyW / 2)}" y="${f(by + 11)}" fill="${wallColor}" font-size="8.2" font-weight="700" text-anchor="middle">${lbl}</text>`;
          }
        }
      }
    }
    // overlay front plane (door / drawer faces)
    if (frontThk > 0) {
      out += `<rect x="${f(x + bodyW)}" y="${f(top)}" width="${f(frontThk * sc)}" height="${f((Hc - kick) * sc)}" fill="${pal.doorFill}" stroke="${pal.doorStroke}" stroke-width="1"/>`;
      const full = cab.fullDoor && cab.fullDoor !== "off";
      out += `<text x="${f(x + bodyW + frontThk * sc + 6)}" y="${f(top + (Hc - kick) * sc * 0.4)}" fill="${pal.doorText}" font-size="7.5" transform="rotate(-90 ${f(x + bodyW + frontThk * sc + 6)} ${f(top + (Hc - kick) * sc * 0.4)})" text-anchor="middle">${full ? (String(cab.fullDoor).startsWith("glass") ? "GLASS" : "FULL DOOR") : "FRONTS"}</text>`;
    }
    // toe kick recess: board face 75mm behind the cabinet outer depth D
    if (kick > 0) {
      const kbW = Math.max(0, (D - 75) * sc);
      const recessW = Math.max(0, dw - kbW);
      out += `<rect x="${f(x)}" y="${f(floor - kick * sc)}" width="${f(kbW)}" height="${f(kick * sc)}" fill="url(#kickhatch)" stroke="${pal.kickStroke}"/>`;
      out += `<rect x="${f(x + kbW)}" y="${f(floor - kick * sc)}" width="${f(recessW)}" height="${f(kick * sc)}" fill="none" stroke="${pal.sideSub}" stroke-width="0.7" stroke-dasharray="3 3"/>`;
    }
    // stacked boxes: joint line
    if (stackOn(cab)) {
      let cum = kick;
      stackedHeights(cab).forEach((bh, bi) => {
        cum += bh;
        if (bi < stackedHeights(cab).length - 1) {
          const jy = floor - cum * sc;
          out += `<line x1="${f(x)}" y1="${f(jy)}" x2="${f(x + dw)}" y2="${f(jy)}" stroke="${pal.floor}" stroke-width="1" stroke-dasharray="8 4"/>`;
        }
      });
    }

    // cover panels
    (cab.covers ?? []).forEach((cv) => {
      const dims = coverPanelDims(cab, S, cv);
      const cvThk = dims.thk;
      const fill = cv.mat === "mdf" ? (cv.finish === "oak" ? pal.coverOakFill : pal.coverWhiteFill) : pal.coverPlyFill;
      const stroke = cv.mat === "mdf" ? (cv.finish === "oak" ? pal.coverOakStroke : pal.coverWhiteStroke) : pal.coverPlyStroke;
      if (cv.side === "L") {
        // the side we are looking at — the cover IS the silhouette
        out += `<rect x="${f(x)}" y="${f(top)}" width="${f(dw)}" height="${f(Hc * sc)}" fill="${fill}" opacity="0.28"/>`;
        out += `<rect x="${f(x - cvThk * sc)}" y="${f(floor - Math.min(dims.h, Hc) * sc)}" width="${f(Math.max(0.8, cvThk * sc))}" height="${f(Math.min(dims.h, Hc) * sc)}" fill="${fill}" stroke="${stroke}"/>`;
      } else if (cv.side === "R") {
        out += `<rect x="${f(x)}" y="${f(top)}" width="${f(dw)}" height="${f(Hc * sc)}" fill="none" stroke="${stroke}" stroke-width="1" stroke-dasharray="6 4"/>`;
      } else if (cv.side === "T") {
        // real panel depth (h = dims.h), front-anchored like the 3D mesh
        const tw = Math.max(0.8, dims.h * sc);
        const tx = x + dw - tw;
        out += `<rect x="${f(tx)}" y="${f(top - cvThk * sc)}" width="${f(tw)}" height="${f(cvThk * sc)}" fill="${fill}" stroke="${stroke}"/>`;
        out += `<text x="${f(tx + tw / 2)}" y="${f(top - cvThk * sc - 5)}" fill="${stroke}" font-size="7.5" text-anchor="middle">COVER TOP ${Math.round(dims.w)}×${Math.round(dims.h)}</text>`;
      } else {
        const by = floor + kick * sc;
        const bw = Math.max(0.8, dims.h * sc);
        const bx = x + dw - bw;
        out += `<rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(cvThk * sc)}" fill="${fill}" stroke="${stroke}"/>`;
        out += `<text x="${f(bx + bw / 2)}" y="${f(by + cvThk * sc + 11)}" fill="${stroke}" font-size="7.5" text-anchor="middle">COVER BOTTOM ${Math.round(dims.w)}×${Math.round(dims.h)}</text>`;
        out += `<line x1="${f(bx)}" y1="${f(by + cvThk * sc)}" x2="${f(bx + bw)}" y2="${f(by + cvThk * sc)}" stroke="${pal.floor}" stroke-width="1" stroke-dasharray="4 3"/>`;
      }
    });

    // labels + dims
    const sideRailNote = cab.boxType === "sink"
      ? ` · SINK 3×${Math.round(resolvedTopRailDepth(cab))}`
      : cab.topPanelMode === "rails"
        ? ` · T2×${Math.round(resolvedTopRailDepth(cab))}`
        : "";
    const sideTypeTag = getCabinetTypePrintLabel(cab.type);
    const sideCornerTag =
      isCorner(cab.type) && cab.cornerSpec?.style !== "blindBase"
        ? ` · ${cab.cornerSpec?.constructionMethod === "h-minus-33" ? `H−${Math.round(S.bodyThk * 2 * 10) / 10} (full T/B)` : `W−${Math.round(S.bodyThk * 2 * 10) / 10} (inset T/B)`}`
        : "";
    const frontAdd = Math.round(appliedFrontThickness(cab, S) * 10) / 10;
    const totalD = totalCabinetDepth(cab, S);
    const sideDepthLabel =
      backAdd > 0 || frontAdd > 0
        ? `D ${Math.round(totalD * 10) / 10} (${Math.round(D)}${backAdd > 0 ? `+${Math.round(backAdd)}B` : ""}${frontAdd > 0 ? `+${Math.round(frontAdd)}F` : ""})`
        : `D ${Math.round(D)}`;
    const sideKickMm = Math.round(kickH(cab, S) * 10) / 10;
    const sideBoxH = Math.round(boxHeight(cab, S) * 10) / 10;
    out += `<text x="${f(x + dw / 2)}" y="${f(top - 26)}" fill="${pal.titleColor}" font-size="13" font-weight="700" text-anchor="middle">${esc(cab.name)}${cab.qty > 1 ? ` ×${cab.qty}` : ""} · ${esc(sideTypeTag)}</text>`;
    out += `<text x="${f(x + dw / 2)}" y="${f(top - 10)}" fill="${pal.subLabelColor}" font-size="9.5" text-anchor="middle">${sideDepthLabel} × H ${sideBoxH}${sideKickMm > 0 ? ` + kick ${sideKickMm}` : ""} · W ${Math.round(cab.width)}${sideCornerTag}${sideRailNote}${!effectiveHasBack(cab) ? " · NO BACK" : ""}</text>`;
    out += dim(x, floor + 30, x + dw, floor + 30, `${Math.round(D)}`, pal.dimMain);
    if (ci === pos.length - 1) out += dim(x + dw + 24, floor, x + dw + 24, top, `${sideBoxH}${sideKickMm > 0 ? ` (+${sideKickMm})` : ""}`, pal.dimHeight, "v");
  });

  // raw panels — edge-on slabs (thk × h), dashed cyan
  ppos.forEach(({ pn, x, y }) => {
    const t = thkOf(pn);
    const px = left + (x - minX) * sc;
    const py = base - ((y ?? 0) + pn.h) * sc;
    const pw = Math.max(1.2, t * sc);
    const fill = pn.material === "mdf" ? (pn.finish === "oak" ? pal.panelMdfOak : pal.panelMdfWhite) : pn.material === "back" ? pal.panelBack : pal.panelPly;
    out += `<rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(pn.h * sc)}" rx="1" fill="${fill}" stroke="${pal.panelStroke}" stroke-width="1.4" stroke-dasharray="5 3"/>`;
    out += `<text x="${f(px + pw / 2)}" y="${f(py - 8)}" fill="${pal.panelStroke}" font-size="10" font-weight="700" text-anchor="middle">${esc(pn.name)}</text>`;
    out += `<text x="${f(px + pw / 2)}" y="${f(py + pn.h * sc / 2 + 4)}" fill="${pal.panelDimText}" font-size="9" transform="rotate(-90 ${f(px + pw / 2)} ${f(py + pn.h * sc / 2 + 4)})" text-anchor="middle">${t} × ${Math.round(pn.h)}</text>`;
  });

  out += "</svg>";
  return out;

  function dim(x1: number, y1: number, x2: number, y2: number, label: string, color: string, o: "h" | "v" = "h") {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const len = o === "h" ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
    const aw = Math.min(5.5, Math.max(2.5, len / 6));
    const pw = Math.max(28, label.length * 6.4 + 10);
    const ph = 16;
    let s = `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${color}" stroke-width="1.3"/>`;
    if (o === "h") {
      const lx = Math.min(x1, x2), rx = Math.max(x1, x2);
      s += `<line x1="${f(lx)}" y1="${f(y1 - 6)}" x2="${f(lx)}" y2="${f(y1 + 6)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<line x1="${f(rx)}" y1="${f(y2 - 6)}" x2="${f(rx)}" y2="${f(y2 + 6)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<polygon points="${f(lx)},${f(y1)} ${f(lx + aw)},${f(y1 - aw * 0.55)} ${f(lx + aw)},${f(y1 + aw * 0.55)}" fill="${color}"/>`;
      s += `<polygon points="${f(rx)},${f(y2)} ${f(rx - aw)},${f(y2 - aw * 0.55)} ${f(rx - aw)},${f(y2 + aw * 0.55)}" fill="${color}"/>`;
      s += `<rect x="${f(mx - pw / 2)}" y="${f(my - ph / 2)}" width="${f(pw)}" height="${ph}" rx="4" fill="${pal.jointBg}" stroke="${color}" stroke-width="1"/>`;
      s += `<text x="${f(mx)}" y="${f(my + 3.8)}" fill="${color}" font-size="10.5" font-weight="700" text-anchor="middle">${label}</text>`;
    } else {
      const ty = Math.min(y1, y2), by = Math.max(y1, y2);
      s += `<line x1="${f(x1 - 6)}" y1="${f(ty)}" x2="${f(x1 + 6)}" y2="${f(ty)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<line x1="${f(x2 - 6)}" y1="${f(by)}" x2="${f(x2 + 6)}" y2="${f(by)}" stroke="${color}" stroke-width="1.2"/>`;
      s += `<polygon points="${f(x1)},${f(ty)} ${f(x1 - aw * 0.55)},${f(ty + aw)} ${f(x1 + aw * 0.55)},${f(ty + aw)}" fill="${color}"/>`;
      s += `<polygon points="${f(x2)},${f(by)} ${f(x2 - aw * 0.55)},${f(by - aw)} ${f(x2 + aw * 0.55)},${f(by - aw)}" fill="${color}"/>`;
      s += `<g transform="rotate(-90 ${f(mx)} ${f(my)})">`;
      s += `<rect x="${f(mx - pw / 2)}" y="${f(my - ph / 2)}" width="${f(pw)}" height="${ph}" rx="4" fill="${pal.jointBg}" stroke="${color}" stroke-width="1"/>`;
      s += `<text x="${f(mx)}" y="${f(my + 3.8)}" fill="${color}" font-size="10.5" font-weight="700" text-anchor="middle">${label}</text>`;
      s += `</g>`;
    }
    return s;
  }
}

const f = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));