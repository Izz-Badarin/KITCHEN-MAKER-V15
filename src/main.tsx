import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { I18nProvider } from "./lib/i18n";
import { ContextMenuProvider } from "./components/ContextMenu";
import { ClientQuoteApprovalView } from "./components/ClientQuoteApprovalView";

// --- Offline reliability: service worker, error logging, online/offline ---

// SW registration: production-only so dev Vite pre-bundled chunks never get cached across restarts.
// file:// can't use SW — single-file build works without it.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  if (import.meta.env.PROD) {
    window.addEventListener("load", () => {
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      });
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
          reg.update().catch(() => {});
          if (reg.waiting && navigator.serviceWorker.controller) {
            window.dispatchEvent(new CustomEvent("cnc:sw-update", { detail: { reg } }));
          }
          reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                window.dispatchEvent(new CustomEvent("cnc:sw-update", { detail: { reg } }));
              }
            });
          });
        })
        .catch(() => {});
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cnc-")).map((k) => caches.delete(k))))
        .catch(() => {});
    }
  }
}

// Global error logging to localStorage for plane-mode debugging
if (typeof window !== "undefined") {
  const LOG_KEY = "cnc-error-log";
  const pushLog = (msg: string) => {
    try {
      const now = new Date().toISOString();
      const prev = localStorage.getItem(LOG_KEY) || "";
      const entry = `[${now}] ${msg}\n`;
      // keep last 20KB
      const combined = (prev + entry).slice(-20000);
      localStorage.setItem(LOG_KEY, combined);
    } catch {}
  };

  window.addEventListener(
    "error",
    (e) => {
      if (
        e.message === "ResizeObserver loop completed with undelivered notifications." ||
        e.message === "ResizeObserver loop limit exceeded"
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      pushLog(`ERROR ${e.message} @ ${e.filename}:${e.lineno}:${e.colno} ${e.error ? String(e.error).slice(0, 500) : ""}`);
    },
    true,
  );
  window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
    pushLog(`UNHANDLED_REJECTION ${String(e.reason).slice(0, 800)}`);
  });

  // Persist online status for UI
  window.addEventListener("online", () => {
    try {
      localStorage.setItem("cnc-last-online", new Date().toISOString());
    } catch {}
  });
}

/**
 * Top-level error boundary. Without it, a single render error anywhere in the
 * app unmounts the *entire* React tree and leaves a permanent blank screen that
 * can't be recovered (a common cause was the drill preview's pan/zoom state).
 * With it, an error shows a recoverable overlay instead and hands back control.
 */
class Boundary extends Component<{ children: ReactNode }, { error: unknown; confirmReset: boolean }> {
  state = { error: null as unknown, confirmReset: false };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    if (this.state.error) {
      const errStr = String(this.state.error);
      const reset = () => {
        // try to clear corrupted storage key if error mentions it
        try {
          if (errStr.includes("cnc-cabinet") || errStr.includes("localStorage")) {
            const k = localStorage.key(0);
            console.warn("[CNC-PRO] error may be storage-related", k);
          }
        } catch {}
        window.location.reload();
      };
      const performHardReset = () => {
        try {
          // keep the error log; clear ONLY this app's keys — a blanket
          // localStorage.clear() would wipe every other site's data on this
          // browser profile / origin
          const log = localStorage.getItem("cnc-error-log");
          const keys: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith("cnc-")) keys.push(k);
          }
          keys.forEach((k) => {
            try {
              localStorage.removeItem(k);
            } catch {}
          });
          if (log) localStorage.setItem("cnc-error-log", log);
        } catch {}
        window.location.reload();
      };
      const exportErrorLog = () => {
        try {
          const log = localStorage.getItem("cnc-error-log") || "(empty)";
          const payload = JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              error: errStr,
              userAgent: navigator.userAgent,
              errorLog: log,
            },
            null,
            2,
          );
          const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `cnc-recovery-log-${Date.now()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch {}
      };
      return (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            padding: 24,
            background: "#080d16",
            color: "#e2e8f0",
            fontFamily: "Arial, sans-serif",
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: 26 }}>Something went wrong</h1>
          <p style={{ margin: 0, maxWidth: 560, fontSize: 13, lineHeight: 1.5, color: "#94a3b8" }}>
            An unexpected error occurred while rendering. Your saved projects are still in browser storage.
            Try reload — if it persists, use hard reset (exports you saved as .json are safe).
          </p>
          <pre
            style={{
              maxWidth: 720,
              maxHeight: 160,
              overflow: "auto",
              padding: 10,
              borderRadius: 8,
              background: "#0f172a",
              border: "1px solid #334155",
              color: "#f87171",
              fontSize: 11,
              whiteSpace: "pre-wrap",
            }}
          >
            {errStr}
          </pre>
          {this.state.confirmReset && (
            <p style={{ margin: 0, maxWidth: 520, fontSize: 12, color: "#fca5a5" }}>
              This will clear all browser-saved CNC-PRO projects on this device and reload. Exported .json files are not affected.
            </p>
          )}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              onClick={reset}
              style={{
                padding: "8px 18px",
                borderRadius: 8,
                border: 0,
                background: "#0284c7",
                color: "#ffffff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reload app
            </button>
            <button
              onClick={exportErrorLog}
              style={{
                padding: "8px 18px",
                borderRadius: 8,
                border: "1px solid #334155",
                background: "#0f172a",
                color: "#cbd5e1",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Export error log
            </button>
            {this.state.confirmReset ? (
              <>
                <button
                  onClick={() => this.setState({ confirmReset: false })}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 8,
                    border: "1px solid #334155",
                    background: "#0f172a",
                    color: "#cbd5e1",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={performHardReset}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 8,
                    border: 0,
                    background: "#dc2626",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Confirm hard reset
                </button>
              </>
            ) : (
              <button
                onClick={() => this.setState({ confirmReset: true })}
                style={{
                  padding: "8px 18px",
                  borderRadius: 8,
                  border: "1px solid #334155",
                  background: "#0f172a",
                  color: "#94a3b8",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Hard reset storage
              </button>
            )}
          </div>
          <p style={{ fontSize: 10, color: "#475569" }}>Plane mode: all data is local. If you have a .json export, you can re-import after reset.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const quoteTokenParam =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("quote")?.trim() || null
    : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <I18nProvider>
        <ContextMenuProvider>
          {quoteTokenParam ? <ClientQuoteApprovalView token={quoteTokenParam} /> : <App />}
        </ContextMenuProvider>
      </I18nProvider>
    </Boundary>
  </StrictMode>
);
