import { HelpCircle } from "lucide-react";

/**
 * Lightweight, accessible plain-language tooltip icon for workshop controls.
 * Works via hover/focus (native title + crisp popover on hover/focus-within) with zero JS overhead.
 */
export function InfoTip({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span
      className={`group relative inline-flex items-center align-middle ${className}`}
      tabIndex={0}
      aria-label={text}
    >
      <HelpCircle
        size={13}
        className="text-ink-400 transition-colors group-hover:text-sky-600 dark:group-hover:text-sky-300 group-focus:text-sky-600"
      />
      <span
        role="tooltip"
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 w-60 max-w-[75vw] rounded-md border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#1e1b18] px-2.5 py-2 text-[11.5px] font-normal normal-case tracking-normal leading-snug text-ink-100 shadow-lg transition-opacity duration-150"
      >
        {text}
      </span>
    </span>
  );
}
