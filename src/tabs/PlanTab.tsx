import { useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  ArrowDownUp,
  Box,
  Download,
  Magnet,
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import type {
  Cabinet,
  FillerStrip,
  PanelItem,
  ProjectInfo,
  RoomConfig,
  RoomLayoutPreset,
  Settings,
} from "../types";
import { isCorner } from "../lib/model";
import { resolveCornerGeometry } from "../lib/cornerGeometry";
import { applyRoomPreset, arrangeCabinetsForPreset, computeAutoCountertopRuns, migrateRoomConfig } from "../lib/polyboard";
import { CATALOG_DRAG_MIME, findCatalogPreset, type CatalogDragPayload } from "../lib/catalog";
import { useUiTheme } from "../lib/theme";
import { getArchitecturalPalette, getCabinetCategoryColors, ROOM_LEGEND_ITEMS } from "../lib/roomPalette";
import { plyMaterialOf } from "../lib/defaults";
import { getCabinetTypeLabel } from "../lib/workshopTypes";
import { contrastTextForHex } from "../lib/cabinetFinishes";
import { Btn, Chip } from "../components/ui";
import { ThreeCanvas } from "../components/ThreeCanvas";
import { CabinetMaterialStudio } from "../components/CabinetMaterialStudio";
import { emitToast } from "../lib/toast";
import { resolvePlanMove, type PlanBox, type RoomBounds } from "../lib/cabinetCollision";
import {
  applyGridArrangeToCabinets,
  filterCabinetsForView,
  getCabinetGroups,
  type GridArrangeOptions,
  type ViewGroupFilter,
} from "../lib/cabinetGroups";
import { ViewGroupFilterBar } from "../components/ViewGroupFilterBar";
import { ArrangeGridPopover } from "../components/ArrangeGridPopover";

/* Room & Plan View — multi-wall architectural floor plan, countertops, fillers, 90° rotation & optional 3D preview. */
const SCALE = 0.12;
const GRID = 5;

function PlanNumInput({
  value,
  label,
  step = GRID,
  widthClass = "!w-[62px]",
  onCommit,
}: {
  value: number;
  label: string;
  step?: number;
  widthClass?: string;
  onCommit: (n: number) => void;
}) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-ink-400">{label}</span>
      <input
        className={`inp ${widthClass} !py-0.5 !px-1.5 font-mono text-[10.5px]`}
        type="number"
        step={step}
        inputMode="decimal"
        aria-label={`${label} in millimeters`}
        value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const n = e.target.value.trim() ? e.target.valueAsNumber : Number.NaN;
          if (Number.isFinite(n)) onCommit(n);
        }}
        onBlur={() => {
          if (!txt.trim() || !Number.isFinite(Number(txt))) setTxt(String(value));
        }}
      />
      <span className="text-ink-500">mm</span>
    </span>
  );
}

function cabFootprint(c: Cabinet): { w: number; d: number; rotDeg: number } {
  const rotDeg = ((c.plan?.rotDeg ?? 0) % 360 + 360) % 360;
  const swapped = Math.round(rotDeg / 90) % 2 !== 0;
  return {
    w: swapped ? c.depth : c.width,
    d: swapped ? c.width : c.depth,
    rotDeg,
  };
}

export function PlanTab({
  cabinets,
  settings,
  setSettings,
  setCabinets,
  panels = [],
  setPanels,
  project,
  setProject,
  selectedId = null,
  onSelectCabinet,
  onDropCatalogPreset,
  onToggleGroupVisible,
  onSetAllGroupsVisible,
  viewGroupFilter = "all",
  onChangeViewGroupFilter,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  setCabinets: (fn: (cs: Cabinet[]) => Cabinet[]) => void;
  panels?: PanelItem[];
  setPanels?: (fn: (p: PanelItem[]) => PanelItem[]) => void;
  project?: ProjectInfo | null;
  setProject?: Dispatch<SetStateAction<ProjectInfo>>;
  selectedId?: string | null;
  onSelectCabinet?: (id: string) => void;
  onDropCatalogPreset?: (payload: CatalogDragPayload) => void;
  onToggleGroupVisible?: (groupId: string) => void;
  onSetAllGroupsVisible?: (visible: boolean) => void;
  viewGroupFilter?: ViewGroupFilter;
  onChangeViewGroupFilter?: (next: ViewGroupFilter) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [show3DPreview, setShow3DPreview] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [drag, setDrag] = useState<{
    id: string;
    dx: number;
    dz: number;
    ox: number;
    oz: number;
    pushed?: Record<string, { x: number; z: number }>;
  } | null>(null);
  const [dragPanel, setDragPanel] = useState<{ id: string; dx: number; dz: number; ox: number; oz: number } | null>(null);
  const [dragFiller, setDragFiller] = useState<{ id: string; dx: number; dz: number; ox: number; oz: number } | null>(null);
  const [selId, setSelId] = useState<string | null>(selectedId);
  const [catalogDragOver, setCatalogDragOver] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const isDark = useUiTheme() === "dark";
  const arch = useMemo(() => getArchitecturalPalette(isDark), [isDark]);

  useEffect(() => {
    if (selectedId && cabinets.some((c) => c.id === selectedId)) {
      setSelId(selectedId);
    }
  }, [selectedId, cabinets]);

  const room = useMemo(() => migrateRoomConfig(project?.room), [project?.room]);
  const isCategoryColor = (room.roomColorMode ?? "category") === "category";

  const updateRoom = (mutator: (prev: RoomConfig) => RoomConfig) => {
    if (!setProject) return;
    setProject((prev) => ({
      ...prev,
      room: mutator(migrateRoomConfig(prev.room)),
    }));
  };

  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const visibleCabinets = useMemo(
    () => filterCabinetsForView(cabinets, project?.cabinetGroups, viewGroupFilter),
    [cabinets, project?.cabinetGroups, viewGroupFilter],
  );
  const viewScopeLabel = useMemo(() => {
    if (viewGroupFilter === "all") return "visible cabinets";
    if (viewGroupFilter === "__ungrouped__") return "Ungrouped";
    return projectGroups.find((g) => g.id === viewGroupFilter)?.name ?? "selected group";
  }, [viewGroupFilter, projectGroups]);

  const handleArrangeGrid = (options: GridArrangeOptions) => {
    const targetIds = new Set(visibleCabinets.map((c) => c.id));
    if (targetIds.size === 0) return;
    let arrangedMeta = { rows: 0, cols: 0, count: 0 };
    setCabinets((cs) => {
      const res = applyGridArrangeToCabinets(cs, targetIds, options);
      arrangedMeta = { rows: res.rows, cols: res.cols, count: res.count };
      return res.cabinets;
    });
    emitToast(
      `Arranged ${arrangedMeta.count} cabinet${arrangedMeta.count === 1 ? "" : "s"} in ${arrangedMeta.rows}×${arrangedMeta.cols} grid.`,
      "ok",
    );
  };

  const planPos = useMemo(() => {
    let auto = 0;
    return visibleCabinets.map((c) => {
      const fp = cabFootprint(c);
      const x = c.plan ? c.plan.x : c.layout ? c.layout.x : auto;
      auto += fp.w + 40;
      return {
        cab: c,
        x,
        z: c.plan ? c.plan.z : 0,
        w: fp.w,
        d: fp.d,
        rotDeg: fp.rotDeg,
      };
    });
  }, [visibleCabinets]);

  const panelPlan = useMemo(() => {
    const right = planPos.length ? Math.max(...planPos.map((p) => p.x + p.w)) : 0;
    let cursor = right + 40;
    return panels.map((pn) => {
      const x = pn.plan ? pn.plan.x : pn.layout ? pn.layout.x : cursor;
      if (!pn.plan && !pn.layout) cursor += Math.max(60, pn.w) + 40;
      const thk =
        pn.thk > 0
          ? pn.thk
          : pn.material === "plywood"
            ? settings.bodyThk
            : pn.material === "back"
              ? settings.backThk
              : settings.mdfThk;
      return { pn, x, z: pn.plan ? pn.plan.z : 0, w: pn.w, d: Math.max(thk, 10), h: pn.h };
    });
  }, [planPos, panels, settings]);

  const roomBounds = useMemo<RoomBounds | undefined>(() => {
    const walls = room.walls.filter((w) => [w.x1, w.y1, w.x2, w.y2].every(Number.isFinite));
    if (!walls.length) return undefined;
    const xs = walls.flatMap((w) => [w.x1, w.x2]);
    const zs = walls.flatMap((w) => [w.y1, w.y2]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    if (maxX - minX < 400 || maxZ - minZ < 400) return undefined;
    return { minX, maxX, minZ, maxZ };
  }, [room.walls]);

  const toPlanBoxes = (items: typeof planPos): PlanBox[] =>
    items.map((p) => {
      const yMin = p.cab.layout && Number.isFinite(p.cab.layout.y) ? p.cab.layout.y : 0;
      return { id: p.cab.id, x: p.x, z: p.z, w: p.w, d: p.d, yMin, yMax: yMin + p.cab.height };
    });

  const commit = (
    id: string,
    x: number,
    z: number,
    rotDeg?: number,
    precomputedPushed?: Record<string, { x: number; z: number }>,
  ) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    setCabinets((cs) => {
      let auto = 0;
      const curPos = cs.map((c) => {
        const fp = cabFootprint(c);
        const cx = c.plan ? c.plan.x : c.layout ? c.layout.x : auto;
        auto += fp.w + 40;
        const cz = c.plan ? c.plan.z : 0;
        const yMin = c.layout && Number.isFinite(c.layout.y) ? c.layout.y : 0;
        return { id: c.id, x: cx, z: cz, w: fp.w, d: fp.d, yMin, yMax: yMin + c.height };
      });
      const mover = curPos.find((b) => b.id === id);
      if (!mover) return cs;

      let resolvedX = Math.round(x);
      let resolvedZ = Math.round(z);
      let pushed = precomputedPushed;
      if (!pushed) {
        const target = cs.find((c) => c.id === id)!;
        const nextRot = rotDeg !== undefined ? ((rotDeg % 360) + 360) % 360 : (target.plan?.rotDeg ?? 0);
        const swapped = Math.round(nextRot / 90) % 2 !== 0;
        const res = resolvePlanMove(
          { ...mover, w: swapped ? target.depth : target.width, d: swapped ? target.width : target.depth },
          resolvedX,
          resolvedZ,
          curPos.filter((b) => b.id !== id),
          { roomBounds, allowPush: false },
        );
        resolvedX = res.x;
        resolvedZ = res.z;
        pushed = res.pushed;
      }

      return cs.map((c) => {
        if (c.id === id) {
          const nextRot = rotDeg !== undefined ? ((rotDeg % 360) + 360) % 360 : (c.plan?.rotDeg ?? 0);
          const { rotDeg: _ignoredRot, ...restPlan } = c.plan ?? {};
          return {
            ...c,
            plan: { ...restPlan, x: resolvedX, z: resolvedZ, ...(nextRot ? { rotDeg: nextRot } : {}) },
          };
        }
        const pu = pushed?.[c.id];
        if (pu) {
          const { rotDeg: _ignoredRot, ...restPlan } = c.plan ?? {};
          return {
            ...c,
            plan: { ...restPlan, x: Math.round(pu.x), z: Math.round(pu.z), ...(c.plan?.rotDeg ? { rotDeg: c.plan.rotDeg } : {}) },
          };
        }
        return c;
      });
    });
  };

  const rotateCabinet90 = (id: string) => {
    const pos = planPos.find((p) => p.cab.id === id);
    if (!pos) return;
    const nextRot = (pos.rotDeg + 90) % 360;
    commit(id, pos.x, pos.z, nextRot);
    emitToast(`Rotated ${pos.cab.name} to ${nextRot}°.`, "ok");
  };

  const commitPanel = (id: string, x: number, z: number) => {
    if (!setPanels || !Number.isFinite(x) || !Number.isFinite(z)) return;
    setPanels((ps) =>
      ps.map((p) =>
        p.id === id
          ? {
              ...p,
              plan: { x: Math.round(x), z: Math.round(z) },
              layout: { x: Math.round(x), y: p.layout?.y ?? 0 },
            }
          : p,
      ),
    );
  };

  const commitFiller = (id: string, x: number, z: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    updateRoom((prev) => ({
      ...prev,
      fillers: prev.fillers.map((f) =>
        f.id === id ? { ...f, x: Math.round(x), z: Math.round(z) } : f,
      ),
    }));
  };

  const snapX = (x: number, id: string, w: number): number => {
    let best = Math.round(x / GRID) * GRID;
    let bd = Math.abs(best - x);
    if (room.snapToWall) {
      for (const wall of room.walls) {
        if (Math.abs(wall.x1 - wall.x2) <= 5) {
          // Vertical wall on plan
          for (const wx of [wall.x1, wall.x1 - w]) {
            const dd = Math.abs(wx - x);
            if (dd < 20 && dd < bd) {
              bd = dd;
              best = wx;
            }
          }
        }
      }
      if (Math.abs(x) < 16 && Math.abs(x) < bd) {
        bd = Math.abs(x);
        best = 0;
      }
    }
    if (room.snapToNeighbor) {
      planPos.forEach((p) => {
        if (p.cab.id === id) return;
        [p.x, p.x + p.w, p.x - w].forEach((cx) => {
          const dd = Math.abs(cx - x);
          if (dd < bd && dd < 18) {
            bd = dd;
            best = cx;
          }
        });
      });
      room.fillers.forEach((f) => {
        if (f.id === id) return;
        [f.x, f.x + f.width, f.x - w].forEach((cx) => {
          const dd = Math.abs(cx - x);
          if (dd < bd && dd < 18) {
            bd = dd;
            best = cx;
          }
        });
      });
      panelPlan.forEach((p) => {
        if (p.pn.id === id) return;
        [p.x, p.x + p.w, p.x - w].forEach((cx) => {
          const dd = Math.abs(cx - x);
          if (dd < bd && dd < 14) {
            bd = dd;
            best = cx;
          }
        });
      });
    }
    return best;
  };

  const snapZ = (z: number, id: string, d: number): number => {
    let best = Math.round(z / GRID) * GRID;
    let bd = Math.abs(best - z);
    if (room.snapToWall) {
      for (const wall of room.walls) {
        if (Math.abs(wall.y1 - wall.y2) <= 5) {
          for (const wz of [wall.y1, wall.y1 - d]) {
            const dd = Math.abs(wz - z);
            if (dd < 20 && dd < bd) {
              bd = dd;
              best = wz;
            }
          }
        }
      }
      if (Math.abs(z) < 16 && Math.abs(z) < bd) {
        bd = Math.abs(z);
        best = 0;
      }
    }
    if (room.snapToNeighbor) {
      planPos.forEach((p) => {
        if (p.cab.id === id) return;
        [p.z, p.z + p.d, p.z - d].forEach((cz) => {
          const dd = Math.abs(cz - z);
          if (dd < bd && dd < 18) {
            bd = dd;
            best = cz;
          }
        });
      });
      room.fillers.forEach((f) => {
        if (f.id === id) return;
        [f.z, f.z + f.depth, f.z - d].forEach((cz) => {
          const dd = Math.abs(cz - z);
          if (dd < bd && dd < 18) {
            bd = dd;
            best = cz;
          }
        });
      });
      panelPlan.forEach((p) => {
        if (p.pn.id === id) return;
        [p.z, p.z + p.d, p.z - d].forEach((cz) => {
          const dd = Math.abs(cz - z);
          if (dd < bd && dd < 14) {
            bd = dd;
            best = cz;
          }
        });
      });
    }
    return best;
  };

  const onPointerDown = (
    id: string,
    e: React.PointerEvent,
    kind: "cab" | "panel" | "filler" = "cab",
  ) => {
    e.preventDefault();
    setSelId(id);
    if (kind === "cab") onSelectCabinet?.(id);
    if (kind === "panel") {
      const pos = panelPlan.find((p) => p.pn.id === id);
      if (!pos) return;
      const sx = e.clientX,
        sy = e.clientY,
        ox = pos.x,
        oz = pos.z;
      const live: { cur: { dx: number; dz: number } | null } = { cur: null };
      const move = (ev: PointerEvent) => {
        const dx = snapX(ox + (ev.clientX - sx) / SCALE / zoom, id, pos.w) - ox;
        const dz = snapZ(oz + (ev.clientY - sy) / SCALE / zoom, id, pos.d) - oz;
        live.cur = { dx, dz };
        setDragPanel({ id, dx, dz, ox, oz });
      };
      const up = () => {
        const d = live.cur;
        if (d) commitPanel(id, ox + d.dx, oz + d.dz);
        setDragPanel(null);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      try {
        wrapRef.current?.setPointerCapture?.(e.pointerId);
      } catch {}
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      return;
    }

    if (kind === "filler") {
      const f = room.fillers.find((item) => item.id === id);
      if (!f) return;
      const sx = e.clientX,
        sy = e.clientY,
        ox = f.x,
        oz = f.z;
      const live: { cur: { dx: number; dz: number } | null } = { cur: null };
      const move = (ev: PointerEvent) => {
        const dx = snapX(ox + (ev.clientX - sx) / SCALE / zoom, id, f.width) - ox;
        const dz = snapZ(oz + (ev.clientY - sy) / SCALE / zoom, id, f.depth) - oz;
        live.cur = { dx, dz };
        setDragFiller({ id, dx, dz, ox, oz });
      };
      const up = () => {
        const d = live.cur;
        if (d) commitFiller(id, ox + d.dx, oz + d.dz);
        setDragFiller(null);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      try {
        wrapRef.current?.setPointerCapture?.(e.pointerId);
      } catch {}
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      return;
    }

    const pos = planPos.find((p) => p.cab.id === id);
    if (!pos) return;
    const sx = e.clientX,
      sy = e.clientY,
      ox = pos.x,
      oz = pos.z;
    const live: { cur: { dx: number; dz: number; pushed?: Record<string, { x: number; z: number }> } | null } = { cur: null };
    const boxes = toPlanBoxes(planPos);
    const moverBox = boxes.find((b) => b.id === id);
    const otherBoxes = boxes.filter((b) => b.id !== id);
    const move = (ev: PointerEvent) => {
      const snappedX = snapX(ox + (ev.clientX - sx) / SCALE / zoom, id, pos.w);
      const snappedZ = snapZ(oz + (ev.clientY - sy) / SCALE / zoom, id, pos.d);
      if (moverBox) {
        const res = resolvePlanMove(moverBox, snappedX, snappedZ, otherBoxes, { roomBounds, allowPush: false });
        live.cur = { dx: res.x - ox, dz: res.z - oz, pushed: res.pushed };
        setDrag({ id, dx: res.x - ox, dz: res.z - oz, ox, oz, pushed: res.pushed });
        return;
      }
      const dx = snappedX - ox;
      const dz = snappedZ - oz;
      live.cur = { dx, dz };
      setDrag({ id, dx, dz, ox, oz });
    };
    const up = () => {
      const d = live.cur;
      if (d) commit(id, ox + d.dx, oz + d.dz, pos.rotDeg, d.pushed);
      setDrag(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    try {
      wrapRef.current?.setPointerCapture?.(e.pointerId);
    } catch {}
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const active = useMemo(
    () =>
      planPos.map((p) => {
        if (p.cab.id === drag?.id) return { ...p, x: drag.ox + drag.dx, z: drag.oz + drag.dz };
        const pu = drag?.pushed?.[p.cab.id];
        return pu ? { ...p, x: pu.x, z: pu.z } : p;
      }),
    [planPos, drag],
  );

  const activePanels = useMemo(
    () =>
      panelPlan.map((p) => ({
        ...p,
        x: p.pn.id === dragPanel?.id ? dragPanel.ox + dragPanel.dx : p.x,
        z: p.pn.id === dragPanel?.id ? dragPanel.oz + dragPanel.dz : p.z,
      })),
    [panelPlan, dragPanel],
  );

  const activeFillers = useMemo(
    () =>
      room.fillers.map((f) => ({
        ...f,
        x: f.id === dragFiller?.id ? dragFiller.ox + dragFiller.dx : f.x,
        z: f.id === dragFiller?.id ? dragFiller.oz + dragFiller.dz : f.z,
      })),
    [room.fillers, dragFiller],
  );

  const liveCabinetsForPreview = useMemo(
    () =>
      active.map((p) => {
        const { rotDeg: _ignoredRot, ...restPlan } = p.cab.plan ?? {};
        return {
          ...p.cab,
          plan: {
            ...restPlan,
            x: p.x,
            z: p.z,
            ...(p.rotDeg ? { rotDeg: p.rotDeg } : {}),
          },
          layout: { x: p.x, y: p.cab.layout?.y ?? 0 },
        };
      }),
    [active],
  );

  const countertopSlabs = useMemo(
    () => computeAutoCountertopRuns(liveCabinetsForPreview, room),
    [liveCabinetsForPreview, room],
  );

  const wallMaxX = Math.max(0, ...room.walls.flatMap((w) => [w.x1, w.x2]));
  const wallMaxZ = Math.max(0, ...room.walls.flatMap((w) => [w.y1, w.y2]));
  const wallMinX = Math.min(0, ...room.walls.flatMap((w) => [w.x1, w.x2]));
  const wallMinZ = Math.min(0, ...room.walls.flatMap((w) => [w.y1, w.y2]));

  const minX = Math.min(-180, wallMinX - 180, ...active.map((p) => p.x - 80), ...activeFillers.map((f) => f.x - 80));
  const maxX = Math.max(3200, wallMaxX + 260, ...active.map((p) => p.x + p.w + 200), ...activePanels.map((p) => p.x + p.w + 200), ...activeFillers.map((f) => f.x + f.width + 200));
  const minZ = Math.min(-220, wallMinZ - 180, ...active.map((p) => p.z - 80), ...activePanels.map((p) => p.z - 80), ...activeFillers.map((f) => f.z - 80));
  const maxZ = Math.max(2200, wallMaxZ + 260, ...active.map((p) => p.z + p.d + 220), ...activePanels.map((p) => p.z + p.d + 220), ...activeFillers.map((f) => f.z + f.depth + 220));

  const W = (maxX - minX) * SCALE * zoom;
  const H = (maxZ - minZ) * SCALE * zoom;
  const OFX = -minX * SCALE * zoom;
  const OFZ = -minZ * SCALE * zoom;

  const esc = (s: string) => s.replace(/[<>&"]/g, (m) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[m]!);

  const addFillerStrip = () => {
    const rightEdge = planPos.length ? Math.max(...planPos.map((p) => p.x + p.w)) : 0;
    const filler: FillerStrip = {
      id: `filler-${Date.now().toString(36)}`,
      label: `Filler ${room.fillers.length + 1}`,
      x: Math.round(rightEdge),
      y: 0,
      z: 0,
      width: 60,
      height: planPos[0]?.cab.height ?? 720,
      depth: planPos[0]?.cab.depth ?? 560,
      mat: "plywood",
      matId: settings.defaultPlyId,
    };
    updateRoom((prev) => ({
      ...prev,
      fillers: [...prev.fillers, filler],
    }));
    setSelId(filler.id);
    emitToast(`Added ${filler.label} (60mm).`, "ok");
  };

  const deleteFiller = (id: string) => {
    const target = room.fillers.find((f) => f.id === id);
    updateRoom((prev) => ({
      ...prev,
      fillers: prev.fillers.filter((f) => f.id !== id),
    }));
    if (selId === id) setSelId(null);
    emitToast(`Removed ${target?.label ?? "filler strip"}.`, "ok");
  };

  const exportSvg = () => {
    const wallsSvg = room.walls
      .map((w) => {
        const x1 = (w.x1 - minX) * SCALE;
        const y1 = (w.y1 - minZ) * SCALE;
        const x2 = (w.x2 - minX) * SCALE;
        const y2 = (w.y2 - minZ) * SCALE;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#334155" stroke-width="${Math.max(4, w.thickness * SCALE)}" stroke-linecap="square"/>`;
      })
      .join("");
    const ctSvg = countertopSlabs
      .map((slab) => {
        const sx = (slab.x - minX) * SCALE;
        const sy = (slab.z - minZ) * SCALE;
        const sw = slab.width * SCALE;
        const sd = slab.depth * SCALE;
        const cuts = slab.cutouts
          .map((co) => `<rect x="${sx + co.x * SCALE}" y="${sy + co.z * SCALE}" width="${co.width * SCALE}" height="${co.depth * SCALE}" fill="none" stroke="#0284c7" stroke-dasharray="4 2" stroke-width="1"/>`)
          .join("");
        return `<rect x="${sx}" y="${sy}" width="${sw}" height="${sd}" fill="#e0f2fe" fill-opacity="0.35" stroke="#0284c7" stroke-width="1" stroke-dasharray="6 3"/>${cuts}`;
      })
      .join("");
    const body = active
      .map((p) => {
        const px = (p.x - minX) * SCALE;
        const py = (p.z - minZ) * SCALE;
        const w = p.w * SCALE;
        const d = p.d * SCALE;
        const cGeo = isCorner(p.cab.type) && p.cab.cornerSpec ? resolveCornerGeometry(p.cab) : null;
        const rect = `M${px},${py} L${px + w},${py} L${px + w},${py + d} L${px},${py + d} Z`;
        const shape =
          cGeo && cGeo.w > 0 && cGeo.d > 0
            ? cGeo.outline
                .map(([ox, oy], idx) => `${idx === 0 ? "M" : "L"}${px + (ox / cGeo.w) * w},${py + (oy / cGeo.d) * d}`)
                .join(" ") + " Z"
            : isCorner(p.cab.type)
              ? rect + ` M${px},${py} L${px + w},${py + d}`
              : rect;
        const h33Tag = isCorner(p.cab.type) && p.cab.cornerSpec?.constructionMethod === "h-minus-33" ? " · H−33" : "";
        return `<path d="${shape}" fill="none" stroke="#0f172a" stroke-width="1.2"/><text x="${px + 6}" y="${py + 16}" font-size="9">${esc(p.cab.name)} · ${esc(getCabinetTypeLabel(p.cab.type))}${h33Tag}</text><text x="${px + 6}" y="${py + 28}" font-size="8">${Math.round(p.w)} x ${Math.round(p.d)} (${p.rotDeg}°)</text>`;
      })
      .join("");
    const fillersSvg = activeFillers
      .map((f) => {
        const fx = (f.x - minX) * SCALE;
        const fy = (f.z - minZ) * SCALE;
        return `<rect x="${fx}" y="${fy}" width="${Math.max(3, f.width * SCALE)}" height="${Math.max(4, f.depth * SCALE)}" fill="#ffedd5" stroke="#c2590b" stroke-width="1"/>`;
      })
      .join("");
    const bodyPanels = activePanels
      .map((p) => {
        const px = (p.x - minX) * SCALE;
        const py = (p.z - minZ) * SCALE;
        const w = p.w * SCALE;
        const d = Math.max(p.d * SCALE, 2.5);
        return `<rect x="${px}" y="${py}" width="${w}" height="${d}" fill="none" stroke="#0f766e" stroke-width="1.4" stroke-dasharray="5 3"/><text x="${px + 4}" y="${py - 4}" font-size="8" fill="#0f766e">${esc(p.pn.name)} ${Math.round(p.w)}x${Math.round(p.h)}</text>`;
      })
      .join("");
    const svgW = (maxX - minX) * SCALE;
    const svgH = (maxZ - minZ) * SCALE;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}"><rect width="${svgW}" height="${svgH}" fill="#fff"/>${wallsSvg}${ctSvg}${body}${fillersSvg}${bodyPanels}</svg>`;
    const a = document.createElement("a");
    a.href = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    a.download = "room-plan-view.svg";
    a.click();
    emitToast("Exported room-plan-view.svg.", "ok");
  };

  const frontTickCoords = (px: number, py: number, w: number, d: number, rotDeg: number) => {
    const r = Math.round(rotDeg / 90) % 4;
    if (r === 1) return { x1: px + w, y1: py + d / 2 - 12, x2: px + w, y2: py + d / 2 + 12 };
    if (r === 2) return { x1: px + w / 2 - 12, y1: py, x2: px + w / 2 + 12, y2: py };
    if (r === 3) return { x1: px, y1: py + d / 2 - 12, x2: px, y2: py + d / 2 + 12 };
    return { x1: px + w / 2 - 12, y1: py + d, x2: px + w / 2 + 12, y2: py + d };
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
            Drop preset to add to room floor plan
          </span>
        </div>
      )}

      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex items-center gap-2 min-w-0 normal-case tracking-normal">
          <ArrowDownUp size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
          <h2 className="font-display text-[13px] font-bold text-ink-100 truncate">
            Room Floor Plan — Walls, Countertops &amp; Fillers
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 normal-case tracking-normal">
          {(["straight", "l-shape", "u-shape", "galley"] as RoomLayoutPreset[]).map((preset) => (
            <Btn
              key={preset}
              size="sm"
              variant={room.preset === preset ? "primary" : "default"}
              onClick={() => {
                const nextRoom = applyRoomPreset(preset, room);
                updateRoom(() => nextRoom);
                setCabinets((cs) => arrangeCabinetsForPreset(cs, nextRoom));
                const label = preset === "straight" ? "Straight" : preset === "l-shape" ? "L-Shape" : preset === "u-shape" ? "U-Shape" : "Galley";
                emitToast(
                  `Switched to ${label} and arranged ${cabinets.length} cabinet${cabinets.length === 1 ? "" : "s"} along the walls.`,
                  "ok",
                );
              }}
              title={`Switch room layout and arrange cabinets to ${preset}`}
            >
              {preset === "straight"
                ? "Straight"
                : preset === "l-shape"
                  ? "L-Shape"
                  : preset === "u-shape"
                    ? "U-Shape"
                    : "Galley"}
            </Btn>
          ))}
          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />
          <Btn size="sm" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>+</Btn>
          <Btn size="sm" onClick={() => setZoom((z) => Math.max(0.4, z - 0.25))}>−</Btn>
          <Chip>{(zoom * 100).toFixed(0)}%</Chip>
          <Btn
            size="sm"
            onClick={() => {
              setCabinets((cs) => cs.map((c) => ({ ...c, plan: null as null })));
              if (setPanels) setPanels((ps) => ps.map((p) => ({ ...p, plan: null as null })));
              emitToast("Reset all floor plan positions.", "ok");
            }}
            title="Reset all cabinet and panel floor plan coordinates"
          >
            <RotateCcw size={12} /> Reset
          </Btn>
          <ArrangeGridPopover
            targetCount={visibleCabinets.length}
            scopeLabel={viewScopeLabel}
            onApply={handleArrangeGrid}
          />
          <Btn size="sm" variant="ok" onClick={exportSvg}>
            <Download size={12} /> SVG
          </Btn>
        </div>
      </div>

      <ViewGroupFilterBar
        cabinets={cabinets}
        visibleCount={visibleCabinets.length}
        groups={projectGroups}
        viewGroupFilter={viewGroupFilter}
        onChangeViewGroupFilter={onChangeViewGroupFilter}
        onToggleGroupVisible={onToggleGroupVisible}
        onSetAllGroupsVisible={onSetAllGroupsVisible}
      />

      {/* Docked Room automation & architectural toggles bar */}
      <div className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-1.5 text-[11px]">
        <button
          type="button"
          onClick={() => {
            const next = !room.snapToWall;
            updateRoom((p) => ({ ...p, snapToWall: next }));
            emitToast(`Snap to wall ${next ? "enabled" : "disabled"}.`, "ok");
          }}
          className={`cad-toolbtn ${room.snapToWall ? "active" : ""}`}
        >
          <Magnet size={11} /> Snap Wall
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !room.snapToNeighbor;
            updateRoom((p) => ({ ...p, snapToNeighbor: next }));
            emitToast(`Snap to neighbor ${next ? "enabled" : "disabled"}.`, "ok");
          }}
          className={`cad-toolbtn ${room.snapToNeighbor ? "active" : ""}`}
        >
          <Magnet size={11} /> Snap Neighbor
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !room.countertop.enabled;
            updateRoom((p) => ({
              ...p,
              countertop: { ...p.countertop, enabled: next },
            }));
            emitToast(`Countertops ${next ? "shown" : "hidden"}.`, "ok");
          }}
          className={`cad-toolbtn ${room.countertop.enabled ? "active" : ""}`}
        >
          Countertops ({countertopSlabs.length})
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !room.continuousPlinth;
            updateRoom((p) => ({ ...p, continuousPlinth: next }));
            emitToast(`Continuous plinth ${next ? "enabled" : "disabled"}.`, "ok");
          }}
          className={`cad-toolbtn ${room.continuousPlinth ? "active" : ""}`}
        >
          Continuous Plinth
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !room.showWallsIn3D;
            updateRoom((p) => ({ ...p, showWallsIn3D: next }));
            emitToast(`3D walls ${next ? "shown" : "hidden"}.`, "ok");
          }}
          className={`cad-toolbtn ${room.showWallsIn3D ? "active" : ""}`}
        >
          3D Walls
        </button>
        <button
          type="button"
          onClick={() => {
            const nextMode = (room.roomColorMode ?? "category") === "category" ? "finish" : "category";
            updateRoom((p) => ({
              ...p,
              roomColorMode: nextMode,
            }));
            emitToast(`Color mode: ${nextMode === "category" ? "Cabinet Types" : "Material Finishes"}.`, "ok");
          }}
          className={`cad-toolbtn ${isCategoryColor ? "active" : ""}`}
          title="Switch between cabinet-type color coding and material finishes"
        >
          <Palette size={11} /> {isCategoryColor ? "Colors: Types" : "Colors: Finish"}
        </button>
        <div className="flex-1" />
        <Btn
          size="sm"
          variant={materialsOpen ? "primary" : "default"}
          onClick={() => setMaterialsOpen((v) => !v)}
          title="Choose cabinet finishes, door materials, carcass boards & countertop surfaces"
        >
          <Paintbrush size={12} /> Materials &amp; Colors
        </Btn>
        <Btn size="sm" onClick={addFillerStrip}>
          <Plus size={12} /> Add Filler Strip
        </Btn>
        <Btn
          size="sm"
          variant={show3DPreview ? "primary" : "default"}
          onClick={() => setShow3DPreview((v) => !v)}
        >
          <Box size={12} /> {show3DPreview ? "Hide 3D Room" : "Live 3D Room"}
        </Btn>
      </div>

      {/* Main floor plan + optional Material Studio + optional Live 3D Room preview */}
      <div
        className={`flex-1 min-h-0 grid lg:overflow-hidden ${
          show3DPreview && materialsOpen
            ? "lg:grid-cols-[minmax(0,1fr)_310px_360px]"
            : show3DPreview
              ? "lg:grid-cols-[minmax(0,1fr)_390px]"
              : materialsOpen
                ? "lg:grid-cols-[minmax(0,1fr)_310px]"
                : "grid-cols-1"
        }`}
      >
        <div
          ref={wrapRef}
          className="relative blueprint-grid h-[340px] sm:h-[420px] lg:h-auto lg:min-h-0 overflow-auto overscroll-contain bg-slate-50 dark:bg-[#09121e]"
        >
          <div className="pointer-events-none sticky left-2.5 bottom-2.5 z-10 hidden sm:inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 float-left ml-2.5 mt-2 rounded-[4px] border border-slate-300/70 dark:border-white/[0.12] bg-white/95 dark:bg-[#0b121e]/90 px-2.5 py-1 shadow-sm text-[10px]">
            {ROOM_LEGEND_ITEMS.filter((i) => i.id !== "door" && i.id !== "window").map((item) => (
              <span key={item.id} className="inline-flex items-center gap-1 font-medium text-ink-200">
                <span
                  className="h-2 w-2 rounded-[2px] border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </span>
            ))}
          </div>
          {viewGroupFilter !== "all" && visibleCabinets.length === 0 && (
            <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-50/80 dark:bg-[#09121e]/80 backdrop-blur-[1px] p-4 text-center">
              <div className="text-[12.5px] font-semibold text-ink-200">
                No cabinets in {viewScopeLabel}
              </div>
              <div className="text-[11px] text-ink-400">
                Other groups are hidden from view only. Manufacturing exports still include the full project.
              </div>
              {onChangeViewGroupFilter && (
                <Btn size="sm" variant="primary" onClick={() => onChangeViewGroupFilter("all")}>
                  Show All Groups
                </Btn>
              )}
            </div>
          )}
          <svg width={W} height={H} style={{ display: "block" }} onPointerDown={() => setSelId(null)}>
            {/* Architectural room walls */}
            {room.walls.map((w) => {
              const x1 = OFX + w.x1 * SCALE * zoom;
              const y1 = OFZ + w.y1 * SCALE * zoom;
              const x2 = OFX + w.x2 * SCALE * zoom;
              const y2 = OFZ + w.y2 * SCALE * zoom;
              const thkPx = Math.max(4, w.thickness * SCALE * zoom);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <g key={w.id}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={arch.wallStroke}
                    strokeWidth={thkPx}
                    strokeLinecap="square"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isDark ? "#94a3b8" : "#cbd5e1"}
                    strokeWidth={1}
                    strokeDasharray="6 4"
                  />
                  <text
                    x={mx}
                    y={my - 8}
                    textAnchor="middle"
                    fill={isDark ? "#94a3b8" : "#475569"}
                    fontSize={10}
                    fontWeight={600}
                  >
                    {w.label} ({Math.round(Math.hypot(w.x2 - w.x1, w.y2 - w.y1))}mm)
                  </text>
                </g>
              );
            })}

            {/* Continuous auto countertops + sink/hob cutouts */}
            {room.countertop.enabled &&
              countertopSlabs.map((slab) => {
                const sx = OFX + slab.x * SCALE * zoom;
                const sy = OFZ + slab.z * SCALE * zoom;
                const sw = slab.width * SCALE * zoom;
                const sd = slab.depth * SCALE * zoom;
                return (
                  <g key={slab.id}>
                    <rect
                      x={sx}
                      y={sy}
                      width={Math.max(4, sw)}
                      height={Math.max(4, sd)}
                      rx={2}
                      fill={arch.countertopFill}
                      stroke={arch.countertopStroke}
                      strokeWidth={1.2}
                      strokeDasharray="6 3"
                    />
                    {slab.cutouts.map((co) => {
                      const isSinkCutout = `${co.id} ${co.label ?? ""}`.toLowerCase().includes("sink");
                      const coFill = isSinkCutout ? arch.sinkCutoutFill : arch.hobCutoutFill;
                      const coStroke = isSinkCutout ? arch.sinkCutoutStroke : arch.hobCutoutStroke;
                      return (
                        <g key={co.id}>
                          <rect
                            x={sx + co.x * SCALE * zoom}
                            y={sy + co.z * SCALE * zoom}
                            width={co.width * SCALE * zoom}
                            height={co.depth * SCALE * zoom}
                            rx={2}
                            fill={coFill}
                            stroke={coStroke}
                            strokeWidth={1.2}
                            strokeDasharray="4 2"
                          />
                          <text
                            x={sx + (co.x + co.width / 2) * SCALE * zoom}
                            y={sy + (co.z + co.depth / 2) * SCALE * zoom + 3}
                            textAnchor="middle"
                            fill={coStroke}
                            fontSize={9}
                            fontWeight={600}
                          >
                            {co.label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

            {/* Cabinets */}
            {active.map((p) => {
              const px = OFX + p.x * SCALE * zoom;
              const py = OFZ + p.z * SCALE * zoom;
              const w = Math.max(4, p.w * SCALE * zoom);
              const d = Math.max(4, p.d * SCALE * zoom);
              const selected = p.cab.id === selId || p.cab.id === drag?.id;
              const isWall = p.cab.type === "wall" || p.cab.type === "cornerWall" || p.cab.type === "openWall";
              const catColors = getCabinetCategoryColors(p.cab, isDark);
              const customFinish = p.cab.roomFinishColor || p.cab.plan?.finishColor;
              const plyFallback = p.cab.matId ? plyMaterialOf(settings, p.cab).color : null;
              const finishColor = customFinish ?? plyFallback;
              const useFinish = !isCategoryColor && !!finishColor;
              const fill = useFinish ? finishColor! : catColors.fill;
              const stroke = selected ? (isDark ? "#38bdf8" : "#0284c7") : catColors.stroke;
              const textFill = selected
                ? isDark
                  ? "#e0f2fe"
                  : "#0c4a6e"
                : useFinish
                  ? contrastTextForHex(fill, isDark ? "#f1f5f9" : "#0f172a")
                  : catColors.text;
              const tick = frontTickCoords(px, py, w, d, p.rotDeg);
              return (
                <g
                  key={p.cab.id}
                  data-pid={p.cab.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onPointerDown(p.cab.id, e, "cab");
                  }}
                  style={{ cursor: "grab", touchAction: "none" }}
                >
                  {(() => {
                    const isC = isCorner(p.cab.type);
                    const cGeo = isC && p.cab.cornerSpec ? resolveCornerGeometry(p.cab) : null;
                    if (cGeo && cGeo.w > 0 && cGeo.d > 0) {
                      const ptsAttr = cGeo.outline
                        .map(([ox, oy]) => `${px + (ox / cGeo.w) * w},${py + (oy / cGeo.d) * d}`)
                        .join(" ");
                      return (
                        <>
                          <polygon
                            points={ptsAttr}
                            fill={fill}
                            fillOpacity={isWall ? 0.74 : 0.94}
                            stroke={stroke}
                            strokeWidth={selected ? 2.2 : 1.25}
                            strokeDasharray={isWall ? "5 2" : undefined}
                          />
                          {cGeo.doorSegment && (
                            <line
                              x1={px + (cGeo.doorSegment.x1 / cGeo.w) * w}
                              y1={py + (cGeo.doorSegment.y1 / cGeo.d) * d}
                              x2={px + (cGeo.doorSegment.x2 / cGeo.w) * w}
                              y2={py + (cGeo.doorSegment.y2 / cGeo.d) * d}
                              stroke={catColors.stroke}
                              strokeWidth={2}
                              strokeDasharray="4 2"
                            />
                          )}
                        </>
                      );
                    }
                    return (
                      <>
                        <rect
                          x={px}
                          y={py}
                          width={w}
                          height={d}
                          rx={2}
                          fill={fill}
                          fillOpacity={isWall ? 0.74 : 0.94}
                          stroke={stroke}
                          strokeWidth={selected ? 2.2 : 1.25}
                          strokeDasharray={isWall ? "5 2" : undefined}
                        />
                        {isC && (
                          <line
                            x1={px}
                            y1={py}
                            x2={px + w}
                            y2={py + d}
                            stroke={catColors.stroke}
                            strokeWidth={1.3}
                            strokeDasharray="4 2"
                          />
                        )}
                      </>
                    );
                  })()}
                  {w > 14 && d > 14 && (
                    <rect
                      x={px + 3}
                      y={py + 3}
                      width={5}
                      height={5}
                      rx={1}
                      fill={catColors.swatch}
                      className="pointer-events-none"
                    />
                  )}
                  <text
                    x={px + 11}
                    y={py + 14}
                    fill={textFill}
                    fontSize={10.5}
                    fontWeight={600}
                  >
                    {p.cab.name}
                  </text>
                  <text x={px + 5} y={py + 25} fill={textFill} fillOpacity={0.92} fontSize={8.8} fontWeight={600}>
                    {getCabinetTypeLabel(p.cab.type)}
                  </text>
                  <text x={px + 5} y={py + 36} fill={textFill} fillOpacity={0.8} fontSize={8.5}>
                    {Math.round(p.w)}×{Math.round(p.d)} {p.rotDeg ? `· ${p.rotDeg}°` : ""}
                    {isCorner(p.cab.type) && p.cab.cornerSpec?.constructionMethod === "h-minus-33" ? " · H−33" : ""}
                  </text>
                  <line
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    stroke={useFinish ? arch.frontIndicator : catColors.stroke}
                    strokeWidth={2.5}
                  />
                </g>
              );
            })}

            {/* Room Filler / Scribe Strips */}
            {activeFillers.map((f) => {
              const fx = OFX + f.x * SCALE * zoom;
              const fy = OFZ + f.z * SCALE * zoom;
              const fw = Math.max(6, f.width * SCALE * zoom);
              const fd = Math.max(8, f.depth * SCALE * zoom);
              const selected = f.id === selId || f.id === dragFiller?.id;
              return (
                <g
                  key={f.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onPointerDown(f.id, e, "filler");
                  }}
                  style={{ cursor: "grab", touchAction: "none" }}
                >
                  <rect
                    x={fx}
                    y={fy}
                    width={fw}
                    height={fd}
                    rx={1.5}
                    fill={arch.fillerFill}
                    stroke={selected ? (isDark ? "#38bdf8" : "#0284c7") : arch.fillerStroke}
                    strokeWidth={selected ? 2 : 1.3}
                  />
                  <text
                    x={fx + fw / 2}
                    y={fy + fd / 2 + 3}
                    textAnchor="middle"
                    fill={arch.fillerStroke}
                    fontSize={8.5}
                    fontWeight={600}
                  >
                    F{Math.round(f.width)}
                  </text>
                </g>
              );
            })}

            {/* Raw standing project panels */}
            {activePanels.map((p) => {
              const px = OFX + p.x * SCALE * zoom;
              const py = OFZ + p.z * SCALE * zoom;
              const w = Math.max(4, p.w * SCALE * zoom);
              const d = Math.max(3, p.d * SCALE * zoom);
              const selected = p.pn.id === selId || p.pn.id === dragPanel?.id;
              return (
                <g
                  key={p.pn.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onPointerDown(p.pn.id, e, "panel");
                  }}
                  style={{ cursor: "grab", touchAction: "none" }}
                >
                  <rect
                    x={px}
                    y={py}
                    width={w}
                    height={d}
                    rx={1.5}
                    fill={isDark ? "#0d3538" : "#ccfbf1"}
                    stroke={selected ? (isDark ? "#38bdf8" : "#0284c7") : isDark ? "#2dd4bf" : "#0f766e"}
                    strokeWidth={selected ? 2 : 1.3}
                    strokeDasharray="5 3"
                  />
                  <text x={px + 4} y={py - 5} fill={isDark ? "#2dd4bf" : "#0f766e"} fontSize={10}>
                    {p.pn.name}
                  </text>
                  <text x={px + 4} y={py + 14} fill={isDark ? "#99f6e4" : "#115e59"} fontSize={9}>
                    {Math.round(p.w)}×{Math.round(p.h)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {materialsOpen && (
          <aside className="overflow-y-auto overscroll-contain border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0c1523] p-3 space-y-2.5 lg:min-h-0">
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
              selectedCabinet={cabinets.find((c) => c.id === selId) ?? null}
              onSelectCabinet={(id) => {
                setSelId(id);
                onSelectCabinet?.(id);
              }}
              settings={settings}
              onChangeSettings={setSettings}
              onUpdateCabinet={(id, fn) => setCabinets((prev) => prev.map((c) => (c.id === id ? fn(c) : c)))}
              onUpdateAllCabinets={(fn) => setCabinets((prev) => prev.map(fn))}
              room={room}
              onChangeRoom={(next) => updateRoom(() => next)}
              onRevealFinishMode={() => {
                if ((room.roomColorMode ?? "category") === "category") {
                  updateRoom((prev) => ({ ...prev, roomColorMode: "finish" }));
                }
              }}
              compact
            />
          </aside>
        )}

        {show3DPreview && (
          <div className="border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] overflow-hidden h-[300px] sm:h-[380px] lg:h-auto lg:min-h-0 bg-slate-100 dark:bg-[#08101c]">
            <ThreeCanvas
              cabinets={liveCabinetsForPreview}
              settings={settings}
              followLayout={true}
              panels={panels}
              room={room}
              quality="light"
              showDims={false}
              selectedCabinetId={selId}
            />
          </div>
        )}
      </div>

      {/* Bottom docked X / Z / Countertop / Filler strip */}
      <div className="shrink-0 max-h-[190px] overflow-y-auto border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-2 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {planPos.map((p) => (
            <span
              key={p.cab.id}
              className={`font-mono text-[10.5px] px-2 py-0.5 rounded-[3px] border inline-flex items-center gap-1.5 ${
                selId === p.cab.id
                  ? "bg-sky-500/10 border-sky-500/45"
                  : "bg-white dark:bg-[#0b121e] border-slate-200 dark:border-white/[0.08]"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelId(p.cab.id);
                  onSelectCabinet?.(p.cab.id);
                }}
                className="text-sky-700 dark:text-sky-300 font-semibold hover:underline"
              >
                {p.cab.name}
              </button>
              <PlanNumInput label="X" value={p.x} onCommit={(n) => commit(p.cab.id, n, p.z, p.rotDeg)} />
              <PlanNumInput label="Z" value={p.z} onCommit={(n) => commit(p.cab.id, p.x, n, p.rotDeg)} />
              <button
                type="button"
                onClick={() => rotateCabinet90(p.cab.id)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-slate-100 dark:bg-ink-800 border border-slate-200 dark:border-white/10 text-ink-600 dark:text-ink-200 hover:border-sky-500/50"
                title="Rotate cabinet 90° on floor plan"
              >
                <RotateCw size={10} /> {p.rotDeg}°
              </button>
            </span>
          ))}
          {panelPlan.map((p) => (
            <span
              key={p.pn.id}
              className="font-mono text-[10.5px] px-2 py-0.5 rounded-[3px] bg-white dark:bg-[#0b121e] border border-teal-500/30 dark:border-teal-400/25 inline-flex items-center gap-1.5"
            >
              <span className="text-teal-700 dark:text-teal-300">{p.pn.name}</span>
              <PlanNumInput label="X" value={p.x} onCommit={(n) => commitPanel(p.pn.id, n, p.z)} />
              <PlanNumInput label="Z" value={p.z} onCommit={(n) => commitPanel(p.pn.id, p.x, n)} />
            </span>
          ))}
        </div>

        {(room.fillers.length > 0 || room.countertop.enabled) && (
          <div className="grid gap-2 lg:grid-cols-2">
            {room.countertop.enabled && (
              <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] p-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300 mb-1.5">
                  Continuous Countertop &amp; Backsplash ({countertopSlabs.length} slab{countertopSlabs.length === 1 ? "" : "s"})
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <label className="inline-flex items-center gap-1.5">
                    <span className="text-ink-400">Material</span>
                    <input
                      className="inp !w-[150px] !py-0.5 !px-1.5 text-[11px]"
                      value={room.countertop.materialName}
                      onChange={(e) =>
                        updateRoom((prev) => ({
                          ...prev,
                          countertop: { ...prev.countertop, materialName: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <PlanNumInput
                    label="Thk"
                    step={2}
                    widthClass="!w-[50px]"
                    value={room.countertop.thickness}
                    onCommit={(n) =>
                      updateRoom((prev) => ({
                        ...prev,
                        countertop: { ...prev.countertop, thickness: Math.max(12, n) },
                      }))
                    }
                  />
                  <PlanNumInput
                    label="Overhang"
                    step={5}
                    widthClass="!w-[50px]"
                    value={room.countertop.frontOverhang}
                    onCommit={(n) =>
                      updateRoom((prev) => ({
                        ...prev,
                        countertop: { ...prev.countertop, frontOverhang: Math.max(0, n) },
                      }))
                    }
                  />
                  <PlanNumInput
                    label="Upstand"
                    step={10}
                    widthClass="!w-[52px]"
                    value={room.countertop.backsplashH}
                    onCommit={(n) =>
                      updateRoom((prev) => ({
                        ...prev,
                        countertop: { ...prev.countertop, backsplashH: Math.max(0, n) },
                      }))
                    }
                  />
                </div>
              </div>
            )}

            {room.fillers.length > 0 && (
              <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b121e] p-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-300 mb-1.5">
                  Wall Filler / Scribe Strips ({room.fillers.length})
                </div>
                <div className="flex flex-col gap-1">
                  {room.fillers.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono bg-slate-50 dark:bg-[#09111e] border border-slate-200 dark:border-white/[0.06] rounded-[3px] px-1.5 py-1"
                    >
                      <input
                        className="inp !w-[88px] !py-0.5 !px-1.5 text-[10.5px]"
                        value={f.label}
                        onChange={(e) =>
                          updateRoom((prev) => ({
                            ...prev,
                            fillers: prev.fillers.map((item) =>
                              item.id === f.id ? { ...item, label: e.target.value } : item,
                            ),
                          }))
                        }
                      />
                      <PlanNumInput
                        label="W"
                        step={5}
                        widthClass="!w-[48px]"
                        value={f.width}
                        onCommit={(n) =>
                          updateRoom((prev) => ({
                            ...prev,
                            fillers: prev.fillers.map((item) =>
                              item.id === f.id ? { ...item, width: Math.max(18, n) } : item,
                            ),
                          }))
                        }
                      />
                      <PlanNumInput
                        label="H"
                        step={10}
                        widthClass="!w-[52px]"
                        value={f.height}
                        onCommit={(n) =>
                          updateRoom((prev) => ({
                            ...prev,
                            fillers: prev.fillers.map((item) =>
                              item.id === f.id ? { ...item, height: Math.max(100, n) } : item,
                            ),
                          }))
                        }
                      />
                      <PlanNumInput label="X" value={f.x} onCommit={(n) => commitFiller(f.id, n, f.z)} />
                      <PlanNumInput label="Z" value={f.z} onCommit={(n) => commitFiller(f.id, f.x, n)} />
                      <button
                        type="button"
                        onClick={() => deleteFiller(f.id)}
                        className="ml-auto p-1 text-rose-500 hover:text-rose-400"
                        title="Delete filler strip"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}