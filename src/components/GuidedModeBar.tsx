import { CheckCircle2, ChevronRight, Compass, X } from "lucide-react";

export interface GuidedStep {
  id: "design" | "layout" | "cut" | "nest";
  number: number;
  title: string;
  desc: string;
  done: boolean;
  active: boolean;
  onGo: () => void;
}

export function GuidedModeBar({
  cabinetCount,
  checkedCount,
  activeTab,
  onGoDesign,
  onGoLayout,
  onGoCutList,
  onGoNesting,
  onDismiss,
}: {
  cabinetCount: number;
  checkedCount: number;
  activeTab: string;
  onGoDesign: () => void;
  onGoLayout: () => void;
  onGoCutList: () => void;
  onGoNesting: () => void;
  onDismiss: () => void;
}) {
  const steps: GuidedStep[] = [
    {
      id: "design",
      number: 1,
      title: "Add & name units",
      desc: "Pick Top, Bottom, Sink, or Tall from Catalog and set sizes.",
      done: cabinetCount > 0,
      active: activeTab === "edit" || activeTab === "project" || activeTab === "settings",
      onGo: onGoDesign,
    },
    {
      id: "layout",
      number: 2,
      title: "Arrange in room",
      desc: "Check unit positions in 2D Elevation, Floor Plan, or 3D.",
      done: false,
      active: activeTab === "view2d" || activeTab === "view3d" || activeTab === "plan" || activeTab === "room3d",
      onGo: onGoLayout,
    },
    {
      id: "cut",
      number: 3,
      title: "Review cut list",
      desc: checkedCount > 0
        ? `Check parts for all units or your ${checkedCount} checked unit${checkedCount === 1 ? "" : "s"}.`
        : "Verify sizes, grain lock, and edge banding by cabinet type.",
      done: false,
      active: activeTab === "cut" || activeTab === "bom" || activeTab === "shop",
      onGo: onGoCutList,
    },
    {
      id: "nest",
      number: 4,
      title: "Nest & print labels",
      desc: "Pack parts onto sheets and print big, clear cabinet type labels.",
      done: false,
      active: activeTab === "nest" || activeTab === "drill" || activeTab === "cnc" || activeTab === "dxf",
      onGo: onGoNesting,
    },
  ];

  return (
    <div className="no-print border-b border-slate-200 dark:border-white/[0.08] bg-sky-50/75 dark:bg-[#1e1a15] px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-100">
          <Compass size={15} className="text-sky-700 dark:text-sky-300 shrink-0" />
          <span>Quick Step-by-Step Guide</span>
          <span className="text-[11.5px] font-normal text-ink-400">
            · Follow these 4 steps from design to workshop labels
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11.5px] font-medium text-ink-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-ink-100"
          title="Hide guide (you can reopen it anytime from the top toolbar)"
        >
          <X size={13} />
          <span>Hide Guide</span>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
        {steps.map((step) => (
          <button
            key={step.id}
            type="button"
            onClick={step.onGo}
            className={`group flex items-start gap-2.5 rounded-md border px-3 py-2 text-left transition-colors ${
              step.active
                ? "border-sky-500/70 bg-white dark:bg-[#27221c] shadow-sm"
                : "border-slate-200/90 dark:border-white/[0.08] bg-white/75 dark:bg-[#171512] hover:bg-white dark:hover:bg-[#231f1a]"
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                step.done
                  ? "bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950"
                  : step.active
                    ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                    : "bg-slate-200 text-ink-200 dark:bg-white/[0.12] dark:text-ink-200"
              }`}
            >
              {step.done ? <CheckCircle2 size={12} /> : step.number}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12.5px] font-semibold text-ink-100 truncate">
                  {step.title}
                </span>
                <ChevronRight size={13} className="text-ink-400 group-hover:text-sky-600 shrink-0" />
              </div>
              <p className="text-[11.5px] leading-snug text-ink-400 mt-0.5">
                {step.desc}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
