import { Box, FolderOpen, Layers, Ruler, X } from "lucide-react";
import { Btn } from "./ui";

export interface StartModeModalProps {
  open: boolean;
  onClose: () => void;
  onChooseRoomPlanner: () => void;
  onChooseCabinetDimensions: () => void;
  onOpenProjectFile?: () => void;
  isNewProject?: boolean;
}

export function StartModeModal({
  open,
  onClose,
  onChooseRoomPlanner,
  onChooseCabinetDimensions,
  onOpenProjectFile,
  isNewProject = false,
}: StartModeModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose Starting Workspace"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-[660px] rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0b1322] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-white/[0.08] pb-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              <Layers size={13} />
              <span>{isNewProject ? "New Project Setup" : "Workspace Launch"}</span>
            </div>
            <h2 className="mt-0.5 font-display text-[19px] font-bold text-ink-100">
              How would you like to start this project?
            </h2>
            <p className="mt-1 text-[12px] text-ink-400">
              Pick a starting workflow below — you can switch freely between Room Planner, Cabinet Studio, Cut List, Nesting, DXF, and CNC anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close start mode dialog"
            className="rounded p-1 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => {
              onChooseRoomPlanner();
              onClose();
            }}
            className="group flex flex-col items-start justify-between rounded-md border-2 border-slate-200 dark:border-white/[0.12] bg-slate-50/70 dark:bg-white/[0.03] p-4 text-left transition-all hover:border-sky-500 hover:bg-sky-50/60 dark:hover:border-sky-400 dark:hover:bg-sky-400/[0.08]"
          >
            <div className="space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-sky-600/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
                <Box size={20} />
              </div>
              <div>
                <div className="font-display text-[15px] font-bold text-ink-100 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                  Start in Room Planner
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-400">
                  Draw kitchen walls, doors &amp; windows, snap base and wall runs in 2D/3D, and customize stone countertops with edge profiles.
                </p>
              </div>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-semibold text-sky-700 dark:text-sky-300">
              Open Room Planner →
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChooseCabinetDimensions();
              onClose();
            }}
            className="group flex flex-col items-start justify-between rounded-md border-2 border-slate-200 dark:border-white/[0.12] bg-slate-50/70 dark:bg-white/[0.03] p-4 text-left transition-all hover:border-emerald-500 hover:bg-emerald-50/60 dark:hover:border-emerald-400 dark:hover:bg-emerald-400/[0.08]"
          >
            <div className="space-y-2.5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                <Ruler size={20} />
              </div>
              <div>
                <div className="font-display text-[15px] font-bold text-ink-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                  Enter Cabinet Dimensions
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-400">
                  Go straight to precise width, height &amp; depth entry for custom units, shelves, MDF/Polyboard doors, and drawers.
                </p>
              </div>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              Open Dimension Builder →
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-ink-400">
          {onOpenProjectFile ? (
            <Btn
              size="sm"
              variant="default"
              onClick={() => {
                onClose();
                onOpenProjectFile();
              }}
            >
              <FolderOpen size={13} /> Open Saved .json Project…
            </Btn>
          ) : (
            <span />
          )}
          <Btn size="sm" variant="ghost" onClick={onClose}>
            Dismiss (Esc)
          </Btn>
        </div>
      </div>
    </div>
  );
}
