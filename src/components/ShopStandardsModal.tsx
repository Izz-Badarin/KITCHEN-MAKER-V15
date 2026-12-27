import { Fragment, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Printer, Ruler, X } from "lucide-react";
import type { MachineToolProfile, Settings } from "../types";
import {
  ATC_SHELF_DRAWER_HOLE_DEPTH,
  IZZAT_MACHINE_PROFILE_ID,
  QARNAWI_MACHINE_PROFILE_ID,
  createIzzat12ToolPreset,
  createQarnawi20ToolPreset,
} from "../lib/atcTools";
import { IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "../lib/polyboard";
import { IZZAT_USER_NAME, QARNAWI_USER_NAME } from "../lib/users";
import { Btn } from "./ui";
import { emitToast } from "../lib/toast";

interface ShopStandardsModalProps {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  activeUserName?: string;
}

function summarizeTools(profile: MachineToolProfile): string {
  const enabled = profile.tools.filter((t) => t.enabled);
  const t4 = profile.tools.find((t) => t.toolNumber === 4);
  const t5 = profile.tools.find((t) => t.toolNumber === 5);
  const parts: string[] = [`${enabled.length} active tools`];
  if (t4 && t4.enabled) {
    parts.push(`T4 Ø${t4.diameter} mm (${profile.id === IZZAT_MACHINE_PROFILE_ID ? "handles ≤6 mm bores" : "router"})`);
  }
  if (profile.id === IZZAT_MACHINE_PROFILE_ID) {
    parts.push(t5 && t5.enabled ? `T5 Ø${t5.diameter} mm` : "T5 empty");
  } else if (t5 && t5.enabled) {
    parts.push(`T5 Ø${t5.diameter} mm`);
  }
  return parts.join(" · ");
}

function formatOffset(mm: number | undefined): string {
  const val = Number.isFinite(mm) ? (mm as number) : 0;
  if (val === 0) return "0.00 mm";
  return `${val > 0 ? "+" : ""}${val.toFixed(2)} mm`;
}

export function ShopStandardsModal({ open, onClose, settings, activeUserName }: ShopStandardsModalProps) {
  const [copied, setCopied] = useState(false);

  const izzatProfile = useMemo<MachineToolProfile>(() => {
    return settings.machineProfiles?.find((p) => p.id === IZZAT_MACHINE_PROFILE_ID) ?? createIzzat12ToolPreset();
  }, [settings.machineProfiles]);

  const qarnawiProfile = useMemo<MachineToolProfile>(() => {
    return settings.machineProfiles?.find((p) => p.id === QARNAWI_MACHINE_PROFILE_ID) ?? createQarnawi20ToolPreset();
  }, [settings.machineProfiles]);

  const izzatMethod = useMemo(
    () => settings.manufacturingMethods?.find((m) => m.id === IZZAT_METHOD_ID),
    [settings.manufacturingMethods],
  );
  const qarnawiMethod = useMemo(
    () => settings.manufacturingMethods?.find((m) => m.id === QARNAWI_METHOD_ID),
    [settings.manufacturingMethods],
  );
  const izzatBackMode = izzatMethod?.structure?.backMode ?? "applied";
  const izzatDepthMode = izzatMethod?.structure?.carcassDepthMode ?? "deduct-front-and-back";
  const qarnawiBackMode = qarnawiMethod?.structure?.backMode ?? "applied";
  const qarnawiDepthMode = qarnawiMethod?.structure?.carcassDepthMode ?? "deduct-front-and-back";

  const rows = useMemo(
    () => [
      {
        category: "Drilling & Hardware Holes",
        items: [
          {
            label: "Shelf pin holes",
            izzat: `Ø${settings.holeDiameter} mm × ${settings.shelfPinDepth ?? ATC_SHELF_DRAWER_HOLE_DEPTH} mm blind (via T5 Ø4.9 mm drill, F12000 / F9000)`,
            qarnawi: `Ø${settings.holeDiameter} mm × ${settings.shelfPinDepth ?? ATC_SHELF_DRAWER_HOLE_DEPTH} mm blind (via T2 Ø4 mm)`,
          },
          {
            label: "Drawer slide holes",
            izzat: `Ø${settings.slideHoleDiameter} mm × ${settings.slideHoleDepth ?? ATC_SHELF_DRAWER_HOLE_DEPTH} mm blind (via T5 Ø4.9 mm drill, F12000 / F9000)`,
            qarnawi: `Ø${settings.slideHoleDiameter} mm × ${settings.slideHoleDepth ?? ATC_SHELF_DRAWER_HOLE_DEPTH} mm blind (via T2 Ø4 mm)`,
          },
          {
            label: "Drawer back corner connectors",
            izzat: `Ø${settings.drawerCornerHoleDiameter} mm × ${settings.drawerCornerHoleDepth ?? 10} mm blind (${settings.drawerCornerHoleOffset} mm inset · straight drill T6 Ø6 mm)`,
            qarnawi: `Ø${settings.drawerCornerHoleDiameter} mm × ${settings.drawerCornerHoleDepth == null || settings.drawerCornerHoleDepth === 10 ? 12 : settings.drawerCornerHoleDepth} mm blind (${settings.drawerCornerHoleOffset} mm inset · straight drill T6 Ø6 mm)`,
          },
          {
            label: "Ø6 mm & other holes",
            izzat: "All Ø6 mm → T6 straight drill; others → T4 (Ø4 mm) / T15 (Ø35 mm)",
            qarnawi: "All Ø6 mm → T6 straight drill; others → T2 (Ø4 mm) / T15 (Ø35 mm)",
          },
        ],
      },
      {
        category: "Grooves & Linear Side Slots",
        items: [
          {
            label: "Linear side slot width",
            izzat: `${settings.slotWidth} mm (editable global & per cab)`,
            qarnawi: `${settings.slotWidth} mm (editable global & per cab)`,
          },
          {
            label: "Linear side slot offset",
            izzat: `${settings.slotFromFront} mm from front (editable)`,
            qarnawi: `${settings.slotFromFront} mm from front (editable)`,
          },
          {
            label: "Linear side slot length",
            izzat: `Part length + ${(settings.linearSlotOverhangMm ?? 3) * 2} mm (+${settings.linearSlotOverhangMm ?? 3} mm each end)`,
            qarnawi: `Part length + ${(settings.linearSlotOverhangMm ?? 3) * 2} mm (+${settings.linearSlotOverhangMm ?? 3} mm each end)`,
          },
          {
            label: "Drawer bottom groove length",
            izzat: `Cut side length + ${(settings.drawerGrooveOverhangMm ?? 3) * 2} mm (+${settings.drawerGrooveOverhangMm ?? 3} mm each end)`,
            qarnawi: (() => {
              const oh = settings.drawerGrooveOverhangMm == null || settings.drawerGrooveOverhangMm === 3 ? 3.5 : settings.drawerGrooveOverhangMm;
              return `Cut side length + ${oh * 2} mm (+${oh} mm each end)`;
            })(),
          },
          {
            label: "Drawer box front & back height",
            izzat: `Side height − ${settings.drawerFrontBackHeightDeduct} mm`,
            qarnawi: "Side height − 12 − 5.85 mm (sideH − 17.85 mm)",
          },
          {
            label: "Toe kick default & spare fill",
            izzat: `${settings.kickHeight} mm default · 115→80 mm spare cascade`,
            qarnawi: "115 mm default · strictly 115 mm spare strips only",
          },
          {
            label: "Drawer side length rule",
            izzat:
              settings.drawerSideLengthMode === "slidePlusExtra"
                ? `Slide + ${settings.drawerSideExtraLengthMm ?? 25} mm`
                : settings.drawerSideLengthMode === "boxDepth"
                  ? `Slide − ${settings.drawerBoxDepthFix} mm`
                  : `Auto (boxDepth = slide − ${settings.drawerBoxDepthFix} mm)`,
            qarnawi:
              settings.drawerSideLengthMode === "slidePlusExtra"
                ? `Slide + ${settings.drawerSideExtraLengthMm ?? 25} mm`
                : `Slide − ${settings.drawerBoxDepthFix} mm (groove 5.85 mm @ 12 mm)`,
          },
        ],
      },
      {
        category: "Cabinet Box, Nesting & Banding",
        items: [
          {
            label: "W × H × D convention",
            izzat: "Carcass only (+ kick H, + Back / + Front shown separately)",
            qarnawi: "Carcass only (+ kick H, + Back / + Front shown separately)",
          },
          {
            label: "Back mode & depth deduction",
            izzat: `${izzatBackMode} · ${izzatDepthMode}`,
            qarnawi: `${qarnawiBackMode} · ${qarnawiDepthMode}`,
          },
          {
            label: "Sheet margin / part gap",
            izzat: `${settings.sheetMargin} mm margin · ${settings.partClearance} mm gap`,
            qarnawi: `${settings.sheetMargin} mm margin · ${settings.partClearance} mm gap`,
          },
          {
            label: "Edge-band cut deduction",
            izzat: settings.edgeBandDeductionEnabled
              ? `ON (−${settings.edgeBandThicknessMm ?? 1} mm per banded edge)`
              : "OFF (nominal panel sizes)",
            qarnawi: settings.edgeBandDeductionEnabled
              ? `ON (−${settings.edgeBandThicknessMm ?? 1} mm per banded edge)`
              : "OFF (nominal panel sizes)",
          },
        ],
      },
      {
        category: "ATC Tooling & CAM Calibration",
        items: [
          {
            label: "ATC magazine summary",
            izzat: summarizeTools(izzatProfile),
            qarnawi: summarizeTools(qarnawiProfile),
          },
          {
            label: "Kerf radius offset (CAM only)",
            izzat: formatOffset(izzatProfile.kerfOffsetMm),
            qarnawi: formatOffset(qarnawiProfile.kerfOffsetMm),
          },
          {
            label: "Hole Ø offset (CAM only)",
            izzat: formatOffset(izzatProfile.holeDiameterOffsetMm),
            qarnawi: formatOffset(qarnawiProfile.holeDiameterOffsetMm),
          },
        ],
      },
    ],
    [izzatBackMode, izzatDepthMode, izzatProfile, qarnawiBackMode, qarnawiDepthMode, qarnawiProfile, settings],
  );

  if (!open) return null;

  const buildPlainTextSummary = () => {
    const lines = [
      `Shop Standards Spec Sheet${activeUserName ? ` (Active: ${activeUserName})` : ""}`,
      `Columns: ${IZZAT_USER_NAME}  |  ${QARNAWI_USER_NAME}`,
      "",
    ];
    for (const group of rows) {
      lines.push(`[${group.category}]`);
      for (const item of group.items) {
        lines.push(`- ${item.label}: ${item.izzat}  |  ${item.qarnawi}`);
      }
      lines.push("");
    }
    return lines.join("\n").trim();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      setCopied(true);
      emitToast("Shop standards summary copied", "ok");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      emitToast("Could not copy to clipboard", "warn");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Shop Standards Spec Sheet"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[6px] border border-slate-200 bg-white shadow-2xl dark:border-white/[0.12] dark:bg-[#14171c] print:max-h-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Ruler size={16} className="text-sky-600 dark:text-sky-400" />
            <div>
              <h2 className="font-display text-[14px] font-semibold text-ink-100">Shop Standards Spec Sheet</h2>
              <p className="text-[11px] text-ink-400">
                Live machining, groove overhang, nesting, and calibration rules{activeUserName ? ` · Active: ${activeUserName}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 print:hidden">
            <Btn size="sm" onClick={handleCopy} title="Copy plain-text summary">
              {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy"}
            </Btn>
            <Btn size="sm" variant="primary" onClick={() => window.print()} title="Print spec sheet">
              <Printer size={13} /> Print
            </Btn>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-[4px] p-1.5 text-ink-400 hover:bg-slate-100 hover:text-ink-100 dark:hover:bg-white/[0.08]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 space-y-4">
          <div className="overflow-x-auto rounded-[5px] border border-slate-200 dark:border-white/[0.08]">
            <table className="w-full border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-white/[0.04] border-b border-slate-200 dark:border-white/[0.08]">
                  <th className="px-3 py-2 font-semibold text-ink-200 w-[30%]">Specification</th>
                  <th className="px-3 py-2 font-semibold text-sky-700 dark:text-sky-300 w-[35%]">{IZZAT_USER_NAME}</th>
                  <th className="px-3 py-2 font-semibold text-teal-700 dark:text-teal-300 w-[35%]">{QARNAWI_USER_NAME}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((group) => (
                  <Fragment key={group.category}>
                    <tr className="bg-slate-100/70 dark:bg-white/[0.025] border-y border-slate-200 dark:border-white/[0.06]">
                      <td colSpan={3} className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                        {group.category}
                      </td>
                    </tr>
                    {group.items.map((item) => (
                      <tr key={`${group.category}-${item.label}`} className="border-b border-slate-100 dark:border-white/[0.04] last:border-b-0">
                        <td className="px-3 py-2 font-medium text-ink-200">{item.label}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-ink-300">{item.izzat}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-ink-300">{item.qarnawi}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10.5px] text-ink-400">
            Note: CAM calibration offsets (kerf radius &amp; hole Ø) apply exclusively during toolpath generation and never alter nominal CAD part dimensions.
            CNC pre-export validation warns whenever a +3 mm linear slot or drawer groove overhang approaches a sheet edge or neighboring part.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
