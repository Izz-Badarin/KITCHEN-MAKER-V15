import { useEffect, useRef, useState } from "react";
import { Camera, AlertCircle, X } from "lucide-react";

type BarcodeDetectorLike = {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
};

type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike;

/**
 * Live tablet/phone camera scanner using the native BarcodeDetector API.
 * Gracefully degrades with a clear notice when unsupported or permission is denied,
 * and stops every camera track on close/unmount.
 */
export function QrCameraScannerModal({
  open,
  onClose,
  onDetected,
}: {
  open: boolean;
  onClose: () => void;
  onDetected: (value: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [status, setStatus] = useState<"starting" | "scanning" | "unsupported" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [lastCode, setLastCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let lastScanAt = 0;
    let cooldownCode = "";
    let cooldownUntil = 0;

    const stopStream = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    };

    const win = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
    if (!win.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      setErrorMsg("This browser does not support built-in camera QR scanning. Use a USB barcode scanner or type the part ID manually.");
      return;
    }

    setStatus("starting");
    setErrorMsg("");
    setLastCode(null);

    let detector: BarcodeDetectorLike;
    try {
      detector = new win.BarcodeDetector({ formats: ["qr_code", "code_128", "code_39", "ean_13"] });
    } catch {
      detector = new win.BarcodeDetector();
    }

    const scanLoop = async (ts: number) => {
      if (!active) return;
      if (ts - lastScanAt >= 260 && videoRef.current && videoRef.current.readyState >= 2) {
        lastScanAt = ts;
        try {
          const hits = await detector.detect(videoRef.current);
          const raw = hits.find((h) => h.rawValue && h.rawValue.trim())?.rawValue?.trim();
          if (raw && (raw !== cooldownCode || Date.now() > cooldownUntil)) {
            cooldownCode = raw;
            cooldownUntil = Date.now() + 2200;
            setLastCode(raw);
            onDetectedRef.current(raw);
          }
        } catch {
          // Ignore single-frame decode hiccups while camera auto-focuses
        }
      }
      rafId = requestAnimationFrame(scanLoop);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(async (media) => {
        if (!active) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          await videoRef.current.play();
        }
        setStatus("scanning");
        rafId = requestAnimationFrame(scanLoop);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStatus("error");
        setErrorMsg(
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access or use the text box to type/scan a part code."
            : "Could not start the camera on this device. Use a USB scanner or manual entry instead.",
        );
      });

    return () => {
      active = false;
      stopStream();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Camera QR scanner"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] overflow-hidden rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171512] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 font-display text-[14px] font-bold text-ink-100">
            <Camera size={16} className="text-sky-600 dark:text-sky-400" />
            Scan Part QR Label
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera scanner"
            className="rounded p-1 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-ink-100"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {status === "unsupported" || status === "error" ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-400/40 bg-amber-50 dark:bg-amber-400/10 p-3 text-[12.5px] text-amber-900 dark:text-amber-200">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-lg border border-slate-300 dark:border-white/10 bg-black aspect-[4/3]">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-xl border-2 border-sky-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
              {status === "starting" && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-[12.5px] text-white">
                  Starting camera…
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-400">
            <span className="truncate font-mono">
              {lastCode ? `Last scan: ${lastCode}` : status === "scanning" ? "Point camera at a printed part QR label…" : "Ready for fallback input"}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-md border border-slate-300 dark:border-white/15 px-2.5 py-1 font-medium text-ink-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
