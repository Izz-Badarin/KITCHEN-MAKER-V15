import { useState } from "react";
import { Copy, Layers, Plus, Trash2, X } from "lucide-react";
import type { Cabinet, CabinetType, Settings } from "../types";
import { DEFAULT_DIMS, makeCabinet, TYPE_META, uid } from "../lib/defaults";
import { Btn, Chip, Num } from "./ui";

interface PackRow {
  id: string;
  name: string;
  type: CabinetType;
  w: number;
  boxH: number;
  kickH: number;
  d: number;
  qty: number;
}

const blank = (type: CabinetType = "custom", defaultKick = 100): PackRow => ({
  id: uid(),
  name: "",
  type,
  w: TYPE_META[type].dims[0] ?? DEFAULT_DIMS[0],
  boxH: TYPE_META[type].dims[1] ?? DEFAULT_DIMS[1],
  kickH: TYPE_META[type].kick ? defaultKick : 0,
  d: TYPE_META[type].dims[2] ?? DEFAULT_DIMS[2],
  qty: 1,
});

/** Popup table for entering a whole pack of cabinets at once. */
export function PackDialog({
  open,
  onClose,
  onAdd,
  settings,
  startIndex,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (cabs: Cabinet[]) => void;
  settings: Settings;
  startIndex: number;
}) {
  const [rows, setRows] = useState<PackRow[]>(() => [
    blank("custom", settings.kickHeight),
    blank("custom", settings.kickHeight),
    blank("custom", settings.kickHeight),
  ]);

  if (!open) return null;

  const patch = (id: string, p: Partial<PackRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const valid = rows.filter((r) => r.w > 0 && r.boxH > 0 && r.d > 0 && r.qty > 0);
  const totalUnits = valid.reduce((a, r) => a + Math.round(r.qty), 0);

  const submit = () => {
    let n = startIndex;
    const cabs = valid.map((r) => {
      const nm = r.name.trim() || `${TYPE_META[r.type].label}-${String(++n).padStart(2, "0")}`;
      const effKick = TYPE_META[r.type].kick ? Math.max(0, Math.round(r.kickH * 10) / 10) : 0;
      const totalH = Math.max(120, Math.round(r.boxH + effKick));
      const c = makeCabinet(r.type, r.w, totalH, r.d, nm, settings, {
        kickHeight: effKick,
        hasToeKick: effKick > 0,
      });
      c.qty = Math.max(1, Math.round(r.qty));
      return c;
    });
    if (cabs.length) onAdd(cabs);
    setRows([
      blank("custom", settings.kickHeight),
      blank("custom", settings.kickHeight),
      blank("custom", settings.kickHeight),
    ]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/70 dark:bg-ink-950/88" onClick={onClose} />
      <div className="card relative z-10 w-full max-w-[960px] max-h-[90dvh] overflow-hidden flex flex-col p-5 anim-rise shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div>
            <h2 className="card-h"><Layers size={17} className="text-sky-600 dark:text-sky-400" /> Add Pack of Cabinets</h2>
            <p className="hint mt-1">Enter Box Height and Toe Kick (0 or blank = no toe kick) — Total Height = Box + Kick.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-ink-100">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-auto overscroll-contain rounded-xl border border-slate-200 dark:border-white/[0.07]">
          <table className="tbl w-full min-w-[840px]">
            <thead className="sticky top-0 bg-ink-850 dark:bg-ink-900 z-10">
              <tr>
                <th className="w-8">#</th>
                <th>Name (optional)</th>
                <th>Type</th>
                <th className="!text-right w-[82px]">W (mm)</th>
                <th className="!text-right w-[86px]">Box H</th>
                <th className="!text-right w-[82px]">Kick</th>
                <th className="!text-right w-[82px]">D (mm)</th>
                <th className="!text-right w-[74px]">Total H</th>
                <th className="!text-right w-[68px]">Qty</th>
                <th className="w-[70px]"></th>
              </tr>
            </thead>
            <tbody className="bg-ink-850/60">
              {rows.map((r, i) => {
                const effKick = TYPE_META[r.type].kick ? Math.max(0, Math.round(r.kickH * 10) / 10) : 0;
                const totalH = Math.round(r.boxH + effKick);
                return (
                <tr key={r.id}>
                  <td className="text-ink-500">{i + 1}</td>
                  <td>
                    <input
                      className="inp !py-1 !px-2 text-[12.5px]"
                      value={r.name}
                      placeholder={`${TYPE_META[r.type].label}-${String(startIndex + i + 1).padStart(2, "0")}`}
                      onChange={(e) => patch(r.id, { name: e.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      className="inp !py-1 !px-2 text-[12.5px] !w-[144px]"
                      value={r.type}
                      onChange={(e) => {
                        const type = e.target.value as CabinetType;
                        const [w, h, d] = TYPE_META[type].dims;
                        patch(r.id, { type, w, boxH: h, kickH: TYPE_META[type].kick ? settings.kickHeight : 0, d });
                      }}
                    >
                      {Object.entries(TYPE_META).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                  </td>
                  <td><Num className="!py-1 !px-2 !text-right" min={120} value={r.w} onChange={(v) => patch(r.id, { w: v })} /></td>
                  <td><Num className="!py-1 !px-2 !text-right" min={80} value={r.boxH} onChange={(v) => patch(r.id, { boxH: v })} /></td>
                  <td>
                    <Num
                      className="!py-1 !px-2 !text-right"
                      min={0}
                      allowEmptyZero
                      placeholder="0"
                      disabled={!TYPE_META[r.type].kick}
                      value={effKick}
                      onChange={(v) => patch(r.id, { kickH: Math.max(0, v) })}
                    />
                  </td>
                  <td><Num className="!py-1 !px-2 !text-right" min={50} value={r.d} onChange={(v) => patch(r.id, { d: v })} /></td>
                  <td className="text-right font-mono text-[11.5px] tabular-nums text-sky-700 dark:text-sky-300">{totalH}</td>
                  <td><Num className="!py-1 !px-2 !text-right" value={r.qty} onChange={(v) => patch(r.id, { qty: Math.max(1, Math.round(v)) })} /></td>
                  <td>
                    <div className="flex gap-1">
                      <Btn size="sm" title="Duplicate row" onClick={() => setRows((rs) => {
                        const k = rs.findIndex((x) => x.id === r.id);
                        const copy = { ...r, id: uid(), name: "" };
                        return [...rs.slice(0, k + 1), copy, ...rs.slice(k + 1)];
                      })}>
                        <Copy size={11} />
                      </Btn>
                      <Btn size="sm" variant="danger" title="Remove row" disabled={rows.length <= 1} onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.id !== r.id) : rs))}>
                        <Trash2 size={11} />
                      </Btn>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Btn size="sm" onClick={() => setRows((rs) => [...rs, blank(rs.at(-1)?.type ?? "custom", settings.kickHeight)])}>
              <Plus size={13} /> Add row
            </Btn>
            <Btn
              size="sm"
              onClick={() =>
                setRows([
                  blank("custom", settings.kickHeight),
                  blank("custom", settings.kickHeight),
                  blank("custom", settings.kickHeight),
                ])
              }
            >
              Reset
            </Btn>
            <Chip tone="amber">{valid.length} lines</Chip>
            <Chip tone="green">{totalUnits} units</Chip>
          </div>
          <div className="flex gap-2">
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn variant="ok" onClick={submit} disabled={valid.length === 0}>
              <Plus size={15} /> Create {valid.length} cabinet{valid.length === 1 ? "" : "s"}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
