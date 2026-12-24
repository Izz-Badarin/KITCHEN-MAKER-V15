import { useRef } from "react";
import { AlertTriangle, Image as ImageIcon, Lock, Map, RotateCw, Trash2, Unlock, Upload, X } from "lucide-react";
import type { EasyWarningItem } from "../../lib/easyModeChecks";
import type { UiLang } from "../../lib/i18n";

export interface EasyImageOverlayState {
  url: string;
  name: string;
  visible: boolean;
  opacity: number; // 10..100
  scale: number; // 50..250 (used by floor plan)
  rotationDeg: number; // 0, 90, 180, 270
  offsetX: number; // px
  offsetY: number; // px
  locked: boolean;
}

const ACCEPTED_IMAGES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"]);

export function createOverlayFromFile(file: File): { ok: true; state: EasyImageOverlayState } | { ok: false; error: string } {
  if (!ACCEPTED_IMAGES.has(file.type)) {
    return { ok: false, error: "Please choose an image file (PNG, JPG, WebP, GIF, or SVG)." };
  }
  if (file.size > 15 * 1024 * 1024) {
    return { ok: false, error: "Image is too large (max 15 MB)." };
  }
  return {
    ok: true,
    state: {
      url: URL.createObjectURL(file),
      name: file.name,
      visible: true,
      opacity: 50,
      scale: 100,
      rotationDeg: 0,
      offsetX: 0,
      offsetY: 0,
      locked: true,
    },
  };
}

/**
 * Renders the Reference Photo overlay & My Space floor plan underlay directly
 * over the 3D stage with safe <img> rendering and click-through when locked.
 */
export function EasyStageImageLayers({
  refPhoto,
  spacePlan,
}: {
  refPhoto: EasyImageOverlayState | null;
  spacePlan: EasyImageOverlayState | null;
}) {
  return (
    <>
      {spacePlan?.visible && (
        <div
          className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={spacePlan.url}
            alt=""
            className="max-h-[78%] max-w-[78%] object-contain select-none"
            style={{
              opacity: spacePlan.opacity / 100,
              transform: `translate(${spacePlan.offsetX}px, ${spacePlan.offsetY}px) rotate(${spacePlan.rotationDeg}deg) scale(${spacePlan.scale / 100})`,
            }}
          />
        </div>
      )}
      {refPhoto?.visible && (
        <div
          className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={refPhoto.url}
            alt=""
            className="max-h-full max-w-full object-contain select-none"
            style={{
              opacity: refPhoto.opacity / 100,
              transform: `translate(${refPhoto.offsetX}px, ${refPhoto.offsetY}px) rotate(${refPhoto.rotationDeg}deg) scale(${refPhoto.scale / 100})`,
            }}
          />
        </div>
      )}
    </>
  );
}

/**
 * Compact floating drawer for managing Reference Photo & My Space floor plan overlays.
 */
export function EasyOverlayControlsCard({
  open,
  onClose,
  lang,
  isDramatic,
  refPhoto,
  spacePlan,
  onUploadRef,
  onPatchRef,
  onRemoveRef,
  onUploadSpace,
  onPatchSpace,
  onRemoveSpace,
}: {
  open: boolean;
  onClose: () => void;
  lang: UiLang;
  isDramatic: boolean;
  refPhoto: EasyImageOverlayState | null;
  spacePlan: EasyImageOverlayState | null;
  onUploadRef: (file: File) => void;
  onPatchRef: (patch: Partial<EasyImageOverlayState>) => void;
  onRemoveRef: () => void;
  onUploadSpace: (file: File) => void;
  onPatchSpace: (patch: Partial<EasyImageOverlayState>) => void;
  onRemoveSpace: () => void;
}) {
  const refInput = useRef<HTMLInputElement>(null);
  const spaceInput = useRef<HTMLInputElement>(null);
  if (!open) return null;

  const isAr = lang === "ar";
  const panelCls = isDramatic
    ? "bg-slate-950/88 border-white/15 text-slate-100 shadow-2xl"
    : "bg-white/92 border-slate-900/12 text-slate-900 shadow-2xl";
  const subCls = isDramatic ? "text-slate-400" : "text-slate-500";
  const divCls = isDramatic ? "border-white/10" : "border-slate-900/10";
  const btnCls = isDramatic
    ? "bg-white/8 hover:bg-white/14 text-slate-100 border-white/12"
    : "bg-slate-900/5 hover:bg-slate-900/10 text-slate-800 border-slate-900/10";

  return (
    <div
      className={`fixed top-[68px] end-14 z-30 w-[280px] max-w-[calc(100vw-32px)] rounded-2xl border p-3.5 backdrop-blur-xl space-y-3.5 ${panelCls}`}
      role="region"
      aria-label={isAr ? "طبقات الصور والمخطط" : "Reference & Space overlays"}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">
          {isAr ? "صورة مرجعية ومخطط المساحة" : "Photo & Space Overlays"}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? "إغلاق" : "Close"}
          className={`rounded-md p-1 ${btnCls}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Reference Photo */}
      <div className={`space-y-2 border-t pt-2.5 ${divCls}`}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />
          {isAr ? "صورة مرجعية للتصميم" : "Reference Photo"}
        </div>
        <input
          ref={refInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadRef(f);
            e.target.value = "";
          }}
        />
        {!refPhoto ? (
          <button
            type="button"
            onClick={() => refInput.current?.click()}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-3 text-[11px] font-medium cursor-pointer ${btnCls}`}
          >
            <Upload className="h-3.5 w-3.5" />
            {isAr ? "رفع صورة إلهام" : "Upload inspiration photo"}
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <img src={refPhoto.url} alt="" className="h-10 w-14 rounded-md border border-black/10 object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-medium">{refPhoto.name}</div>
                <label className="mt-0.5 flex items-center gap-1.5 text-[10.5px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={refPhoto.visible}
                    onChange={(e) => onPatchRef({ visible: e.target.checked })}
                    className="h-3 w-3 accent-emerald-500"
                  />
                  <span className={subCls}>{isAr ? "إظهار على 3D" : "Show over 3D"}</span>
                </label>
              </div>
              <button
                type="button"
                onClick={onRemoveRef}
                aria-label={isAr ? "إزالة الصورة" : "Remove reference photo"}
                className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-[10.5px]">
                <span className={subCls}>{isAr ? "الشفافية" : "Opacity"}</span>
                <span className="tabular-nums font-semibold">{refPhoto.opacity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={refPhoto.opacity}
                onChange={(e) => onPatchRef({ opacity: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>

      {/* My Space Floor Plan */}
      <div className={`space-y-2 border-t pt-2.5 ${divCls}`}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          <Map className="h-3.5 w-3.5 text-amber-500" />
          {isAr ? "مخطط المساحة (My Space)" : "My Space Plan"}
        </div>
        <input
          ref={spaceInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadSpace(f);
            e.target.value = "";
          }}
        />
        {!spacePlan ? (
          <button
            type="button"
            onClick={() => spaceInput.current?.click()}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-3 text-[11px] font-medium cursor-pointer ${btnCls}`}
          >
            <Upload className="h-3.5 w-3.5" />
            {isAr ? "رفع مخطط (صورة / SVG)" : "Add plan (image / SVG)"}
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <img src={spacePlan.url} alt="" className="h-10 w-14 rounded-md border border-black/10 object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-medium">{spacePlan.name}</div>
                <label className="mt-0.5 flex items-center gap-1.5 text-[10.5px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spacePlan.visible}
                    onChange={(e) => onPatchSpace({ visible: e.target.checked })}
                    className="h-3 w-3 accent-emerald-500"
                  />
                  <span className={subCls}>{isAr ? "إظهار المخطط" : "Show plan"}</span>
                </label>
              </div>
              <button
                type="button"
                onClick={onRemoveSpace}
                aria-label={isAr ? "إزالة المخطط" : "Remove space plan"}
                className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-0.5">
                <span className={`text-[10px] ${subCls}`}>{isAr ? "الشفافية" : "Opacity"} {spacePlan.opacity}%</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={spacePlan.opacity}
                  onChange={(e) => onPatchSpace({ opacity: Number(e.target.value) })}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </label>
              <label className="block space-y-0.5">
                <span className={`text-[10px] ${subCls}`}>{isAr ? "المقياس" : "Scale"} {spacePlan.scale}%</span>
                <input
                  type="range"
                  min={50}
                  max={250}
                  step={5}
                  value={spacePlan.scale}
                  onChange={(e) => onPatchSpace({ scale: Number(e.target.value) })}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => onPatchSpace({ rotationDeg: (spacePlan.rotationDeg + 90) % 360 })}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1 text-[10.5px] font-medium cursor-pointer ${btnCls}`}
              >
                <RotateCw className="h-3 w-3" /> 90°
              </button>
              <button
                type="button"
                onClick={() => onPatchSpace({ locked: !spacePlan.locked })}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1 text-[10.5px] font-medium cursor-pointer ${btnCls}`}
              >
                {spacePlan.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                {spacePlan.locked ? (isAr ? "مقفول" : "Locked") : (isAr ? "مفتوح" : "Free")}
              </button>
              <button
                type="button"
                onClick={() => onPatchSpace({ offsetX: 0, offsetY: 0, rotationDeg: 0, scale: 100 })}
                className={`rounded-lg border py-1 text-[10.5px] font-medium cursor-pointer ${btnCls}`}
              >
                {isAr ? "ضبط" : "Reset"}
              </button>
            </div>
            {!spacePlan.locked && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px]">
                  <span className={subCls}>X ({spacePlan.offsetX}px)</span>
                  <input
                    type="range"
                    min={-300}
                    max={300}
                    step={5}
                    value={spacePlan.offsetX}
                    onChange={(e) => onPatchSpace({ offsetX: Number(e.target.value) })}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </label>
                <label className="text-[10px]">
                  <span className={subCls}>Y ({spacePlan.offsetY}px)</span>
                  <input
                    type="range"
                    min={-240}
                    max={240}
                    step={5}
                    value={spacePlan.offsetY}
                    onChange={(e) => onPatchSpace({ offsetY: Number(e.target.value) })}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Compact clickable live warning chips floating cleanly over the bottom-left of the 3D stage.
 */
export function EasyWarningsStrip({
  warnings,
  lang,
  onSelectCabinet,
}: {
  warnings: EasyWarningItem[];
  lang: UiLang;
  onSelectCabinet: (id: string) => void;
}) {
  if (warnings.length === 0) return null;
  const isAr = lang === "ar";
  return (
    <div
      className="pointer-events-none fixed bottom-[76px] end-16 z-20 flex max-w-[360px] flex-col items-end gap-1.5"
      role="status"
      aria-live="polite"
    >
      {warnings.slice(0, 3).map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => w.cabinetId && onSelectCabinet(w.cabinetId)}
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-50/95 dark:bg-amber-950/90 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-100 shadow-md backdrop-blur-md hover:border-amber-500 cursor-pointer text-start"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate">{isAr ? w.messageAr : w.messageEn}</span>
        </button>
      ))}
    </div>
  );
}
