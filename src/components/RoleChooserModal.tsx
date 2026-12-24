import { useState } from "react";
import { ArrowRight, FolderOpen, Layers, SlidersHorizontal, Wrench, X } from "lucide-react";
import imgStraight from "../assets/images/easy_room_straight_1798105771511.jpg";

export interface RoleChooserModalProps {
  open: boolean;
  onClose?: () => void;
  onChooseEasy: (remember: boolean) => void;
  onChoosePro: (remember: boolean) => void;
  onOpenProjectFile?: () => void;
  closable?: boolean;
}

export function RoleChooserModal({
  open,
  onClose,
  onChooseEasy,
  onChoosePro,
  onOpenProjectFile,
  closable = false,
}: RoleChooserModalProps) {
  const [remember, setRemember] = useState(true);
  const [heroBroken, setHeroBroken] = useState(false);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose Workspace Mode"
      onMouseDown={(e) => {
        if (closable && e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-[108] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-[780px] max-h-[92dvh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Welcome to Cabinet Studio
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
              How would you like to work today?
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Both modes share the exact same project. Start simple to design and price a room, or open the full workshop anytime to cut, nest, and run CNC output.
            </p>
          </div>
          {closable && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close workspace chooser"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          <button
            type="button"
            onClick={() => onChooseEasy(remember)}
            className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-left transition-all duration-150 hover:border-slate-900 dark:hover:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
              {!heroBroken ? (
                <img
                  src={imgStraight}
                  alt="Modern matte white straight kitchen"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroBroken(true)}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 text-slate-500">
                  <SlidersHorizontal size={28} />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent" />
            </div>

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Easy Mode
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                  Pick ready-made rooms and cabinets, adjust size and color with simple sliders, view in live 3D, check instant pricing, and share a client proposal.
                </p>
                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Recommended for homeowners, sales &amp; quick quotes
                </div>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                <span>Start in Easy Mode</span>
                <ArrowRight size={15} className="transition-transform duration-150 group-hover:translate-x-0.5" />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChoosePro(remember)}
            className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-left transition-all duration-150 hover:border-slate-900 dark:hover:border-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <div className="flex aspect-[16/9] w-full flex-col justify-center gap-2 bg-slate-900 p-5 text-slate-300">
              <div className="grid grid-cols-3 gap-2">
                <div className="h-12 rounded-md border border-slate-700 bg-slate-800/80 flex items-center justify-center">
                  <Layers size={18} className="text-slate-300" />
                </div>
                <div className="h-12 rounded-md border border-slate-700 bg-slate-800/80 flex items-center justify-center">
                  <Wrench size={18} className="text-slate-300" />
                </div>
                <div className="h-12 rounded-md border border-slate-700 bg-slate-800/80 flex items-center justify-center">
                  <SlidersHorizontal size={18} className="text-slate-300" />
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 px-0.5">
                <span>Room &amp; 2D CAD</span>
                <span>·</span>
                <span>Nesting &amp; DXF</span>
                <span>·</span>
                <span>Drilling &amp; CNC</span>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Pro Workshop
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                  Full CAD/CAM engineering workspace with custom parameters, wardrobe groups, cut lists, sheet nesting, labels, drilling maps, and G-code output.
                </p>
                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Built for cabinetmakers &amp; CNC operators
                </div>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                <span>Open Pro Workshop</span>
                <ArrowRight size={15} className="transition-transform duration-150 group-hover:translate-x-0.5" />
              </div>
            </div>
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>Remember my choice on this device (you can switch anytime)</span>
          </label>

          {onOpenProjectFile && (
            <button
              type="button"
              onClick={onOpenProjectFile}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <FolderOpen size={13} />
              <span>Open Saved Project</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
