export type ToastTone = "ok" | "warn" | "err";

export interface ToastOptions {
  actionLabel?: string;
  undoGlobal?: boolean;
  onAction?: () => void;
  durationMs?: number;
}

export interface ToastEventDetail extends ToastOptions {
  text: string;
  tone: ToastTone;
}

const TOAST_EVENT = "cnc-pro-toast";

/**
 * Lightweight global toast dispatcher so any tab or component can emit clear,
 * non-blocking feedback without prop-drilling or browser alerts.
 */
export function emitToast(text: string, tone: ToastTone = "ok", options?: ToastOptions): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastEventDetail>(TOAST_EVENT, { detail: { text, tone, ...options } }));
}

export function onToastEvent(handler: (detail: ToastEventDetail) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<ToastEventDetail>;
    if (custom.detail?.text) handler(custom.detail);
  };
  window.addEventListener(TOAST_EVENT, listener);
  return () => window.removeEventListener(TOAST_EVENT, listener);
}
