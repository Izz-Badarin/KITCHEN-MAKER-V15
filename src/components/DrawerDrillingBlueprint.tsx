import { useMemo, useState } from "react";
import { AlertTriangle, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { Cabinet, ColumnSpec, RowSpec, Settings, User } from "../types";
import {
  AVAILABLE_DRAWER_DEPTHS,
  DEFAULT_SLIDE_HOLE_PATTERNS,
  DRAWER_HEIGHT_INCREMENT,
  FIRST_DRAWER_HOLE_HEIGHT,
  KITCHEN_FIRST_HOLE_Y,
  KITCHEN_LAST_DRAWER_OFFSET,
  updateSlideHolePattern,
} from "../lib/defaults";
import {
  autoDrawerHoleY,
  backThkOf,
  drawerBank,
  drawerSettingsFor,
  effectiveDrawerHoleY,
  frontThk,
  kickH,
  resolveSlidePatternX,
} from "../lib/model";
import {
  DEFAULT_KITCHEN_SLIDE_PATTERN,
  IZZAT_KITCHEN_SLIDE_PATTERN,
  IZZAT_METHOD_ID,
  QARNAWI_METHOD_ID,
  resolveCabinetMethod,
  sameSlidePattern,
  solveCarcassJoints,
} from "../lib/polyboard";
import { isIzzatUser, isQarnawiUser } from "../lib/users";
import { Num } from "./ui";

type BlueprintMode = "kitchen" | "standard" | "compare";

interface TestDrawerRow {
  id: string;
  frontHeight: number;
  isLastDrawer: boolean;
}

const STACK_PRESETS: { label: string; heights: number[] }[] = [
  { label: "3 × 240", heights: [240, 240, 240] },
  { label: "180 / 180 / 360", heights: [360, 180, 180] },
  { label: "2 × 360", heights: [360, 360] },
  { label: "4 × 180", heights: [180, 180, 180, 180] },
];

function parsePatternInput(raw: string): number[] {
  const matches = raw.match(/-?\d+(\.\d+)?/g) ?? [];
  return matches.map((s) => Number(s)).filter((n) => Number.isFinite(n));
}

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

function patternValidationMessage(vals: number[], maxDepthMm: number): string | null {
  if (!vals.length) return "Enter at least one X coordinate in mm.";
  if (vals.some((v) => v <= 0)) return "All X coordinates must be greater than 0 mm.";
  const over = vals.filter((v) => v > maxDepthMm);
  if (over.length) {
    return `Exceeds preview depth (${maxDepthMm} mm): ${over.map(formatNum).join(", ")} mm.`;
  }
  const sorted = [...vals].sort((a, b) => a - b);
  if (sorted.some((v, i) => Math.abs(v - vals[i]!) > 1e-6)) {
    return "Coordinates are out of order from front to back.";
  }
  for (let i = 1; i < sorted.length; i++) {
    if (Math.abs(sorted[i]! - sorted[i - 1]!) < 1e-6) {
      return `Duplicate coordinate detected: ${formatNum(sorted[i]!)} mm.`;
    }
  }
  return null;
}

/** Compact proportional hole-strip SVG reusable in pattern tables and Drawer Slides. */
export function MiniHoleStrip({
  pattern,
  maxMm = 500,
  tone = "sky",
  label,
}: {
  pattern: number[];
  maxMm?: number;
  tone?: "sky" | "amber" | "slate";
  label?: string;
}) {
  const w = 140;
  const h = 16;
  const padX = 6;
  const span = w - padX * 2;
  const safeMax = Math.max(100, maxMm);
  const dotColor =
    tone === "amber"
      ? "fill-amber-600 dark:fill-amber-400"
      : tone === "slate"
        ? "fill-slate-600 dark:fill-slate-300"
        : "fill-sky-600 dark:fill-sky-400";
  const frontColor =
    tone === "amber"
      ? "stroke-amber-600/80 dark:stroke-amber-400/80"
      : "stroke-sky-600/80 dark:stroke-sky-400/80";

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-4 w-[140px] shrink-0"
      role="img"
      aria-label={label ?? `Hole strip: ${pattern.join(", ")} mm from front`}
    >
      <rect
        x={padX}
        y={3}
        width={span}
        height={h - 6}
        rx={2}
        className="fill-slate-100 stroke-slate-300 dark:fill-white/[0.04] dark:stroke-white/[0.14]"
        strokeWidth={1}
      />
      {/* Front edge datum on the right (X = 0) */}
      <line x1={w - padX} y1={1} x2={w - padX} y2={h - 1} className={frontColor} strokeWidth={1.6} />
      {pattern.map((x, idx) => {
        const clamped = Math.max(0, Math.min(safeMax, x));
        const cx = w - padX - (clamped / safeMax) * span;
        const out = x <= 0 || x > safeMax;
        return (
          <circle
            key={`${idx}-${x}`}
            cx={cx}
            cy={h / 2}
            r={2.3}
            className={out ? "fill-red-600 dark:fill-red-400" : dotColor}
          />
        );
      })}
    </svg>
  );
}

/**
 * Shared interactive 2D side-panel drilling diagram, always-visible Kitchen & Standard
 * X-pattern table, live Y-height calculator, and side-by-side comparison matrix.
 * Embedded inside Settings → Build & Drilling, Parameters, and Drawer Slides.
 */
export function DrawerDrillingBlueprint({
  settings,
  setSettings,
  activeUser,
  compact = false,
  showComparison = true,
  onJumpToDrawerSlides,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  activeUser?: Pick<User, "id" | "name" | "defaultMethodId"> | null;
  compact?: boolean;
  showComparison?: boolean;
  onJumpToDrawerSlides?: () => void;
}) {
  const [mode, setMode] = useState<BlueprintMode>("kitchen");
  const [previewDepth, setPreviewDepth] = useState<number>(560);
  const [previewHeight, setPreviewHeight] = useState<number>(720);
  const [showRailHoles, setShowRailHoles] = useState<boolean>(true);
  const [stdTableDepth, setStdTableDepth] = useState<number>(50);
  const [hoveredDrawerIdx, setHoveredDrawerIdx] = useState<number | null>(null);
  const [hoveredPatternKey, setHoveredPatternKey] = useState<string | null>(null);
  const [hoveredHoleInfo, setHoveredHoleInfo] = useState<string | null>(null);
  const [draftPatterns, setDraftPatterns] = useState<Record<string, string>>({});

  const [testDrawers, setTestDrawers] = useState<TestDrawerRow[]>([
    { id: "d1", frontHeight: 240, isLastDrawer: false },
    { id: "d2", frontHeight: 240, isLastDrawer: false },
    { id: "d3", frontHeight: 240, isLastDrawer: true },
  ]);

  const isIzzatActive =
    isIzzatUser(activeUser) || settings.activeMethodId === IZZAT_METHOD_ID;
  const isQarnawiActive =
    !isIzzatActive &&
    (isQarnawiUser(activeUser) || settings.activeMethodId === QARNAWI_METHOD_ID);

  const activeMethod = useMemo(() => {
    const list = settings.manufacturingMethods ?? [];
    return list.find((m) => m.id === settings.activeMethodId) ?? list[0] ?? null;
  }, [settings.manufacturingMethods, settings.activeMethodId]);

  const userKitchenBaseline = useMemo(
    () => (isIzzatActive ? [...IZZAT_KITCHEN_SLIDE_PATTERN] : [...DEFAULT_KITCHEN_SLIDE_PATTERN]),
    [isIzzatActive],
  );

  // Real resolved X patterns matching actual CNC/DXF drilling engine
  const kitchenX = useMemo(
    () => resolveSlidePatternX({ slideDepthCm: 50 }, true, settings),
    [settings],
  );
  const standardX = useMemo(
    () => resolveSlidePatternX({ slideDepthCm: stdTableDepth }, false, settings),
    [settings, stdTableDepth],
  );

  const effectiveDepth = Math.max(250, Math.min(900, Math.round(previewDepth) || 560));
  const effectiveHeight = Math.max(200, Math.min(2400, Math.round(previewHeight) || 720));

  // Real Y-height calculator matching model.ts autoDrawerHoleY()
  const drawerCalcRows = useMemo(() => {
    const items = testDrawers.map((d) => ({
      frontHeight: Math.max(60, Number(d.frontHeight) || 120),
      slideDepthCm: stdTableDepth,
      isLastDrawer: d.isLastDrawer,
    }));
    const kStart = settings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y;
    const kLast = settings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET;
    const sStart = settings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT;
    const sStep = settings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT;
    let cum = 0;
    return testDrawers.map((row, idx) => {
      const kY = autoDrawerHoleY(items, true, idx, settings);
      const sY = autoDrawerHoleY(items, false, idx, settings);
      const kFormula = row.isLastDrawer
        ? `${cum} + ${kLast} = ${formatNum(kY)}`
        : idx === 0
          ? `${kStart}`
          : `${kStart} + ${cum} = ${formatNum(kY)}`;
      const sFormula =
        idx === 0 ? `${sStart}` : `${sStep} + ${cum} = ${formatNum(sY)}`;
      const result = {
        ...row,
        idx,
        cumBelow: cum,
        kitchenY: kY,
        standardY: sY,
        kFormula,
        sFormula,
        kOutOfBounds: kY > effectiveHeight - 12 || kY < 8,
        sOutOfBounds: sY > effectiveHeight - 12 || sY < 8,
      };
      cum += Math.max(60, Number(row.frontHeight) || 120);
      return result;
    });
  }, [testDrawers, settings, stdTableDepth, effectiveHeight]);

  const totalStackH = useMemo(
    () => testDrawers.reduce((sum, r) => sum + Math.max(60, Number(r.frontHeight) || 120), 0),
    [testDrawers],
  );

  const railDia = settings.railHoleDiameter ?? 4;
  const railDepth = settings.railHoleDepth ?? 1;
  const railOff1 = Math.max(8, settings.railHoleTopOffset1 ?? 70);
  const railOff2 = Math.max(8, settings.railHoleTopOffset2 ?? 102);

  const activeProfile = useMemo(() => {
    const profiles = settings.drawerProfiles ?? [];
    return profiles.find((p) => p.id === settings.defaultDrawerProfileId) ?? profiles[0] ?? null;
  }, [settings.drawerProfiles, settings.defaultDrawerProfileId]);

  const constructionSummary =
    isIzzatActive || isQarnawiActive
      ? "W−33 & H−33 (both allowed)"
      : activeMethod
        ? `${activeMethod.structure.topPriority}/${activeMethod.structure.bottomPriority}`
        : "Standard";

  // SVG layout math — panel fits cleanly inside a fixed 540×310 viewBox with crisp datum margins
  const svgW = 540;
  const svgH = compact ? 255 : 300;
  const padL = 56;
  const padR = 56;
  const padT = 36;
  const padB = 46;
  const availW = svgW - padL - padR;
  const availH = svgH - padT - padB;
  const scale = Math.min(availW / effectiveDepth, availH / effectiveHeight);
  const panelW = effectiveDepth * scale;
  const panelH = effectiveHeight * scale;
  const px0 = padL + (availW - panelW) / 2;
  const py0 = padT + (availH - panelH) / 2;
  const frontX = px0 + panelW; // FRONT edge is right side (X = 0)
  const bottomY = py0 + panelH; // BOTTOM edge is bottom (Y = 0)
  const xToSvg = (mmFromFront: number) => frontX - mmFromFront * scale;
  const yToSvg = (mmFromBottom: number) => bottomY - mmFromBottom * scale;

  const commitPattern = (key: string, raw: string) => {
    const vals = parsePatternInput(raw).filter((v) => v > 0);
    setSettings(updateSlideHolePattern(settings, key, vals));
  };

  const resetPatternRow = (key: string) => {
    const target =
      key === "kitchen"
        ? userKitchenBaseline
        : [...(DEFAULT_SLIDE_HOLE_PATTERNS[key] ?? [])];
    setDraftPatterns((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSettings(updateSlideHolePattern(settings, key, target));
  };

  const applyPreset = (heights: number[]) => {
    setTestDrawers(
      heights.map((h, i) => ({
        id: `d-${i + 1}`,
        frontHeight: h,
        isLastDrawer: i === heights.length - 1,
      })),
    );
  };

  const toggleLastRow = (id: string) => {
    setTestDrawers((rows) =>
      rows.map((r) => (r.id === id ? { ...r, isLastDrawer: !r.isLastDrawer } : r)),
    );
  };

  const anyOutOfBoundsX = useMemo(() => {
    const activeVals =
      mode === "kitchen"
        ? kitchenX
        : mode === "standard"
          ? standardX
          : [...kitchenX, ...standardX];
    return activeVals.some((v) => v <= 0 || v > effectiveDepth);
  }, [mode, kitchenX, standardX, effectiveDepth]);

  const anyOutOfBoundsY = useMemo(
    () =>
      drawerCalcRows.some((r) =>
        mode === "kitchen"
          ? r.kOutOfBounds
          : mode === "standard"
            ? r.sOutOfBounds
            : r.kOutOfBounds || r.sOutOfBounds,
      ),
    [drawerCalcRows, mode],
  );

  const kitchenIsCustom = !sameSlidePattern(
    settings.slideHolePatterns?.kitchen,
    userKitchenBaseline,
  );

  const cornerHoleDepthDisplay = isQarnawiActive ? 12 : settings.drawerCornerHoleDepth ?? 10;

  return (
    <div className="space-y-4">
      {/* Quiet unboxed context & interactive controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] pb-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-300">
            <span className="font-semibold text-ink-100">
              {activeUser?.name ?? "Active workspace"}
            </span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span>{activeMethod?.name ?? "Default method"}</span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span className="font-mono text-[11px] tabular-nums text-ink-400">
              {constructionSummary}
            </span>
            <span aria-hidden="true" className="text-ink-500">·</span>
            <span className="font-mono text-[11px] tabular-nums text-sky-700 dark:text-sky-300">
              Kitchen X: {kitchenX.map(formatNum).join(", ")} mm
            </span>
          </div>
          <p className="text-[11px] text-ink-400">
            Live side-panel drilling preview directly coupled to CNC, DXF, and Cut List hole math.
            {onJumpToDrawerSlides && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={onJumpToDrawerSlides}
                  className="font-medium text-sky-700 hover:underline dark:text-sky-300 whitespace-nowrap"
                >
                  Open Drawer Slides →
                </button>
              </>
            )}
          </p>
        </div>

        {/* Interactive view mode switcher */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center gap-0.5 rounded-[5px] bg-slate-100 p-0.5 dark:bg-white/[0.06]"
            role="group"
            aria-label="Drilling diagram mode"
          >
            {(
              [
                { id: "kitchen", label: "Kitchen" },
                { id: "standard", label: "Standard" },
                { id: "compare", label: "Compare" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`whitespace-nowrap shrink-0 rounded-[4px] px-2.5 py-1 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  mode === opt.id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-sky-400 dark:text-slate-950 font-semibold"
                    : "text-slate-600 hover:text-slate-900 dark:text-ink-300 dark:hover:text-ink-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-400 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              className="chk !h-3.5 !w-3.5"
              checked={showRailHoles}
              onChange={(e) => setShowRailHoles(e.target.checked)}
            />
            Rail holes
          </label>
        </div>
      </div>

      {/* Main 2-column split: Interactive 2D Side-Panel Blueprint + Always-Visible X-Pattern Table */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
        {/* LEFT: Interactive 2D Side-Panel Diagram */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-400">
            <span className="font-semibold text-ink-100">
              2D Side-Panel Drilling Blueprint
            </span>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1 whitespace-nowrap">
                <span>Depth</span>
                <Num
                  className="!w-[64px] !py-0.5 !px-1.5 text-right font-mono text-[11px] tabular-nums"
                  min={250}
                  max={900}
                  step={10}
                  value={previewDepth}
                  onChange={(v) => setPreviewDepth(Math.max(250, Math.min(900, Math.round(v) || 560)))}
                />
              </label>
              <label className="inline-flex items-center gap-1 whitespace-nowrap">
                <span>Height</span>
                <Num
                  className="!w-[64px] !py-0.5 !px-1.5 text-right font-mono text-[11px] tabular-nums"
                  min={200}
                  max={2400}
                  step={10}
                  value={previewHeight}
                  onChange={(v) => setPreviewHeight(Math.max(200, Math.min(2400, Math.round(v) || 720)))}
                />
              </label>
              <span className="font-mono text-[10.5px]">mm</span>
            </div>
          </div>

          <div className="rounded-[5px] border border-slate-200 bg-slate-50/70 p-2 dark:border-white/[0.08] dark:bg-[#08101c]">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Interactive 2D side-panel drawer hole drilling blueprint"
            >
              {/* Side panel body */}
              <rect
                x={px0}
                y={py0}
                width={panelW}
                height={panelH}
                className="fill-white stroke-slate-400 dark:fill-[#0e1a2b] dark:stroke-slate-500"
                strokeWidth={1.3}
              />

              {/* Subtle 100mm reference grid inside side panel */}
              {Array.from({ length: Math.floor((effectiveDepth - 1) / 100) }, (_, i) => (i + 1) * 100).map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={xToSvg(gx)}
                  y1={py0}
                  x2={xToSvg(gx)}
                  y2={bottomY}
                  className="stroke-slate-200/80 dark:stroke-white/[0.05]"
                  strokeDasharray="2 3"
                />
              ))}
              {Array.from({ length: Math.floor((effectiveHeight - 1) / 100) }, (_, i) => (i + 1) * 100).map((gy) => (
                <line
                  key={`gy-${gy}`}
                  x1={px0}
                  y1={yToSvg(gy)}
                  x2={frontX}
                  y2={yToSvg(gy)}
                  className="stroke-slate-200/80 dark:stroke-white/[0.05]"
                  strokeDasharray="2 3"
                />
              ))}

              {/* Front Edge datum (X = 0) */}
              <line
                x1={frontX}
                y1={py0 - 10}
                x2={frontX}
                y2={bottomY + 12}
                className="stroke-sky-600 dark:stroke-sky-400"
                strokeWidth={2}
              />
              <text
                x={frontX + 6}
                y={py0 + panelH / 2 - 4}
                fontSize={8.5}
                fontWeight={700}
                className="fill-sky-700 dark:fill-sky-300"
              >
                FRONT
              </text>
              <text
                x={frontX + 6}
                y={py0 + panelH / 2 + 7}
                fontSize={8}
                className="fill-sky-600/80 dark:fill-sky-400/80 font-mono"
              >
                X = 0
              </text>

              {/* Rear edge label */}
              <text
                x={px0 - 6}
                y={py0 + panelH / 2 + 3}
                textAnchor="end"
                fontSize={8}
                className="fill-slate-400 dark:fill-slate-500 font-mono"
              >
                {effectiveDepth}
              </text>

              {/* Bottom datum (Y = 0) */}
              <line
                x1={px0 - 8}
                y1={bottomY}
                x2={frontX + 8}
                y2={bottomY}
                className="stroke-slate-500 dark:stroke-slate-400"
                strokeWidth={1.6}
              />
              <text
                x={px0 + panelW / 2}
                y={bottomY + 34}
                textAnchor="middle"
                fontSize={8.5}
                className="fill-slate-500 dark:fill-slate-400 font-mono"
              >
                ← depth from FRONT edge ({effectiveDepth} mm) · bottom Y = 0 →
              </text>

              {/* Overall height dimension */}
              <text
                x={px0 + panelW / 2}
                y={py0 - 14}
                textAnchor="middle"
                fontSize={8.5}
                className="fill-slate-500 dark:fill-slate-400 font-mono"
              >
                Height {effectiveHeight} mm · Stack {totalStackH} mm
              </text>

              {/* Horizontal drawer front divider lines (subtle background reference) */}
              {drawerCalcRows.map((row) => {
                const topBoundary = row.cumBelow + Math.max(60, Number(row.frontHeight) || 120);
                if (topBoundary >= effectiveHeight - 2) return null;
                return (
                  <line
                    key={`div-${row.id}`}
                    x1={px0}
                    y1={yToSvg(topBoundary)}
                    x2={frontX}
                    y2={yToSvg(topBoundary)}
                    className="stroke-slate-300/70 dark:stroke-white/[0.12]"
                    strokeDasharray="4 4"
                    strokeWidth={0.8}
                  />
                );
              })}

              {/* Optional rail holes near top edge (center X = depth / 2) */}
              {showRailHoles &&
                [railOff1, railOff2].map((off, ri) => {
                  const yMm = effectiveHeight - off;
                  const cy = yToSvg(yMm);
                  const cx = px0 + panelW / 2;
                  return (
                    <g
                      key={`rail-${ri}`}
                      onMouseEnter={() =>
                        setHoveredHoleInfo(
                          `Rail hole #${ri + 1}: center X ${Math.round(effectiveDepth / 2)} mm, ${off} mm from top (Ø${railDia} × ${railDepth} mm)`,
                        )
                      }
                      onMouseLeave={() => setHoveredHoleInfo(null)}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={3.2}
                        className="fill-emerald-600/20 stroke-emerald-700 dark:fill-emerald-400/20 dark:stroke-emerald-300"
                        strokeWidth={1.3}
                      />
                      {ri === 0 && (
                        <text
                          x={cx + 8}
                          y={cy + 3}
                          fontSize={7.5}
                          className="fill-emerald-700 dark:fill-emerald-300 font-mono"
                        >
                          Rail {railOff1}/{railOff2}
                        </text>
                      )}
                    </g>
                  );
                })}

              {/* Standard drawer holes overlay */}
              {(mode === "standard" || mode === "compare") &&
                drawerCalcRows.map((row) => {
                  const active = hoveredDrawerIdx === row.idx || hoveredPatternKey === String(stdTableDepth);
                  const cy = yToSvg(Math.max(0, Math.min(effectiveHeight, row.standardY)));
                  return (
                    <g key={`std-row-${row.id}`} opacity={hoveredDrawerIdx !== null && hoveredDrawerIdx !== row.idx ? 0.35 : 1}>
                      <line
                        x1={px0}
                        y1={cy}
                        x2={frontX}
                        y2={cy}
                        className={active ? "stroke-amber-500" : "stroke-amber-500/35"}
                        strokeWidth={active ? 1.4 : 0.8}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={px0 + 4}
                        y={cy - 3}
                        fontSize={7.5}
                        fontWeight={active ? 700 : 500}
                        className="fill-amber-700 dark:fill-amber-300 font-mono"
                      >
                        S{row.idx + 1}: Y {formatNum(row.standardY)}
                      </text>
                      {standardX.map((xMm, xi) => {
                        const out = xMm <= 0 || xMm > effectiveDepth || row.sOutOfBounds;
                        const cx = xToSvg(Math.max(0, Math.min(effectiveDepth, xMm)));
                        return (
                          <circle
                            key={`std-${row.id}-${xi}`}
                            cx={cx}
                            cy={cy}
                            r={active ? 4.4 : 3.4}
                            className={
                              out
                                ? "fill-red-600/20 stroke-red-600 dark:stroke-red-400"
                                : "fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400"
                            }
                            strokeWidth={1.6}
                            onMouseEnter={() => {
                              setHoveredDrawerIdx(row.idx);
                              setHoveredHoleInfo(
                                `Standard D${row.idx + 1} · Hole ${xi + 1}: X ${formatNum(xMm)} mm from front, Y ${formatNum(row.standardY)} mm from bottom (Ø${settings.slideHoleDiameter} × ${settings.slideHoleDepth ?? 12} mm)`,
                              );
                            }}
                            onMouseLeave={() => {
                              setHoveredDrawerIdx(null);
                              setHoveredHoleInfo(null);
                            }}
                          />
                        );
                      })}
                    </g>
                  );
                })}

              {/* Kitchen drawer holes overlay */}
              {(mode === "kitchen" || mode === "compare") &&
                drawerCalcRows.map((row) => {
                  const active = hoveredDrawerIdx === row.idx || hoveredPatternKey === "kitchen";
                  const cy = yToSvg(Math.max(0, Math.min(effectiveHeight, row.kitchenY)));
                  return (
                    <g key={`kit-row-${row.id}`} opacity={hoveredDrawerIdx !== null && hoveredDrawerIdx !== row.idx ? 0.35 : 1}>
                      <line
                        x1={px0}
                        y1={cy}
                        x2={frontX}
                        y2={cy}
                        className={active ? "stroke-sky-600 dark:stroke-sky-400" : "stroke-sky-500/40"}
                        strokeWidth={active ? 1.5 : 0.9}
                      />
                      <text
                        x={frontX - 4}
                        y={cy - 4}
                        textAnchor="end"
                        fontSize={7.8}
                        fontWeight={active ? 700 : 600}
                        className="fill-sky-800 dark:fill-sky-200 font-mono"
                      >
                        K{row.idx + 1}{row.isLastDrawer ? " (Last)" : ""}: Y {formatNum(row.kitchenY)}
                      </text>
                      {kitchenX.map((xMm, xi) => {
                        const out = xMm <= 0 || xMm > effectiveDepth || row.kOutOfBounds;
                        const cx = xToSvg(Math.max(0, Math.min(effectiveDepth, xMm)));
                        return (
                          <g key={`kit-${row.id}-${xi}`}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={active ? 4.6 : 3.6}
                              className={
                                out
                                  ? "fill-red-600 dark:fill-red-400"
                                  : "fill-sky-600 dark:fill-sky-400"
                              }
                              onMouseEnter={() => {
                                setHoveredDrawerIdx(row.idx);
                                setHoveredHoleInfo(
                                  `Kitchen D${row.idx + 1}${row.isLastDrawer ? " (Last)" : ""} · Hole ${xi + 1}: X ${formatNum(xMm)} mm from front, Y ${formatNum(row.kitchenY)} mm from bottom (Ø${settings.slideHoleDiameter} × ${settings.slideHoleDepth ?? 12} mm)`,
                                );
                              }}
                              onMouseLeave={() => {
                                setHoveredDrawerIdx(null);
                                setHoveredHoleInfo(null);
                              }}
                            />
                            {/* Bottom X ruler labels drawn once below bottom datum */}
                            {row.idx === 0 && (
                              <>
                                <line
                                  x1={cx}
                                  y1={bottomY}
                                  x2={cx}
                                  y2={bottomY + 8}
                                  className="stroke-sky-500/60"
                                  strokeWidth={0.8}
                                />
                                <text
                                  x={cx}
                                  y={bottomY + (xi % 2 === 0 ? 17 : 25)}
                                  textAnchor="middle"
                                  fontSize={7.2}
                                  className="fill-sky-700 dark:fill-sky-300 font-mono"
                                >
                                  {formatNum(xMm)}
                                </text>
                              </>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}

              {/* Standard X bottom ticks when viewing Standard only */}
              {mode === "standard" &&
                standardX.map((xMm, xi) => {
                  const cx = xToSvg(Math.max(0, Math.min(effectiveDepth, xMm)));
                  return (
                    <g key={`std-tick-${xi}`}>
                      <line x1={cx} y1={bottomY} x2={cx} y2={bottomY + 8} className="stroke-amber-500/70" strokeWidth={0.8} />
                      <text
                        x={cx}
                        y={bottomY + (xi % 2 === 0 ? 17 : 25)}
                        textAnchor="middle"
                        fontSize={7.2}
                        className="fill-amber-700 dark:fill-amber-300 font-mono"
                      >
                        {formatNum(xMm)}
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>

          {/* Live legend + hovered hole readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-sky-600 dark:bg-sky-400" />
                Kitchen ({kitchenX.length} holes)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full border-2 border-amber-600 dark:border-amber-400" />
                Standard {stdTableDepth} cm ({standardX.length} holes)
              </span>
              {showRailHoles && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full border border-emerald-700 bg-emerald-600/20 dark:border-emerald-300" />
                  Rail Ø{railDia}×{railDepth}mm
                </span>
              )}
            </div>
          </div>

          {hoveredHoleInfo && (
            <div className="font-mono text-[11px] tabular-nums text-sky-800 dark:text-sky-200 border-t border-slate-200/80 dark:border-white/[0.06] pt-1.5">
              {hoveredHoleInfo}
            </div>
          )}

          {(anyOutOfBoundsX || anyOutOfBoundsY) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[4px] border border-red-300 bg-red-50 px-2.5 py-2 text-[11px] text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200"
            >
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>
                {anyOutOfBoundsX && "One or more slide-hole X positions fall outside the preview side-panel depth. "}
                {anyOutOfBoundsY && "One or more calculated drawer Y heights fall too close to the bottom or top edge."}
              </span>
            </div>
          )}
        </div>

        {/* RIGHT: Always-Visible Kitchen + Standard Slide-Hole X Pattern Table */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-ink-100">
              Slide-Hole X Positions (mm from front edge)
            </span>
            <span className="font-mono text-[10.5px] tabular-nums text-ink-400">
              Ø{settings.slideHoleDiameter} × {settings.slideHoleDepth ?? 12} mm
            </span>
          </div>

          <div className="overflow-x-auto rounded-[5px] border border-slate-200 dark:border-white/[0.08]">
            <table className="w-full min-w-[380px] border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[10.5px] font-semibold text-ink-400 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <th className="py-2 pl-2.5 pr-2 whitespace-nowrap">Slide</th>
                  <th className="py-2 px-2">X from front (mm)</th>
                  <th className="py-2 px-2 hidden sm:table-cell">Preview</th>
                  <th className="py-2 pl-2 pr-2.5 text-right whitespace-nowrap">Reset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                {/* ALWAYS-VISIBLE KITCHEN ROW (pinned first!) */}
                {(() => {
                  const rawStr =
                    draftPatterns["kitchen"] ??
                    (settings.slideHolePatterns?.kitchen ?? userKitchenBaseline).map(formatNum).join(", ");
                  const parsed = parsePatternInput(rawStr);
                  const err = patternValidationMessage(parsed, effectiveDepth);
                  return (
                    <tr
                      className="bg-sky-50/65 dark:bg-sky-400/[0.07]"
                      onMouseEnter={() => setHoveredPatternKey("kitchen")}
                      onMouseLeave={() => setHoveredPatternKey(null)}
                    >
                      <td className="py-2.5 pl-2.5 pr-2 align-middle whitespace-nowrap">
                        <div className="font-semibold text-sky-900 dark:text-sky-200">
                          Kitchen
                        </div>
                        <div className="font-mono text-[10px] text-sky-700/80 dark:text-sky-300/80">
                          45 &amp; 50 cm{kitchenIsCustom ? " · custom" : ""}
                        </div>
                      </td>
                      <td className="py-2 px-2 align-middle">
                        <input
                          type="text"
                          aria-label="Kitchen drawer slide-hole X positions in mm from front edge"
                          value={rawStr}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftPatterns((p) => ({ ...p, kitchen: val }));
                            const nums = parsePatternInput(val).filter((n) => n > 0);
                            if (nums.length) {
                              setSettings(updateSlideHolePattern(settings, "kitchen", nums));
                            }
                          }}
                          onBlur={() => {
                            commitPattern("kitchen", rawStr);
                            setDraftPatterns((p) => {
                              const next = { ...p };
                              delete next["kitchen"];
                              return next;
                            });
                          }}
                          placeholder={userKitchenBaseline.map(formatNum).join(", ")}
                          className="inp !py-1 !px-2 font-mono text-[11.5px] tabular-nums"
                        />
                        {err && (
                          <div className="mt-1 text-[10px] text-red-700 dark:text-red-300">
                            {err}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 align-middle hidden sm:table-cell">
                        <MiniHoleStrip pattern={parsed.filter((n) => n > 0)} maxMm={500} tone="sky" label="Kitchen hole strip" />
                      </td>
                      <td className="py-2 pl-2 pr-2.5 align-middle text-right">
                        <button
                          type="button"
                          onClick={() => resetPatternRow("kitchen")}
                          disabled={!kitchenIsCustom}
                          title={`Reset Kitchen pattern to ${userKitchenBaseline.map(formatNum).join(", ")} mm`}
                          className="inline-flex items-center justify-center rounded p-1.5 text-sky-700 hover:bg-sky-500/15 disabled:opacity-30 disabled:pointer-events-none dark:text-sky-300"
                        >
                          <RotateCcw size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })()}

                {/* Standard slide lengths 25..50 cm */}
                {AVAILABLE_DRAWER_DEPTHS.map((cm) => {
                  const key = String(cm);
                  const curArr = settings.slideHolePatterns?.[key] ?? DEFAULT_SLIDE_HOLE_PATTERNS[key] ?? [];
                  const defArr = DEFAULT_SLIDE_HOLE_PATTERNS[key] ?? [];
                  const isCustom = !sameSlidePattern(curArr, defArr);
                  const rawStr = draftPatterns[key] ?? curArr.map(formatNum).join(", ");
                  const parsed = parsePatternInput(rawStr);
                  const err = patternValidationMessage(parsed, effectiveDepth);
                  const selectedStd = stdTableDepth === cm;
                  return (
                    <tr
                      key={key}
                      onClick={() => setStdTableDepth(cm)}
                      onMouseEnter={() => setHoveredPatternKey(key)}
                      onMouseLeave={() => setHoveredPatternKey(null)}
                      className={`transition-colors cursor-pointer ${
                        selectedStd
                          ? "bg-amber-50/55 dark:bg-amber-400/[0.06]"
                          : "hover:bg-slate-50 dark:hover:bg-white/[0.025]"
                      }`}
                    >
                      <td className="py-1.5 pl-2.5 pr-2 align-middle whitespace-nowrap">
                        <span className="font-mono text-[11.5px] font-semibold tabular-nums text-ink-100">
                          {cm} cm
                        </span>
                        <span className="ml-1.5 text-[10px] text-ink-500">
                          {cm * 10}mm{isCustom ? " · custom" : ""}
                        </span>
                      </td>
                      <td className="py-1.5 px-2 align-middle">
                        <input
                          type="text"
                          aria-label={`${cm} cm standard drawer slide-hole X positions`}
                          value={rawStr}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftPatterns((p) => ({ ...p, [key]: val }));
                            const nums = parsePatternInput(val).filter((n) => n > 0);
                            if (nums.length) {
                              setSettings(updateSlideHolePattern(settings, key, nums));
                            }
                          }}
                          onBlur={() => {
                            commitPattern(key, rawStr);
                            setDraftPatterns((p) => {
                              const next = { ...p };
                              delete next[key];
                              return next;
                            });
                          }}
                          placeholder={defArr.map(formatNum).join(", ")}
                          className="inp !py-1 !px-2 font-mono text-[11.5px] tabular-nums"
                        />
                        {err && (
                          <div className="mt-1 text-[10px] text-red-700 dark:text-red-300">
                            {err}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-2 align-middle hidden sm:table-cell">
                        <MiniHoleStrip pattern={parsed.filter((n) => n > 0)} maxMm={500} tone="amber" label={`${cm} cm hole strip`} />
                      </td>
                      <td className="py-1.5 pl-2 pr-2.5 align-middle text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            resetPatternRow(key);
                          }}
                          disabled={!isCustom}
                          title={`Reset ${cm} cm pattern to ${defArr.map(formatNum).join(", ")} mm`}
                          className="inline-flex items-center justify-center rounded p-1.5 text-amber-700 hover:bg-amber-500/15 disabled:opacity-30 disabled:pointer-events-none dark:text-amber-300"
                        >
                          <RotateCcw size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[10.5px] leading-relaxed text-ink-400">
            Click any standard row to plot it on the blueprint. All X measurements start from the{" "}
            <b className="text-ink-200">front edge</b> of the side panel.
            {activeProfile && (
              <>
                {" "}Active library default: <b className="text-ink-200">{activeProfile.brand}</b>
                {activeProfile.id === "universal-standard"
                  ? " (defers to the Kitchen & Standard table above unless a brand profile is picked on a drawer)."
                  : " (explicit brand assignments override X from the Drawer Slides library)."}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Live Y-Height Calculator */}
      <div className="border-t border-slate-200 dark:border-white/[0.08] pt-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[12px] font-semibold text-ink-100">
              Live Y-Height Calculator (from drawer bank bottom)
            </h4>
            <p className="text-[11px] text-ink-400">
              Edit drawer front heights below to preview exact hole Y positions. Hover a row to highlight it on the side panel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {STACK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.heights)}
                className="rounded-[4px] border border-slate-200 bg-white px-2 py-1 font-mono text-[10.5px] tabular-nums text-ink-300 hover:border-sky-400 hover:text-sky-700 dark:border-white/[0.1] dark:bg-white/[0.03] dark:hover:text-sky-300 whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setTestDrawers((rows) => [
                  ...rows.map((r) => ({ ...r, isLastDrawer: false })),
                  { id: `d-${Date.now()}`, frontHeight: 180, isLastDrawer: true },
                ])
              }
              className="inline-flex items-center gap-1 rounded-[4px] border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-medium text-ink-200 hover:border-sky-400 hover:text-sky-700 dark:border-white/[0.1] dark:bg-white/[0.03] dark:hover:text-sky-300 whitespace-nowrap"
            >
              <Plus size={11} /> Add
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[5px] border border-slate-200 dark:border-white/[0.08]">
          <table className="w-full min-w-[540px] border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[10.5px] font-semibold text-ink-400 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <th className="py-2 pl-3 pr-2 whitespace-nowrap">Drawer (bottom up)</th>
                <th className="py-2 px-2 whitespace-nowrap">Front height</th>
                <th className="py-2 px-2 whitespace-nowrap">Last rule</th>
                <th className="py-2 px-2 text-right whitespace-nowrap text-sky-700 dark:text-sky-300">Kitchen Y</th>
                <th className="py-2 px-2 text-right whitespace-nowrap text-amber-700 dark:text-amber-300">Standard Y</th>
                <th className="py-2 px-2 whitespace-nowrap">Kitchen formula</th>
                <th className="py-2 pl-2 pr-3 text-right whitespace-nowrap">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
              {drawerCalcRows.map((row) => {
                const isHover = hoveredDrawerIdx === row.idx;
                return (
                  <tr
                    key={row.id}
                    onMouseEnter={() => setHoveredDrawerIdx(row.idx)}
                    onMouseLeave={() => setHoveredDrawerIdx(null)}
                    className={`transition-colors ${
                      isHover
                        ? "bg-sky-50/60 dark:bg-sky-400/[0.08]"
                        : "hover:bg-slate-50 dark:hover:bg-white/[0.025]"
                    }`}
                  >
                    <td className="py-1.5 pl-3 pr-2 font-medium text-ink-100 whitespace-nowrap">
                      Drawer #{row.idx + 1}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Num
                          className="!w-[72px] !py-0.5 !px-1.5 text-right font-mono text-[11.5px] tabular-nums"
                          min={60}
                          max={900}
                          step={5}
                          value={row.frontHeight}
                          onChange={(v) =>
                            setTestDrawers((prev) =>
                              prev.map((d) =>
                                d.id === row.id ? { ...d, frontHeight: Math.max(60, Math.round(v) || 120) } : d,
                              ),
                            )
                          }
                        />
                        <span className="text-[10.5px] text-ink-500">mm</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleLastRow(row.id)}
                        className={`rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                          row.isLastDrawer
                            ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                            : "border-slate-300 text-ink-400 hover:text-ink-100 dark:border-white/[0.12]"
                        }`}
                      >
                        {row.isLastDrawer ? `Last (+${settings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET})` : "Normal"}
                      </button>
                    </td>
                    <td className={`py-1.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${row.kOutOfBounds ? "text-red-700 dark:text-red-300" : "text-sky-800 dark:text-sky-200"}`}>
                      {formatNum(row.kitchenY)} mm
                    </td>
                    <td className={`py-1.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${row.sOutOfBounds ? "text-red-700 dark:text-red-300" : "text-amber-800 dark:text-amber-200"}`}>
                      {formatNum(row.standardY)} mm
                    </td>
                    <td className="py-1.5 px-2 font-mono text-[10.5px] tabular-nums text-ink-400 whitespace-nowrap">
                      {row.kFormula} mm
                    </td>
                    <td className="py-1.5 pl-2 pr-3 text-right">
                      <button
                        type="button"
                        disabled={testDrawers.length <= 1}
                        onClick={() =>
                          setTestDrawers((prev) => prev.filter((d) => d.id !== row.id))
                        }
                        title="Remove test drawer"
                        className="inline-flex items-center justify-center rounded p-1 text-ink-400 hover:bg-red-500/10 hover:text-red-600 disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side Comparison: Kitchen vs Standard */}
      {showComparison && (
        <div className="border-t border-slate-200 dark:border-white/[0.08] pt-4 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-[12px] font-semibold text-ink-100">
              Kitchen vs Standard Drawer Holes — Side-by-Side
            </h4>
            <span className="text-[11px] text-ink-400">
              Active user values: <b className="text-ink-200">{activeUser?.name ?? "Default"}</b>
              {isIzzatActive ? " (Izzat Kitchen X = 36.5, 69.5, 252.5, 293.5)" : isQarnawiActive ? " (Mohammad Kitchen X = 38, 61, 261.5, 294.5)" : ""}
            </span>
          </div>

          <div className="overflow-x-auto rounded-[5px] border border-slate-200 dark:border-white/[0.08]">
            <table className="w-full min-w-[520px] border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[10.5px] font-semibold text-ink-400 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <th className="py-2 pl-3 pr-2">Rule</th>
                  <th className="py-2 px-2 text-sky-700 dark:text-sky-300">Kitchen Drawer</th>
                  <th className="py-2 pl-2 pr-3 text-amber-700 dark:text-amber-300">Standard Wooden Box</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06] tabular-nums">
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Slide-hole X (50 cm, from front)</td>
                  <td className="py-2 px-2 font-mono text-sky-800 dark:text-sky-200">{kitchenX.map(formatNum).join(", ")} mm</td>
                  <td className="py-2 pl-2 pr-3 font-mono text-ink-200">{(settings.slideHolePatterns?.["50"] ?? DEFAULT_SLIDE_HOLE_PATTERNS["50"]).map(formatNum).join(", ")} mm</td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">First hole Y (from bottom)</td>
                  <td className="py-2 px-2 font-mono">{settings.kitchenHoleYStart ?? KITCHEN_FIRST_HOLE_Y} mm</td>
                  <td className="py-2 pl-2 pr-3 font-mono">{settings.drawerHoleYStart ?? FIRST_DRAWER_HOLE_HEIGHT} mm</td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Upper / Last-drawer offset</td>
                  <td className="py-2 px-2 font-mono">+{settings.kitchenHoleLastOffset ?? KITCHEN_LAST_DRAWER_OFFSET} mm (Last drawer)</td>
                  <td className="py-2 pl-2 pr-3 font-mono">+{settings.drawerHoleYStep ?? DRAWER_HEIGHT_INCREMENT} mm step</td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Slide hole size &amp; depth</td>
                  <td className="py-2 px-2 font-mono">Ø{settings.slideHoleDiameter} × {settings.slideHoleDepth ?? 12} mm</td>
                  <td className="py-2 pl-2 pr-3 font-mono">Ø{settings.slideHoleDiameter} × {settings.slideHoleDepth ?? 12} mm</td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Width &amp; depth deductions</td>
                  <td className="py-2 px-2 font-mono">Bottom W −{settings.kitchenDrawerBottomWidthDeduct} · Back W −{settings.kitchenDrawerBackWidthDeduct} · D −{settings.kitchenDrawerBottomDepthDeduct}</td>
                  <td className="py-2 pl-2 pr-3 font-mono">Front −{settings.drawerBoxFrontDeduct} · Back −{settings.drawerBoxBackDeduct} · D −{settings.drawerBoxDepthFix}</td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Wooden back corner holes</td>
                  <td className="py-2 px-2 text-ink-400">Not used (metal/kitchen system)</td>
                  <td className="py-2 pl-2 pr-3 font-mono">
                    Ø{settings.drawerCornerHoleDiameter} × {cornerHoleDepthDisplay} mm @ {settings.drawerCornerHoleOffset} mm inset
                    {isIzzatActive ? " (Izzat)" : isQarnawiActive ? " (Mohammad)" : ""}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pl-3 pr-2 font-medium text-ink-200">Active X source</td>
                  <td className="py-2 px-2 text-ink-300">
                    {isIzzatActive
                      ? "Izzat Kitchen default (editable above)"
                      : isQarnawiActive
                        ? "Mohammad Kitchen default (editable above)"
                        : "Active user Kitchen table"}
                  </td>
                  <td className="py-2 pl-2 pr-3 text-ink-300">
                    {activeProfile && activeProfile.id !== "universal-standard"
                      ? `${activeProfile.brand} when assigned`
                      : "Settings table above"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

interface CabinetDrawerBlueprintRow {
  key: string;
  label: string;
  frontHeight: number;
  slideDepthCm: number;
  isLast: boolean;
  isKitchen: boolean;
  xPattern: number[];
  rawY: number;
  panelY: number;
  dia: number;
  depth: number;
  outX: boolean;
  outY: boolean;
}

/**
 * Compact 2D Side-Panel Drilling Blueprint for the Custom Cabinet Builder.
 * Uses the exact same visual language (FRONT X = 0 right, BOTTOM Y = 0 bottom)
 * and real CNC/DXF hole math (`model.ts`) as Settings → DrawerDrillingBlueprint.
 */
export function CabinetDrawerSideBlueprint({
  cabinet,
  settings,
  activeRow,
  activeCol,
}: {
  cabinet: Cabinet;
  settings: Settings;
  activeRow?: RowSpec | null;
  activeCol?: ColumnSpec | null;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);

  const data = useMemo(() => {
    const kick = kickH(cabinet, settings);
    const bh = Math.max(40, cabinet.height - kick);
    const method = resolveCabinetMethod(cabinet, settings);
    const joint = solveCarcassJoints(
      cabinet,
      settings,
      method,
      bh,
      frontThk(cabinet, settings),
      backThkOf(cabinet, settings),
    );
    const sideD = Math.max(40, joint.depthMm);
    const sideH = Math.max(40, joint.sideH);
    const yOff = joint.sideYOffset;

    const targetRow = activeRow ?? cabinet.rows[0] ?? null;
    const targetRowIdx = targetRow ? cabinet.rows.findIndex((r) => r.id === targetRow.id) : 0;
    let rowY0 = 0;
    for (let i = 0; i < Math.max(0, targetRowIdx); i++) {
      rowY0 += cabinet.rows[i]?.h ?? 0;
    }
    const rowH = targetRow?.h ?? bh;
    const col = activeCol ?? targetRow?.columns[0] ?? null;
    const rows: CabinetDrawerBlueprintRow[] = [];

    const pushDrawerList = (
      drawers: NonNullable<ColumnSpec["drawers"]>,
      bankBaseY: number,
      labelPrefix: string,
    ) => {
      drawers.forEach((dr, di) => {
        const isK = Boolean(cabinet.isKitchen);
        const ds = drawerSettingsFor(dr, settings, isK, cabinet);
        const xPat = resolveSlidePatternX(dr, isK, ds, cabinet);
        const localY = effectiveDrawerHoleY(dr, drawers, isK, di, settings, cabinet);
        const rawY = bankBaseY + localY;
        const rawPanelY = rawY - yOff;
        const panelY = Math.max(8, Math.min(sideH - 8, rawPanelY));
        rows.push({
          key: `${labelPrefix}-${dr.id ?? di}`,
          label: `${labelPrefix}${di + 1}`,
          frontHeight: dr.frontHeight,
          slideDepthCm: dr.slideDepthCm,
          isLast: Boolean(dr.isLastDrawer),
          isKitchen: isK,
          xPattern: xPat,
          rawY,
          panelY,
          dia: ds.slideHoleDiameter,
          depth: ds.slideHoleDepth ?? 12,
          outX: xPat.some((x) => x <= 0 || x > sideD),
          outY: rawPanelY < 8 || rawPanelY > sideH - 8,
        });
      });
    };

    if (col) {
      if (col.drawers.length > 0) {
        const bank = drawerBank(col, rowH, settings);
        pushDrawerList(col.drawers, rowY0 + bank.y, "D");
      } else if ((col.sub ?? []).length > 0) {
        const subH = rowH / col.sub!.length;
        col.sub!.forEach((sub, si) => {
          if (sub.drawers.length === 0) return;
          const bank = drawerBank(sub, subH, settings);
          pushDrawerList(sub.drawers, rowY0 + si * subH + bank.y, `S${si + 1}.D`);
        });
      }
    }

    const railOff1 = Math.max(8, settings.railHoleTopOffset1 ?? 70);
    const railOff2 = Math.max(8, settings.railHoleTopOffset2 ?? 102);

    return {
      sideD,
      sideH,
      yOff,
      bottomOver: joint.bottomOver,
      isKitchen: Boolean(cabinet.isKitchen),
      rows,
      hasOutOfBounds: rows.some((r) => r.outX || r.outY),
      railOff1,
      railOff2,
    };
  }, [cabinet, settings, activeRow, activeCol]);

  if (data.rows.length === 0) return null;

  const svgW = 360;
  const svgH = 225;
  const padL = 34;
  const padR = 44;
  const padT = 24;
  const padB = 40;
  const availW = svgW - padL - padR;
  const availH = svgH - padT - padB;
  const scale = Math.min(availW / data.sideD, availH / data.sideH);
  const panelW = data.sideD * scale;
  const panelH = data.sideH * scale;
  const px0 = padL + (availW - panelW) / 2;
  const py0 = padT + (availH - panelH) / 2;
  const frontX = px0 + panelW;
  const bottomY = py0 + panelH;
  const xToSvg = (mmFromFront: number) => frontX - mmFromFront * scale;
  const yToSvg = (mmFromBottom: number) => bottomY - mmFromBottom * scale;

  const primaryX = data.rows[0]?.xPattern ?? [];
  const lineTone = data.isKitchen
    ? "stroke-sky-600 dark:stroke-sky-400"
    : "stroke-amber-500 dark:stroke-amber-400";
  const lineFaint = data.isKitchen
    ? "stroke-sky-500/45"
    : "stroke-amber-500/45";
  const dotTone = data.isKitchen
    ? "fill-sky-600 dark:fill-sky-400"
    : "fill-amber-500/25 stroke-amber-600 dark:stroke-amber-400";
  const textTone = data.isKitchen
    ? "fill-sky-800 dark:fill-sky-200"
    : "fill-amber-800 dark:fill-amber-200";
  const tickStroke = data.isKitchen ? "stroke-sky-500/70" : "stroke-amber-500/70";
  const tickText = data.isKitchen
    ? "fill-sky-700 dark:fill-sky-300"
    : "fill-amber-700 dark:fill-amber-300";

  return (
    <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#08101b] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.06] pb-1.5">
        <span className="text-[11px] font-semibold text-ink-200">
          2D Side-Panel Drilling Blueprint
        </span>
        <span className="font-mono text-[10px] tabular-nums text-sky-700 dark:text-sky-300 shrink-0">
          {data.isKitchen ? "Kitchen" : "Standard"} · Y−{formatNum(data.yOff)}
        </span>
      </div>

      <div className="rounded-[4px] border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#060d17] p-1">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Drawer 2D side-panel hole drilling blueprint showing X and Y offsets"
        >
          {/* Side panel body */}
          <rect
            x={px0}
            y={py0}
            width={panelW}
            height={panelH}
            className="fill-slate-50/70 stroke-slate-400 dark:fill-[#0e1a2b] dark:stroke-slate-500"
            strokeWidth={1.2}
          />

          {/* Subtle 100mm grid */}
          {Array.from({ length: Math.floor((data.sideD - 1) / 100) }, (_, i) => (i + 1) * 100).map((gx) => (
            <line
              key={`cgx-${gx}`}
              x1={xToSvg(gx)}
              y1={py0}
              x2={xToSvg(gx)}
              y2={bottomY}
              className="stroke-slate-200/80 dark:stroke-white/[0.05]"
              strokeDasharray="2 3"
            />
          ))}
          {Array.from({ length: Math.floor((data.sideH - 1) / 100) }, (_, i) => (i + 1) * 100).map((gy) => (
            <line
              key={`cgy-${gy}`}
              x1={px0}
              y1={yToSvg(gy)}
              x2={frontX}
              y2={yToSvg(gy)}
              className="stroke-slate-200/80 dark:stroke-white/[0.05]"
              strokeDasharray="2 3"
            />
          ))}

          {/* FRONT datum (X = 0) */}
          <line
            x1={frontX}
            y1={py0 - 6}
            x2={frontX}
            y2={bottomY + 8}
            className="stroke-sky-600 dark:stroke-sky-400"
            strokeWidth={1.8}
          />
          <text x={frontX + 4} y={py0 + panelH / 2 - 2} fontSize={7.5} fontWeight={700} className="fill-sky-700 dark:fill-sky-300">
            FRONT
          </text>
          <text x={frontX + 4} y={py0 + panelH / 2 + 8} fontSize={7} className="fill-sky-600/80 dark:fill-sky-400/80 font-mono">
            X=0
          </text>

          {/* Bottom datum (Y = 0) */}
          <line
            x1={px0 - 5}
            y1={bottomY}
            x2={frontX + 5}
            y2={bottomY}
            className="stroke-slate-500 dark:stroke-slate-400"
            strokeWidth={1.4}
          />

          {/* Top panel size caption */}
          <text
            x={px0 + panelW / 2}
            y={py0 - 8}
            textAnchor="middle"
            fontSize={7.5}
            className="fill-slate-500 dark:fill-slate-400 font-mono"
          >
            Side {formatNum(data.sideD)} × {formatNum(data.sideH)} mm ({data.bottomOver ? "H−33" : "W−33"})
          </text>

          {/* Rear edge label */}
          <text
            x={px0 - 4}
            y={py0 + panelH / 2 + 3}
            textAnchor="end"
            fontSize={7}
            className="fill-slate-400 dark:fill-slate-500 font-mono"
          >
            {formatNum(data.sideD)}
          </text>

          {/* Optional rail holes */}
          {[data.railOff1, data.railOff2].map((off, ri) => {
            const yMm = data.sideH - off;
            if (yMm <= 8 || yMm >= data.sideH - 2) return null;
            const cy = yToSvg(yMm);
            const cx = px0 + panelW / 2;
            return (
              <circle
                key={`crail-${ri}`}
                cx={cx}
                cy={cy}
                r={2.5}
                className="fill-emerald-600/20 stroke-emerald-700 dark:fill-emerald-400/20 dark:stroke-emerald-300"
                strokeWidth={1}
              />
            );
          })}

          {/* Drawer slide hole rows */}
          {data.rows.map((row) => {
            const active = hoveredKey === row.key;
            const cy = yToSvg(row.panelY);
            return (
              <g key={row.key} opacity={hoveredKey && !active ? 0.35 : 1}>
                <line
                  x1={px0}
                  y1={cy}
                  x2={frontX}
                  y2={cy}
                  className={active ? lineTone : lineFaint}
                  strokeWidth={active ? 1.4 : 0.85}
                  strokeDasharray={data.isKitchen ? undefined : "3 2"}
                />
                <text
                  x={frontX - 3}
                  y={cy - 3}
                  textAnchor="end"
                  fontSize={7.2}
                  fontWeight={active ? 700 : 600}
                  className={`${textTone} font-mono`}
                >
                  {row.label}{row.isLast ? "*" : ""}: Y {formatNum(row.panelY)}
                </text>
                {row.xPattern.map((xMm, xi) => {
                  const out = xMm <= 0 || xMm > data.sideD || row.outY;
                  const cx = xToSvg(Math.max(0, Math.min(data.sideD, xMm)));
                  return (
                    <circle
                      key={`${row.key}-${xi}`}
                      cx={cx}
                      cy={cy}
                      r={active ? 4 : 3.1}
                      className={
                        out
                          ? "fill-red-600/25 stroke-red-600 dark:stroke-red-400"
                          : dotTone
                      }
                      strokeWidth={data.isKitchen ? 0.6 : 1.4}
                      onMouseEnter={() => {
                        setHoveredKey(row.key);
                        setHoveredInfo(
                          `${row.label} · Hole ${xi + 1}: X ${formatNum(xMm)} mm, Y ${formatNum(row.panelY)} mm (Ø${row.dia}×${row.depth})`,
                        );
                      }}
                      onMouseLeave={() => {
                        setHoveredKey(null);
                        setHoveredInfo(null);
                      }}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Bottom X ruler ticks from FRONT edge */}
          {primaryX.map((xMm, xi) => {
            const cx = xToSvg(Math.max(0, Math.min(data.sideD, xMm)));
            return (
              <g key={`cxt-${xi}`}>
                <line x1={cx} y1={bottomY} x2={cx} y2={bottomY + 6} className={tickStroke} strokeWidth={0.9} />
                <text
                  x={cx}
                  y={bottomY + (xi % 2 === 0 ? 15 : 23)}
                  textAnchor="middle"
                  fontSize={6.8}
                  className={`${tickText} font-mono`}
                >
                  {formatNum(xMm)}
                </text>
              </g>
            );
          })}

          <text
            x={px0 + panelW / 2}
            y={bottomY + 33}
            textAnchor="middle"
            fontSize={7}
            className="fill-slate-500 dark:fill-slate-400 font-mono"
          >
            ← X from FRONT (mm) · Y=0 bottom →
          </text>
        </svg>
      </div>

      {hoveredInfo && (
        <div className="font-mono text-[10px] tabular-nums text-sky-800 dark:text-sky-200 px-0.5">
          {hoveredInfo}
        </div>
      )}

      {/* Compact X & Y offset readout table */}
      <div className="space-y-1 text-[10px] font-mono tabular-nums">
        <div className="flex items-center justify-between text-ink-400 border-b border-slate-200/80 dark:border-white/[0.06] pb-0.5">
          <span>Drawer</span>
          <span>Y (side)</span>
          <span>X from front</span>
        </div>
        {data.rows.map((row) => (
          <div
            key={`tbl-${row.key}`}
            onMouseEnter={() => setHoveredKey(row.key)}
            onMouseLeave={() => setHoveredKey(null)}
            className={`flex items-center justify-between gap-2 rounded px-1 py-0.5 transition-colors ${
              hoveredKey === row.key
                ? "bg-sky-500/10 text-ink-100"
                : "text-ink-300"
            }`}
          >
            <span className="font-semibold text-ink-100 shrink-0">
              {row.label}{row.isLast ? "*" : ""}
            </span>
            <span className={row.outY ? "text-red-600 dark:text-red-400 font-semibold shrink-0" : "shrink-0"}>
              {formatNum(row.panelY)}
            </span>
            <span className={`truncate text-right ${row.outX ? "text-red-600 dark:text-red-400 font-semibold" : "text-sky-700 dark:text-sky-300"}`}>
              {row.xPattern.map(formatNum).join(", ")}
            </span>
          </div>
        ))}
      </div>

      {data.hasOutOfBounds && (
        <div className="flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-2 py-1 text-[10px] text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200">
          <AlertTriangle size={11} className="shrink-0" />
          <span>Hole offset exceeds side-panel bounds.</span>
        </div>
      )}
    </div>
  );
}
