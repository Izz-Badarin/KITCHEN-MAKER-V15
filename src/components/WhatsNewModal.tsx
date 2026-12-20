import {
  ArrowRight,
  Box,
  Cpu,
  FileSpreadsheet,
  Layers,
  Package,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

export type WhatsNewTargetId =
  | "room-autofill"
  | "cnc-3d"
  | "nest-remnants"
  | "bom-quote"
  | "bom-revisions"
  | "shop-sheets"
  | "shop-jobsheet"
  | "shop-sync"
  | "dxf-audit"
  | "workshop-pack"
  | "cost-optimizer"
  | "cnc-presets"
  | "batch-nesting"
  | "quote-approval";

interface WhatsNewItem {
  id: WhatsNewTargetId;
  title: string;
  location: string;
  description: string;
  icon: React.ReactNode;
}

const WHATS_NEW_ITEMS: WhatsNewItem[] = [
  {
    id: "room-autofill",
    title: "L/U Kitchen Corner-First Auto-Fill",
    location: "Layout → Room Planner",
    description:
      "Always-visible wall auto-fill toolbar with target wall selector, Base/Wall/Tall picker, and one-click L/U corner-first kitchen generator.",
    icon: <Box size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "cnc-3d",
    title: "3D CNC Toolpath Safety & Auto-Warnings",
    location: "CNC → CNC Sim",
    description:
      "Live Safe Z clearance synced into the 3D cut preview. Toolpath collisions and warnings expand automatically whenever detected.",
    icon: <Cpu size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "nest-remnants",
    title: "Remnant Auto-Suggest (Nesting & DXF)",
    location: "Production → Sheet Nesting / DXF",
    description:
      "Automatically matches saved offcut stock to current parts, estimates saved sheet area, and applies them with one click.",
    icon: <Layers size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "bom-quote",
    title: "Auto-Fill CNC Run Time in Client Quote",
    location: "Production → BOM & Costing",
    description:
      "Computes estimated machine run hours directly from nested toolpaths with a one-click jump bar across BOM, Rolls, Quote, and Versions.",
    icon: <FileSpreadsheet size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "bom-revisions",
    title: "Saved Quote Versions & Approval Status",
    location: "Production → BOM & Costing",
    description:
      "Save multiple quote revisions with Draft, Sent, Approved, or Declined status and reload any snapshot instantly.",
    icon: <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: "shop-sheets",
    title: "Sheet-Level Cut Tracking",
    location: "Production → Shop Floor",
    description:
      "Track cut progress per nested sheet and mark all pending parts on a sheet cut in one click with Undo support.",
    icon: <QrCode size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "shop-jobsheet",
    title: "One-Click Operator Job Sheet PDF (with QR)",
    location: "Shop Floor · Nesting · Workshop Pack",
    description:
      "Printable EN / Arabic RTL job packet with nested sheet list, edge-banding roll totals, inline SVG QR codes, and QC sign-off footer.",
    icon: <Printer size={15} className="text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: "shop-sync",
    title: "Real-Time Shop Floor Sync",
    location: "Production → Shop Floor",
    description:
      "Signed-in devices sync every part and bulk sheet stage update live via Firestore, with seamless offline local fallback.",
    icon: <QrCode size={15} className="text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: "dxf-audit",
    title: "Unified Pre-Export Safety Audit Gate",
    location: "CNC Sim · DXF & Preflight",
    description:
      "Blocks broken NC or DXF exports until critical safety issues are reviewed, with direct one-click jumps to fix them.",
    icon: <ShieldCheck size={15} className="text-amber-600 dark:text-amber-400" />,
  },
  {
    id: "workshop-pack",
    title: "Workshop Pack ZIP (with Job Sheet)",
    location: "Top Bar → Workshop Pack",
    description:
      "Single archive with cut lists, drilling CSV, DXFs, CNC NC files, labels, BOM, client quote, backup, and operator job sheet.",
    icon: <Package size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "cost-optimizer",
    title: "Machine Cost & Waste Optimizer + Quick Remnant Capture",
    location: "Production → Sheet Nesting",
    description:
      "Compare packing strategies and sheet sizes for lowest total job cost, and save usable leftover rectangles straight from any sheet.",
    icon: <Layers size={15} className="text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: "cnc-presets",
    title: "Custom CNC Speed & Feed Presets",
    location: "CNC → CNC Sim",
    description:
      "Reusable RPM, feed, plunge (4500 default), and step-down profiles per material with automatic 3D safety warning launch.",
    icon: <Cpu size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "batch-nesting",
    title: "Multi-Project Batch Nesting Across Jobs",
    location: "Production → Sheet Nesting",
    description:
      "Combine cut lists from multiple saved projects by shared material and thickness while keeping per-project labels and cost tracking.",
    icon: <Layers size={15} className="text-sky-600 dark:text-sky-400" />,
  },
  {
    id: "quote-approval",
    title: "Client Quote Approval Link & Roll/Elevation PDFs",
    location: "Production → BOM & Costing · Room Planner",
    description:
      "Share read-only approval links for client sign-off, print edge-banding roll purchase lists, and export scaled wall elevation PDFs.",
    icon: <Printer size={15} className="text-emerald-600 dark:text-emerald-400" />,
  },
];

export const WHATS_NEW_SEEN_KEY = "cnc-whats-new-seen:v11-wave3";

export function WhatsNewModal({
  open,
  onClose,
  onJumpTo,
}: {
  open: boolean;
  onClose: () => void;
  onJumpTo: (target: WhatsNewTargetId) => void;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="What's New & Quick Jump"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-md border border-slate-300 dark:border-white/[0.12] bg-ink-850 dark:bg-[#0b1322] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[15px] font-bold text-ink-100">
              <Sparkles size={16} className="text-sky-600 dark:text-sky-400" />
              What&apos;s New &amp; Quick Jump
            </h2>
            <p className="text-[11.5px] text-ink-400">
              Jump directly to any recent workshop, layout, CNC, costing, or shop floor tool.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close What's New dialog"
            onClick={onClose}
            className="rounded p-1 text-ink-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-ink-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-200 dark:divide-white/[0.06] px-5 py-1">
          {WHATS_NEW_ITEMS.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 shrink-0">{item.icon}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-[12.5px] font-semibold text-ink-100">
                      {item.title}
                    </span>
                    <span className="font-mono text-[10.5px] text-ink-400">
                      {item.location}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-ink-400">
                    {item.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onJumpTo(item.id);
                  onClose();
                }}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 transition-colors"
              >
                Open <ArrowRight size={12} />
              </button>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 dark:border-white/[0.08] px-5 py-3">
          <span className="text-[11px] text-ink-400">
            Tip: If a shared link looks outdated, refresh the browser tab or republish.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-slate-300 dark:border-white/[0.14] px-3 py-1 text-[12px] font-medium text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
