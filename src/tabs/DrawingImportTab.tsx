import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ChevronRight,
  Columns2,
  Eye,
  FileUp,
  Layers2,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  Cabinet,
  CabinetType,
  DrawingCabinetStatus,
  DrawingDoorKind,
  DrawingExtractedCabinet,
  DrawingFieldStatus,
  DrawingImportState,
  DrawingPageMeta,
  DrawingViewKind,
  ProjectInfo,
  Settings,
} from "../types";
import { TYPE_META, plyMaterialsOf, uid } from "../lib/defaults";
import {
  buildAssemblyRunFromDrawing,
  canGenerateCabinet,
  createEmptyDrawingImportState,
  deleteDrawingPageImage,
  deriveInitialCabinetStatus,
  generateCabinetFromDrawingItem,
  getDrawingImportCounters,
  hasNonLatinScript,
  loadDrawingPageImage,
  makeDrawingImageKey,
  normalizeAiAnalysisResult,
  reconcileDrawingCabinets,
  saveDrawingPageImage,
  translateDrawingTextToEnglish,
  validateDimensionChains,
  type RawAiCabinetPayload,
  type RawAiChainPayload,
} from "../lib/drawingImport";
import { cropImageRegion, rasterizeDrawingFile } from "../lib/pdfRaster";
import { ThreeCanvas } from "../components/ThreeCanvas";

export interface DrawingImportTabProps {
  cabinets: Cabinet[];
  setCabinets: (fn: (prev: Cabinet[]) => Cabinet[]) => void;
  project: ProjectInfo;
  setProject: (updater: ProjectInfo | ((prev: ProjectInfo) => ProjectInfo)) => void;
  settings: Settings;
  onEditCabinet?: (cabId: string) => void;
  onOpenAssembly?: () => void;
}

type StatusFilter = "all" | "needs-review" | "approved" | "generated" | "verified" | "missing";

const STATUS_BADGE_MAP: Record<DrawingCabinetStatus, { label: string; cls: string }> = {
  detected: { label: "DETECTED", cls: "bg-sky-500/15 text-sky-300 border-sky-400/30" },
  "needs-review": { label: "NEEDS REVIEW", cls: "bg-amber-500/15 text-amber-300 border-amber-400/35" },
  approved: { label: "APPROVED", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35" },
  generated: { label: "GENERATED", cls: "bg-indigo-500/15 text-indigo-300 border-indigo-400/35" },
  verified: { label: "VERIFIED", cls: "bg-teal-500/20 text-teal-200 border-teal-400/45" },
  error: { label: "ERROR", cls: "bg-rose-500/15 text-rose-300 border-rose-400/40" },
};

const FIELD_BADGE_MAP: Record<DrawingFieldStatus, { label: string; cls: string }> = {
  confirmed: { label: "CONFIRMED", cls: "text-emerald-300 bg-emerald-500/10 border-emerald-400/25" },
  inferred: { label: "INFERRED", cls: "text-amber-300 bg-amber-500/10 border-amber-400/25" },
  missing: { label: "MISSING", cls: "text-rose-300 bg-rose-500/10 border-rose-400/25" },
  conflicting: { label: "CONFLICT", cls: "text-orange-300 bg-orange-500/15 border-orange-400/35" },
};

const CABINET_TYPE_OPTIONS: Array<{ value: CabinetType; label: string }> = [
  { value: "base", label: "Base / Drawer Cabinet" },
  { value: "doorBase", label: "Base Cabinet (Doors)" },
  { value: "sinkBase", label: "Sink Cabinet" },
  { value: "cooktopBase", label: "Cooktop Cabinet" },
  { value: "wall", label: "Upper / Wall Cabinet" },
  { value: "openWall", label: "Open Upper Shelf" },
  { value: "tall", label: "Tall / Pantry / Oven" },
  { value: "fridgeHousing", label: "Fridge Housing" },
  { value: "cornerBase", label: "Corner Base" },
  { value: "cornerWall", label: "Corner Upper" },
  { value: "baseDoorFixed", label: "Base (Fixed + Door)" },
  { value: "custom", label: "Custom Cabinet" },
];

const DOOR_KIND_OPTIONS: Array<{ value: DrawingDoorKind; label: string }> = [
  { value: "none", label: "None / Open" },
  { value: "single", label: "Single Hinged Door" },
  { value: "double", label: "Double Hinged Doors" },
  { value: "sliding", label: "Sliding Doors" },
  { value: "glass", label: "Glass Doors (Black Frame)" },
  { value: "lift-up", label: "Lift-Up Door (Flap)" },
];

const VIEW_KIND_OPTIONS: Array<{ value: DrawingViewKind; label: string }> = [
  { value: "elevation", label: "Elevation" },
  { value: "plan", label: "Floor Plan" },
  { value: "section", label: "Section" },
  { value: "detail", label: "Detail" },
  { value: "unknown", label: "Auto" },
];

function FieldStatusTag({ status }: { status?: DrawingFieldStatus }) {
  if (!status) return null;
  const meta = FIELD_BADGE_MAP[status];
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 text-[9px] font-semibold tracking-wider rounded border ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

function parseNumberList(raw: string): number[] | undefined {
  const nums = raw
    .split(/[,\s;]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return nums.length > 0 ? nums.map((n) => Math.round(n)) : undefined;
}

export function DrawingImportTab({
  cabinets,
  setCabinets,
  project,
  setProject,
  settings,
  onEditCabinet,
  onOpenAssembly,
}: DrawingImportTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);

  const importState: DrawingImportState = useMemo(
    () => project.drawingImport ?? createEmptyDrawingImportState(),
    [project.drawingImport],
  );

  const updateImportState = useCallback(
    (updater: (prev: DrawingImportState) => DrawingImportState) => {
      setProject((prevProj) => {
        const current = prevProj.drawingImport ?? createEmptyDrawingImportState();
        const next = updater(current);
        return { ...prevProj, drawingImport: next };
      });
    },
    [setProject],
  );

  // Page image data URLs loaded lazily from IndexedDB (never bloat Project JSON)
  const [pageImages, setPageImages] = useState<Record<string, string>>({});
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [busyRatio, setBusyRatio] = useState<number>(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Center viewer state
  const [centerMode, setCenterMode] = useState<"drawing" | "verify3d">("drawing");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [showOverlayIds, setShowOverlayIds] = useState(true);
  const [showOverlayDims, setShowOverlayDims] = useState(true);
  const [showOverlayLabels, setShowOverlayLabels] = useState(true);
  const [isDrawingBoxMode, setIsDrawingBoxMode] = useState(false);
  const drawBoxStartRef = useRef<{ x: number; y: number } | null>(null);
  const [draftBox, setDraftBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Verify 3D state
  const [croppedUrl, setCroppedUrl] = useState<string | null>(null);
  const [verifyDoorsOpen, setVerifyDoorsOpen] = useState(false);
  const [verifyDrawersOpen, setVerifyDrawersOpen] = useState(false);
  const [verifyShowDims, setVerifyShowDims] = useState(true);
  const [verifyXray, setVerifyXray] = useState(false);

  // Filters & defaults dialog
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showDefaultsBar, setShowDefaultsBar] = useState(false);
  const [defaultBaseDepth, setDefaultBaseDepth] = useState(
    importState.approvedDefaultDepths?.base ?? 560,
  );
  const [defaultWallDepth, setDefaultWallDepth] = useState(
    importState.approvedDefaultDepths?.wall ?? 350,
  );
  const [defaultTallDepth, setDefaultTallDepth] = useState(
    importState.approvedDefaultDepths?.tall ?? 600,
  );

  // Inspector text inputs for comma-separated lists
  const [drawerHeightsInput, setDrawerHeightsInput] = useState("");
  const [shelfPositionsInput, setShelfPositionsInput] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  // Load images from IndexedDB for any persisted page not yet in memory
  useEffect(() => {
    let cancelled = false;
    const missing = importState.pages.filter((p) => !pageImages[p.imageKey]);
    if (missing.length === 0) return;
    void Promise.all(
      missing.map(async (p) => {
        const url = await loadDrawingPageImage(p.imageKey);
        return url ? ([p.imageKey, url] as const) : null;
      }),
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      for (const entry of results) {
        if (entry) updates[entry[0]] = entry[1];
      }
      if (Object.keys(updates).length > 0) {
        setPageImages((prev) => ({ ...prev, ...updates }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [importState.pages, pageImages]);

  const activePage: DrawingPageMeta | null = useMemo(() => {
    if (importState.pages.length === 0) return null;
    return importState.pages.find((p) => p.id === importState.activePageId) ?? importState.pages[0];
  }, [importState.pages, importState.activePageId]);

  const activeCab: DrawingExtractedCabinet | null = useMemo(() => {
    if (importState.cabinets.length === 0) return null;
    return importState.cabinets.find((c) => c.id === importState.activeCabinetId) ?? importState.cabinets[0];
  }, [importState.cabinets, importState.activeCabinetId]);

  useEffect(() => {
    setDrawerHeightsInput(activeCab?.drawerHeightsMm?.join(", ") ?? "");
    setShelfPositionsInput(activeCab?.shelfPositionsMm?.join(", ") ?? "");
  }, [activeCab?.id, activeCab?.drawerHeightsMm, activeCab?.shelfPositionsMm]);

  const activeImageDataUrl = activePage ? pageImages[activePage.imageKey] ?? null : null;

  const activeGeneratedCabinet: Cabinet | null = useMemo(() => {
    if (!activeCab?.generatedCabinetId) return null;
    return cabinets.find((c) => c.id === activeCab.generatedCabinetId) ?? null;
  }, [activeCab, cabinets]);

  // Produce cropped drawing region when in Verify 3D mode
  useEffect(() => {
    if (centerMode !== "verify3d" || !activeCab) {
      setCroppedUrl(null);
      return;
    }
    const ref =
      activeCab.sourceRefs.find((r) => r.pageId === activePage?.id) ??
      activeCab.sourceRefs[0];
    if (!ref) {
      setCroppedUrl(null);
      return;
    }
    const targetPage = importState.pages.find((p) => p.id === ref.pageId);
    const srcUrl = targetPage ? pageImages[targetPage.imageKey] : null;
    if (!srcUrl) {
      setCroppedUrl(null);
      return;
    }
    let cancelled = false;
    cropImageRegion(srcUrl, ref.box, 0.1)
      .then((url) => {
        if (!cancelled) setCroppedUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCroppedUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [centerMode, activeCab, activePage?.id, importState.pages, pageImages]);

  const counters = useMemo(() => getDrawingImportCounters(importState.cabinets), [importState.cabinets]);

  const filteredCabinets = useMemo(() => {
    return importState.cabinets.filter((c) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "needs-review") return c.status === "needs-review" || c.status === "error";
      if (statusFilter === "approved") return c.status === "approved";
      if (statusFilter === "generated") return c.status === "generated";
      if (statusFilter === "verified") return c.status === "verified";
      if (statusFilter === "missing") return c.widthMm == null || c.heightMm == null || c.depthMm == null;
      return true;
    });
  }, [importState.cabinets, statusFilter]);

  const pageBoxes = useMemo(() => {
    if (!activePage) return [];
    const list: Array<{ cab: DrawingExtractedCabinet; box: { x: number; y: number; w: number; h: number } }> = [];
    for (const cab of importState.cabinets) {
      const ref = cab.sourceRefs.find((r) => r.pageId === activePage.id);
      if (ref) list.push({ cab, box: ref.box });
    }
    return list;
  }, [activePage, importState.cabinets]);

  const activeChains = useMemo(() => {
    if (!activePage) return importState.dimensionChains;
    const onPage = importState.dimensionChains.filter((ch) => ch.pageId === activePage.id);
    return onPage.length > 0 ? onPage : importState.dimensionChains;
  }, [activePage, importState.dimensionChains]);

  const plyMaterials = useMemo(() => plyMaterialsOf(settings), [settings]);

  // Step 1: Upload PDF/PNG/JPG
  const handleFilesSelected = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setErrorBanner(null);
      const newPages: DrawingPageMeta[] = [];
      const newImgMap: Record<string, string> = {};
      const importId = importState.importId;

      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setBusyLabel(`Reading ${file.name}...`);
          setBusyRatio(0.05);
          const rendered = await rasterizeDrawingFile(file, (msg, ratio) => {
            setBusyLabel(msg);
            setBusyRatio(ratio);
          });

          for (const page of rendered) {
            const pageId = `pg-${uid()}`;
            const imageKey = makeDrawingImageKey(importId, pageId);
            await saveDrawingPageImage(imageKey, page.dataUrl);
            newImgMap[imageKey] = page.dataUrl;
            newPages.push({
              id: pageId,
              fileName: file.name,
              pageIndex: page.pageIndex,
              pageCount: page.pageCount,
              mimeType: page.mimeType,
              widthPx: page.widthPx,
              heightPx: page.heightPx,
              viewKind: "unknown",
              wallLabel: `Wall ${String.fromCharCode(65 + Math.min(25, importState.pages.length + newPages.length))}`,
              imageKey,
              analyzed: false,
              analyzedAt: null,
              detectedUnit: "unknown",
            });
          }
        }

        setPageImages((prev) => ({ ...prev, ...newImgMap }));
        updateImportState((prev) => ({
          ...prev,
          pages: [...prev.pages, ...newPages],
          activePageId: prev.activePageId ?? newPages[0]?.id ?? null,
        }));
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setCenterMode("drawing");
        showToast(`Imported ${newPages.length} drawing page${newPages.length === 1 ? "" : "s"}.`);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : "Failed to import drawing file.");
      } finally {
        setBusyLabel(null);
        setBusyRatio(0);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [importState.importId, importState.pages.length, showToast, updateImportState],
  );

  // Step 2: Analyze single page or all unanalyzed pages via server-side Gemini endpoint
  const analyzePages = useCallback(
    async (pagesToAnalyze: DrawingPageMeta[]) => {
      if (pagesToAnalyze.length === 0) return;
      setErrorBanner(null);

      let runningCabinets = [...importState.cabinets];
      let runningChains = [...importState.dimensionChains];
      let runningPages = [...importState.pages];

      try {
        for (let idx = 0; idx < pagesToAnalyze.length; idx++) {
          const pg = pagesToAnalyze[idx];
          setBusyLabel(`Analyzing ${pg.fileName} (page ${pg.pageIndex + 1})...`);
          setBusyRatio((idx + 0.25) / pagesToAnalyze.length);

          let dataUrl = pageImages[pg.imageKey];
          if (!dataUrl) {
            dataUrl = (await loadDrawingPageImage(pg.imageKey)) ?? "";
          }
          if (!dataUrl) {
            throw new Error(`Drawing image for page ${pg.pageIndex + 1} is missing from browser storage.`);
          }

          const knownDrawingIds = Array.from(new Set(runningCabinets.map((c) => c.drawingId)));
          const response = await fetch("/api/v1/drawing/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageDataUrl: dataUrl,
              mimeType: pg.mimeType,
              fileName: pg.fileName,
              pageIndex: pg.pageIndex,
              viewHint: pg.viewKind,
              wallHint: pg.wallLabel,
              knownDrawingIds,
            }),
          });

          const payload = (await response.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            viewKind?: DrawingViewKind;
            wallLabel?: string;
            detectedUnit?: "mm" | "cm" | "m" | "unknown";
            pageSummary?: string;
            cabinets?: RawAiCabinetPayload[];
            dimensionChains?: RawAiChainPayload[];
          };

          if (!response.ok || !payload.ok) {
            const msg = payload.error || `Drawing analysis failed (HTTP ${response.status}).`;
            runningPages = runningPages.map((p) => (p.id === pg.id ? { ...p, error: msg } : p));
            throw new Error(msg);
          }

          const resolvedView: DrawingViewKind =
            pg.viewKind !== "unknown" ? pg.viewKind : (payload.viewKind ?? "unknown");
          const resolvedWall = payload.wallLabel || pg.wallLabel || "Wall A";

          const normalized = normalizeAiAnalysisResult({
            pageId: pg.id,
            pageIndex: pg.pageIndex,
            viewKind: resolvedView,
            defaultWallLabel: resolvedWall,
            detectedUnit: payload.detectedUnit,
            rawCabinets: payload.cabinets ?? [],
            rawChains: payload.dimensionChains ?? [],
          });

          runningCabinets = reconcileDrawingCabinets(runningCabinets, normalized.cabinets);
          const otherChains = runningChains.filter((ch) => ch.pageId !== pg.id);
          runningChains = validateDimensionChains([...otherChains, ...normalized.chains], runningCabinets);

          runningPages = runningPages.map((p) =>
            p.id === pg.id
              ? {
                  ...p,
                  viewKind: resolvedView,
                  wallLabel: resolvedWall,
                  detectedUnit: payload.detectedUnit ?? "unknown",
                  pageSummary: payload.pageSummary ? translateDrawingTextToEnglish(payload.pageSummary) : "",
                  analyzed: true,
                  analyzedAt: Date.now(),
                  error: null,
                }
              : p,
          );

          updateImportState((prev) => ({
            ...prev,
            pages: runningPages,
            cabinets: runningCabinets,
            dimensionChains: runningChains,
            lastRunAt: Date.now(),
            activeCabinetId: prev.activeCabinetId ?? runningCabinets[0]?.id ?? null,
          }));
        }

        showToast(
          `Analysis complete — ${runningCabinets.length} unique cabinet${runningCabinets.length === 1 ? "" : "s"} identified.`,
        );
      } catch (err) {
        updateImportState((prev) => ({ ...prev, pages: runningPages }));
        setErrorBanner(err instanceof Error ? err.message : "Analysis failed.");
      } finally {
        setBusyLabel(null);
        setBusyRatio(0);
      }
    },
    [importState.cabinets, importState.dimensionChains, importState.pages, pageImages, showToast, updateImportState],
  );

  // Manual cabinet editing helper
  const updateCabinetItem = useCallback(
    (id: string, patch: Partial<DrawingExtractedCabinet>) => {
      updateImportState((prev) => {
        const nextCabinets = prev.cabinets.map((item) => {
          if (item.id !== id) return item;
          const updated: DrawingExtractedCabinet = {
            ...item,
            ...patch,
            fieldStatus: { ...item.fieldStatus, ...(patch.fieldStatus ?? {}) },
          };
          if (patch.widthMm !== undefined) {
            updated.fieldStatus.widthMm = patch.widthMm != null && patch.widthMm >= 40 ? "confirmed" : "missing";
          }
          if (patch.heightMm !== undefined) {
            updated.fieldStatus.heightMm = patch.heightMm != null && patch.heightMm >= 40 ? "confirmed" : "missing";
          }
          if (patch.depthMm !== undefined) {
            updated.fieldStatus.depthMm = patch.depthMm != null && patch.depthMm >= 40 ? "confirmed" : "missing";
          }
          return updated;
        });
        return {
          ...prev,
          cabinets: nextCabinets,
          dimensionChains: validateDimensionChains(prev.dimensionChains, nextCabinets),
        };
      });
    },
    [updateImportState],
  );

  const handleAddManualCabinet = useCallback(
    (box?: { x: number; y: number; w: number; h: number }) => {
      const nextNum = importState.cabinets.length + 1;
      const drawingId = `C${String(nextNum).padStart(2, "0")}`;
      const newCab: DrawingExtractedCabinet = {
        id: `dc-${uid()}`,
        drawingId,
        name: `Base Cabinet ${drawingId}`,
        cabinetType: "base",
        widthMm: null,
        heightMm: null,
        depthMm: null,
        sourceUnit: "mm",
        qty: 1,
        wallLabel: activePage?.wallLabel || "Wall A",
        orderIndex: importState.cabinets.length,
        gapBeforeMm: 0,
        elevationMm: 0,
        isUpper: false,
        hasToeKick: true,
        toeKickHeightMm: settings.kickHeight,
        drawerCount: 0,
        shelfCount: 1,
        dividerCount: 0,
        doorKind: "double",
        doorSwing: "left",
        confidence: 1,
        fieldStatus: {
          type: "confirmed",
          widthMm: "missing",
          heightMm: "missing",
          depthMm: "missing",
          doors: "confirmed",
          shelves: "confirmed",
        },
        warnings: ["Enter width, height, and depth (mm) before generating."],
        sourceRefs: activePage
          ? [
              {
                pageId: activePage.id,
                pageIndex: activePage.pageIndex,
                viewKind: activePage.viewKind,
                wallLabel: activePage.wallLabel,
                box: box ?? { x: 0.12, y: 0.35, w: 0.15, h: 0.35 },
              },
            ]
          : [],
        status: "needs-review",
        selected: true,
        generatedCabinetId: null,
        verifiedAt: null,
        errorMessage: null,
      };
      updateImportState((prev) => ({
        ...prev,
        cabinets: [...prev.cabinets, newCab],
        activeCabinetId: newCab.id,
      }));
      setIsDrawingBoxMode(false);
    },
    [activePage, importState.cabinets.length, settings.kickHeight, updateImportState],
  );

  const handleDeletePage = useCallback(
    async (page: DrawingPageMeta) => {
      await deleteDrawingPageImage(page.imageKey);
      setPageImages((prev) => {
        const next = { ...prev };
        delete next[page.imageKey];
        return next;
      });
      updateImportState((prev) => {
        const remainingPages = prev.pages.filter((p) => p.id !== page.id);
        const remainingCabinets = prev.cabinets
          .map((c) => ({ ...c, sourceRefs: c.sourceRefs.filter((r) => r.pageId !== page.id) }))
          .filter((c) => c.sourceRefs.length > 0 || c.generatedCabinetId);
        const remainingChains = prev.dimensionChains.filter((ch) => ch.pageId !== page.id);
        return {
          ...prev,
          pages: remainingPages,
          cabinets: remainingCabinets,
          dimensionChains: validateDimensionChains(remainingChains, remainingCabinets),
          activePageId: prev.activePageId === page.id ? (remainingPages[0]?.id ?? null) : prev.activePageId,
        };
      });
    },
    [updateImportState],
  );

  const handleDeleteCabinetItem = useCallback(
    (id: string) => {
      updateImportState((prev) => {
        const remaining = prev.cabinets.filter((c) => c.id !== id);
        return {
          ...prev,
          cabinets: remaining,
          dimensionChains: validateDimensionChains(prev.dimensionChains, remaining),
          activeCabinetId: prev.activeCabinetId === id ? (remaining[0]?.id ?? null) : prev.activeCabinetId,
        };
      });
    },
    [updateImportState],
  );

  // Apply explicitly approved default depths to cabinets missing depth
  const handleApplyApprovedDepths = useCallback(() => {
    const baseD = Math.max(100, Math.round(defaultBaseDepth));
    const wallD = Math.max(100, Math.round(defaultWallDepth));
    const tallD = Math.max(100, Math.round(defaultTallDepth));
    let count = 0;
    updateImportState((prev) => {
      const nextCabinets = prev.cabinets.map((item) => {
        if (item.depthMm != null && item.depthMm > 0) return item;
        count++;
        const chosen =
          item.isUpper || item.cabinetType === "wall" || item.cabinetType === "openWall" || item.cabinetType === "cornerWall"
            ? wallD
            : item.cabinetType === "tall" || item.cabinetType === "fridgeHousing"
              ? tallD
              : baseD;
        return {
          ...item,
          depthMm: chosen,
          fieldStatus: { ...item.fieldStatus, depthMm: "confirmed" as DrawingFieldStatus },
          warnings: item.warnings.filter((w) => !/depth/i.test(w)),
        };
      });
      return {
        ...prev,
        cabinets: nextCabinets,
        approvedDefaultDepths: { base: baseD, wall: wallD, tall: tallD },
      };
    });
    setShowDefaultsBar(false);
    showToast(count > 0 ? `Applied approved default depth to ${count} cabinet(s).` : "All cabinets already have depths.");
  }, [defaultBaseDepth, defaultTallDepth, defaultWallDepth, showToast, updateImportState]);

  // Step 4: Generate real parametric Cabinet objects (batch or single)
  const generateCabinetsForItems = useCallback(
    (targets: DrawingExtractedCabinet[]) => {
      if (targets.length === 0) {
        setErrorBanner("Select at least one cabinet to generate.");
        return;
      }
      setErrorBanner(null);

      let workingCabs = [...cabinets];
      const updatedMap = new Map<string, Partial<DrawingExtractedCabinet>>();
      let generatedCount = 0;
      let skippedCount = 0;

      for (const item of targets) {
        const check = canGenerateCabinet(item);
        if (!check.ok) {
          skippedCount++;
          updatedMap.set(item.id, {
            status: "error",
            errorMessage: check.reason || "Missing required dimensions.",
          });
          continue;
        }
        try {
          const { cabinet, replacedId } = generateCabinetFromDrawingItem(
            item,
            importState.importId,
            settings,
            workingCabs,
          );
          if (replacedId) {
            workingCabs = workingCabs.map((c) => (c.id === replacedId ? cabinet : c));
          } else {
            workingCabs = [...workingCabs, cabinet];
          }
          generatedCount++;
          updatedMap.set(item.id, {
            generatedCabinetId: cabinet.id,
            status: item.status === "verified" ? "verified" : "generated",
            errorMessage: null,
          });
        } catch (err) {
          skippedCount++;
          updatedMap.set(item.id, {
            status: "error",
            errorMessage: err instanceof Error ? err.message : "Failed to generate cabinet.",
          });
        }
      }

      if (generatedCount > 0) {
        const finalCabs = workingCabs;
        setCabinets(() => finalCabs);
      }
      updateImportState((prev) => ({
        ...prev,
        cabinets: prev.cabinets.map((item) => {
          const patch = updatedMap.get(item.id);
          return patch ? { ...item, ...patch } : item;
        }),
      }));

      if (skippedCount > 0 && generatedCount === 0) {
        setErrorBanner(`Could not generate ${skippedCount} cabinet(s) — fill in missing width, height, and depth first.`);
      } else {
        showToast(
          `Generated ${generatedCount} parametric cabinet${generatedCount === 1 ? "" : "s"}${
            skippedCount > 0 ? ` (${skippedCount} skipped — review errors)` : ""
          }.`,
        );
      }
    },
    [cabinets, importState.importId, setCabinets, settings, showToast, updateImportState],
  );

  // Step 6: Create Assembly Run from generated cabinets
  const handleCreateAssembly = useCallback(() => {
    setErrorBanner(null);
    try {
      const run = buildAssemblyRunFromDrawing(importState.cabinets, cabinets, project);
      setProject((prev) => {
        const currentRuns = prev.cabinetRuns ?? [];
        const exists = currentRuns.some((r) => r.id === run.id);
        const nextRuns = exists
          ? currentRuns.map((r) => (r.id === run.id ? run : r))
          : [...currentRuns, run];
        return {
          ...prev,
          cabinetRuns: nextRuns,
          drawingImport: {
            ...(prev.drawingImport ?? createEmptyDrawingImportState()),
            lastAssemblyRunId: run.id,
          },
        };
      });
      showToast(`Assembly "${run.name}" ready with ${run.cabinetIds.length} cabinets.`);
      onOpenAssembly?.();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not build assembly.");
    }
  }, [cabinets, importState.cabinets, onOpenAssembly, project, setProject, showToast]);

  // Drawing canvas pointer handlers (pan or draw new bounding box)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (centerMode !== "drawing" || !activeImageDataUrl) return;
    if (isDrawingBoxMode) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      drawBoxStartRef.current = { x, y };
      setDraftBox({ x, y, w: 0, h: 0 });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDrawingBoxMode && drawBoxStartRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const cx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const cy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const start = drawBoxStartRef.current;
      setDraftBox({
        x: Math.min(start.x, cx),
        y: Math.min(start.y, cy),
        w: Math.abs(cx - start.x),
        h: Math.abs(cy - start.y),
      });
      return;
    }
    if (isPanning && panStartRef.current) {
      setPan({
        x: panStartRef.current.px + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.py + (e.clientY - panStartRef.current.y),
      });
    }
  };

  const handleCanvasPointerUp = () => {
    if (isDrawingBoxMode && drawBoxStartRef.current && draftBox) {
      if (draftBox.w > 0.025 && draftBox.h > 0.025) {
        handleAddManualCabinet(draftBox);
      }
      drawBoxStartRef.current = null;
      setDraftBox(null);
      return;
    }
    setIsPanning(false);
    panStartRef.current = null;
  };

  // Workflow stepper state
  const workflowSteps = [
    { label: "Upload", done: importState.pages.length > 0 },
    { label: "Detect", done: importState.pages.some((p) => p.analyzed) },
    { label: "Review", done: counters.approved > 0 },
    { label: "Generate", done: counters.generated > 0 },
    { label: "Verify 3D", done: counters.verified > 0 },
    { label: "Assembly", done: !!importState.lastAssemblyRunId },
  ];

  const selectedItems = importState.cabinets.filter((c) => c.selected);
  const allFilteredSelected =
    filteredCabinets.length > 0 && filteredCabinets.every((c) => c.selected);

  return (
    <div className="h-full flex flex-col bg-[#0f1318] text-slate-100 select-none overflow-hidden">
      {/* ===== Top Header: Stepper + Counters + Primary Actions ===== */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#151a22] border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-200 text-xs font-semibold shrink-0">
            <Sparkles size={13} />
            <span>AI Drawing Import</span>
          </div>
          <div className="hidden xl:flex items-center gap-1 text-[10px]">
            {workflowSteps.map((step, i) => (
              <div key={step.label} className="flex items-center gap-1">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${
                    step.done
                      ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                      : "bg-slate-800/70 border-slate-700/70 text-slate-400"
                  }`}
                >
                  {step.done ? <Check size={9} /> : <span>{i + 1}</span>}
                  {step.label}
                </span>
                {i < workflowSteps.length - 1 && (
                  <ChevronRight size={10} className="text-slate-600" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Counters */}
        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          <span className="px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-slate-200">
            Total <b>{counters.total}</b>
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-400/30 text-amber-200">
            Review <b>{counters.needsReview}</b>
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-400/30 text-emerald-200">
            Approved <b>{counters.approved}</b>
          </span>
          <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-400/30 text-indigo-200">
            Generated <b>{counters.generated}</b>
          </span>
          <span className="px-2 py-0.5 rounded bg-teal-500/15 border border-teal-400/35 text-teal-200">
            Verified <b>{counters.verified}</b>
          </span>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowDefaultsBar((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
            title="Apply explicitly approved project default depths when drawings omit depth"
          >
            Default Depths
          </button>
          <button
            type="button"
            disabled={!activePage || !!busyLabel}
            onClick={() => activePage && void analyzePages([activePage])}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white transition"
          >
            {busyLabel ? <Loader2 size={12} className="animate-spin" /> : <ScanLine size={12} />}
            <span>Analyze Page</span>
          </button>
          <button
            type="button"
            disabled={selectedItems.length === 0 || !!busyLabel}
            onClick={() => generateCabinetsForItems(selectedItems)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition"
          >
            <Wand2 size={12} />
            <span>GENERATE SELECTED CABINETS ({selectedItems.length})</span>
          </button>
          <button
            type="button"
            disabled={counters.generated === 0}
            onClick={handleCreateAssembly}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white transition"
          >
            <Layers2 size={12} />
            <span>Create Assembly</span>
          </button>
        </div>
      </div>

      {/* Optional Approved Defaults Depth Bar */}
      {showDefaultsBar && (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 bg-[#1a2230] border-b border-sky-500/30 text-xs shrink-0">
          <span className="text-sky-200 font-semibold">Approved Default Depths (only fills missing depths):</span>
          <label className="flex items-center gap-1.5 text-slate-300">
            Base (mm)
            <input
              type="number"
              min={100}
              max={1200}
              value={defaultBaseDepth}
              onChange={(e) => setDefaultBaseDepth(Number(e.target.value) || 560)}
              className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
          </label>
          <label className="flex items-center gap-1.5 text-slate-300">
            Wall (mm)
            <input
              type="number"
              min={100}
              max={900}
              value={defaultWallDepth}
              onChange={(e) => setDefaultWallDepth(Number(e.target.value) || 350)}
              className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
          </label>
          <label className="flex items-center gap-1.5 text-slate-300">
            Tall (mm)
            <input
              type="number"
              min={100}
              max={1200}
              value={defaultTallDepth}
              onChange={(e) => setDefaultTallDepth(Number(e.target.value) || 600)}
              className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
            />
          </label>
          <button
            type="button"
            onClick={handleApplyApprovedDepths}
            className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
          >
            Apply to Missing Depths
          </button>
          <button
            type="button"
            onClick={() => setShowDefaultsBar(false)}
            className="ml-auto text-slate-400 hover:text-slate-200"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Progress / Error / Toast Bars */}
      {busyLabel && (
        <div className="px-3 py-1.5 bg-sky-950/80 border-b border-sky-500/30 flex items-center gap-3 text-xs text-sky-200 shrink-0">
          <Loader2 size={13} className="animate-spin shrink-0" />
          <span className="truncate">{busyLabel}</span>
          <div className="flex-1 max-w-xs h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-200"
              style={{ width: `${Math.round(Math.max(0.08, Math.min(1, busyRatio)) * 100)}%` }}
            />
          </div>
        </div>
      )}
      {errorBanner && (
        <div className="px-3 py-1.5 bg-rose-950/90 border-b border-rose-500/40 flex items-center justify-between gap-2 text-xs text-rose-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={13} className="shrink-0 text-rose-400" />
            <span className="truncate">{errorBanner}</span>
          </div>
          <button type="button" onClick={() => setErrorBanner(null)} className="text-rose-300 hover:text-white shrink-0">
            <X size={13} />
          </button>
        </div>
      )}
      {toast && (
        <div className="px-3 py-1.5 bg-emerald-950/90 border-b border-emerald-500/40 flex items-center justify-between gap-2 text-xs text-emerald-200 shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={13} className="text-emerald-400" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-300 hover:text-white">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
        multiple
        className="hidden"
        onChange={(e) => void handleFilesSelected(e.target.files)}
      />

      {/* ===== Main Three-Pane Studio Workspace ===== */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* ---------- LEFT PANEL: Pages + Detected Cabinet Checklist ---------- */}
        <aside className="w-[300px] shrink-0 flex flex-col bg-[#12171e] border-r border-slate-800/80 overflow-hidden">
          {/* Upload Dropzone */}
          <div className="p-2.5 border-b border-slate-800/80 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className="w-full flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-lg border border-dashed border-slate-600 hover:border-sky-400 bg-slate-900/60 hover:bg-sky-500/5 text-center transition"
            >
              <Upload size={16} className="text-sky-400" />
              <span className="text-xs font-semibold text-slate-200">Upload PDF, PNG, or JPG</span>
              <span className="text-[10px] text-slate-400">
                Hebrew, Arabic &amp; English labels auto-translated to English
              </span>
            </button>
            {importState.pages.filter((p) => !p.analyzed).length > 1 && (
              <button
                type="button"
                disabled={!!busyLabel}
                onClick={() => void analyzePages(importState.pages.filter((p) => !p.analyzed))}
                className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 py-1 rounded text-[11px] font-semibold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 transition disabled:opacity-45"
              >
                <Sparkles size={11} />
                Analyze All {importState.pages.filter((p) => !p.analyzed).length} Unscanned Pages
              </button>
            )}
          </div>

          {/* Imported Drawing Pages */}
          <div className="border-b border-slate-800/80 max-h-[190px] overflow-y-auto shrink-0">
            <div className="px-2.5 py-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 sticky top-0 bg-[#12171e] z-10">
              <span>Drawing Pages ({importState.pages.length})</span>
            </div>
            {importState.pages.length === 0 ? (
              <div className="px-3 pb-3 text-[11px] text-slate-500">
                No drawings imported yet. Upload a kitchen or wardrobe PDF/image above.
              </div>
            ) : (
              <div className="px-2 pb-2 space-y-1">
                {importState.pages.map((pg) => {
                  const active = activePage?.id === pg.id;
                  const thumb = pageImages[pg.imageKey];
                  return (
                    <div
                      key={pg.id}
                      onClick={() => {
                        updateImportState((prev) => ({ ...prev, activePageId: pg.id }));
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      className={`group flex items-center gap-2 p-1.5 rounded-md border cursor-pointer transition ${
                        active
                          ? "bg-sky-500/12 border-sky-400/40"
                          : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="w-10 h-8 rounded overflow-hidden bg-slate-950 border border-slate-700 shrink-0 flex items-center justify-center">
                        {thumb ? (
                          <img src={thumb} alt={pg.fileName} className="w-full h-full object-cover" />
                        ) : (
                          <FileUp size={12} className="text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-slate-200 truncate">
                          {pg.fileName} {pg.pageCount > 1 ? `· p${pg.pageIndex + 1}` : ""}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 text-[9px]">
                          <span className="px-1 py-0.2 rounded bg-slate-800 text-slate-300 uppercase">
                            {pg.viewKind}
                          </span>
                          <span className="text-slate-400 truncate">{pg.wallLabel}</span>
                          {pg.analyzed && (
                            <span className="text-emerald-300 font-semibold">• Done</span>
                          )}
                          {pg.error && (
                            <span className="text-rose-300 font-semibold">• Error</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeletePage(pg);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition"
                        title="Remove page"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Detected Cabinet Checklist */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="px-2.5 py-2 border-b border-slate-800/70 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Cabinets ({filteredCabinets.length}/{importState.cabinets.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddManualCabinet()}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                  >
                    <Plus size={10} /> Add
                  </button>
                </div>
              </div>
              {/* Filter Chips */}
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["all", "All"],
                    ["needs-review", "Review"],
                    ["approved", "Approved"],
                    ["generated", "Generated"],
                    ["verified", "Verified"],
                    ["missing", "Missing"],
                  ] as Array<[StatusFilter, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition ${
                      statusFilter === key
                        ? "bg-sky-500/20 border-sky-400/50 text-sky-200"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {filteredCabinets.length > 0 && (
                <label className="flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={(e) => {
                      const ids = new Set(filteredCabinets.map((c) => c.id));
                      updateImportState((prev) => ({
                        ...prev,
                        cabinets: prev.cabinets.map((c) =>
                          ids.has(c.id) ? { ...c, selected: e.target.checked } : c,
                        ),
                      }));
                    }}
                  />
                  Select all shown
                </label>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredCabinets.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-500">
                  {importState.cabinets.length === 0
                    ? "Run Analyze Page or add a cabinet manually to populate the list."
                    : "No cabinets match the current filter."}
                </div>
              ) : (
                filteredCabinets.map((item) => {
                  const selected = activeCab?.id === item.id;
                  const badge = STATUS_BADGE_MAP[item.status];
                  const multiView = item.sourceRefs.length > 1;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        updateImportState((prev) => ({
                          ...prev,
                          activeCabinetId: item.id,
                          activePageId: item.sourceRefs[0]?.pageId ?? prev.activePageId,
                        }));
                      }}
                      className={`flex items-start gap-2 p-2 rounded-md border cursor-pointer transition ${
                        selected
                          ? "bg-sky-500/15 border-sky-400/50"
                          : "bg-slate-900/55 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => updateCabinetItem(item.id, { selected: e.target.checked })}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-slate-100 truncate">
                            {item.drawingId} · {item.name}
                          </span>
                          {multiView && (
                            <span
                              className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-200 border border-purple-400/30 shrink-0"
                              title="Reconciled across multiple drawing views"
                            >
                              {item.sourceRefs.length} views
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                          {item.widthMm ?? "?"} × {item.heightMm ?? "?"} × {item.depthMm ?? "?"} mm
                          {item.qty > 1 ? ` · ×${item.qty}` : ""}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span className={`px-1 py-0.2 rounded border text-[8.5px] font-semibold ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="text-[9px] text-slate-500">
                            {item.isUpper ? "Upper" : "Lower"} · {item.wallLabel}
                          </span>
                          {item.drawerCount > 0 && (
                            <span className="text-[9px] text-slate-400">{item.drawerCount}D</span>
                          )}
                          {item.shelfCount > 0 && (
                            <span className="text-[9px] text-slate-400">{item.shelfCount}S</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* ---------- CENTER PANE: Interactive Drawing Viewer OR Side-by-Side 3D Verify ---------- */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#0b0e12] overflow-hidden">
          {/* Center Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#12171e] border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCenterMode("drawing")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border transition ${
                  centerMode === "drawing"
                    ? "bg-sky-500/20 border-sky-400/45 text-sky-200"
                    : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Maximize2 size={12} /> Drawing Viewer
              </button>
              <button
                type="button"
                onClick={() => setCenterMode("verify3d")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border transition ${
                  centerMode === "verify3d"
                    ? "bg-teal-500/20 border-teal-400/45 text-teal-200"
                    : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Columns2 size={12} /> Verify in 3D
              </button>
            </div>

            {centerMode === "drawing" ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {activePage && (
                  <>
                    <select
                      value={activePage.viewKind}
                      onChange={(e) =>
                        updateImportState((prev) => ({
                          ...prev,
                          pages: prev.pages.map((p) =>
                            p.id === activePage.id ? { ...p, viewKind: e.target.value as DrawingViewKind } : p,
                          ),
                        }))
                      }
                      className="px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px]"
                      title="Page view kind"
                    >
                      {VIEW_KIND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={activePage.wallLabel}
                      onChange={(e) =>
                        updateImportState((prev) => ({
                          ...prev,
                          pages: prev.pages.map((p) =>
                            p.id === activePage.id ? { ...p, wallLabel: e.target.value } : p,
                          ),
                        }))
                      }
                      className="w-24 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px]"
                      placeholder="Wall label"
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsDrawingBoxMode((v) => !v)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium ${
                    isDrawingBoxMode
                      ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                      : "bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
                  }`}
                >
                  {isDrawingBoxMode ? "Cancel Draw Box" : "+ Draw Box"}
                </button>
                <div className="h-4 w-px bg-slate-700 mx-0.5" />
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={showOverlayIds} onChange={(e) => setShowOverlayIds(e.target.checked)} />
                  IDs
                </label>
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={showOverlayDims} onChange={(e) => setShowOverlayDims(e.target.checked)} />
                  Dims
                </label>
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={showOverlayLabels} onChange={(e) => setShowOverlayLabels(e.target.checked)} />
                  Labels
                </label>
                <div className="h-4 w-px bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.2) * 10) / 10))}
                  className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
                  title="Zoom out"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="w-10 text-center tabular-nums text-slate-300">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.2) * 10) / 10))}
                  className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
                  title="Zoom in"
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
                  title="Reset view"
                >
                  <RefreshCw size={12} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px]">
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={verifyDoorsOpen} onChange={(e) => setVerifyDoorsOpen(e.target.checked)} />
                  Open Doors
                </label>
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={verifyDrawersOpen} onChange={(e) => setVerifyDrawersOpen(e.target.checked)} />
                  Open Drawers
                </label>
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={verifyShowDims} onChange={(e) => setVerifyShowDims(e.target.checked)} />
                  Dims
                </label>
                <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={verifyXray} onChange={(e) => setVerifyXray(e.target.checked)} />
                  X-Ray
                </label>
                {activeCab && activeGeneratedCabinet && (
                  <button
                    type="button"
                    onClick={() =>
                      updateCabinetItem(activeCab.id, {
                        status: "verified",
                        verifiedAt: Date.now(),
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-500 text-white font-semibold"
                  >
                    <CheckCircle2 size={12} />
                    {activeCab.status === "verified" ? "Verified" : "Mark Verified"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Center Main Area */}
          {centerMode === "drawing" ? (
            <div
              ref={viewerRef}
              onWheel={(e) => {
                if (!activeImageDataUrl) return;
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.15 : -0.15;
                setZoom((z) => Math.max(0.4, Math.min(4, Math.round((z + delta) * 100) / 100)));
              }}
              className="flex-1 min-h-0 relative overflow-hidden flex items-center justify-center bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px]"
            >
              {!activePage || !activeImageDataUrl ? (
                <div className="max-w-md text-center px-6 py-8 rounded-xl bg-[#12171e]/90 border border-slate-800">
                  <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                    <FileUp size={22} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-100">Import an Architectural Drawing</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    Upload a kitchen or wardrobe elevation or floor plan (PDF, PNG, JPG). Hebrew and Arabic annotations are automatically translated into English, and every generated unit uses the real parametric cabinet engine.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
                  >
                    <Upload size={13} /> Choose PDF / Image
                  </button>
                </div>
              ) : (
                <div
                  className={`relative origin-center ${isDrawingBoxMode ? "cursor-crosshair" : isPanning ? "cursor-grabbing" : "cursor-grab"}`}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  }}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                >
                  <img
                    src={activeImageDataUrl}
                    alt={activePage.fileName}
                    draggable={false}
                    className="max-h-[70vh] max-w-[68vw] object-contain rounded shadow-2xl bg-white"
                  />

                  {/* Clickable Cabinet Bounding Boxes */}
                  {pageBoxes.map(({ cab, box }) => {
                    const isSelected = activeCab?.id === cab.id;
                    const strokeColor =
                      cab.status === "verified"
                        ? "#14b8a6"
                        : cab.status === "generated"
                          ? "#6366f1"
                          : cab.status === "approved"
                            ? "#10b981"
                            : cab.status === "error"
                              ? "#f43f5e"
                              : cab.status === "needs-review"
                                ? "#f59e0b"
                                : "#38bdf8";
                    return (
                      <button
                        key={cab.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateImportState((prev) => ({ ...prev, activeCabinetId: cab.id }));
                        }}
                        style={{
                          left: `${box.x * 100}%`,
                          top: `${box.y * 100}%`,
                          width: `${box.w * 100}%`,
                          height: `${box.h * 100}%`,
                          borderColor: strokeColor,
                          backgroundColor: isSelected ? `${strokeColor}33` : `${strokeColor}18`,
                          boxShadow: isSelected ? `0 0 0 2px ${strokeColor}` : undefined,
                        }}
                        className="absolute border-2 rounded-sm transition hover:brightness-125 text-left"
                        title={`${cab.drawingId} — ${cab.name}`}
                      >
                        {(showOverlayIds || showOverlayDims || showOverlayLabels) && (
                          <div
                            style={{ backgroundColor: strokeColor }}
                            className="absolute -top-5 left-0 px-1 py-0.5 rounded-t text-[9px] font-bold text-slate-950 whitespace-nowrap leading-none shadow"
                          >
                            {showOverlayIds ? cab.drawingId : ""}
                            {showOverlayLabels ? ` ${cab.name}` : ""}
                            {showOverlayDims
                              ? ` (${cab.widthMm ?? "?"}×${cab.heightMm ?? "?"})`
                              : ""}
                          </div>
                        )}
                      </button>
                    );
                  })}

                  {/* Active Draft Box */}
                  {draftBox && draftBox.w > 0.005 && draftBox.h > 0.005 && (
                    <div
                      style={{
                        left: `${draftBox.x * 100}%`,
                        top: `${draftBox.y * 100}%`,
                        width: `${draftBox.w * 100}%`,
                        height: `${draftBox.h * 100}%`,
                      }}
                      className="absolute border-2 border-dashed border-amber-400 bg-amber-400/20 pointer-events-none"
                    />
                  )}
                </div>
              )}
            </div>
          ) : (
            /* ===== Side-by-Side Verify in 3D Mode ===== */
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 overflow-hidden">
              <div className="flex flex-col min-h-0 bg-[#0d1117]">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-300 bg-[#12171e] border-b border-slate-800 flex items-center justify-between">
                  <span>Original Drawing Crop {activeCab ? `· ${activeCab.drawingId}` : ""}</span>
                  {activeCab?.originalLabel && hasNonLatinScript(activeCab.originalLabel) && (
                    <span className="text-[10px] text-amber-300 truncate max-w-[200px]">
                      Source: {activeCab.originalLabel}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-auto">
                  {croppedUrl ? (
                    <img
                      src={croppedUrl}
                      alt={activeCab?.drawingId ?? "Cropped drawing"}
                      className="max-w-full max-h-full object-contain rounded border border-slate-700 bg-white shadow-xl"
                    />
                  ) : (
                    <div className="text-xs text-slate-500 text-center max-w-xs">
                      Select a cabinet linked to an imported drawing region to compare side-by-side.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col min-h-0 bg-[#0d1117]">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-300 bg-[#12171e] border-b border-slate-800 flex items-center justify-between">
                  <span>Generated Parametric 3D Cabinet</span>
                  {activeGeneratedCabinet && (
                    <span className="text-[10px] text-teal-300 tabular-nums">
                      {activeGeneratedCabinet.width}×{activeGeneratedCabinet.height}×{activeGeneratedCabinet.depth} mm
                    </span>
                  )}
                </div>
                <div className="flex-1 min-h-0 relative">
                  {activeGeneratedCabinet ? (
                    <ThreeCanvas
                      cabinets={[activeGeneratedCabinet]}
                      settings={settings}
                      showDims={verifyShowDims}
                      doorsOpen={verifyDoorsOpen}
                      drawersOpen={verifyDrawersOpen}
                      xray={verifyXray}
                      selectedCabinetId={activeGeneratedCabinet.id}
                      className="w-full h-full"
                    />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center gap-3 p-4 text-center">
                      <Box size={28} className="text-slate-600" />
                      <p className="text-xs text-slate-400 max-w-xs">
                        This cabinet has not been generated yet. Validate its dimensions and click Generate to inspect it in live 3D.
                      </p>
                      {activeCab && (
                        <button
                          type="button"
                          onClick={() => generateCabinetsForItems([activeCab])}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          <Wand2 size={12} /> Generate {activeCab.drawingId} Now
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Dimension-Chain Math Check Footer */}
          {activeChains.length > 0 && (
            <div className="px-3 py-1.5 bg-[#12171e] border-t border-slate-800/80 max-h-[84px] overflow-y-auto shrink-0 space-y-1">
              {activeChains.map((ch) => (
                <div
                  key={ch.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-[11px] border ${
                    ch.status === "ok"
                      ? "bg-emerald-500/10 border-emerald-400/30 text-emerald-200"
                      : ch.status === "conflict"
                        ? "bg-orange-500/15 border-orange-400/40 text-orange-200"
                        : "bg-slate-800/60 border-slate-700 text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {ch.status === "conflict" ? (
                      <AlertTriangle size={12} className="shrink-0 text-orange-300" />
                    ) : ch.status === "ok" ? (
                      <CheckCircle2 size={12} className="shrink-0 text-emerald-300" />
                    ) : null}
                    <span className="font-semibold truncate">{ch.label} ({ch.wallLabel}):</span>
                    <span className="truncate">{ch.note}</span>
                  </div>
                  <span className="tabular-nums text-[10px] shrink-0">
                    Sum {ch.computedSumMm} mm / Wall {ch.overallWidthMm ?? "?"} mm
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ---------- RIGHT PANEL: Selected Cabinet Inspector ---------- */}
        <aside className="w-[330px] shrink-0 flex flex-col bg-[#12171e] border-l border-slate-800/80 overflow-hidden">
          {!activeCab ? (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-500">
              Select a cabinet from the list or click a boundary box on the drawing to inspect and edit its specifications.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {/* Header & Status */}
              <div className="space-y-2 pb-2.5 border-b border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-100">
                    {activeCab.drawingId} Inspector
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${STATUS_BADGE_MAP[activeCab.status].cls}`}>
                    {STATUS_BADGE_MAP[activeCab.status].label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Confidence: {Math.round(activeCab.confidence * 100)}%</span>
                  <span>Unit source: {activeCab.sourceUnit.toUpperCase()}</span>
                </div>
                {activeCab.originalLabel && (
                  <div className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                    <span className="text-slate-500">Original drawing text: </span>
                    <span dir="auto" className="text-slate-200">{activeCab.originalLabel}</span>
                  </div>
                )}
                {activeCab.errorMessage && (
                  <div className="px-2 py-1.5 rounded bg-rose-500/15 border border-rose-400/35 text-[11px] text-rose-200">
                    {activeCab.errorMessage}
                  </div>
                )}
                {activeCab.warnings.length > 0 && (
                  <div className="p-2 rounded bg-amber-500/10 border border-amber-400/30 space-y-1">
                    {activeCab.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5 text-[10.5px] text-amber-200">
                        <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Identity & Type */}
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Drawing ID</span>
                    <input
                      type="text"
                      value={activeCab.drawingId}
                      onChange={(e) => updateCabinetItem(activeCab.id, { drawingId: e.target.value })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="text-[10px] text-slate-400">English Name</span>
                    <input
                      type="text"
                      value={activeCab.name}
                      onChange={(e) => updateCabinetItem(activeCab.id, { name: e.target.value })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Cabinet Type</span>
                    <FieldStatusTag status={activeCab.fieldStatus.type} />
                  </div>
                  <select
                    value={activeCab.cabinetType}
                    onChange={(e) => {
                      const nextType = e.target.value as CabinetType;
                      const upper = nextType === "wall" || nextType === "openWall" || nextType === "cornerWall";
                      updateCabinetItem(activeCab.id, {
                        cabinetType: nextType,
                        isUpper: upper,
                        hasToeKick: TYPE_META[nextType].kick && !upper,
                        fieldStatus: { ...activeCab.fieldStatus, type: "confirmed" },
                      });
                    }}
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  >
                    {CABINET_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Dimensions (mm) */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Dimensions (mm)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["widthMm", "Width", activeCab.widthMm, activeCab.fieldStatus.widthMm],
                      ["heightMm", "Height", activeCab.heightMm, activeCab.fieldStatus.heightMm],
                      ["depthMm", "Depth", activeCab.depthMm, activeCab.fieldStatus.depthMm],
                    ] as const
                  ).map(([key, label, value, fStatus]) => (
                    <label key={key} className="space-y-1">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] text-slate-400">{label}</span>
                        <FieldStatusTag status={fStatus} />
                      </div>
                      <input
                        type="number"
                        min={40}
                        max={4500}
                        value={value ?? ""}
                        placeholder="Missing"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          updateCabinetItem(activeCab.id, {
                            [key]: raw === "" ? null : Math.round(Number(raw)),
                          });
                        }}
                        className={`w-full px-2 py-1 rounded bg-slate-900 border tabular-nums text-slate-100 ${
                          value == null ? "border-rose-500/60" : "border-slate-700"
                        }`}
                      />
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Qty</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={activeCab.qty}
                      onChange={(e) => updateCabinetItem(activeCab.id, { qty: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Wall</span>
                    <input
                      type="text"
                      value={activeCab.wallLabel}
                      onChange={(e) => updateCabinetItem(activeCab.id, { wallLabel: e.target.value })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Order #</span>
                    <input
                      type="number"
                      min={0}
                      value={activeCab.orderIndex}
                      onChange={(e) => updateCabinetItem(activeCab.id, { orderIndex: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Elevation (mm)</span>
                    <input
                      type="number"
                      min={0}
                      value={activeCab.elevationMm ?? (activeCab.isUpper ? 1420 : 0)}
                      onChange={(e) => updateCabinetItem(activeCab.id, { elevationMm: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Gap Before (mm)</span>
                    <input
                      type="number"
                      min={0}
                      value={activeCab.gapBeforeMm ?? 0}
                      onChange={(e) => updateCabinetItem(activeCab.id, { gapBeforeMm: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeCab.hasToeKick}
                      onChange={(e) => updateCabinetItem(activeCab.id, { hasToeKick: e.target.checked })}
                    />
                    Toe Kick
                  </label>
                  {activeCab.hasToeKick && (
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                      Kick (mm)
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={activeCab.toeKickHeightMm ?? settings.kickHeight}
                        onChange={(e) => updateCabinetItem(activeCab.id, { toeKickHeightMm: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Internal Components: Drawers, Shelves, Dividers, Doors */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Internal Components
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Drawers</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={activeCab.drawerCount}
                      onChange={(e) =>
                        updateCabinetItem(activeCab.id, {
                          drawerCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          fieldStatus: { ...activeCab.fieldStatus, drawers: "confirmed" },
                        })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Shelves</span>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={activeCab.shelfCount}
                      onChange={(e) =>
                        updateCabinetItem(activeCab.id, {
                          shelfCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          fieldStatus: { ...activeCab.fieldStatus, shelves: "confirmed" },
                        })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Dividers</span>
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={activeCab.dividerCount}
                      onChange={(e) =>
                        updateCabinetItem(activeCab.id, {
                          dividerCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                </div>

                {activeCab.drawerCount > 0 && (
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Drawer Heights mm (optional, comma-separated)</span>
                    <input
                      type="text"
                      value={drawerHeightsInput}
                      placeholder="e.g. 160, 240, 320"
                      onChange={(e) => {
                        setDrawerHeightsInput(e.target.value);
                        updateCabinetItem(activeCab.id, { drawerHeightsMm: parseNumberList(e.target.value) });
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                )}

                {activeCab.shelfCount > 0 && (
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-400">Shelf Positions from bottom mm (optional)</span>
                    <input
                      type="text"
                      value={shelfPositionsInput}
                      placeholder="e.g. 240, 480"
                      onChange={(e) => {
                        setShelfPositionsInput(e.target.value);
                        updateCabinetItem(activeCab.id, { shelfPositionsMm: parseNumberList(e.target.value) });
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    />
                  </label>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 space-y-1">
                    <span className="text-[10px] text-slate-400">Door Type</span>
                    <select
                      value={activeCab.doorKind}
                      onChange={(e) =>
                        updateCabinetItem(activeCab.id, {
                          doorKind: e.target.value as DrawingDoorKind,
                          fieldStatus: { ...activeCab.fieldStatus, doors: "confirmed" },
                        })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    >
                      {DOOR_KIND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Swing</span>
                    <select
                      value={activeCab.doorSwing}
                      onChange={(e) => updateCabinetItem(activeCab.id, { doorSwing: e.target.value as "left" | "right" })}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                    >
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[10px] text-slate-400">Appliance Opening Note</span>
                  <input
                    type="text"
                    value={activeCab.applianceNote ?? ""}
                    placeholder="e.g. Built-in Oven, Microwave, Sink Plumbing"
                    onChange={(e) => updateCabinetItem(activeCab.id, { applianceNote: e.target.value || undefined })}
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </label>
              </div>

              {/* Material */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Material
                </div>
                <label className="block space-y-1">
                  <span className="text-[10px] text-slate-400">Project Plywood Material</span>
                  <select
                    value={activeCab.matId ?? ""}
                    onChange={(e) =>
                      updateCabinetItem(activeCab.id, {
                        matId: e.target.value || null,
                        fieldStatus: { ...activeCab.fieldStatus, material: "confirmed" },
                      })
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100"
                  >
                    <option value="">Project Default</option>
                    {plyMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                {activeCab.materialName && (
                  <div className="text-[10px] text-slate-400">
                    Drawing specifies: <span className="text-slate-200">{activeCab.materialName}</span>
                    {activeCab.thicknessMm ? ` (${activeCab.thicknessMm} mm)` : ""}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateCabinetItem(activeCab.id, {
                        status: "approved",
                        unitAmbiguous: false,
                        errorMessage: null,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/40 text-emerald-200 font-semibold"
                  >
                    <Check size={12} /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCabinetItem(activeCab.id, {
                        status: deriveInitialCabinetStatus({ ...activeCab, warnings: [...activeCab.warnings] }) === "detected"
                          ? "needs-review"
                          : "needs-review",
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 font-semibold"
                  >
                    Flag Review
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => generateCabinetsForItems([activeCab])}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  <Wand2 size={13} />
                  {activeGeneratedCabinet ? "Regenerate Cabinet" : "Generate This Cabinet"}
                </button>

                {activeGeneratedCabinet && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCenterMode("verify3d")}
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-teal-600/20 hover:bg-teal-600/35 border border-teal-400/40 text-teal-200 font-semibold"
                    >
                      <Eye size={12} /> Verify in 3D
                    </button>
                    {onEditCabinet && (
                      <button
                        type="button"
                        onClick={() => onEditCabinet(activeGeneratedCabinet.id)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/40 text-indigo-200 font-semibold"
                      >
                        <Box size={12} /> Edit in Studio
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteCabinetItem(activeCab.id)}
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition"
                >
                  <Trash2 size={12} /> Remove from Import List
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
