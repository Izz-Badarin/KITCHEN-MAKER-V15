import React, { useEffect, useState } from "react";
import { AlertTriangle, Equal } from "lucide-react";
import type { CornerCabinetSpec } from "../types";
import {
  computeCornerCalcSummary,
  mmToInchLabel,
  solveManualE3,
  solveManualE6,
} from "../lib/cornerGeometry";

interface Props {
  spec: CornerCabinetSpec;
  onPatch: (patch: Partial<CornerCabinetSpec>) => void;
  compact?: boolean;
}

/**
 * Buffered numeric input so typing "210", clearing a field, or entering decimals
 * never snaps mid-keystroke. Commits on Enter, blur, or immediately when valid.
 */
const BufferedNum: React.FC<{
  value: number;
  min: number;
  max?: number;
  decimals?: number;
  className?: string;
  ariaLabel?: string;
  onCommit: (val: number) => void;
}> = ({ value, min, max, decimals = 0, className = "", ariaLabel, onCommit }) => {
  const fmt = (n: number) => (decimals > 0 ? Number(n.toFixed(decimals)).toString() : String(Math.round(n)));
  const [draft, setDraft] = useState<string>(fmt(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(fmt(value));
  }, [value, focused]);

  const tryCommit = (raw: string, clampStrict: boolean) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      if (clampStrict) setDraft(fmt(value));
      return;
    }
    if (!clampStrict && parsed < min) return;
    let next = Math.max(min, parsed);
    if (max !== undefined) next = Math.min(max, next);
    next = decimals > 0 ? Math.round(next * Math.pow(10, decimals)) / Math.pow(10, decimals) : Math.round(next);
    if (clampStrict) setDraft(fmt(next));
    onCommit(next);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() !== "") tryCommit(raw, false);
      }}
      onBlur={() => {
        setFocused(false);
        tryCommit(draft, true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          tryCommit(draft, true);
          (e.target as HTMLInputElement).blur();
        }
        if (e.key === "Escape") {
          setDraft(fmt(value));
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={className}
    />
  );
};

/**
 * Shared free-entry corner calculator used in BOTH the Cabinet Editor sidebar
 * and the Corner Cabinet Studio modal.
 *
 * Canonical edge numbering (6-sided Diagonal corner):
 *   e1 = straight back wall top/right  | e2 = return depth right
 *   e3 = front diagonal (Auto / Manual)| e4 = return depth left/bottom
 *   e5 = straight back wall left       | e6 = back chamfer (Auto / Manual)
 */
export const CornerSideCalcFields: React.FC<Props> = ({ spec, onPatch, compact = false }) => {
  const calc = computeCornerCalcSummary(spec);
  const isL = spec.style === "lazySusan" || spec.style === "magic";
  const chamferOn = calc.hasBackChamfer;
  const maxStraightL = isL ? Math.max(20, calc.totalLeftMm - calc.returnRightMm - 20) : Math.max(20, calc.totalLeftMm - 20);
  const maxStraightR = isL ? Math.max(20, calc.totalRightMm - calc.returnLeftMm - 20) : Math.max(20, calc.totalRightMm - 20);

  const toggleChamfer = (enable: boolean) => {
    if (!enable) {
      onPatch({
        backChamferMm: 0,
        backLeftStraightMm: calc.totalLeftMm,
        backRightStraightMm: calc.totalRightMm,
        manualSide6Mm: undefined,
      });
    } else {
      const defCut = isL
        ? Math.min(210, Math.max(50, Math.round(Math.min(calc.totalLeftMm - calc.returnRightMm, calc.totalRightMm - calc.returnLeftMm) * 0.45)))
        : Math.max(50, Math.min(600, Math.round(Math.min(calc.totalLeftMm, calc.totalRightMm) - 210)));
      onPatch({
        backChamferMm: defCut,
        backLeftStraightMm: Math.max(20, calc.totalLeftMm - defCut),
        backRightStraightMm: Math.max(20, calc.totalRightMm - defCut),
        manualSide6Mm: undefined,
      });
    }
  };

  // Editing Total W / Total D clears manual e3/e6 overrides so Total always wins cleanly
  const setTotalW = (nextW: number) => {
    const w = Math.max(isL ? 260 : 120, Math.round(nextW));
    if (chamferOn) {
      const keepE1 = Math.max(20, Math.min(w - 20, calc.straightRightMm));
      onPatch({
        backRightMm: w,
        backRightStraightMm: keepE1,
        backChamferMm: Math.max(w - keepE1, calc.cutbackLeftMm),
        manualSide3Mm: undefined,
        manualSide6Mm: undefined,
      });
    } else {
      onPatch({ backRightMm: w, backRightStraightMm: w, manualSide3Mm: undefined, manualSide6Mm: undefined });
    }
  };

  const setTotalD = (nextD: number) => {
    const d = Math.max(isL ? 260 : 120, Math.round(nextD));
    if (chamferOn) {
      const keepE5 = Math.max(20, Math.min(d - 20, calc.straightLeftMm));
      onPatch({
        backLeftMm: d,
        backLeftStraightMm: keepE5,
        backChamferMm: Math.max(calc.cutbackRightMm, d - keepE5),
        manualSide3Mm: undefined,
        manualSide6Mm: undefined,
      });
    } else {
      onPatch({ backLeftMm: d, backLeftStraightMm: d, manualSide3Mm: undefined, manualSide6Mm: undefined });
    }
  };

  // Editing e1 (straight top/right) or e5 (straight left)
  const setE1 = (val: number) => {
    const s = Math.max(20, Math.round(val));
    if (calc.isE6Manual && chamferOn) {
      // Preserve back cutback cR -> Total W follows e1 + cR
      const nextW = s + Math.max(20, calc.cutbackRightMm);
      onPatch({
        backRightStraightMm: s,
        backRightMm: nextW,
        backChamferMm: Math.max(nextW - s, calc.cutbackLeftMm),
      });
      return;
    }
    if (chamferOn) {
      const nextW = Math.max(calc.totalRightMm, s + 20);
      const cut = Math.max(0, nextW - s);
      onPatch({
        backRightMm: nextW,
        backRightStraightMm: s,
        backChamferMm: Math.max(cut, calc.cutbackLeftMm),
      });
    } else {
      onPatch({ backRightMm: s, backRightStraightMm: s, manualSide3Mm: undefined });
    }
  };

  const setE5 = (val: number) => {
    const s = Math.max(20, Math.round(val));
    if (calc.isE6Manual && chamferOn) {
      const nextD = s + Math.max(20, calc.cutbackLeftMm);
      onPatch({
        backLeftStraightMm: s,
        backLeftMm: nextD,
        backChamferMm: Math.max(calc.cutbackRightMm, nextD - s),
      });
      return;
    }
    if (chamferOn) {
      const nextD = Math.max(calc.totalLeftMm, s + 20);
      const cut = Math.max(0, nextD - s);
      onPatch({
        backLeftMm: nextD,
        backLeftStraightMm: s,
        backChamferMm: Math.max(calc.cutbackRightMm, cut),
      });
    } else {
      onPatch({ backLeftMm: s, backLeftStraightMm: s, manualSide3Mm: undefined });
    }
  };

  // Editing e2 (return right) or e4 (return left/bottom)
  const setE2 = (val: number) => {
    const v = Math.max(40, Math.round(val));
    if (calc.isE3Manual && !isL) {
      const dy = Math.max(20, calc.totalLeftMm - calc.returnRightMm);
      const nextD = Math.max(120, v + dy);
      onPatch({
        returnDepthRightMm: v,
        backLeftMm: nextD,
        backLeftStraightMm: chamferOn ? Math.min(nextD - 20, calc.straightLeftMm) : nextD,
      });
      return;
    }
    onPatch({ returnDepthRightMm: v });
  };

  const setE4 = (val: number) => {
    const v = Math.max(40, Math.round(val));
    if (calc.isE3Manual && !isL) {
      const dx = Math.max(20, calc.totalRightMm - calc.returnLeftMm);
      const nextW = Math.max(120, v + dx);
      onPatch({
        returnDepthLeftMm: v,
        returnDepthMm: v,
        backRightMm: nextW,
        backRightStraightMm: chamferOn ? Math.min(nextW - 20, calc.straightRightMm) : nextW,
      });
      return;
    }
    onPatch({ returnDepthLeftMm: v, returnDepthMm: v });
  };

  const matchE5ToE1 = () => {
    const nextD = calc.totalRightMm;
    onPatch({
      backLeftMm: nextD,
      backLeftStraightMm: calc.straightRightMm,
      backChamferMm: calc.cutbackRightMm,
    });
  };

  const matchE4ToE2 = () => {
    onPatch({
      returnDepthMm: calc.returnRightMm,
      returnDepthLeftMm: calc.returnRightMm,
      returnDepthRightMm: calc.returnRightMm,
    });
  };

  const matchTotalDToW = () => {
    setTotalD(calc.totalRightMm);
  };

  const lblCls = compact ? "text-[10px]" : "text-[10.5px]";
  const inpCls = `inp font-mono tabular-nums ${compact ? "!py-1 !px-1.5 text-[11px]" : "!py-1 !px-2 text-[11.5px]"}`;

  return (
    <div className="space-y-2">
      {/* Back Chamfer Toggle */}
      <div className="flex items-center justify-between gap-2 rounded border border-slate-200/80 bg-slate-50/70 px-2 py-1.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
        <span className={`${lblCls} font-semibold text-slate-700 dark:text-slate-200`}>
          Back Corner Chamfer
        </span>
        <div className="flex rounded border border-slate-200 bg-white p-0.5 text-[10px] font-medium dark:border-white/[0.1] dark:bg-[#09111e]">
          <button
            type="button"
            onClick={() => toggleChamfer(false)}
            className={`rounded px-2 py-0.5 whitespace-nowrap shrink-0 ${
              !chamferOn
                ? "bg-sky-600 text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            Off ({isL ? "6" : "5"})
          </button>
          <button
            type="button"
            onClick={() => toggleChamfer(true)}
            className={`rounded px-2 py-0.5 whitespace-nowrap shrink-0 ${
              chamferOn
                ? "bg-amber-600 text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            On ({isL ? "7" : "6"})
          </button>
        </div>
      </div>

      {/* Overall Total W × D */}
      <div className="rounded border border-slate-200/80 bg-white/70 p-2 space-y-1.5 dark:border-white/[0.08] dark:bg-[#09111e]/60">
        <div className="flex items-center justify-between">
          <span className={`${lblCls} font-semibold text-slate-700 dark:text-slate-200`}>
            Total Size (W × D)
          </span>
          <button
            type="button"
            onClick={matchTotalDToW}
            title="Make Total D equal Total W"
            className="inline-flex items-center gap-0.5 rounded border border-slate-200 px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 hover:border-sky-400 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
          >
            <Equal size={9} /> Square
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="space-y-0.5">
            <span className="block text-[9.5px] text-slate-500 dark:text-slate-400">
              Total W <span className="font-mono opacity-70">{mmToInchLabel(calc.totalRightMm)}</span>
            </span>
            <BufferedNum
              value={calc.totalRightMm}
              min={isL ? 260 : 120}
              ariaLabel="Total width"
              onCommit={setTotalW}
              className={inpCls}
            />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[9.5px] text-slate-500 dark:text-slate-400">
              Total D <span className="font-mono opacity-70">{mmToInchLabel(calc.totalLeftMm)}</span>
            </span>
            <BufferedNum
              value={calc.totalLeftMm}
              min={isL ? 260 : 120}
              ariaLabel="Total depth"
              onCommit={setTotalD}
              className={inpCls}
            />
          </label>
        </div>
      </div>

      {/* e1 & e5: Free straight back wall segments */}
      <div className="rounded border border-slate-200/80 bg-white/70 p-2 space-y-1.5 dark:border-white/[0.08] dark:bg-[#09111e]/60">
        <div className="flex items-center justify-between">
          <span className={`${lblCls} font-semibold text-slate-700 dark:text-slate-200`}>
            e1 &amp; e5 · Straight Back Walls
          </span>
          <button
            type="button"
            onClick={matchE5ToE1}
            title="Copy e1 into e5"
            className="inline-flex items-center gap-0.5 rounded border border-slate-200 px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 hover:border-sky-400 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
          >
            <Equal size={9} /> e5 = e1
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-medium text-sky-700 dark:text-sky-300">
              e1 (Top/R) {chamferOn && <span className="font-mono text-slate-400">cut {calc.cutbackRightMm}</span>}
            </span>
            <BufferedNum
              value={calc.straightRightMm}
              min={20}
              max={isL ? maxStraightR : undefined}
              ariaLabel="e1 straight wall"
              onCommit={setE1}
              className={inpCls}
            />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-medium text-sky-700 dark:text-sky-300">
              e5 (Left) {chamferOn && <span className="font-mono text-slate-400">cut {calc.cutbackLeftMm}</span>}
            </span>
            <BufferedNum
              value={calc.straightLeftMm}
              min={20}
              max={isL ? maxStraightL : undefined}
              ariaLabel="e5 straight wall"
              onCommit={setE5}
              className={inpCls}
            />
          </label>
        </div>
        {chamferOn && (
          <div className="flex items-center justify-between font-mono text-[9.5px] tabular-nums text-slate-500 dark:text-slate-400">
            <span>e1: {calc.straightRightMm} + {calc.cutbackRightMm} = {calc.totalRightMm}</span>
            <span>e5: {calc.straightLeftMm} + {calc.cutbackLeftMm} = {calc.totalLeftMm}</span>
          </div>
        )}
      </div>

      {/* e2 & e4: Separate Return Depths */}
      <div className="rounded border border-slate-200/80 bg-white/70 p-2 space-y-1.5 dark:border-white/[0.08] dark:bg-[#09111e]/60">
        <div className="flex items-center justify-between">
          <span className={`${lblCls} font-semibold text-slate-700 dark:text-slate-200`}>
            e2 &amp; e4 · Return Depths
          </span>
          <button
            type="button"
            onClick={matchE4ToE2}
            title="Copy e2 into e4"
            className="inline-flex items-center gap-0.5 rounded border border-slate-200 px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 hover:border-sky-400 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-white/[0.1] dark:text-slate-300"
          >
            <Equal size={9} /> e4 = e2
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-medium text-sky-700 dark:text-sky-300">
              e2 (Right) <span className="font-mono text-slate-400">{mmToInchLabel(calc.returnRightMm)}</span>
            </span>
            <BufferedNum
              value={calc.returnRightMm}
              min={40}
              ariaLabel="e2 return depth right"
              onCommit={setE2}
              className={inpCls}
            />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[9.5px] font-medium text-sky-700 dark:text-sky-300">
              e4 (Bottom/L) <span className="font-mono text-slate-400">{mmToInchLabel(calc.returnLeftMm)}</span>
            </span>
            <BufferedNum
              value={calc.returnLeftMm}
              min={40}
              ariaLabel="e4 return depth left"
              onCommit={setE4}
              className={inpCls}
            />
          </label>
        </div>
      </div>

      {/* e3 & e6: Auto or Manual (Manual keeps e1,e2,e4,e5 fixed and adjusts Total W × D) */}
      <div className="space-y-1.5">
        {/* e3 Front Diagonal */}
        <div
          className={`rounded border px-2 py-1.5 space-y-1 ${
            calc.isE3Manual
              ? "border-amber-400/70 bg-amber-50/75 dark:border-amber-500/40 dark:bg-amber-950/25"
              : "border-emerald-400/70 bg-emerald-50/80 dark:border-emerald-500/40 dark:bg-emerald-950/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10.5px] font-semibold ${
                calc.isE3Manual
                  ? "text-amber-900 dark:text-amber-200"
                  : "text-emerald-900 dark:text-emerald-200"
              }`}
            >
              e3 · {isL ? "Front Opening" : "Front Diagonal"}
            </span>
            {!isL && (
              <div className="flex rounded border border-slate-300/80 bg-white/80 p-0.5 text-[9.5px] font-medium dark:border-white/[0.12] dark:bg-[#09111e]">
                <button
                  type="button"
                  onClick={() => onPatch({ manualSide3Mm: undefined })}
                  className={`rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 ${
                    !calc.isE3Manual ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => onPatch({ manualSide3Mm: calc.autoSide5Mm })}
                  className={`rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 ${
                    calc.isE3Manual ? "bg-amber-600 text-white" : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Manual
                </button>
              </div>
            )}
          </div>
          {!calc.isE3Manual || isL ? (
            <div className="flex items-center justify-between font-mono text-[11.5px] font-bold tabular-nums text-emerald-900 dark:text-emerald-100">
              <span className="font-sans text-[9.5px] font-normal opacity-80">Calculated live</span>
              <span>
                {isL
                  ? `${calc.totalRightMm - calc.returnLeftMm} + ${calc.totalLeftMm - calc.returnRightMm} mm`
                  : `${calc.autoSide5Mm.toFixed(1)} mm`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <BufferedNum
                value={calc.autoSide5Mm}
                min={40}
                decimals={1}
                ariaLabel="Manual e3 length"
                onCommit={(target) => onPatch(solveManualE3(spec, target))}
                className={`${inpCls} flex-1`}
              />
              <span className="text-[10px] font-mono text-amber-800 dark:text-amber-300 shrink-0">mm · adjusts Total</span>
            </div>
          )}
        </div>

        {/* e6 Back Chamfer */}
        {chamferOn && (
          <div
            className={`rounded border px-2 py-1.5 space-y-1 ${
              calc.isE6Manual
                ? "border-amber-400/70 bg-amber-50/75 dark:border-amber-500/40 dark:bg-amber-950/25"
                : "border-emerald-400/70 bg-emerald-50/80 dark:border-emerald-500/40 dark:bg-emerald-950/35"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[10.5px] font-semibold ${
                  calc.isE6Manual
                    ? "text-amber-900 dark:text-amber-200"
                    : "text-emerald-900 dark:text-emerald-200"
                }`}
              >
                e6 · Back Chamfer
              </span>
              {!isL && (
                <div className="flex rounded border border-slate-300/80 bg-white/80 p-0.5 text-[9.5px] font-medium dark:border-white/[0.12] dark:bg-[#09111e]">
                  <button
                    type="button"
                    onClick={() => onPatch({ manualSide6Mm: undefined })}
                    className={`rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 ${
                      !calc.isE6Manual ? "bg-emerald-600 text-white" : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => onPatch({ manualSide6Mm: calc.autoSide6Mm })}
                    className={`rounded px-1.5 py-0.5 whitespace-nowrap shrink-0 ${
                      calc.isE6Manual ? "bg-amber-600 text-white" : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Manual
                  </button>
                </div>
              )}
            </div>
            {!calc.isE6Manual || isL ? (
              <div className="flex items-center justify-between font-mono text-[11.5px] font-bold tabular-nums text-emerald-900 dark:text-emerald-100">
                <span className="font-sans text-[9.5px] font-normal opacity-80">Calculated live</span>
                <span>{calc.autoSide6Mm.toFixed(1)} mm</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <BufferedNum
                  value={calc.autoSide6Mm}
                  min={30}
                  decimals={1}
                  ariaLabel="Manual e6 length"
                  onCommit={(target) => onPatch(solveManualE6(spec, target))}
                  className={`${inpCls} flex-1`}
                />
                <span className="text-[10px] font-mono text-amber-800 dark:text-amber-300 shrink-0">mm · adjusts Total</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Non-blocking clearance warning (never overwrites user's typed number) */}
      {calc.hasOverlapWarning && (
        <div className="flex items-start gap-1.5 rounded border border-red-300 bg-red-50/90 px-2 py-1.5 text-[10px] text-red-800 dark:border-red-500/40 dark:bg-red-950/35 dark:text-red-200">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          <span>
            Back chamfer (<strong>e6</strong>) is {calc.diagonalClearanceMm < 0 ? "crossing" : "very close to"} the front diagonal (<strong>e3</strong>) ({calc.diagonalClearanceMm.toFixed(0)} mm gap). Increase Total or reduce cutback/returns.
          </span>
        </div>
      )}
    </div>
  );
};
