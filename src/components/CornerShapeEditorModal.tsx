import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FlipHorizontal2,
  Grid3x3,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { Cabinet, CornerCabinetSpec, CornerCabinetStyle, CornerSyncScope } from "../types";
import {
  buildDoorSwingSvgPath,
  buildLazySusanTrayPath,
  buildLeMansKidneyPath,
  buildOutlineFromSpec,
  buildPolygonFromSegments,
  chamferVertex,
  CORNER_MAX_VERTICES,
  CORNER_MIN_EDGE_MM,
  CORNER_MIN_VERTICES,
  CORNER_STYLE_META,
  defaultCornerSpec,
  directionArrowLabel,
  edgeLengths,
  flipOutlineX,
  getCornerEdgeLabels,
  insertVertexOnEdge,
  mmToInchLabel,
  normalizeOutline,
  outlineToEasySegments,
  polygonBounds,
  removeVertex,
  resolveCornerGeometry,
  setEdgeLength,
  snapAnglePoint,
  snapVal,
  validateCornerOutline,
  vertexAnglesDeg,
  type EasySegment,
} from "../lib/cornerGeometry";
import { CornerSideCalcFields } from "./CornerSideCalcFields";

interface Props {
  cab: Cabinet;
  sheetW?: number;
  sheetH?: number;
  onApply: (nextSpec: CornerCabinetSpec, nextW: number, nextD: number, opts?: { openFront?: boolean }) => void;
  onClose: () => void;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

const QUICK_DIRECTIONS: { angle: number; arrow: string; title: string }[] = [
  { angle: 0, arrow: "→", title: "Right (0°)" },
  { angle: 90, arrow: "↓", title: "Down (90°)" },
  { angle: 180, arrow: "←", title: "Left (180°)" },
  { angle: -90, arrow: "↑", title: "Up (-90°)" },
  { angle: 45, arrow: "↘", title: "Down-Right (45°)" },
  { angle: 135, arrow: "↙", title: "Down-Left (135°)" },
  { angle: -135, arrow: "↖", title: "Up-Left (-135°)" },
  { angle: -45, arrow: "↗", title: "Up-Right (-45°)" },
];

export const CornerShapeEditorModal: React.FC<Props> = ({ cab, sheetW = 2440, sheetH = 1220, onApply, onClose }) => {
  const initialSpec = useMemo<CornerCabinetSpec>(() => {
    if (cab.cornerSpec) return { ...cab.cornerSpec };
    return defaultCornerSpec("diagonal", cab);
  }, [cab]);

  const initialPts = useMemo<[number, number][]>(() => {
    if (cab.cornerSpec) return buildOutlineFromSpec(cab.cornerSpec);
    return resolveCornerGeometry(cab).outline;
  }, [cab]);

  const [mode, setMode] = useState<"calc" | "easy" | "drag">(
    initialSpec.style === "custom" ? "easy" : "calc",
  );
  const [spec, setSpec] = useState<CornerCabinetSpec>(initialSpec);
  const [pts, setPts] = useState<[number, number][]>(initialPts);
  const [segments, setSegments] = useState<EasySegment[]>(() => outlineToEasySegments(initialPts));
  const [history, setHistory] = useState<[number, number][][]>([initialPts]);
  const [histIdx, setHistIdx] = useState(0);
  const [selectedVertex, setSelectedVertex] = useState<number>(0);
  const [selectedEdge, setSelectedEdge] = useState<number | null>(null);
  const [chamferMm, setChamferMm] = useState<number>(100);
  const [gridMm, setGridMm] = useState<number>(5);
  const [angleSnap, setAngleSnap] = useState<"off" | "45" | "90">("45");
  const [showGrid, setShowGrid] = useState(true);
  const [showDoorArc, setShowDoorArc] = useState(true);
  const [showHardware, setShowHardware] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [edgeDraft, setEdgeDraft] = useState<Record<number, string>>({});

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragIdxRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);

  const pushHistory = useCallback(
    (next: [number, number][], syncSegs = true) => {
      setPts(next);
      if (syncSegs) setSegments(outlineToEasySegments(next));
      setHistory((prev) => {
        const sliced = prev.slice(0, histIdx + 1);
        const updated = [...sliced, next].slice(-50);
        setHistIdx(updated.length - 1);
        return updated;
      });
    },
    [histIdx],
  );

  const applyEasySegments = useCallback(
    (nextSegs: EasySegment[]) => {
      setSegments(nextSegs);
      const closed = buildPolygonFromSegments(nextSegs);
      if (closed.outline.length >= CORNER_MIN_VERTICES) {
        setPts(closed.outline);
        setSpec((prev) => ({
          ...prev,
          style: "custom",
          basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
        }));
      }
    },
    [],
  );

  const commitSegmentsToHistory = useCallback(
    (nextSegs: EasySegment[]) => {
      const closed = buildPolygonFromSegments(nextSegs);
      if (closed.outline.length >= CORNER_MIN_VERTICES) {
        setSpec((prev) => ({
          ...prev,
          style: "custom",
          basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
        }));
        pushHistory(closed.outline, false);
        setSegments(nextSegs);
      }
    },
    [pushHistory],
  );

  const handleUndo = useCallback(() => {
    if (histIdx <= 0) return;
    const nextIdx = histIdx - 1;
    setHistIdx(nextIdx);
    const target = history[nextIdx];
    setPts(target);
    setSegments(outlineToEasySegments(target));
    setEdgeDraft({});
  }, [histIdx, history]);

  const handleRedo = useCallback(() => {
    if (histIdx >= history.length - 1) return;
    const nextIdx = histIdx + 1;
    setHistIdx(nextIdx);
    const target = history[nextIdx];
    setPts(target);
    setSegments(outlineToEasySegments(target));
    setEdgeDraft({});
  }, [histIdx, history]);

  const autoInfo = useMemo(() => buildPolygonFromSegments(segments), [segments]);
  const validation = useMemo(() => validateCornerOutline(pts, sheetW, sheetH), [pts, sheetW, sheetH]);
  const lengths = useMemo(() => edgeLengths(pts), [pts]);
  const angles = useMemo(() => vertexAnglesDeg(pts), [pts]);
  const bounds = useMemo(() => polygonBounds(pts), [pts]);

  // Dynamic SVG viewBox with comfortable margin
  const pad = Math.max(220, Math.round(Math.max(bounds.w, bounds.d) * 0.42));
  const vbX = bounds.minX - pad;
  const vbY = bounds.minY - Math.round(pad * 0.65);
  const vbW = Math.max(600, bounds.w + pad * 2);
  const vbH = Math.max(600, bounds.d + pad * 1.9);

  const clientToSvg = useCallback((clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const inv = pt.matrixTransform(ctm.inverse());
    return [inv.x, inv.y];
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (mode !== "drag") return;
      const idx = dragIdxRef.current;
      if (idx === null) return;
      const raw = clientToSvg(e.clientX, e.clientY);
      if (!raw) return;
      dragMovedRef.current = true;
      let nextPt: [number, number] = [snapVal(raw[0], gridMm), snapVal(raw[1], gridMm)];
      if (angleSnap !== "off") {
        const prevIdx = (idx - 1 + pts.length) % pts.length;
        nextPt = snapAnglePoint(pts[prevIdx], nextPt, angleSnap, 7);
      }
      setPts((prev) => prev.map((p, i) => (i === idx ? [r1(nextPt[0]), r1(nextPt[1])] : p)));
      setSpec((prev) => ({
        ...prev,
        style: "custom",
        basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
      }));
    },
    [angleSnap, clientToSvg, gridMm, mode, pts],
  );

  const handlePointerUp = useCallback(() => {
    const idx = dragIdxRef.current;
    dragIdxRef.current = null;
    if (idx !== null && dragMovedRef.current) {
      dragMovedRef.current = false;
      setPts((cur) => {
        const norm = normalizeOutline(cur).outline;
        setSegments(outlineToEasySegments(norm));
        setHistory((prev) => {
          const sliced = prev.slice(0, histIdx + 1);
          const updated = [...sliced, norm].slice(-50);
          setHistIdx(updated.length - 1);
          return updated;
        });
        return norm;
      });
      setEdgeDraft({});
    }
  }, [histIdx]);

  const handlePatchCalc = (patch: Partial<CornerCabinetSpec>) => {
    const baseStyle: CornerCabinetStyle =
      spec.style === "custom" || spec.style === "blindBase" || spec.style === "leMans"
        ? (spec.basePreset ?? "diagonal")
        : spec.style;
    const nextSpec: CornerCabinetSpec = {
      ...spec,
      ...patch,
      style: baseStyle,
      customOutline: undefined,
    };
    const nextPts = buildOutlineFromSpec(nextSpec);
    setSpec(nextSpec);
    pushHistory(nextPts);
    setEdgeDraft({});
  };

  const handleApplyPreset = (style: CornerCabinetStyle, chamferOverride?: number) => {
    if (style === "custom") {
      setSpec((prev) => ({
        ...prev,
        style: "custom",
        basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
        openFront: false,
      }));
      return;
    }
    const baseSpec = defaultCornerSpec(style, { width: cab.width, depth: cab.depth, cornerSpec: spec });
    const nextSpec: CornerCabinetSpec =
      chamferOverride !== undefined
        ? {
            ...baseSpec,
            backChamferMm: chamferOverride,
            backLeftStraightMm: chamferOverride > 0 ? Math.max(20, baseSpec.backLeftMm - chamferOverride) : baseSpec.backLeftMm,
            backRightStraightMm: chamferOverride > 0 ? Math.max(20, baseSpec.backRightMm - chamferOverride) : baseSpec.backRightMm,
            openFront: false,
          }
        : { ...baseSpec, openFront: false };
    const nextPts = buildOutlineFromSpec(nextSpec);
    setSpec(nextSpec);
    pushHistory(nextPts);
    setSelectedVertex(0);
    setEdgeDraft({});
  };

  /** One-click 90° merged-box open-front templates (750×750 mm, 295 mm return sides, no doors). */
  const handleApply90OpenTemplate = (style: "lazySusan" | "diagonal") => {
    const baseSpec = defaultCornerSpec(style, { width: 750, depth: 750, cornerSpec: spec });
    const nextSpec: CornerCabinetSpec = {
      ...baseSpec,
      style,
      backLeftMm: 750,
      backRightMm: 750,
      backLeftStraightMm: 750,
      backRightStraightMm: 750,
      returnDepthMm: 295,
      returnDepthLeftMm: 295,
      returnDepthRightMm: 295,
      backChamferMm: 0,
      manualSide3Mm: undefined,
      manualSide6Mm: undefined,
      customOutline: undefined,
      lazySusanSpindleHole: false,
      openFront: true,
    };
    const nextPts = buildOutlineFromSpec(nextSpec);
    setSpec(nextSpec);
    pushHistory(nextPts);
    setSelectedVertex(0);
    setEdgeDraft({});
  };

  const handleChamferSelected = (size?: number) => {
    const useSize = Math.max(CORNER_MIN_EDGE_MM, Math.round(size ?? chamferMm));
    if (pts.length >= CORNER_MAX_VERTICES) return;
    const next = chamferVertex(pts, selectedVertex, useSize);
    if (next === pts) return;
    const norm = normalizeOutline(next).outline;
    setSpec((prev) => ({
      ...prev,
      style: "custom",
      basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
    }));
    pushHistory(norm);
    setEdgeDraft({});
  };

  const handleFlip = () => {
    const nextHand = spec.hand === "left" ? "right" : "left";
    const nextPts = flipOutlineX(pts);
    setSpec((prev) => ({ ...prev, hand: nextHand }));
    pushHistory(nextPts);
    setEdgeDraft({});
  };

  const handleResetPreset = () => {
    const targetPreset = spec.style === "custom" ? (spec.basePreset ?? "diagonal") : spec.style;
    handleApplyPreset(targetPreset, 0);
  };

  const handleInsertVertex = (edgeIdx: number) => {
    if (pts.length >= CORNER_MAX_VERTICES) return;
    const next = insertVertexOnEdge(pts, edgeIdx);
    setSpec((prev) => ({
      ...prev,
      style: "custom",
      basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
    }));
    pushHistory(next);
    setSelectedVertex(edgeIdx + 1);
    setEdgeDraft({});
  };

  const handleDeleteVertex = useCallback(
    (vIdx: number) => {
      if (pts.length <= CORNER_MIN_VERTICES) return;
      const next = normalizeOutline(removeVertex(pts, vIdx)).outline;
      setSpec((prev) => ({
        ...prev,
        style: "custom",
        basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
      }));
      pushHistory(next);
      setSelectedVertex(Math.min(vIdx, next.length - 1));
      setEdgeDraft({});
    },
    [pts, pushHistory],
  );

  const commitEdgeLength = (edgeIdx: number, raw: string) => {
    const val = parseFloat(raw);
    setEdgeDraft((prev) => {
      const cp = { ...prev };
      delete cp[edgeIdx];
      return cp;
    });
    if (!Number.isFinite(val) || val < CORNER_MIN_EDGE_MM) return;
    const next = normalizeOutline(setEdgeLength(pts, edgeIdx, val)).outline;
    setSpec((prev) => ({
      ...prev,
      style: "custom",
      basePreset: prev.style === "custom" ? (prev.basePreset ?? "diagonal") : prev.style,
    }));
    pushHistory(next);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const inInput = tag === "input" || tag === "textarea" || tag === "select";
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !inInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y" && !inInput) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && !inInput && mode === "drag") {
        e.preventDefault();
        handleDeleteVertex(selectedVertex);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleDeleteVertex, handleRedo, handleUndo, mode, onClose, selectedVertex]);

  const resolvedPreview = useMemo(() => {
    const draftCab: Cabinet = {
      ...cab,
      width: Math.max(200, Math.round(bounds.w)),
      depth: Math.max(200, Math.round(bounds.d)),
      cornerSpec: {
        ...spec,
        customOutline: spec.style === "custom" ? pts : undefined,
      },
    };
    return resolveCornerGeometry(draftCab);
  }, [bounds.d, bounds.w, cab, pts, spec]);

  const doorArcPath1 = useMemo(
    () => (resolvedPreview.doorSegment ? buildDoorSwingSvgPath(resolvedPreview.doorSegment, spec.hand) : ""),
    [resolvedPreview.doorSegment, spec.hand],
  );
  const doorArcPath2 = useMemo(
    () =>
      resolvedPreview.doorSegment2
        ? buildDoorSwingSvgPath(resolvedPreview.doorSegment2, spec.hand === "left" ? "right" : "left")
        : "",
    [resolvedPreview.doorSegment2, spec.hand],
  );

  const lazyTray = useMemo(() => {
    if (resolvedPreview.hardwareOverlay !== "lazySusanPie") return null;
    return buildLazySusanTrayPath(bounds.w, bounds.d, spec.returnDepthMm, spec.hand);
  }, [bounds.d, bounds.w, resolvedPreview.hardwareOverlay, spec.hand, spec.returnDepthMm]);

  const leMansPath = useMemo(() => {
    if (resolvedPreview.hardwareOverlay !== "leMansKidney") return null;
    return buildLeMansKidneyPath(bounds.w, bounds.d, spec.hand);
  }, [bounds.d, bounds.w, resolvedPreview.hardwareOverlay, spec.hand]);

  const handleApplyFinal = () => {
    if (!validation.valid) return;
    const norm = normalizeOutline(pts);
    const nextSpec: CornerCabinetSpec = {
      ...spec,
      customOutline: spec.style === "custom" ? norm.outline : undefined,
      backRightMm: spec.style === "custom" ? Math.round(norm.w) : spec.backRightMm,
      backLeftMm: spec.style === "custom" ? Math.round(norm.d) : spec.backLeftMm,
    };
    onApply(nextSpec, Math.max(200, Math.round(norm.w)), Math.max(200, Math.round(norm.d)), {
      openFront: Boolean(nextSpec.openFront),
    });
  };

  const crossingSet = useMemo(() => new Set(validation.crossingEdgeIndices), [validation.crossingEdgeIndices]);
  const shortSet = useMemo(() => new Set(validation.shortEdgeIndices), [validation.shortEdgeIndices]);
  const gridStep = Math.max(50, Math.round(Math.max(bounds.w, bounds.d) / 14 / 50) * 50);
  const lastEdgeIdx = pts.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[90vh] max-h-[820px] w-full max-w-[1180px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl dark:border-white/[0.12] dark:bg-[#0b121e]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              Corner Shape &amp; Chamfer · {cab.name}
            </h2>
            <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {pts.length} sides · {Math.round(bounds.w)} × {Math.round(bounds.d)} mm ({mmToInchLabel(bounds.w)} × {mmToInchLabel(bounds.d)}) · Last side auto-calculated ({Math.round(lengths[lastEdgeIdx] ?? 0)} mm)
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mode Switcher */}
            <div className="flex rounded border border-slate-200 bg-slate-100 p-0.5 dark:border-white/[0.1] dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setMode("calc")}
                className={`rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mode === "calc"
                    ? "bg-white text-sky-700 shadow-sm dark:bg-[#0b121e] dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                4/5-Side Calc
              </button>
              <button
                type="button"
                onClick={() => {
                  setSegments(outlineToEasySegments(pts));
                  setMode("easy");
                }}
                className={`rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mode === "easy"
                    ? "bg-white text-sky-700 shadow-sm dark:bg-[#0b121e] dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                Custom Legs
              </button>
              <button
                type="button"
                onClick={() => setMode("drag")}
                className={`rounded px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mode === "drag"
                    ? "bg-white text-sky-700 shadow-sm dark:bg-[#0b121e] dark:text-sky-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                Free-Drag
              </button>
            </div>
            <button
              type="button"
              onClick={handleUndo}
              disabled={histIdx <= 0}
              title="Undo (Ctrl+Z)"
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
            >
              <Undo2 size={12} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={histIdx >= history.length - 1}
              title="Redo (Ctrl+Y)"
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
            >
              <Redo2 size={12} />
            </button>
            <button
              type="button"
              onClick={handleFlip}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
            >
              <FlipHorizontal2 size={12} /> Flip
            </button>
            <button
              type="button"
              onClick={handleResetPreset}
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
            >
              <RotateCcw size={12} /> Reset
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close corner shape editor"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-white/[0.08]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Interactive SVG Drafting Canvas */}
          <div className="relative flex min-h-[280px] flex-1 flex-col bg-slate-50/90 dark:bg-[#070d17]">
            {/* One-click Chamfer & Snap bar */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 bg-white/85 px-3 py-1.5 text-[11px] dark:border-white/[0.06] dark:bg-[#0c1422]/90">
              {/* Chamfer ANY selected corner */}
              <div className="flex items-center gap-1.5">
                <Scissors size={12} className="text-amber-600 dark:text-amber-400" />
                <span className="font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  Chamfer C{selectedVertex + 1}:
                </span>
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={chamferMm}
                  onChange={(e) => setChamferMm(Math.max(20, Math.round(Number(e.target.value) || 20)))}
                  className="w-[56px] rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums dark:border-white/[0.12] dark:bg-[#09111e]"
                />
                {[50, 80, 100, 150].map((v) => (
                  <button
                    key={v}
                    type="button"
                    disabled={pts.length >= CORNER_MAX_VERTICES}
                    onClick={() => {
                      setChamferMm(v);
                      handleChamferSelected(v);
                    }}
                    className="rounded border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    {v}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={pts.length >= CORNER_MAX_VERTICES}
                  onClick={() => handleChamferSelected()}
                  className="rounded bg-amber-600 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-amber-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>

              {mode === "drag" && (
                <>
                  <div className="h-3.5 w-px bg-slate-200 dark:bg-white/[0.1]" />
                  <div className="flex items-center gap-1">
                    <Grid3x3 size={12} className="text-slate-400" />
                    {[0, 5, 10].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGridMm(g)}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap shrink-0 ${
                          gridMm === g
                            ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-400/20 dark:text-sky-200"
                            : "border-slate-200 text-slate-600 dark:border-white/[0.1] dark:text-slate-300"
                        }`}
                      >
                        {g === 0 ? "Free" : `${g}mm`}
                      </button>
                    ))}
                    {(["off", "45", "90"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setAngleSnap(a)}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap shrink-0 ${
                          angleSnap === a
                            ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-400/20 dark:text-sky-200"
                            : "border-slate-200 text-slate-600 dark:border-white/[0.1] dark:text-slate-300"
                        }`}
                      >
                        {a === "off" ? "Any°" : `${a}°`}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="ml-auto flex items-center gap-2.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-sky-600" />
                  Grid
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input type="checkbox" checked={showDoorArc} onChange={(e) => setShowDoorArc(e.target.checked)} className="accent-sky-600" />
                  Door
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input type="checkbox" checked={showHardware} onChange={(e) => setShowHardware(e.target.checked)} className="accent-sky-600" />
                  Tray
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-sky-600" />
                  Dims
                </label>
              </div>
            </div>

            <svg
              ref={svgRef}
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              className="min-h-0 flex-1 select-none touch-none"
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            >
              {/* Grid */}
              {showGrid && (
                <g opacity={0.45}>
                  {Array.from({ length: Math.ceil(vbW / gridStep) + 2 }, (_, k) => {
                    const gx = Math.floor(vbX / gridStep) * gridStep + k * gridStep;
                    return (
                      <line
                        key={`gx-${k}`}
                        x1={gx}
                        y1={vbY}
                        x2={gx}
                        y2={vbY + vbH}
                        stroke="currentColor"
                        className="text-slate-300 dark:text-slate-800"
                        strokeWidth={gx === 0 ? 3 : 1}
                      />
                    );
                  })}
                  {Array.from({ length: Math.ceil(vbH / gridStep) + 2 }, (_, k) => {
                    const gy = Math.floor(vbY / gridStep) * gridStep + k * gridStep;
                    return (
                      <line
                        key={`gy-${k}`}
                        x1={vbX}
                        y1={gy}
                        x2={vbX + vbW}
                        y2={gy}
                        stroke="currentColor"
                        className="text-slate-300 dark:text-slate-800"
                        strokeWidth={gy === 0 ? 3 : 1}
                      />
                    );
                  })}
                </g>
              )}

              {/* Bounding box outline */}
              <rect
                x={bounds.minX}
                y={bounds.minY}
                width={bounds.w}
                height={bounds.d}
                fill="none"
                stroke="currentColor"
                className="text-slate-400/50 dark:text-slate-600/60"
                strokeDasharray="10 8"
                strokeWidth={2}
              />

              {/* Main polygon fill */}
              <polygon
                points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                fill={validation.valid ? "rgba(14, 165, 233, 0.14)" : "rgba(239, 68, 68, 0.14)"}
                stroke="none"
              />

              {/* Hardware clearance overlays (hidden on open-front merged-box templates) */}
              {!spec.openFront && showHardware && lazyTray && (
                <g opacity={0.75} className="pointer-events-none">
                  <path d={lazyTray.d} fill="rgba(245, 158, 11, 0.14)" stroke="#d97706" strokeWidth={3} strokeDasharray="12 8" />
                  <circle cx={lazyTray.cx} cy={lazyTray.cy} r={10} fill="#d97706" />
                </g>
              )}
              {!spec.openFront && showHardware && leMansPath && (
                <path d={leMansPath} fill="rgba(245, 158, 11, 0.14)" stroke="#d97706" strokeWidth={3} strokeDasharray="12 8" className="pointer-events-none" />
              )}
              {!spec.openFront && showHardware && resolvedPreview.hardwareOverlay === "magicBasket" && (
                <rect
                  x={spec.hand === "left" ? Math.round(bounds.w * 0.08) : Math.round(bounds.w * 0.56)}
                  y={Math.round(bounds.d * 0.08)}
                  width={Math.round(bounds.w * 0.34)}
                  height={Math.round(Math.min(spec.returnDepthMm, bounds.d) * 0.58)}
                  rx={8}
                  fill="rgba(245, 158, 11, 0.12)"
                  stroke="#d97706"
                  strokeWidth={3}
                  strokeDasharray="12 8"
                  className="pointer-events-none"
                />
              )}

              {/* Door swing arcs (hidden on open-front templates) */}
              {!spec.openFront && showDoorArc && doorArcPath1 && (
                <path d={doorArcPath1} fill="rgba(2, 132, 199, 0.07)" stroke="#0284c7" strokeWidth={3} strokeDasharray="14 10" className="pointer-events-none" />
              )}
              {!spec.openFront && showDoorArc && doorArcPath2 && (
                <path d={doorArcPath2} fill="rgba(2, 132, 199, 0.07)" stroke="#0284c7" strokeWidth={3} strokeDasharray="14 10" className="pointer-events-none" />
              )}

              {/* Individual edges with canonical e1–e6 labels */}
              {(() => {
                const edgeLabels = getCornerEdgeLabels(spec, pts.length);
                return pts.map((p1, i) => {
                  const p2 = pts[(i + 1) % pts.length];
                  const isBad = crossingSet.has(i) || shortSet.has(i);
                  const isSel = selectedEdge === i;
                  const meta = edgeLabels[i] ?? { code: `e${i + 1}`, role: "custom" as const, isAuto: i === lastEdgeIdx, isManual: false };
                  const isAutoEdge = spec.style === "diagonal" ? meta.isAuto : i === lastEdgeIdx;
                  const isManualEdge = spec.style === "diagonal" ? meta.isManual : false;
                  const mx = (p1[0] + p2[0]) / 2;
                  const my = (p1[1] + p2[1]) / 2;
                  const dx = p2[0] - p1[0];
                  const dy = p2[1] - p1[1];
                  const len = Math.hypot(dx, dy) || 1;
                  const nx = dy / len;
                  const ny = -dx / len;
                  const labelOff = Math.max(44, Math.round(Math.max(bounds.w, bounds.d) * 0.058));
                  const lx = mx + nx * labelOff;
                  const ly = my + ny * labelOff;
                  const canInsert = mode === "drag" && pts.length < CORNER_MAX_VERTICES && len >= 90;
                  const suffix = isAutoEdge ? " AUTO" : isManualEdge ? " MAN" : "";

                  return (
                    <g key={`e-${i}`}>
                      <line
                        x1={p1[0]}
                        y1={p1[1]}
                        x2={p2[0]}
                        y2={p2[1]}
                        stroke={isBad ? "#dc2626" : isSel ? "#f59e0b" : isManualEdge ? "#d97706" : isAutoEdge ? "#059669" : "#0284c7"}
                        strokeWidth={isBad ? 8 : isSel ? 8 : 6}
                        strokeDasharray={isAutoEdge && !isBad ? "18 10" : undefined}
                        strokeLinecap="round"
                        className="cursor-pointer"
                        onClick={() => setSelectedEdge(i)}
                      />
                      {canInsert && (
                        <g
                          className="cursor-pointer opacity-80 hover:opacity-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInsertVertex(i);
                          }}
                        >
                          <circle cx={mx} cy={my} r={18} fill="#ffffff" stroke="#0284c7" strokeWidth={2.5} />
                          <text x={mx} y={my + 9} textAnchor="middle" fontSize={28} fontWeight={700} fill="#0284c7">+</text>
                        </g>
                      )}
                      {showLabels && (
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={Math.max(24, Math.round(Math.max(bounds.w, bounds.d) * 0.03))}
                          fontWeight={700}
                          fill={isBad ? "#dc2626" : isManualEdge ? "#b45309" : isAutoEdge ? "#047857" : "#0f172a"}
                          className="cursor-pointer select-none font-mono dark:fill-slate-100"
                          onClick={() => setSelectedEdge(i)}
                        >
                          {`${meta.code}: ${Math.round(lengths[i])}${suffix}`}
                        </text>
                      )}
                    </g>
                  );
                });
              })()}

              {/* Corner vertices (click to select for Chamfer in Easy Build; drag in Free-Drag) */}
              {pts.map(([x, y], i) => {
                const isSel = selectedVertex === i;
                return (
                  <g
                    key={`v-${i}`}
                    className={mode === "drag" ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedVertex(i);
                      if (mode === "drag") {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        dragIdxRef.current = i;
                        dragMovedRef.current = false;
                      }
                    }}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isSel ? 30 : 23}
                      fill={isSel ? "#d97706" : "#0284c7"}
                      stroke="#ffffff"
                      strokeWidth={5}
                    />
                    <text x={x} y={y + 8} textAnchor="middle" fontSize={19} fontWeight={700} fill="#ffffff" className="pointer-events-none font-mono">
                      C{i + 1}
                    </text>
                  </g>
                );
              })}

              <text
                x={bounds.minX}
                y={bounds.minY - Math.round(pad * 0.14)}
                fontSize={Math.max(22, Math.round(Math.max(bounds.w, bounds.d) * 0.026))}
                className="fill-slate-500 font-mono dark:fill-slate-400"
              >
                Green dashed side = AUTO calculated to close shape · Click any C# to chamfer it
              </text>
            </svg>

            {/* Footer hint / validation bar */}
            {!validation.valid ? (
              <div className="flex items-start gap-2 border-t border-red-300 bg-red-50 px-3 py-2 text-[11.5px] text-red-800 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-200">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
                <div className="space-y-0.5">
                  {validation.issues.map((iss, idx) => (
                    <div key={idx}>{iss.message}</div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white/80 px-3 py-1.5 text-[11px] text-slate-500 dark:border-white/[0.06] dark:bg-[#0c1422] dark:text-slate-400">
                <span>
                  {mode === "easy"
                    ? "Enter the sides you know on the right — the green dashed last side calculates itself automatically."
                    : "Drag C# corners to reshape · Click + to add a side · Click Chamfer to bevel any corner."}
                </span>
                <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                  {(validation.areaMm2 / 1_000_000).toFixed(2)} m²
                </span>
              </div>
            )}
          </div>

          {/* Right Panel: Easy Build OR Free-Drag */}
          <div className="flex w-full flex-col border-t border-slate-200 bg-white md:w-[340px] md:border-l md:border-t-0 dark:border-white/[0.08] dark:bg-[#0d1422]">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {/* Quick Shape Starters */}
              <div>
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Start from a template
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("diagonal", 0)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "diagonal" && spec.backChamferMm === 0
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    5-Sided
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("diagonal", 100)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "diagonal" && spec.backChamferMm > 0
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    6-Side Chamf.
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("lazySusan", 0)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "lazySusan" && spec.backChamferMm === 0
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    Lazy Susan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("lazySusan", 100)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "lazySusan" && spec.backChamferMm > 0
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    LS + Chamfer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("magic", 0)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "magic"
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    Magic L
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset("blindBase", 0)}
                    className={`rounded border px-1.5 py-1.5 text-center text-[10.5px] font-medium ${
                      spec.style === "blindBase" || spec.style === "leMans"
                        ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                    }`}
                  >
                    Blind Box
                  </button>
                </div>

                {/* 90° Merged-Box Open-Front Templates (750×750 mm, 295 mm depth, no doors) */}
                <div className="mt-2">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    <span>90° Merged-Box (Open)</span>
                    <span className="font-mono tabular-nums">750×295</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(() => {
                      const is90L =
                        spec.style === "lazySusan" &&
                        Boolean(spec.openFront) &&
                        spec.backChamferMm === 0 &&
                        spec.backLeftMm === 750 &&
                        spec.backRightMm === 750 &&
                        spec.returnDepthMm === 295;
                      const is90Diag =
                        spec.style === "diagonal" &&
                        Boolean(spec.openFront) &&
                        spec.backChamferMm === 0 &&
                        spec.backLeftMm === 750 &&
                        spec.backRightMm === 750 &&
                        spec.returnDepthMm === 295;
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApply90OpenTemplate("lazySusan")}
                            className={`flex items-center gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
                              is90L
                                ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                                : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                            }`}
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
                              <polygon
                                points="3,3 21,3 21,10 10,10 10,21 3,21"
                                fill="currentColor"
                                fillOpacity="0.16"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinejoin="round"
                              />
                              <polyline points="3,21 3,3 21,3" fill="none" stroke="#d97706" strokeWidth="2.4" />
                            </svg>
                            <span className="min-w-0 leading-tight">
                              <span className="block text-[10.5px] font-semibold">90° L-Box</span>
                              <span className="block font-mono text-[9.5px] opacity-75 tabular-nums">6 sides · Open</span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApply90OpenTemplate("diagonal")}
                            className={`flex items-center gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
                              is90Diag
                                ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                                : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                            }`}
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
                              <polygon
                                points="3,3 21,3 21,10 10,21 3,21"
                                fill="currentColor"
                                fillOpacity="0.16"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinejoin="round"
                              />
                              <polyline points="3,21 3,3 21,3" fill="none" stroke="#d97706" strokeWidth="2.4" />
                            </svg>
                            <span className="min-w-0 leading-tight">
                              <span className="block text-[10.5px] font-semibold">90° Diag</span>
                              <span className="block font-mono text-[9.5px] opacity-75 tabular-nums">5 sides · Open</span>
                            </span>
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {mode === "calc" ? (
                <div className="border-t border-slate-200/80 pt-2.5 dark:border-white/[0.08]">
                  <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    2. Enter e1–e6 &amp; Total
                  </div>
                  <p className="mb-2 text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">
                    Enter <strong>e1, e2, e4, e5</strong> and <strong>Total</strong> freely. Switch <strong>e3</strong> or <strong>e6</strong> to <strong>Manual</strong> to enter them directly — Total adjusts automatically.
                  </p>
                  <CornerSideCalcFields spec={spec} onPatch={handlePatchCalc} />
                </div>
              ) : mode === "easy" ? (
                /* EASY BUILD MODE: Enter the sides you know — last side auto-calculates */
                <div className="border-t border-slate-200/80 pt-2.5 dark:border-white/[0.08]">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      2. Enter sides you know
                    </span>
                    <button
                      type="button"
                      disabled={segments.length >= CORNER_MAX_VERTICES - 1}
                      onClick={() => {
                        const lastAng = segments[segments.length - 1]?.angleDeg ?? 0;
                        const nextSegs = [...segments, { lengthMm: 300, angleDeg: (lastAng + 90) % 360 }];
                        commitSegmentsToHistory(nextSegs);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-sky-300 bg-sky-50 px-2 py-0.5 text-[10.5px] font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200"
                    >
                      <Plus size={11} /> Add side
                    </button>
                  </div>
                  <p className="mb-2 text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">
                    Pick a direction arrow and type the length. You do <strong>not</strong> need the last side — it closes automatically.
                  </p>
                  <div className="space-y-1.5">
                    {segments.map((seg, i) => (
                      <div key={i} className="rounded border border-slate-200 bg-slate-50/70 p-1.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                        <div className="flex items-center gap-1.5">
                          <span className="w-6 font-mono text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                            E{i + 1}
                          </span>
                          <span className="w-5 text-center text-[13px] font-bold text-sky-700 dark:text-sky-300">
                            {directionArrowLabel(seg.angleDeg)}
                          </span>
                          <input
                            type="number"
                            min={CORNER_MIN_EDGE_MM}
                            value={Math.round(seg.lengthMm)}
                            onChange={(e) => {
                              const val = Math.max(CORNER_MIN_EDGE_MM, Math.round(Number(e.target.value) || CORNER_MIN_EDGE_MM));
                              const nextSegs = segments.map((s, idx) => (idx === i ? { ...s, lengthMm: val } : s));
                              applyEasySegments(nextSegs);
                            }}
                            onBlur={() => commitSegmentsToHistory(segments)}
                            className="w-[78px] rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] tabular-nums dark:border-white/[0.12] dark:bg-[#09111e]"
                          />
                          <span className="text-[10px] text-slate-400">mm</span>
                          <input
                            type="number"
                            step={5}
                            value={seg.angleDeg}
                            title="Direction angle in degrees"
                            onChange={(e) => {
                              const ang = Number(e.target.value);
                              if (!Number.isFinite(ang)) return;
                              const nextSegs = segments.map((s, idx) => (idx === i ? { ...s, angleDeg: ang } : s));
                              applyEasySegments(nextSegs);
                            }}
                            onBlur={() => commitSegmentsToHistory(segments)}
                            className="ml-auto w-[48px] rounded border border-slate-200 bg-white px-1 py-0.5 font-mono text-[10px] tabular-nums text-slate-600 dark:border-white/[0.1] dark:bg-[#09111e] dark:text-slate-300"
                          />
                          <span className="text-[10px] text-slate-400">°</span>
                          <button
                            type="button"
                            disabled={segments.length <= 2}
                            onClick={() => {
                              const nextSegs = segments.filter((_, idx) => idx !== i);
                              commitSegmentsToHistory(nextSegs);
                            }}
                            className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                        <div className="mt-1 flex items-center gap-0.5 pl-6">
                          {QUICK_DIRECTIONS.map((d) => {
                            const active = Math.abs((((seg.angleDeg - d.angle) % 360) + 540) % 360 - 180) < 3;
                            return (
                              <button
                                key={d.angle}
                                type="button"
                                title={d.title}
                                onClick={() => {
                                  const nextSegs = segments.map((s, idx) => (idx === i ? { ...s, angleDeg: d.angle } : s));
                                  commitSegmentsToHistory(nextSegs);
                                }}
                                className={`h-5 w-6 rounded border text-[11px] leading-none ${
                                  active
                                    ? "border-sky-500 bg-sky-100 font-bold text-sky-900 dark:border-sky-400 dark:bg-sky-500/30 dark:text-sky-100"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 dark:border-white/[0.08] dark:bg-[#0b121e] dark:text-slate-300"
                                }`}
                              >
                                {d.arrow}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {/* AUTO-CALCULATED CLOSING SIDE */}
                    <div className="flex items-center justify-between rounded border border-emerald-400/70 bg-emerald-50/80 px-2.5 py-2 dark:border-emerald-500/40 dark:bg-emerald-950/40">
                      <div>
                        <div className="text-[10.5px] font-semibold text-emerald-900 dark:text-emerald-200">
                          Last side (AUTO-calculated)
                        </div>
                        <div className="text-[10px] text-emerald-700/90 dark:text-emerald-300/80">
                          Closes shape back to start corner
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11.5px] font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
                        {Math.round(autoInfo.autoLastLengthMm)} mm
                        <div className="text-[9.5px] font-medium opacity-80">
                          {directionArrowLabel(autoInfo.autoLastAngleDeg)} {autoInfo.autoLastAngleDeg}°
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* FREE-DRAG MODE: Direct edge lengths & vertex delete */
                <div className="border-t border-slate-200/80 pt-2.5 dark:border-white/[0.08]">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Sides ({pts.length} / {CORNER_MAX_VERTICES})
                    </span>
                    <button
                      type="button"
                      disabled={pts.length >= CORNER_MAX_VERTICES}
                      onClick={() => handleInsertVertex(selectedEdge ?? 0)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
                    >
                      <Plus size={11} /> Add point
                    </button>
                  </div>
                  <div className="space-y-1">
                    {lengths.map((len, i) => {
                      const isBad = crossingSet.has(i) || shortSet.has(i);
                      const isAutoLast = i === lastEdgeIdx;
                      const draftVal = edgeDraft[i];
                      return (
                        <div
                          key={i}
                          className={`flex items-center gap-1.5 rounded border px-1.5 py-1 text-[11px] ${
                            isBad
                              ? "border-red-400 bg-red-50/70 dark:border-red-500/50 dark:bg-red-950/30"
                              : isAutoLast
                                ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-500/40 dark:bg-emerald-950/20"
                                : selectedEdge === i
                                  ? "border-amber-400 bg-amber-50/50 dark:border-amber-400/50 dark:bg-amber-950/20"
                                  : "border-slate-200/80 bg-slate-50/50 dark:border-white/[0.06] dark:bg-white/[0.02]"
                          }`}
                        >
                          <span className="w-7 font-mono font-semibold text-slate-500 dark:text-slate-400">
                            {isAutoLast ? "END" : `E${i + 1}`}
                          </span>
                          <input
                            type="number"
                            min={CORNER_MIN_EDGE_MM}
                            step={1}
                            value={draftVal ?? String(Math.round(len))}
                            onFocus={() => setSelectedEdge(i)}
                            onChange={(e) => setEdgeDraft((prev) => ({ ...prev, [i]: e.target.value }))}
                            onBlur={(e) => commitEdgeLength(i, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                            }}
                            className="w-[74px] rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-900 dark:border-white/[0.12] dark:bg-[#09111e] dark:text-slate-100"
                          />
                          <span className="text-[10px] text-slate-400">mm</span>
                          <span className="ml-auto font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                            {angles[i]}°
                          </span>
                          <button
                            type="button"
                            disabled={pts.length <= CORNER_MIN_VERTICES}
                            onClick={() => handleDeleteVertex(i)}
                            title={`Delete corner C${i + 1}`}
                            className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Update scope */}
              <div className="border-t border-slate-200/80 pt-2.5 dark:border-white/[0.08]">
                <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  3. Apply shape to
                </div>
                <div className="grid grid-cols-1 gap-1 text-[11px]">
                  {(
                    [
                      { id: "full", label: "Top/Bottom + Shelves + Wall Backs" },
                      { id: "top-bottom-only", label: "Top & Bottom panels only" },
                    ] as { id: CornerSyncScope; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSpec((prev) => ({ ...prev, syncScope: opt.id }))}
                      className={`rounded border px-2 py-1 text-left transition-colors ${
                        (spec.syncScope ?? "full") === opt.id
                          ? "border-sky-500 bg-sky-50 font-medium text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-3 py-2.5 dark:border-white/[0.08]">
              <span className="font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                {CORNER_STYLE_META[spec.style].label} · {pts.length} sides{spec.openFront ? " · Open" : ""}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded border border-slate-200 px-3 py-1.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!validation.valid}
                  onClick={handleApplyFinal}
                  className="rounded bg-sky-600 px-3.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  Apply Shape
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
