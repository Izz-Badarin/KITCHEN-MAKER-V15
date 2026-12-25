import { useEffect, useRef, useState } from "react";
import { LayoutGrid, X } from "lucide-react";
import { resolveGridColumns, type GridArrangeOptions } from "../lib/cabinetGroups";
import { Btn } from "./ui";

export function ArrangeGridPopover({
  targetCount,
  scopeLabel,
  onApply,
  buttonSize = "sm",
  buttonLabel = "Arrange Grid",
  defaultGapX = 120,
  defaultGapY = 250,
}: {
  targetCount: number;
  scopeLabel: string;
  onApply: (options: GridArrangeOptions) => void;
  buttonSize?: "sm" | "md";
  buttonLabel?: string;
  defaultGapX?: number;
  defaultGapY?: number;
}) {
  const [open, setOpen] = useState(false);
  const [columnsMode, setColumnsMode] = useState<"auto" | number>("auto");
  const [gapXMm, setGapXMm] = useState(defaultGapX);
  const [gapYMm, setGapYMm] = useState(defaultGapY);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const cols = resolveGridColumns(targetCount, columnsMode);
  const rows = targetCount > 0 ? Math.ceil(targetCount / cols) : 0;

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <Btn
        size={buttonSize}
        variant={open ? "primary" : "default"}
        disabled={targetCount === 0}
        onClick={() => setOpen((v) => !v)}
        title={`Arrange ${scopeLabel} into rows and columns with spacing`}
      >
        <LayoutGrid size={12} /> {buttonLabel}
      </Btn>

      {open && (
        <div
          role="dialog"
          aria-label="Arrange cabinets on a grid"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-[264px] rounded-[6px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0d1624] p-3 shadow-xl text-[11px]"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-semibold text-ink-100">Arrange on Grid</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100 cursor-pointer"
              aria-label="Close grid arrangement popover"
            >
              <X size={13} />
            </button>
          </div>

          <div className="mb-2.5 text-[10.5px] text-ink-400">
            Scope: <span className="font-medium text-ink-200">{scopeLabel}</span> ·{" "}
            <span className="font-mono tabular-nums">{targetCount}</span> cab{targetCount === 1 ? "" : "s"}
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between gap-2">
              <span className="text-ink-300">Columns</span>
              <select
                value={columnsMode === "auto" ? "auto" : String(columnsMode)}
                onChange={(e) => {
                  const v = e.target.value;
                  setColumnsMode(v === "auto" ? "auto" : Math.max(1, Math.min(12, Number(v))));
                }}
                className="inp !w-[112px] !py-1 !px-2 text-[11px] font-mono tabular-nums"
              >
                <option value="auto">Auto ({resolveGridColumns(targetCount, "auto")})</option>
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} {n === 1 ? "column" : "columns"}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span className="text-ink-300">Horizontal gap</span>
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={10}
                  value={gapXMm}
                  onChange={(e) => setGapXMm(Math.max(0, Number(e.target.value) || 0))}
                  className="inp !w-[86px] !py-1 !px-2 text-[11px] font-mono tabular-nums text-right"
                />
                <span className="text-[10px] text-ink-500">mm</span>
              </span>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span className="text-ink-300">Vertical gap</span>
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={10}
                  value={gapYMm}
                  onChange={(e) => setGapYMm(Math.max(0, Number(e.target.value) || 0))}
                  className="inp !w-[86px] !py-1 !px-2 text-[11px] font-mono tabular-nums text-right"
                />
                <span className="text-[10px] text-ink-500">mm</span>
              </span>
            </label>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-200 dark:border-white/[0.08] pt-2.5">
            <span className="font-mono tabular-nums text-[10.5px] text-ink-400">
              {rows} row{rows === 1 ? "" : "s"} × {cols} col{cols === 1 ? "" : "s"}
            </span>
            <Btn
              size="sm"
              variant="primary"
              disabled={targetCount === 0}
              onClick={() => {
                onApply({ columns: columnsMode, gapXMm, gapYMm });
                setOpen(false);
              }}
            >
              Apply Grid
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
