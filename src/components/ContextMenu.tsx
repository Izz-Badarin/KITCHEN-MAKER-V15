import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, Lock } from "lucide-react";

export type ContextMenuItem =
  | {
      kind: "separator";
      id: string;
    }
  | {
      kind: "label";
      id: string;
      label: string;
    }
  | {
      kind?: "item";
      id: string;
      label: string;
      icon?: ReactNode;
      shortcut?: string;
      disabled?: boolean;
      disabledReason?: string;
      danger?: boolean;
      checked?: boolean;
      locked?: boolean;
      /** If provided, first click asks for inline confirmation before invoking onSelect. */
      confirmLabel?: string;
      onSelect: () => void;
    };

export interface ContextMenuHeader {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: "default" | "ok" | "warn" | "danger" | "info";
}

export interface OpenContextMenuArgs {
  x: number;
  y: number;
  header?: ContextMenuHeader;
  items: ContextMenuItem[];
}

interface ContextMenuApi {
  openContextMenu: (args: OpenContextMenuArgs) => void;
  closeContextMenu: () => void;
  isOpen: boolean;
}

const ContextMenuCtx = createContext<ContextMenuApi>({
  openContextMenu: () => {},
  closeContextMenu: () => {},
  isOpen: false,
});

/**
 * Returns true when the browser's native right-click menu should be preserved
 * (text/number inputs, textareas, editable fields, and areas marked with
 * `data-native-context-menu` such as the G-code / NC viewer).
 */
export function isNativeContextMenuTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-native-context-menu]")) return true;
  const tag = target.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag === "input") {
    const type = ((target as HTMLInputElement).type || "text").toLowerCase();
    // Preserve native menu for editable input types
    return !["button", "submit", "reset", "checkbox", "radio", "range", "color"].includes(type);
  }
  if ((target as HTMLElement).isContentEditable) return true;
  if (target.closest("[contenteditable='true']")) return true;
  return false;
}

const BADGE_CLASSES: Record<NonNullable<ContextMenuHeader["badgeTone"]>, string> = {
  default: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.08] dark:text-slate-200 dark:border-white/[0.12]",
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
  warn: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30",
  danger: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30",
  info: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30",
};

export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<OpenContextMenuArgs | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeContextMenu = useCallback(() => {
    setMenu(null);
    setConfirmId(null);
    setActiveIndex(-1);
  }, []);

  const openContextMenu = useCallback((args: OpenContextMenuArgs) => {
    if (!args.items.length) return;
    setConfirmId(null);
    setActiveIndex(-1);
    setPos({ left: args.x, top: args.y });
    setMenu(args);
  }, []);

  // Clamp position inside viewport once rendered
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const el = menuRef.current;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = menu.x;
    let top = menu.y;
    if (left + rect.width + pad > vw) left = Math.max(pad, vw - rect.width - pad);
    if (top + rect.height + pad > vh) top = Math.max(pad, vh - rect.height - pad);
    if (left < pad) left = pad;
    if (top < pad) top = pad;
    setPos({ left, top });
  }, [menu, confirmId]);

  const actionableIndices = useMemo(() => {
    if (!menu) return [];
    const out: number[] = [];
    menu.items.forEach((item, idx) => {
      if ((item.kind ?? "item") === "item" && !("disabled" in item && item.disabled)) {
        out.push(idx);
      }
    });
    return out;
  }, [menu]);

  // Dismiss on outside pointerdown, scroll outside menu, resize, blur, and keyboard nav
  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      closeContextMenu();
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      closeContextMenu();
    };
    const onResize = () => closeContextMenu();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (confirmId) setConfirmId(null);
        else closeContextMenu();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!actionableIndices.length) return;
        e.preventDefault();
        e.stopPropagation();
        const curPos = actionableIndices.indexOf(activeIndex);
        const nextPos =
          e.key === "ArrowDown"
            ? (curPos + 1) % actionableIndices.length
            : (curPos - 1 + actionableIndices.length) % actionableIndices.length;
        setActiveIndex(actionableIndices[nextPos]!);
        setConfirmId(null);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        if (activeIndex < 0) return;
        const item = menu.items[activeIndex];
        if (!item || item.kind === "separator" || item.kind === "label" || item.disabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (item.confirmLabel && confirmId !== item.id) {
          setConfirmId(item.id);
          return;
        }
        closeContextMenu();
        item.onSelect();
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("blur", onResize);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onResize);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [menu, closeContextMenu, actionableIndices, activeIndex, confirmId]);

  const api = useMemo<ContextMenuApi>(
    () => ({ openContextMenu, closeContextMenu, isOpen: Boolean(menu) }),
    [openContextMenu, closeContextMenu, menu],
  );

  return (
    <ContextMenuCtx.Provider value={api}>
      {children}
      {menu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={menu.header?.title || "Context menu"}
            style={{ left: pos.left, top: pos.top }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="fixed z-[1200] min-w-[228px] max-w-[310px] max-h-[calc(100vh-16px)] overflow-y-auto rounded-[7px] border border-slate-200 dark:border-white/[0.12] bg-white/98 dark:bg-[#0f1826]/98 p-1 shadow-2xl backdrop-blur-md text-[12px] text-slate-800 dark:text-slate-100 select-none animate-in fade-in zoom-in-95 duration-100"
          >
            {menu.header && (
              <div className="mb-1 border-b border-slate-200/80 dark:border-white/[0.08] px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-[11.5px] text-slate-900 dark:text-white">
                    {menu.header.title}
                  </span>
                  {menu.header.badge && (
                    <span
                      className={`shrink-0 rounded-[3px] border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wide ${
                        BADGE_CLASSES[menu.header.badgeTone ?? "default"]
                      }`}
                    >
                      {menu.header.badge}
                    </span>
                  )}
                </div>
                {menu.header.subtitle && (
                  <div className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {menu.header.subtitle}
                  </div>
                )}
              </div>
            )}

            {menu.items.map((item, idx) => {
              if (item.kind === "separator") {
                return (
                  <div
                    key={item.id}
                    role="separator"
                    className="my-1 h-px bg-slate-200/80 dark:bg-white/[0.08]"
                  />
                );
              }
              if (item.kind === "label") {
                return (
                  <div
                    key={item.id}
                    className="px-2.5 pb-0.5 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
                  >
                    {item.label}
                  </div>
                );
              }

              const isConfirming = confirmId === item.id;
              if (isConfirming) {
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-1.5 rounded-[5px] border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 px-2 py-1"
                  >
                    <span className="truncate text-[11px] font-semibold text-rose-700 dark:text-rose-200">
                      {item.confirmLabel || "Confirm?"}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="rounded-[4px] border border-slate-300 dark:border-white/20 bg-white dark:bg-black/30 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeContextMenu();
                          item.onSelect();
                        }}
                        className="rounded-[4px] bg-rose-600 px-1.5 py-0.5 text-[10.5px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                );
              }

              const isActive = activeIndex === idx;
              const isDisabled = Boolean(item.disabled);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={isDisabled}
                  title={isDisabled ? item.disabledReason || "Unavailable" : undefined}
                  onMouseEnter={() => {
                    if (!isDisabled) setActiveIndex(idx);
                  }}
                  onClick={() => {
                    if (isDisabled) return;
                    if (item.confirmLabel) {
                      setConfirmId(item.id);
                      return;
                    }
                    closeContextMenu();
                    item.onSelect();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-[5px] px-2.5 py-1.5 text-left transition-colors ${
                    isDisabled
                      ? "cursor-not-allowed opacity-45 text-slate-500 dark:text-slate-400"
                      : item.danger
                        ? isActive
                          ? "bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 cursor-pointer"
                          : "text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20 cursor-pointer"
                        : isActive
                          ? "bg-sky-50 dark:bg-sky-500/18 text-sky-900 dark:text-sky-100 cursor-pointer"
                          : "text-slate-800 dark:text-slate-100 hover:bg-sky-50 dark:hover:bg-sky-500/15 cursor-pointer"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center opacity-80">
                      {item.locked ? <Lock size={12} className="text-amber-600 dark:text-amber-400" /> : item.icon}
                    </span>
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {item.checked && <Check size={12} className="text-emerald-600 dark:text-emerald-400" />}
                    {item.shortcut && (
                      <kbd className="rounded-[3px] border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.05] px-1 py-px font-mono text-[9.5px] text-slate-500 dark:text-slate-400">
                        {item.shortcut}
                      </kbd>
                    )}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </ContextMenuCtx.Provider>
  );
}

export function useContextMenu(): ContextMenuApi {
  return useContext(ContextMenuCtx);
}
