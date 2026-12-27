import React, { useMemo, useState } from "react";
import { PencilRuler, FlipHorizontal2 } from "lucide-react";
import type { Cabinet, CornerCabinetSpec, CornerCabinetStyle } from "../types";
import {
  buildDoorSwingSvgPath,
  buildLazySusanTrayPath,
  buildLeMansKidneyPath,
  buildOutlineFromSpec,
  CORNER_BLIND_DOOR_SIZES,
  CORNER_REF_DEPTH_SIZES,
  CORNER_REF_HEIGHT_SIZES,
  CORNER_REF_WALL_SIZES,
  CORNER_STYLE_META,
  CORNER_STYLE_ORDER,
  defaultCornerSpec,
  edgeLengths,
  getCornerEdgeLabels,
  mmToInchLabel,
  normalizeOutline,
  resolveCornerGeometry,
} from "../lib/cornerGeometry";
import { CornerShapeEditorModal } from "./CornerShapeEditorModal";
import { CornerSideCalcFields } from "./CornerSideCalcFields";

interface Props {
  cab: Cabinet;
  kickH: number;
  bodyThk?: number;
  backThk?: number;
  sheetW?: number;
  sheetH?: number;
  izzatCornerH33Locked?: boolean;
  onUpdateCabinet: (fn: (c: Cabinet) => Cabinet) => void;
}

/** Crisp blueprint-style mini-SVG icon representing each corner archetype. */
const StyleThumb: React.FC<{ style: CornerCabinetStyle; active: boolean }> = ({ style, active }) => {
  const stroke = active ? "#0284c7" : "currentColor";
  const dash = "#0284c7";
  return (
    <svg viewBox="0 0 64 52" className="h-9 w-11 shrink-0" fill="none">
      {style === "diagonal" && (
        <>
          <polygon points="8,6 42,6 54,18 54,32 32,46 8,46" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <path d="M54 32 A26 26 0 0 1 32 46" stroke={dash} strokeWidth={1.3} strokeDasharray="3 2" />
        </>
      )}
      {style === "lazySusan" && (
        <>
          <polygon points="8,6 46,6 56,16 56,28 32,28 32,46 8,46" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <path d="M24 22 L24 34 A12 12 0 1 1 36 22 Z" stroke="#d97706" strokeWidth={1.4} fill="rgba(245,158,11,0.12)" />
        </>
      )}
      {style === "magic" && (
        <>
          <polygon points="8,6 56,6 56,26 30,26 30,46 8,46" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <path d="M30 26 L50 26 A20 20 0 0 1 30 46" stroke={dash} strokeWidth={1.3} strokeDasharray="3 2" />
        </>
      )}
      {style === "blindBase" && (
        <>
          <rect x="8" y="8" width="48" height="26" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <line x1="34" y1="8" x2="34" y2="34" stroke={stroke} strokeWidth={1.5} strokeDasharray="2 2" />
          <path d="M34 34 L34 48 A14 14 0 0 0 48 34" stroke={dash} strokeWidth={1.3} strokeDasharray="3 2" />
        </>
      )}
      {style === "leMans" && (
        <>
          <rect x="8" y="8" width="48" height="26" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <path d="M16 18 C16 10, 32 10, 30 21 C29 29, 15 30, 16 18 Z" stroke="#d97706" strokeWidth={1.5} fill="rgba(245,158,11,0.12)" />
          <path d="M36 34 L36 47 A13 13 0 0 0 49 34" stroke={dash} strokeWidth={1.3} strokeDasharray="3 2" />
        </>
      )}
      {style === "custom" && (
        <>
          <polygon points="10,10 42,6 56,22 46,44 20,40 8,28" stroke={stroke} strokeWidth={2.2} fill="rgba(2,132,199,0.08)" />
          <circle cx="10" cy="10" r="2.6" fill="#0284c7" />
          <circle cx="42" cy="6" r="2.6" fill="#0284c7" />
          <circle cx="56" cy="22" r="2.6" fill="#f59e0b" />
          <circle cx="46" cy="44" r="2.6" fill="#0284c7" />
          <circle cx="20" cy="40" r="2.6" fill="#0284c7" />
          <circle cx="8" cy="28" r="2.6" fill="#0284c7" />
        </>
      )}
    </svg>
  );
};

export const CornerControlsPanel: React.FC<Props> = ({
  cab,
  kickH,
  bodyThk = 16.5,
  backThk = 5,
  sheetW,
  sheetH,
  izzatCornerH33Locked = false,
  onUpdateCabinet,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);

  const spec = useMemo<CornerCabinetSpec>(() => {
    if (cab.cornerSpec) return cab.cornerSpec;
    return defaultCornerSpec("diagonal", cab);
  }, [cab]);

  const resolved = useMemo(() => resolveCornerGeometry(cab), [cab]);

  const commitSpec = (nextSpec: CornerCabinetSpec) => {
    const pts = buildOutlineFromSpec(nextSpec);
    const norm = normalizeOutline(pts);
    onUpdateCabinet((c) => ({
      ...c,
      width: Math.max(200, Math.round(norm.w)),
      depth: Math.max(200, Math.round(norm.d)),
      cornerSpec: nextSpec,
    }));
  };

  const handleSelectStyle = (style: CornerCabinetStyle) => {
    if (style === "custom") {
      setEditorOpen(true);
      return;
    }
    const next = defaultCornerSpec(style, {
      width: cab.width,
      depth: cab.depth,
      cornerSpec: cab.cornerSpec,
    });
    commitSpec(next);
  };

  const patchSpec = (patch: Partial<CornerCabinetSpec>) => {
    commitSpec({ ...spec, ...patch });
  };

  const isBlind = spec.style === "blindBase" || spec.style === "leMans";
  const doorArc1 = resolved.doorSegment ? buildDoorSwingSvgPath(resolved.doorSegment, resolved.hand) : "";
  const lazyTray =
    resolved.hardwareOverlay === "lazySusanPie"
      ? buildLazySusanTrayPath(resolved.w, resolved.d, spec.returnDepthMm, resolved.hand)
      : null;
  const leMansPath =
    resolved.hardwareOverlay === "leMansKidney"
      ? buildLeMansKidneyPath(resolved.w, resolved.d, resolved.hand)
      : null;

  const miniPad = Math.max(170, Math.round(Math.max(resolved.w, resolved.d) * 0.34));
  const miniEdgeLabels = useMemo(
    () => getCornerEdgeLabels(spec, resolved.outline.length),
    [spec, resolved.outline.length],
  );
  const miniLengths = useMemo(() => edgeLengths(resolved.outline), [resolved.outline]);

  return (
    <div className="space-y-2.5">
      {/* Style preset cards */}
      <div className="grid grid-cols-3 gap-1">
        {CORNER_STYLE_ORDER.map((id) => {
          const m = CORNER_STYLE_META[id];
          const active = (cab.cornerSpec?.style ?? (id === "diagonal" ? "diagonal" : "")) === id;
          return (
            <button
              key={id}
              type="button"
              title={m.shortDesc}
              onClick={() => handleSelectStyle(id)}
              className={`flex flex-col items-center rounded border px-1 py-1.5 text-center transition-colors ${
                active
                  ? "border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-400/15 dark:text-sky-100"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.04]"
              }`}
            >
              <StyleThumb style={id} active={active} />
              <span className="mt-0.5 text-[10px] font-semibold leading-tight whitespace-nowrap">{m.label}</span>
              <span className="font-mono text-[8.5px] opacity-70 leading-tight">{m.sidesHint}</span>
            </button>
          );
        })}
      </div>

      {/* Live mini-footprint preview with e1–e6 labels */}
      <div className="flex items-center gap-2 rounded border border-slate-200/80 bg-slate-50/70 p-2 dark:border-white/[0.08] dark:bg-[#09111e]/70">
        <svg
          viewBox={`${-miniPad} ${-miniPad} ${resolved.w + miniPad * 2} ${resolved.d + miniPad * 2}`}
          className="h-[104px] w-[120px] shrink-0"
        >
          <polygon
            points={resolved.outline.map(([x, y]) => `${x},${y}`).join(" ")}
            fill="rgba(14,165,233,0.16)"
            stroke="#0284c7"
            strokeWidth={Math.max(12, resolved.w * 0.018)}
          />
          {lazyTray && (
            <path d={lazyTray.d} fill="rgba(245,158,11,0.18)" stroke="#d97706" strokeWidth={10} />
          )}
          {leMansPath && (
            <path d={leMansPath} fill="rgba(245,158,11,0.18)" stroke="#d97706" strokeWidth={10} />
          )}
          {doorArc1 && (
            <path d={doorArc1} fill="none" stroke="#0284c7" strokeWidth={10} strokeDasharray="24 18" />
          )}
          {!isBlind &&
            resolved.outline.map((p1, i) => {
              const p2 = resolved.outline[(i + 1) % resolved.outline.length];
              const meta = miniEdgeLabels[i];
              if (!meta || (miniLengths[i] ?? 0) < 10) return null;
              const mx = (p1[0] + p2[0]) / 2;
              const my = (p1[1] + p2[1]) / 2;
              const dx = p2[0] - p1[0];
              const dy = p2[1] - p1[1];
              const len = Math.hypot(dx, dy) || 1;
              const off = Math.max(76, Math.round(Math.max(resolved.w, resolved.d) * 0.125));
              const lx = mx + (dy / len) * off;
              const ly = my - (dx / len) * off;
              const fill = meta.isManual ? "#b45309" : meta.isAuto ? "#047857" : "#0369a1";
              return (
                <text
                  key={`ml-${i}`}
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={Math.max(66, Math.round(Math.max(resolved.w, resolved.d) * 0.092))}
                  fontWeight={700}
                  fill={fill}
                  className="select-none font-mono"
                >
                  {meta.code}
                </text>
              );
            })}
        </svg>
        <div className="min-w-0 flex-1 space-y-1 text-[10.5px]">
          <div className="font-semibold text-slate-800 dark:text-slate-100">
            {CORNER_STYLE_META[resolved.style].label} · {resolved.sideCount} sides
          </div>
          <div className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
            {Math.round(resolved.w)} × {Math.round(resolved.d)} mm
            <span className="block opacity-75">
              ({mmToInchLabel(resolved.w)} × {mmToInchLabel(resolved.d)})
            </span>
          </div>
          {resolved.doorSegment && !isBlind && (
            <div className="font-mono text-[9.5px] tabular-nums text-sky-700 dark:text-sky-300">
              Auto front: {resolved.doorSegment.widthMm} mm
              {resolved.doorSegment2 ? ` + ${resolved.doorSegment2.widthMm} mm` : ""}
            </div>
          )}
          <div className="flex items-center gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => patchSpec({ hand: spec.hand === "left" ? "right" : "left" })}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-white/[0.12] dark:bg-[#0d1422] dark:text-slate-200"
            >
              <FlipHorizontal2 size={10} /> {spec.hand === "left" ? "Left" : "Right"}
            </button>
          </div>
        </div>
      </div>

      {/* 4/5-Side Auto-Calculator for Diagonal, Lazy Susan, Magic (and Custom quick reference) */}
      {!isBlind ? (
        <div className="space-y-2">
          <CornerSideCalcFields spec={spec} onPatch={patchSpec} compact />
          {/* Reference quick-picks from diagram (mm with inch labels) */}
          <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono">
            <span className="font-sans text-[10px] text-slate-400">Quick:</span>
            {CORNER_REF_WALL_SIZES.map((s) => (
              <button
                key={s.mm}
                type="button"
                onClick={() =>
                  patchSpec({
                    backLeftMm: s.mm,
                    backRightMm: s.mm,
                    backLeftStraightMm: spec.backChamferMm > 0 ? Math.max(20, s.mm - spec.backChamferMm) : s.mm,
                    backRightStraightMm: spec.backChamferMm > 0 ? Math.max(20, s.mm - spec.backChamferMm) : s.mm,
                  })
                }
                className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:border-sky-400 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
              >
                {s.label}·{s.mm}
              </button>
            ))}
            {CORNER_REF_DEPTH_SIZES.map((s) => (
              <button
                key={`d-${s.mm}`}
                type="button"
                onClick={() =>
                  patchSpec({
                    returnDepthMm: s.mm,
                    returnDepthLeftMm: s.mm,
                    returnDepthRightMm: s.mm,
                  })
                }
                className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:border-sky-400 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
              >
                D {s.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          <label className="space-y-0.5">
            <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Box Width <span className="font-mono opacity-70">({mmToInchLabel(spec.backRightMm)})</span>
            </span>
            <input
              type="number"
              min={200}
              value={spec.backRightMm}
              onChange={(e) => patchSpec({ backRightMm: Math.max(200, Math.round(Number(e.target.value) || 200)) })}
              className="inp !py-1 !px-1.5 font-mono text-[11px] tabular-nums"
            />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Box Depth <span className="font-mono opacity-70">({mmToInchLabel(spec.returnDepthMm)})</span>
            </span>
            <input
              type="number"
              min={180}
              value={spec.returnDepthMm}
              onChange={(e) => patchSpec({ returnDepthMm: Math.max(180, Math.round(Number(e.target.value) || 180)) })}
              className="inp !py-1 !px-1.5 font-mono text-[11px] tabular-nums"
            />
          </label>
        </div>
      )}

      {/* Lazy Susan specific controls + height quick-picks */}
      {spec.style === "lazySusan" && (
        <div className="space-y-1.5 rounded border border-slate-200/70 bg-slate-50/50 p-2 dark:border-white/[0.06] dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-mono">
            <span className="font-sans text-[10px] text-slate-400">Height refs:</span>
            {CORNER_REF_HEIGHT_SIZES.map((s) => (
              <button
                key={s.mm}
                type="button"
                onClick={() => onUpdateCabinet((c) => ({ ...c, height: s.mm }))}
                className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:border-sky-400 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
              >
                {s.label}·{s.mm}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={spec.lazySusanSpindleHole ?? false}
              onChange={(e) => patchSpec({ lazySusanSpindleHole: e.target.checked })}
              className="accent-sky-600"
            />
            Drill Lazy Susan center spindle bore (CNC)
          </label>
        </div>
      )}

      {/* Blind Base & LeMans door opening quick-picks (12" / 15" / 18") */}
      {isBlind && (
        <div className="space-y-1.5 rounded border border-slate-200/70 bg-slate-50/50 p-2 dark:border-white/[0.06] dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Door opening:</span>
            {CORNER_BLIND_DOOR_SIZES.map((s) => {
              const active = Math.abs((spec.doorOpeningMm ?? 381) - s.mm) < 4;
              return (
                <button
                  key={s.mm}
                  type="button"
                  onClick={() => patchSpec({ doorOpeningMm: s.mm })}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap shrink-0 ${
                    active
                      ? "border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-400/20 dark:text-sky-200"
                      : "border-slate-200 text-slate-600 dark:border-white/[0.1] dark:text-slate-300"
                  }`}
                >
                  {s.label} ({s.mm})
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="space-y-0.5">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">Filler (mm)</span>
              <input
                type="number"
                min={0}
                value={spec.fillerMm ?? 50}
                onChange={(e) => patchSpec({ fillerMm: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                className="inp !py-1 !px-1.5 font-mono text-[11px] tabular-nums"
              />
            </label>
            <div className="space-y-0.5">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">Blind panel</span>
              <div className="rounded border border-slate-200 bg-slate-100/70 px-1.5 py-1 font-mono text-[11px] tabular-nums text-slate-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-200">
                {resolved.blindInfo?.blindPanelMm ?? 0} mm
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Corner construction method toggle: W-33 vs H-33 (Izzat locked to H-33) */}
      {!isBlind && (
        <div className="rounded border border-slate-200/80 bg-slate-50/70 p-2 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Construction
            </span>
            <div className="inline-flex rounded border border-slate-200 bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#0b121e]">
              {(
                [
                  { id: "w-minus-33", label: "W−33", tip: "Sides full height; Top & Bottom inset by thickness" },
                  { id: "h-minus-33", label: "H−33", tip: "Top & Bottom full outer polygon; sides shortened by 2×T (H−33 at 16.5mm)" },
                ] as const
              ).map((m) => {
                const effectiveMethod = izzatCornerH33Locked ? "h-minus-33" : (spec.constructionMethod ?? "w-minus-33");
                const active = effectiveMethod === m.id;
                const lockedOut = Boolean(izzatCornerH33Locked && m.id === "w-minus-33");
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={lockedOut}
                    title={lockedOut ? "Izzat always uses H−33 for corner cabinets" : m.tip}
                    onClick={() => {
                      if (lockedOut) return;
                      patchSpec({ constructionMethod: m.id });
                    }}
                    className={`rounded px-2 py-0.5 font-mono text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? "bg-sky-600 text-white shadow-sm"
                        : lockedOut
                          ? "cursor-not-allowed text-slate-300 dark:text-slate-600"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
            {izzatCornerH33Locked
              ? "Izzat uses H−33 for corners · Top & Bottom full outer polygon · Sides = H − 2×T"
              : (spec.constructionMethod ?? "w-minus-33") === "h-minus-33"
                ? "Top & Bottom keep full outer polygon · Sides & walls = H − 2×T"
                : "Sides & walls keep full height · Top & Bottom inset by T"}
          </div>
          {(() => {
            const boxH = Math.max(40, Math.round((cab.height - kickH) * 10) / 10);
            const deduct2T = Math.round(bodyThk * 2 * 10) / 10;
            const sideH = Math.max(40, Math.round((boxH - deduct2T) * 10) / 10);
            const isH33 = izzatCornerH33Locked || (spec.constructionMethod ?? "w-minus-33") === "h-minus-33";
            const plyBack = cab.backMaterial === "plywood";
            // Live cross-section schematic (side elevation of carcass joint: top/bottom vs side walls)
            const topBotColor = isH33 ? "#0284c7" : "#64748b";
            const topBotFill = isH33 ? "rgba(14,165,233,0.34)" : "rgba(100,116,139,0.22)";
            const sideColor = isH33 ? "#d97706" : "#059669";
            const sideFill = isH33 ? "rgba(245,158,11,0.28)" : "rgba(16,185,129,0.26)";
            return (
              <div className="mt-1.5 flex items-center gap-2 rounded border border-slate-200/70 bg-white/85 p-1.5 dark:border-white/[0.06] dark:bg-[#0b121e]/70">
                <svg
                  viewBox="0 0 116 68"
                  className="h-[58px] w-[100px] shrink-0"
                  role="img"
                  aria-label={isH33 ? "H minus 33 section diagram: full top and bottom capping shortened sides" : "W minus 33 section diagram: full height sides clamping inset top and bottom"}
                >
                  {isH33 ? (
                    <>
                      {/* Full outer Top & Bottom panels */}
                      <rect x="10" y="10" width="66" height="8" rx="1" fill={topBotFill} stroke={topBotColor} strokeWidth="1.2" />
                      <rect x="10" y="50" width="66" height="8" rx="1" fill={topBotFill} stroke={topBotColor} strokeWidth="1.2" />
                      {/* Shortened side walls between Top & Bottom */}
                      <rect x="10" y="18" width="8" height="32" rx="1" fill={sideFill} stroke={sideColor} strokeWidth="1.2" />
                      <rect x="68" y="18" width="8" height="32" rx="1" fill={sideFill} stroke={sideColor} strokeWidth="1.2" />
                      {/* Dimension bracket showing BH - 2xT */}
                      <line x1="84" y1="18" x2="84" y2="50" stroke={sideColor} strokeWidth="1" />
                      <line x1="80" y1="18" x2="88" y2="18" stroke={sideColor} strokeWidth="1" />
                      <line x1="80" y1="50" x2="88" y2="50" stroke={sideColor} strokeWidth="1" />
                      <text x="90" y="36" fontSize="6.5" fontWeight="700" fill={sideColor} fontFamily="JetBrains Mono, monospace">−2T</text>
                      <text x="43" y="6.8" textAnchor="middle" fontSize="6" fontWeight="700" fill={topBotColor} fontFamily="JetBrains Mono, monospace">FULL OUTER</text>
                      <text x="43" y="65.2" textAnchor="middle" fontSize="6" fontWeight="700" fill={topBotColor} fontFamily="JetBrains Mono, monospace">T = {bodyThk}</text>
                    </>
                  ) : (
                    <>
                      {/* Full height outer side walls */}
                      <rect x="10" y="10" width="8" height="48" rx="1" fill={sideFill} stroke={sideColor} strokeWidth="1.2" />
                      <rect x="68" y="10" width="8" height="48" rx="1" fill={sideFill} stroke={sideColor} strokeWidth="1.2" />
                      {/* Inset Top & Bottom panels trapped between sides */}
                      <rect x="18" y="10" width="50" height="8" rx="1" fill={topBotFill} stroke={topBotColor} strokeWidth="1.2" />
                      <rect x="18" y="50" width="50" height="8" rx="1" fill={topBotFill} stroke={topBotColor} strokeWidth="1.2" />
                      {/* Dimension bracket showing full BH */}
                      <line x1="84" y1="10" x2="84" y2="58" stroke={sideColor} strokeWidth="1" />
                      <line x1="80" y1="10" x2="88" y2="10" stroke={sideColor} strokeWidth="1" />
                      <line x1="80" y1="58" x2="88" y2="58" stroke={sideColor} strokeWidth="1" />
                      <text x="90" y="36" fontSize="6.5" fontWeight="700" fill={sideColor} fontFamily="JetBrains Mono, monospace">FULL</text>
                      <text x="43" y="6.8" textAnchor="middle" fontSize="6" fontWeight="700" fill={topBotColor} fontFamily="JetBrains Mono, monospace">INSET −T</text>
                      <text x="43" y="65.2" textAnchor="middle" fontSize="6" fontWeight="700" fill={sideColor} fontFamily="JetBrains Mono, monospace">SIDES = BH</text>
                    </>
                  )}
                </svg>
                <div className="min-w-0 flex-1 space-y-0.5 font-mono text-[9.5px] tabular-nums text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="text-slate-400">Top/Bot:</span>{" "}
                    {isH33
                      ? `${Math.round(resolved.w)}×${Math.round(resolved.d)} outer`
                      : `inset −${bodyThk} / −${plyBack ? bodyThk : backThk}`}
                  </div>
                  <div>
                    <span className="text-slate-400">Side/Wall:</span>{" "}
                    {isH33 ? `${sideH}mm (BH−${deduct2T})` : `${boxH}mm (full)`}
                  </div>
                  {!plyBack && (
                    <div className="text-[9px] text-slate-500 dark:text-slate-400">
                      Back ({backThk}mm): {Math.max(20, Math.round((boxH - 2) * 10) / 10)}mm H (−2)
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Sync scope toggle + Free-draw launch button */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <select
          aria-label="Corner update scope"
          value={spec.syncScope ?? "full"}
          onChange={(e) => patchSpec({ syncScope: e.target.value as "full" | "top-bottom-only" })}
          className="inp !py-1 !text-[10.5px] min-w-0 flex-1"
        >
          <option value="full">Sync: Top/Bot + Shelves + Backs</option>
          <option value="top-bottom-only">Sync: Top & Bottom only</option>
        </select>
        <button
          type="button"
          onClick={() => setEditorOpen(true)}
          className="inline-flex items-center gap-1.5 rounded bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
        >
          <PencilRuler size={12} /> Easy Shape &amp; Chamfer
        </button>
      </div>

      {/* Note about kick height */}
      {kickH > 0 && (
        <div className="text-[10px] text-slate-400">
          Toe kick plinth adjusts automatically to the {resolved.sideCount}-sided footprint.
        </div>
      )}

      {editorOpen && (
        <CornerShapeEditorModal
          cab={cab}
          sheetW={sheetW}
          sheetH={sheetH}
          onClose={() => setEditorOpen(false)}
          onApply={(nextSpec, nextW, nextD, opts) => {
            onUpdateCabinet((c) => ({
              ...c,
              width: nextW,
              depth: nextD,
              hasFronts: opts?.openFront ? false : c.hasFronts,
              rows: opts?.openFront
                ? c.rows.map((r) => ({ ...r, columns: r.columns.map((col) => ({ ...col, door: null })) }))
                : c.rows,
              cornerSpec: nextSpec,
            }));
            setEditorOpen(false);
          }}
        />
      )}
    </div>
  );
};
