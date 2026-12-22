import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FlipHorizontal2,
  FlipVertical2,
  Plus,
  RotateCw,
  Scissors,
  Trash2,
  X,
} from "lucide-react";
import type { MdfFinish, PanelItem, PartMaterial, Settings } from "../types";
import { plyMaterialsOf, uid } from "../lib/defaults";
import {
  buildPolygonFromSegments,
  chamferVertex,
  edgeLengths,
  normalizeOutline,
  type EasySegment,
} from "../lib/cornerGeometry";
import { polygonArea, validatePolygonOutline } from "../lib/polygonNest";

type ShapePresetId =
  | "rect"
  | "right-tri"
  | "iso-tri"
  | "l-shape"
  | "chamfer-rect"
  | "pentagon"
  | "hexagon"
  | "trapezoid";

interface ShapePresetMeta {
  id: ShapePresetId;
  label: string;
  build: (w: number, h: number) => [number, number][];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

const SHAPE_PRESETS: ShapePresetMeta[] = [
  {
    id: "rect",
    label: "Rectangle",
    build: (w, h) => [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ],
  },
  {
    id: "right-tri",
    label: "Right Tri",
    build: (w, h) => [
      [0, 0],
      [w, 0],
      [0, h],
    ],
  },
  {
    id: "iso-tri",
    label: "Isosceles",
    build: (w, h) => [
      [0, 0],
      [w, 0],
      [r1(w / 2), h],
    ],
  },
  {
    id: "l-shape",
    label: "L-Shape",
    build: (w, h) => [
      [0, 0],
      [w, 0],
      [w, r1(h * 0.42)],
      [r1(w * 0.42), r1(h * 0.42)],
      [r1(w * 0.42), h],
      [0, h],
    ],
  },
  {
    id: "chamfer-rect",
    label: "Chamfered",
    build: (w, h) => {
      const c = r1(Math.min(w, h) * 0.25);
      return [
        [0, 0],
        [w - c, 0],
        [w, c],
        [w, h],
        [0, h],
      ];
    },
  },
  {
    id: "pentagon",
    label: "Pentagon",
    build: (w, h) => [
      [0, 0],
      [w, 0],
      [w, r1(h * 0.55)],
      [r1(w * 0.55), h],
      [0, h],
    ],
  },
  {
    id: "hexagon",
    label: "Hexagon",
    build: (w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const rx = w / 2;
      const ry = h / 2;
      const pts: [number, number][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        pts.push([r1(cx + Math.cos(a) * rx), r1(cy + Math.sin(a) * ry)]);
      }
      return normalizeOutline(pts).outline;
    },
  },
  {
    id: "trapezoid",
    label: "Trapezoid",
    build: (w, h) => {
      const inset = r1(w * 0.16);
      return [
        [0, 0],
        [w, 0],
        [w - inset, h],
        [inset, h],
      ];
    },
  },
];

function outlineToSegments(pts: [number, number][]): EasySegment[] {
  const segs: EasySegment[] = [];
  for (let i = 0; i < Math.max(0, pts.length - 1); i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = r1(Math.hypot(dx, dy));
    const ang = r1((Math.atan2(dy, dx) * 180) / Math.PI);
    segs.push({ lengthMm: Math.max(1, len), angleDeg: ang });
  }
  return segs;
}

function initialOutlineFromPanel(panel?: PanelItem | null): [number, number][] {
  if (panel?.shape === "poly" && Array.isArray(panel.outline) && panel.outline.length >= 3) {
    return normalizeOutline(panel.outline).outline;
  }
  const w = Math.max(20, panel?.w ?? 600);
  const h = Math.max(20, panel?.h ?? 400);
  return SHAPE_PRESETS[0].build(w, h);
}

export function CustomPartModal({
  open,
  settings,
  editingPanel = null,
  onSave,
  onClose,
}: {
  open: boolean;
  settings: Settings;
  editingPanel?: PanelItem | null;
  onSave: (item: PanelItem, isEdit: boolean) => void;
  onClose: () => void;
}) {
  const plyOptions = useMemo(() => plyMaterialsOf(settings), [settings]);
  const [name, setName] = useState("");
  const [mat, setMat] = useState<PartMaterial>("plywood");
  const [matId, setMatId] = useState("");
  const [finish, setFinish] = useState<MdfFinish>("white");
  const [thk, setThk] = useState(String(settings.bodyThk));
  const [qty, setQty] = useState("1");
  const [partNum, setPartNum] = useState("");
  const [grain, setGrain] = useState(false);

  const [preset, setPreset] = useState<ShapePresetId>("rect");
  const [isPolyMode, setIsPolyMode] = useState(false);
  const [rectW, setRectW] = useState("600");
  const [rectH, setRectH] = useState("400");
  const [pts, setPts] = useState<[number, number][]>(() => SHAPE_PRESETS[0].build(600, 400));
  const [editorTab, setEditorTab] = useState<"canvas" | "edges" | "vertices">("canvas");
  const [segments, setSegments] = useState<EasySegment[]>(() => outlineToSegments(SHAPE_PRESETS[0].build(600, 400)));
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [snapMm, setSnapMm] = useState(10);
  const [chamferMm, setChamferMm] = useState("80");
  const [error, setError] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragIdxRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingPanel) {
      setName(editingPanel.name);
      setMat(editingPanel.material ?? "plywood");
      setMatId(editingPanel.matId ?? "");
      setFinish(editingPanel.finish ?? "white");
      setThk(String(editingPanel.thk ?? settings.bodyThk));
      setQty(String(editingPanel.pack ?? 1));
      setPartNum(editingPanel.number ? String(editingPanel.number) : "");
      setGrain(Boolean(editingPanel.grain));
      const poly = editingPanel.shape === "poly" && Array.isArray(editingPanel.outline) && editingPanel.outline.length >= 3;
      setIsPolyMode(poly);
      const initPts = initialOutlineFromPanel(editingPanel);
      const norm = normalizeOutline(initPts);
      setPts(norm.outline);
      setRectW(String(Math.round(editingPanel.w || norm.w)));
      setRectH(String(Math.round(editingPanel.h || norm.d)));
      setSegments(outlineToSegments(norm.outline));
      setPreset(poly ? "chamfer-rect" : "rect");
    } else {
      setName("");
      setMat("plywood");
      setMatId("");
      setFinish("white");
      setThk(String(settings.bodyThk));
      setQty("1");
      setPartNum("");
      setGrain(false);
      setIsPolyMode(false);
      setPreset("rect");
      setRectW("600");
      setRectH("400");
      const initPts = SHAPE_PRESETS[0].build(600, 400);
      setPts(initPts);
      setSegments(outlineToSegments(initPts));
    }
    setEditorTab("canvas");
    setSelectedIdx(0);
    setError(null);
  }, [open, editingPanel, settings.bodyThk]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const normInfo = useMemo(() => normalizeOutline(pts), [pts]);
  const validation = useMemo(() => validatePolygonOutline(pts), [pts]);
  const edgeLens = useMemo(() => edgeLengths(pts), [pts]);
  const areaSqm = useMemo(() => polygonArea(pts) / 1e6, [pts]);

  if (!open) return null;

  const currentW = Math.max(20, Number(rectW) || normInfo.w || 600);
  const currentH = Math.max(20, Number(rectH) || normInfo.d || 400);

  const applyPts = (nextPts: [number, number][], keepPoly = true) => {
    const norm = normalizeOutline(nextPts);
    setPts(norm.outline);
    setSegments(outlineToSegments(norm.outline));
    setRectW(String(Math.round(norm.w)));
    setRectH(String(Math.round(norm.d)));
    setIsPolyMode(keepPoly);
    setSelectedIdx((prev) => Math.min(prev, Math.max(0, norm.outline.length - 1)));
    setError(null);
  };

  const applyPreset = (id: ShapePresetId) => {
    const found = SHAPE_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPreset(id);
    const built = found.build(currentW, currentH);
    applyPts(built, id !== "rect");
  };

  const applyRectSize = (nextWStr: string, nextHStr: string) => {
    setRectW(nextWStr);
    setRectH(nextHStr);
    const nw = Number(nextWStr);
    const nh = Number(nextHStr);
    if (Number.isFinite(nw) && nw >= 20 && Number.isFinite(nh) && nh >= 20) {
      if (!isPolyMode) {
        const built = SHAPE_PRESETS[0].build(nw, nh);
        setPts(built);
        setSegments(outlineToSegments(built));
      } else if (normInfo.w > 0 && normInfo.d > 0) {
        const sx = nw / normInfo.w;
        const sy = nh / normInfo.d;
        const scaled: [number, number][] = normInfo.outline.map(([x, y]) => [r1(x * sx), r1(y * sy)]);
        setPts(scaled);
        setSegments(outlineToSegments(scaled));
      }
    }
    setError(null);
  };

  const handleMaterialChange = (nextMat: PartMaterial) => {
    setMat(nextMat);
    setThk(String(nextMat === "mdf" ? settings.mdfThk : nextMat === "back" ? settings.backThk : settings.bodyThk));
    if (nextMat !== "mdf") setFinish("white");
  };

  const handleChamfer = () => {
    if (pts.length >= 12) return setError("Maximum 12 vertices reached.");
    const sz = Math.max(5, Number(chamferMm) || 50);
    const next = chamferVertex(pts, selectedIdx, sz);
    if (next === pts) return setError("Chamfer size is too large for the adjacent edges.");
    applyPts(next, true);
  };

  const handleRotate90 = () => {
    const next: [number, number][] = pts.map(([x, y]) => [y, normInfo.w - x]);
    applyPts(next, isPolyMode);
  };

  const handleFlipX = () => {
    applyPts(pts.map(([x, y]) => [normInfo.w - x, y]), isPolyMode);
  };

  const handleFlipY = () => {
    applyPts(pts.map(([x, y]) => [x, normInfo.d - y]), isPolyMode);
  };

  const handleInsertVertex = (edgeIndex: number) => {
    if (pts.length >= 12) return setError("Maximum 12 vertices reached.");
    const a = pts[edgeIndex];
    const b = pts[(edgeIndex + 1) % pts.length];
    const mid: [number, number] = [r1((a[0] + b[0]) / 2), r1((a[1] + b[1]) / 2)];
    const next = [...pts.slice(0, edgeIndex + 1), mid, ...pts.slice(edgeIndex + 1)];
    setPts(next);
    setSegments(outlineToSegments(next));
    setSelectedIdx(edgeIndex + 1);
    setIsPolyMode(true);
    setError(null);
  };

  const handleDeleteVertex = (idx: number) => {
    if (pts.length <= 3) return;
    const next = pts.filter((_, i) => i !== idx);
    applyPts(next, true);
  };

  const updateSegment = (idx: number, patch: Partial<EasySegment>) => {
    const nextSegs = segments.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setSegments(nextSegs);
    const built = buildPolygonFromSegments(nextSegs);
    if (built.outline.length >= 3) {
      setPts(built.outline);
      setRectW(String(Math.round(built.w)));
      setRectH(String(Math.round(built.d)));
      setIsPolyMode(true);
      setError(null);
    }
  };

  const addSegment = () => {
    if (segments.length >= 11) return setError("Maximum 12 sides reached.");
    const last = segments[segments.length - 1] ?? { lengthMm: 200, angleDeg: 0 };
    const nextSegs = [...segments, { lengthMm: 200, angleDeg: (last.angleDeg + 90) % 360 }];
    setSegments(nextSegs);
    const built = buildPolygonFromSegments(nextSegs);
    if (built.outline.length >= 3) {
      setPts(built.outline);
      setRectW(String(Math.round(built.w)));
      setRectH(String(Math.round(built.d)));
      setIsPolyMode(true);
    }
  };

  const removeSegment = (idx: number) => {
    if (segments.length <= 2) return;
    const nextSegs = segments.filter((_, i) => i !== idx);
    setSegments(nextSegs);
    const built = buildPolygonFromSegments(nextSegs);
    if (built.outline.length >= 3) {
      setPts(built.outline);
      setRectW(String(Math.round(built.w)));
      setRectH(String(Math.round(built.d)));
      setIsPolyMode(true);
    }
  };

  const updateVertex = (idx: number, axis: 0 | 1, raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const next = pts.map((p, i) => (i === idx ? ([axis === 0 ? val : p[0], axis === 1 ? val : p[1]] as [number, number]) : p));
    setPts(next);
    setSegments(outlineToSegments(next));
    setIsPolyMode(true);
    setError(null);
  };

  // Interactive SVG canvas math (padding around bounding box)
  const pad = Math.max(80, Math.round(Math.max(normInfo.w, normInfo.d) * 0.22));
  const vbMinX = -pad;
  const vbMinY = -pad;
  const vbW = Math.max(200, normInfo.w + pad * 2);
  const vbH = Math.max(200, normInfo.d + pad * 2);
  const gridStep = Math.max(50, Math.round(Math.max(normInfo.w, normInfo.d) / 10 / 50) * 50);

  const clientToSvg = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    // preserveAspectRatio="xMidYMid meet"
    const scale = Math.max(vbW / rect.width, vbH / rect.height);
    const drawnW = vbW / scale;
    const drawnH = vbH / scale;
    const offsetX = (rect.width - drawnW) / 2;
    const offsetY = (rect.height - drawnH) / 2;
    const sx = vbMinX + (clientX - rect.left - offsetX) * scale;
    const sy = vbMinY + (clientY - rect.top - offsetY) * scale;
    const snappedX = snapMm > 0 ? Math.round(sx / snapMm) * snapMm : r1(sx);
    const snappedY = snapMm > 0 ? Math.round(sy / snapMm) * snapMm : r1(sy);
    return [snappedX, snappedY];
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const idx = dragIdxRef.current;
    if (idx === null) return;
    const pos = clientToSvg(e.clientX, e.clientY);
    if (!pos) return;
    setPts((prev) => {
      const next = prev.map((p, i) => (i === idx ? pos : p));
      setSegments(outlineToSegments(next));
      return next;
    });
    setIsPolyMode(true);
  };

  const handlePointerUp = () => {
    if (dragIdxRef.current === null) return;
    dragIdxRef.current = null;
    setPts((prev) => {
      const norm = normalizeOutline(prev);
      setRectW(String(Math.round(norm.w)));
      setRectH(String(Math.round(norm.d)));
      setSegments(outlineToSegments(norm.outline));
      return norm.outline;
    });
  };

  const handleSave = () => {
    const cleanName = name.trim();
    const thkVal = Number(thk);
    const qtyVal = Number(qty);
    const numRaw = partNum.trim();
    const numVal = numRaw ? Number(numRaw) : null;
    if (!cleanName) return setError("Enter a part name.");
    if (!Number.isFinite(thkVal) || thkVal <= 0) return setError("Thickness must be greater than 0 mm.");
    if (!Number.isInteger(qtyVal) || qtyVal < 1) return setError("Quantity must be a whole number ≥ 1.");
    if (numVal !== null && (!Number.isInteger(numVal) || numVal < 1)) return setError("Part number must be a positive whole number.");
    if (!isPolyMode) {
      const w = Number(rectW);
      const h = Number(rectH);
      if (!Number.isFinite(w) || w < 5 || !Number.isFinite(h) || h < 5) {
        return setError("Length and width must be at least 5 mm.");
      }
      const item: PanelItem = {
        id: editingPanel?.id ?? uid(),
        name: cleanName,
        w: r1(w),
        h: r1(h),
        thk: r1(thkVal),
        material: mat,
        ...(mat === "mdf" ? { finish } : {}),
        ...(mat === "plywood" ? { matId: matId || null } : {}),
        grain: mat === "mdf" ? finish === "oak" && grain : grain,
        number: numVal,
        pack: qtyVal,
        layout: editingPanel?.layout ?? null,
        plan: editingPanel?.plan ?? null,
        shape: "rect",
        outline: undefined,
      };
      onSave(item, Boolean(editingPanel));
      return;
    }

    if (!validation.valid) return setError(validation.reason ?? "Fix polygon geometry before saving.");
    const norm = normalizeOutline(pts);
    const item: PanelItem = {
      id: editingPanel?.id ?? uid(),
      name: cleanName,
      w: Math.max(5, r1(norm.w)),
      h: Math.max(5, r1(norm.d)),
      thk: r1(thkVal),
      material: mat,
      ...(mat === "mdf" ? { finish } : {}),
      ...(mat === "plywood" ? { matId: matId || null } : {}),
      grain: mat === "mdf" ? finish === "oak" && grain : grain,
      number: numVal,
      pack: qtyVal,
      layout: editingPanel?.layout ?? null,
      plan: editingPanel?.plan ?? null,
      shape: "poly",
      outline: norm.outline,
    };
    onSave(item, Boolean(editingPanel));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={editingPanel ? "Edit custom part" : "Add custom part"}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#0b121e]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-white/[0.08]">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-ink-100">
            <Plus size={15} className="text-sky-600 dark:text-sky-400" />
            {editingPanel ? `Edit Custom Part · ${editingPanel.name}` : "Add Custom Part (Rect or Polygon)"}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] text-ink-300 dark:border-white/[0.08] dark:bg-white/[0.04]">
              {Math.round(isPolyMode ? normInfo.w : currentW)} × {Math.round(isPolyMode ? normInfo.d : currentH)} mm · {areaSqm.toFixed(3)} m²
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close custom part modal"
              className="rounded p-1 text-ink-400 hover:bg-slate-100 hover:text-ink-100 dark:hover:bg-white/[0.08]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 overflow-y-auto md:grid-cols-[270px_1fr]">
          {/* Left column: Part metadata */}
          <div className="space-y-2.5 border-b border-slate-200 p-3.5 text-[11.5px] md:border-b-0 md:border-r dark:border-white/[0.08]">
            <label className="block space-y-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Part Name</span>
              <input
                className="inp w-full"
                placeholder="e.g. Angled filler / L-shelf"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                autoFocus
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Width (mm)</span>
                <input
                  type="number"
                  min={5}
                  step={1}
                  className="inp w-full font-mono"
                  value={rectW}
                  onChange={(e) => applyRectSize(e.target.value, rectH)}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Height (mm)</span>
                <input
                  type="number"
                  min={5}
                  step={1}
                  className="inp w-full font-mono"
                  value={rectH}
                  onChange={(e) => applyRectSize(rectW, e.target.value)}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Material</span>
                <select className="inp w-full" value={mat} onChange={(e) => handleMaterialChange(e.target.value as PartMaterial)}>
                  <option value="plywood">Plywood</option>
                  <option value="mdf">MDF</option>
                  <option value="back">Back veneer</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Thickness</span>
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  className="inp w-full font-mono"
                  value={thk}
                  onChange={(e) => setThk(e.target.value)}
                />
              </label>
            </div>

            {mat === "plywood" && (
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Plywood Finish</span>
                <select className="inp w-full" value={matId} onChange={(e) => setMatId(e.target.value)}>
                  <option value="">Project default</option>
                  {plyOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {mat === "mdf" && (
              <div className="space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">MDF Finish</span>
                <div className="grid grid-cols-2 gap-1">
                  {(["white", "oak"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFinish(f)}
                      className={`rounded border px-2 py-1 text-[11px] font-medium ${
                        finish === f
                          ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200"
                          : "border-slate-200 bg-white text-ink-300 dark:border-white/[0.1] dark:bg-ink-900"
                      }`}
                    >
                      {f === "white" ? "White" : "Oak (banded)"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Quantity</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  className="inp w-full font-mono"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Part # (opt)</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  placeholder="Auto"
                  className="inp w-full font-mono"
                  value={partNum}
                  onChange={(e) => setPartNum(e.target.value)}
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-[11px] text-ink-200 dark:border-white/[0.08]">
              <input type="checkbox" className="chk" checked={grain} onChange={(e) => setGrain(e.target.checked)} />
              <span>Lock grain direction (no 90°/180° flip)</span>
            </label>

            {/* Quick Shape Presets */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">Shape Presets</span>
              <div className="grid grid-cols-2 gap-1">
                {SHAPE_PRESETS.map((p) => {
                  const active = (isPolyMode ? preset : "rect") === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`rounded border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                        active
                          ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                          : "border-slate-200 text-ink-300 hover:bg-slate-50 dark:border-white/[0.08] dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Shape editor */}
          <div className="flex min-h-[380px] flex-col p-3.5">
            {/* Mode tabs + geometry actions */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded border border-slate-200 bg-slate-100 p-0.5 dark:border-white/[0.1] dark:bg-white/[0.04]">
                {(
                  [
                    { id: "canvas", label: "Interactive Canvas" },
                    { id: "edges", label: "Edge Lengths" },
                    { id: "vertices", label: "Vertices" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === "edges") setSegments(outlineToSegments(pts));
                      setEditorTab(tab.id);
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      editorTab === tab.id
                        ? "bg-white text-sky-700 shadow-sm dark:bg-[#0b121e] dark:text-sky-300"
                        : "text-ink-400 hover:text-ink-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={handleRotate90}
                  title="Rotate shape 90°"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] text-ink-200 hover:bg-slate-50 dark:border-white/[0.1] dark:hover:bg-white/[0.05]"
                >
                  <RotateCw size={12} /> 90°
                </button>
                <button
                  type="button"
                  onClick={handleFlipX}
                  title="Flip horizontally"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] text-ink-200 hover:bg-slate-50 dark:border-white/[0.1] dark:hover:bg-white/[0.05]"
                >
                  <FlipHorizontal2 size={12} />
                </button>
                <button
                  type="button"
                  onClick={handleFlipY}
                  title="Flip vertically"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] text-ink-200 hover:bg-slate-50 dark:border-white/[0.1] dark:hover:bg-white/[0.05]"
                >
                  <FlipVertical2 size={12} />
                </button>
              </div>
            </div>

            {editorTab === "canvas" && (
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-[11px] dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-ink-400">Snap:</span>
                    {[1, 5, 10, 25].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setSnapMm(g)}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                          snapMm === g
                            ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-400/20 dark:text-sky-200"
                            : "border-slate-200 text-ink-400 dark:border-white/[0.08]"
                        }`}
                      >
                        {g}mm
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-ink-400">Chamfer P{selectedIdx + 1}:</span>
                    <input
                      type="number"
                      min={5}
                      step={5}
                      value={chamferMm}
                      onChange={(e) => setChamferMm(e.target.value)}
                      className="inp !w-14 !px-1.5 !py-0.5 font-mono text-[10.5px]"
                    />
                    <button
                      type="button"
                      onClick={handleChamfer}
                      className="inline-flex items-center gap-1 rounded border border-sky-500/50 bg-sky-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                    >
                      <Scissors size={11} /> Chamfer
                    </button>
                    <button
                      type="button"
                      disabled={pts.length <= 3}
                      onClick={() => handleDeleteVertex(selectedIdx)}
                      title="Delete selected vertex"
                      className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-300"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 overflow-hidden rounded border border-slate-200 bg-slate-50/70 dark:border-white/[0.08] dark:bg-[#070d18]">
                  <svg
                    ref={svgRef}
                    viewBox={`${vbMinX} ${vbMinY} ${vbW} ${vbH}`}
                    className="h-[310px] w-full select-none touch-none"
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                  >
                    {/* Grid */}
                    {Array.from({ length: Math.ceil(vbW / gridStep) + 1 }).map((_, idx) => {
                      const gx = Math.floor(vbMinX / gridStep) * gridStep + idx * gridStep;
                      return (
                        <line
                          key={`gx-${gx}`}
                          x1={gx}
                          y1={vbMinY}
                          x2={gx}
                          y2={vbMinY + vbH}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-white/[0.06]"
                          strokeWidth={Math.max(0.8, vbW * 0.0018)}
                        />
                      );
                    })}
                    {Array.from({ length: Math.ceil(vbH / gridStep) + 1 }).map((_, idx) => {
                      const gy = Math.floor(vbMinY / gridStep) * gridStep + idx * gridStep;
                      return (
                        <line
                          key={`gy-${gy}`}
                          x1={vbMinX}
                          y1={gy}
                          x2={vbMinX + vbW}
                          y2={gy}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-white/[0.06]"
                          strokeWidth={Math.max(0.8, vbW * 0.0018)}
                        />
                      );
                    })}

                    {/* Polygon body */}
                    <polygon
                      points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                      fill={validation.valid ? "rgba(14,165,233,0.16)" : "rgba(239,68,68,0.18)"}
                      stroke={validation.valid ? "#0284c7" : "#ef4444"}
                      strokeWidth={Math.max(2, vbW * 0.005)}
                      strokeLinejoin="round"
                    />

                    {/* Edge length labels & midpoint add buttons */}
                    {pts.map((a, i) => {
                      const b = pts[(i + 1) % pts.length];
                      const mx = (a[0] + b[0]) / 2;
                      const my = (a[1] + b[1]) / 2;
                      const len = Math.round(edgeLens[i] ?? 0);
                      const handleR = Math.max(7, vbW * 0.016);
                      return (
                        <g key={`edge-${i}`}>
                          <g
                            className="cursor-pointer opacity-75 hover:opacity-100"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleInsertVertex(i);
                            }}
                          >
                            <circle cx={mx} cy={my} r={handleR} fill="#ffffff" stroke="#0284c7" strokeWidth={Math.max(1.2, vbW * 0.003)} />
                            <text
                              x={mx}
                              y={my + handleR * 0.36}
                              textAnchor="middle"
                              fontSize={handleR * 1.15}
                              fontWeight={700}
                              fill="#0284c7"
                            >
                              +
                            </text>
                          </g>
                          <text
                            x={mx}
                            y={my - handleR * 1.35}
                            textAnchor="middle"
                            fontSize={Math.max(11, vbW * 0.025)}
                            fontFamily="JetBrains Mono, monospace"
                            fill="currentColor"
                            className="pointer-events-none text-slate-600 dark:text-slate-300"
                          >
                            {len}
                          </text>
                        </g>
                      );
                    })}

                    {/* Draggable vertices */}
                    {pts.map(([x, y], i) => {
                      const active = i === selectedIdx;
                      const vr = Math.max(9, vbW * 0.022);
                      return (
                        <g
                          key={`v-${i}`}
                          className="cursor-grab active:cursor-grabbing"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            setSelectedIdx(i);
                            dragIdxRef.current = i;
                            try {
                              svgRef.current?.setPointerCapture?.(ev.pointerId);
                            } catch {}
                          }}
                        >
                          <circle
                            cx={x}
                            cy={y}
                            r={vr}
                            fill={active ? "#f59e0b" : "#0284c7"}
                            stroke="#ffffff"
                            strokeWidth={Math.max(1.8, vbW * 0.004)}
                          />
                          <text
                            x={x}
                            y={y + vr * 0.36}
                            textAnchor="middle"
                            fontSize={vr * 0.85}
                            fontWeight={700}
                            fill="#ffffff"
                            className="pointer-events-none"
                          >
                            {i + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <div className="text-[10.5px] text-ink-400">
                  Drag numbered corners to reshape · click <strong>+</strong> on any edge to add a corner · select a corner and press <strong>Chamfer</strong> to bevel it.
                </div>
              </div>
            )}

            {editorTab === "edges" && (
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                <p className="text-[11px] text-ink-400">
                  Enter each side length (mm) and direction angle (0° Right, 90° Down, 180° Left, -90° Up). The closing edge connects back to P1 automatically.
                </p>
                <div className="space-y-1.5">
                  {segments.map((seg, i) => (
                    <div key={i} className="grid grid-cols-[44px_1fr_1fr_32px] items-center gap-2 rounded border border-slate-200 px-2 py-1.5 text-[11px] dark:border-white/[0.08]">
                      <span className="font-mono font-semibold text-sky-700 dark:text-sky-300">E{i + 1}</span>
                      <label className="flex items-center gap-1">
                        <span className="text-ink-400">Len</span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          className="inp w-full !py-0.5 font-mono"
                          value={seg.lengthMm}
                          onChange={(e) => updateSegment(i, { lengthMm: Math.max(1, Number(e.target.value) || 1) })}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-ink-400">Deg</span>
                        <input
                          type="number"
                          step={1}
                          className="inp w-full !py-0.5 font-mono"
                          value={seg.angleDeg}
                          onChange={(e) => updateSegment(i, { angleDeg: Number(e.target.value) || 0 })}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={segments.length <= 2}
                        onClick={() => removeSegment(i)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-500/10"
                        title="Remove edge"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded border border-dashed border-sky-400/50 bg-sky-50/50 px-2.5 py-1.5 text-[11px] text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
                    <span className="font-mono font-semibold">Auto closing edge E{segments.length + 1}</span>
                    <span className="font-mono">{Math.round(edgeLens[edgeLens.length - 1] ?? 0)} mm</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addSegment}
                  className="inline-flex w-fit items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <Plus size={12} /> Add Edge
                </button>
              </div>
            )}

            {editorTab === "vertices" && (
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                <div className="space-y-1.5">
                  {pts.map(([x, y], i) => (
                    <div key={i} className="grid grid-cols-[44px_1fr_1fr_62px_32px] items-center gap-2 rounded border border-slate-200 px-2 py-1 text-[11px] dark:border-white/[0.08]">
                      <span className="font-mono font-semibold text-sky-700 dark:text-sky-300">P{i + 1}</span>
                      <label className="flex items-center gap-1">
                        <span className="text-ink-400">X</span>
                        <input
                          type="number"
                          step={0.5}
                          className="inp w-full !py-0.5 font-mono"
                          value={x}
                          onChange={(e) => updateVertex(i, 0, e.target.value)}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-ink-400">Y</span>
                        <input
                          type="number"
                          step={0.5}
                          className="inp w-full !py-0.5 font-mono"
                          value={y}
                          onChange={(e) => updateVertex(i, 1, e.target.value)}
                        />
                      </label>
                      <span className="text-right font-mono text-[10px] text-ink-400">→ {Math.round(edgeLens[i] ?? 0)}</span>
                      <button
                        type="button"
                        disabled={pts.length <= 3}
                        onClick={() => handleDeleteVertex(i)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleInsertVertex(pts.length - 1)}
                  className="inline-flex w-fit items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                >
                  <Plus size={12} /> Add Vertex
                </button>
              </div>
            )}

            {/* Status / validation banner */}
            {(error || (isPolyMode && !validation.valid)) && (
              <div className="mt-2.5 flex items-center gap-2 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                <AlertTriangle size={13} className="shrink-0" />
                <span>{error || validation.reason}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <div className="text-[11px] text-ink-400">
            {isPolyMode ? (
              <span>
                Polygon · <strong className="font-mono text-ink-200">{pts.length}</strong> sides · interlocks with gap offset in nesting
              </span>
            ) : (
              <span>Rectangle · switch preset or drag any corner to make a polygon</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 px-3 py-1.5 text-[12px] font-medium text-ink-200 hover:bg-slate-100 dark:border-white/[0.12] dark:hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isPolyMode && !validation.valid}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded bg-sky-600 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-sky-700 disabled:opacity-45"
            >
              <Check size={14} /> {editingPanel ? "Save Changes" : "Add Part"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
