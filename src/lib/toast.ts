export type ToastTone = "ok" | "warn" | "err";

export interface ToastEventDetail {
  text: string;
  tone: ToastTone;
}

const TOAST_EVENT = "cnc-pro-toast";

/**
 * Lightweight global toast dispatcher so any tab or component can emit clear,
 * non-blocking feedback without prop-drilling or browser alerts.
 */
export function emitToast(text: string, tone: ToastTone = "ok"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastEventDetail>(TOAST_EVENT, { detail: { text, tone } }));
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
