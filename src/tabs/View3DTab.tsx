import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Eye, EyeOff, FileText, Move3d, Paintbrush, Palette, PencilRuler, RotateCcw, Ruler, SlidersHorizontal, X } from "lucide-react";
import type { Cabinet, Customer, PanelItem, ProjectInfo, RoomConfig, Settings } from "../types";
import { Btn, Empty, Field, Num } from "../components/ui";
import { useContextMenu, type ContextMenuItem } from "../components/ContextMenu";
import { ThreeCanvas } from "../components/ThreeCanvas";
import { ViewportDock } from "../components/ViewportDock";
import { CabinetMaterialStudio } from "../components/CabinetMaterialStudio";
import { CATALOG_DRAG_MIME, findCatalogPreset, type CatalogDragPayload } from "../lib/catalog";
import { filterVisibleCabinets, getCabinetGroups } from "../lib/cabinetGroups";
import { getCabinetTypeInfo, getCabinetTypeTip } from "../lib/workshopTypes";
import {
  clientPresentationPackHtml,
  frontElevationSvg,
  openPrintWindow,
  svgToPngDataUrl,
} from "../lib/export";
import type { CabinetViewer } from "../three/scene";

export function View3DTab({
  cabinets,
  settings,
  setSettings,
  setCabinets,
  panels = [],
  room = null,
  onChangeRoom,
  selectedId = null,
  onSelectCabinet,
  onEditCabinet,
  onDropCatalogPreset,
  doorsOpen: controlledDoors,
  onToggleDoors,
  drawersOpen: controlledDrawers,
  onToggleDrawers,
  explodeAmount: controlledExplode,
  onExplodeChange,
  showDims: controlledDims,
  onToggleDims,
  onToggleColorMode,
  project,
  customers = [],
  onToggleGroupVisible,
  onSetAllGroupsVisible,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  setCabinets?: (fn: (c: Cabinet[]) => Cabinet[]) => void;
  panels?: PanelItem[];
  room?: RoomConfig | null;
  onChangeRoom?: (next: RoomConfig) => void;
  selectedId?: string | null;
  onSelectCabinet?: (id: string) => void;
  onEditCabinet?: (id: string) => void;
  onDropCatalogPreset?: (payload: CatalogDragPayload) => void;
  doorsOpen?: boolean;
  onToggleDoors?: () => void;
  drawersOpen?: boolean;
  onToggleDrawers?: () => void;
  explodeAmount?: number;
  onExplodeChange?: (value: number) => void;
  showDims?: boolean;
  onToggleDims?: () => void;
  onToggleColorMode?: () => void;
  project?: ProjectInfo;
  customers?: Customer[];
  onToggleGroupVisible?: (groupId: string) => void;
  onSetAllGroupsVisible?: (visible: boolean) => void;
}) {
  const viewer = useRef<CabinetViewer | null>(null);
  const { openContextMenu } = useContextMenu();
  const rightDownRef = useRef<{ x: number; y: number } | null>(null);
  const [spacing, setSpacing] = useState(0);

  const [internalDoors, setInternalDoors] = useState(false);
  const doorsOpen = controlledDoors ?? internalDoors;
  const toggleDoors = onToggleDoors ?? (() => setInternalDoors((v) => !v));

  const [internalDrawers, setInternalDrawers] = useState(false);
  const drawersOpen = controlledDrawers ?? internalDrawers;
  const toggleDrawers = onToggleDrawers ?? (() => setInternalDrawers((v) => !v));

  const [internalExplode, setInternalExplode] = useState(0);
  const explodeAmount = controlledExplode ?? internalExplode;
  const setExplodeAmount = onExplodeChange ?? setInternalExplode;

  const [internalDims, setInternalDims] = useState(false);
  const showDims = controlledDims ?? internalDims;
  const toggleDims = onToggleDims ?? (() => setInternalDims((v) => !v));

  const [layers, setLayers] = useState<Record<string, boolean>>({});
  const [followLayout, setFollowLayout] = useState(true);
  const [selectionLocked, setSelectionLocked] = useState(false);
  const [panelMode, setPanelMode] = useState<"none" | "materials" | "spacing">("none");
  const [catalogDragOver, setCatalogDragOver] = useState(false);
  const [lightboxPng, setLightboxPng] = useState<string | null>(null);
  const [exportingPack, setExportingPack] = useState(false);

  const captureRenderPng = (): string => {
    const dataUrl = viewer.current?.captureCleanPng({ scale: 1.5, hideGrid: true }) ?? "";
    if (dataUrl) {
      try {
        localStorage.setItem("cnc-last-3d-png", dataUrl);
      } catch {}
    }
    return dataUrl;
  };

  const handleCapturePng = () => {
    const dataUrl = captureRenderPng();
    if (dataUrl) setLightboxPng(dataUrl);
  };

  const handleDownloadPng = (dataUrl: string) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${(project?.name?.trim() || "kitchen-render-3d").replace(/[^\w.-]+/g, "_")}.png`;
    a.click();
  };

  const handlePresentationPack = async () => {
    if (exportingPack) return;
    setExportingPack(true);
    try {
      let render3dPng = lightboxPng || captureRenderPng();
      if (!render3dPng) {
        try {
          render3dPng = localStorage.getItem("cnc-last-3d-png") || "";
        } catch {}
      }
      const elevSvg = frontElevationSvg(cabinets, panels);
      const elevationPng = elevSvg ? await svgToPngDataUrl(elevSvg, 1800) : "";
      const html = clientPresentationPackHtml(cabinets, settings, {
        project,
        customers,
        panels,
        render3dPng,
        elevationPng,
      });
      openPrintWindow(html);
    } finally {
      setExportingPack(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (lightboxPng) {
        e.preventDefault();
        e.stopPropagation();
        setLightboxPng(null);
      } else if (panelMode !== "none") {
        e.preventDefault();
        e.stopPropagation();
        setPanelMode("none");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [lightboxPng, panelMode]);

  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const visibleCabinets = useMemo(
    () => filterVisibleCabinets(cabinets, project?.cabinetGroups),
    [cabinets, project?.cabinetGroups],
  );
  const anyLaid = visibleCabinets.some((c) => c.layout);
  const selectedCab = visibleCabinets.find((c) => c.id === selectedId) ?? cabinets.find((c) => c.id === selectedId) ?? null;
  const totalRun =
    followLayout && anyLaid
      ? (() => {
          const xs = visibleCabinets.flatMap((c) => (c.layout ? [c.layout.x, c.layout.x + c.width] : []));
          return xs.length ? Math.max(...xs) - Math.min(0, ...xs) : visibleCabinets.reduce((a, c) => a + c.width, 0);
        })()
      : visibleCabinets.reduce((a, c) => a + c.width, 0) + spacing * Math.max(0, visibleCabinets.length - 1);

  if (cabinets.length === 0 && panels.length === 0) {
    return (
      <div
        className={`flex flex-1 min-h-0 flex-col items-center justify-center p-6 bg-ink-900 dark:bg-[#0b121e] ${catalogDragOver ? "ring-2 ring-sky-500/70 bg-sky-500/5" : ""}`}
        onDragOver={(e) => {
          if (!onDropCatalogPreset || !e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "copy";
          if (!catalogDragOver) setCatalogDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setCatalogDragOver(false);
        }}
        onDrop={(e) => {
          if (!onDropCatalogPreset) return;
          const raw = e.dataTransfer.getData(CATALOG_DRAG_MIME);
          if (!raw) return;
          e.preventDefault();
          e.stopPropagation();
          setCatalogDragOver(false);
          try {
            const payload = JSON.parse(raw) as CatalogDragPayload;
            if (payload?.presetId && findCatalogPreset(payload.presetId)) {
              onDropCatalogPreset(payload);
            }
          } catch {}
        }}
      >
        <Empty
          title="Nothing to render"
          sub="Drag a preset from the Catalog sidebar here, or add cabinets from Project, Library & Panels."
          icon={<Move3d size={26} />}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col lg:overflow-hidden bg-ink-900 dark:bg-[#0b121e]">
      <div className="cad-pane-header flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11.5px] normal-case tracking-normal">
          <span className="font-display text-[13px] font-bold text-ink-100">3D Full Run</span>
          <span className="text-ink-500">·</span>
          <span className="font-mono tabular-nums text-ink-300">Run {Math.round(totalRun)} mm</span>
          <span className="text-ink-500">·</span>
          <span className={followLayout && anyLaid ? "text-cyan-700 dark:text-cyan-300" : "text-ink-400"}>
            {followLayout && anyLaid ? "Following 2D Layout" : "Auto Row"}
          </span>
          {selectedCab && (
            <>
              <span className="text-ink-500">·</span>
              <span className="font-semibold text-sky-700 dark:text-sky-300">{selectedCab.name}</span>
              <span
                title={getCabinetTypeTip(selectedCab.type)}
                className={`cab-type-chip ${getCabinetTypeInfo(selectedCab.type).badgeClass}`}
              >
                {getCabinetTypeInfo(selectedCab.type).label}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 normal-case tracking-normal">
          {selectedCab && onEditCabinet && (
            <Btn size="sm" variant="ok" onClick={() => onEditCabinet(selectedCab.id)}>
              <PencilRuler size={12} /> Edit {selectedCab.name}
            </Btn>
          )}
          {room && onToggleColorMode && (
            <Btn
              size="sm"
              variant={(room.roomColorMode ?? "category") === "category" ? "primary" : "default"}
              onClick={onToggleColorMode}
              title="Switch between cabinet-type color coding and material finishes in 3D Plan"
            >
              <Palette size={12} /> {(room.roomColorMode ?? "category") === "category" ? "Colors: Types" : "Colors: Finish"}
            </Btn>
          )}
          {setCabinets && (
            <Btn
              size="sm"
              variant={panelMode === "materials" ? "primary" : "default"}
              onClick={() => setPanelMode((m) => (m === "materials" ? "none" : "materials"))}
              title="Choose cabinet finishes, door materials, carcass boards & studio palettes"
            >
              <Paintbrush size={12} /> Materials &amp; Colors
            </Btn>
          )}
          <Btn
            size="sm"
            variant={panelMode === "spacing" ? "primary" : "default"}
            onClick={() => setPanelMode((m) => (m === "spacing" ? "none" : "spacing"))}
          >
            <SlidersHorizontal size={12} /> Spacing & Opacity
          </Btn>
          <Btn
            size="sm"
            variant="default"
            onClick={handleCapturePng}
            title="Capture high-resolution 3D PNG preview"
          >
            <Camera size={12} /> Hi-Res PNG
          </Btn>
          <Btn
            size="sm"
            variant="primary"
            disabled={exportingPack}
            onClick={() => void handlePresentationPack()}
            title="Export printable Client Presentation Pack (3D PNG + Front Elevation + Finishes + Quote)"
          >
            <FileText size={12} /> {exportingPack ? "Preparing..." : "Presentation Pack"}
          </Btn>
        </div>
      </div>

      <ViewportDock
        docked
        onPreset={(preset) => viewer.current?.setView(preset)}
        doorsOpen={doorsOpen}
        onToggleDoors={toggleDoors}
        drawersOpen={drawersOpen}
        onToggleDrawers={toggleDrawers}
        explodeAmount={explodeAmount}
        onExplodeChange={setExplodeAmount}
        showDims={showDims}
        onToggleDims={toggleDims}
        layers={layers}
        onLayerChange={(k, v) => {
          setLayers((s) => ({ ...s, [k]: v }));
          viewer.current?.setLayer(k, v);
        }}
        followLayout={followLayout}
        onToggleFollowLayout={() => setFollowLayout((v) => !v)}
        selectionLocked={selectionLocked}
        onToggleSelectionLock={() => setSelectionLocked((v) => !v)}
      />

      {projectGroups.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#09111e] px-3 py-1.5 text-[11px]">
          <span className="font-semibold text-ink-400 mr-0.5">Groups:</span>
          {onSetAllGroupsVisible && (
            <button
              type="button"
              onClick={() => onSetAllGroupsVisible(true)}
              className={`rounded-[4px] border px-2 py-0.5 font-semibold transition-colors ${
                projectGroups.every((g) => g.visible !== false)
                  ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950"
                  : "border-slate-300 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-ink-300 hover:text-ink-100"
              }`}
            >
              Show All
            </button>
          )}
          {projectGroups.map((g) => {
            const isVis = g.visible !== false;
            const count = cabinets.filter((c) => c.groupId === g.id).length;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onToggleGroupVisible?.(g.id)}
                title={isVis ? `Hide ${g.name} in 2D & 3D` : `Show ${g.name} in 2D & 3D`}
                className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-medium transition-colors ${
                  isVis
                    ? "border-sky-500/45 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-100"
                    : "border-amber-400/45 bg-amber-50/70 text-amber-800 opacity-75 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200"
                }`}
              >
                {isVis ? <Eye size={11} /> : <EyeOff size={11} />}
                <span>{g.name}</span>
                <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
          {visibleCabinets.length < cabinets.length && (
            <span className="ml-auto font-mono text-[10.5px] text-amber-700 dark:text-amber-300">
              Showing {visibleCabinets.length} of {cabinets.length}
            </span>
          )}
        </div>
      )}

      <div
        className="relative h-[380px] sm:h-[460px] lg:h-auto lg:flex-1 lg:min-h-0 bg-[#eef2f7] dark:bg-[#070b12]"
        onPointerDown={(e) => {
          if (e.button === 2) {
            rightDownRef.current = { x: e.clientX, y: e.clientY };
          }
        }}
        onContextMenu={(e) => {
          if (e.defaultPrevented) return;
          if ((e.target as HTMLElement)?.closest("input, textarea, select, [data-native-context-menu], button")) return;
          const down = rightDownRef.current;
          rightDownRef.current = null;
          if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6) {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          const items: ContextMenuItem[] = [];
          if (selectedCab && onEditCabinet) {
            items.push(
              {
                id: "v3d-edit-cab",
                label: `Edit ${selectedCab.name}`,
                icon: <PencilRuler size={13} />,
                onSelect: () => onEditCabinet(selectedCab.id),
              },
              { kind: "separator", id: "v3d-sep-cab" },
            );
          }
          items.push(
            {
              id: "v3d-doors",
              label: "Doors Open",
              icon: <Eye size={13} />,
              checked: doorsOpen,
              onSelect: toggleDoors,
            },
            {
              id: "v3d-drawers",
              label: "Drawers Open",
              icon: <Eye size={13} />,
              checked: drawersOpen,
              onSelect: toggleDrawers,
            },
            {
              id: "v3d-dims",
              label: "Dimensions",
              icon: <Ruler size={13} />,
              checked: showDims,
              onSelect: toggleDims,
            },
            { kind: "separator", id: "v3d-sep-cam" },
            {
              id: "v3d-cam-reset",
              label: "Reset Camera View",
              icon: <RotateCcw size={13} />,
              onSelect: () => viewer.current?.setView("reset"),
            },
            {
              id: "v3d-cam-iso",
              label: "Isometric View",
              icon: <Move3d size={13} />,
              onSelect: () => viewer.current?.setView("iso"),
            },
            {
              id: "v3d-cam-front",
              label: "Front Elevation",
              icon: <Move3d size={13} />,
              onSelect: () => viewer.current?.setView("front"),
            },
            {
              id: "v3d-cam-top",
              label: "Top Plan View",
              icon: <Move3d size={13} />,
              onSelect: () => viewer.current?.setView("top"),
            },
            { kind: "separator", id: "v3d-sep-panels" },
          );
          if (setCabinets) {
            items.push({
              id: "v3d-materials",
              label: "Materials & Colors",
              icon: <Paintbrush size={13} />,
              checked: panelMode === "materials",
              onSelect: () => setPanelMode((m) => (m === "materials" ? "none" : "materials")),
            });
          }
          items.push(
            {
              id: "v3d-spacing",
              label: "Spacing & Opacity",
              icon: <SlidersHorizontal size={13} />,
              checked: panelMode === "spacing",
              onSelect: () => setPanelMode((m) => (m === "spacing" ? "none" : "spacing")),
            },
            {
              id: "v3d-png",
              label: "Capture Hi-Res PNG",
              icon: <Camera size={13} />,
              onSelect: handleCapturePng,
            },
          );
          openContextMenu({
            x: e.clientX,
            y: e.clientY,
            header: {
              title: selectedCab ? selectedCab.name : "3D Full Run",
              subtitle: `Run ${Math.round(totalRun)} mm · ${visibleCabinets.length} cabinet${visibleCabinets.length === 1 ? "" : "s"}`,
              badge: selectedCab ? getCabinetTypeInfo(selectedCab.type).label : undefined,
              badgeTone: "info",
            },
            items,
          });
        }}
        onDragOver={(e) => {
          if (!onDropCatalogPreset || !e.dataTransfer.types.includes(CATALOG_DRAG_MIME)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "copy";
          if (!catalogDragOver) setCatalogDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setCatalogDragOver(false);
          }
        }}
        onDrop={(e) => {
          if (!onDropCatalogPreset) return;
          const raw = e.dataTransfer.getData(CATALOG_DRAG_MIME);
          if (!raw) return;
          e.preventDefault();
          e.stopPropagation();
          setCatalogDragOver(false);
          try {
            const payload = JSON.parse(raw) as CatalogDragPayload;
            if (payload?.presetId && findCatalogPreset(payload.presetId)) {
              onDropCatalogPreset(payload);
            }
          } catch {}
        }}
      >
        {catalogDragOver && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-[5px] border-2 border-dashed border-sky-500 dark:border-sky-400 bg-sky-500/10">
            <span className="rounded-[4px] border border-sky-500/40 dark:border-sky-400/40 bg-white dark:bg-[#0c1523] px-3.5 py-2 text-[12px] font-semibold text-sky-800 dark:text-sky-200 shadow-lg">
              Drop preset to add cabinet to room run
            </span>
          </div>
        )}
        {panelMode === "materials" && setCabinets && (
          <div className="absolute right-3 top-3 z-20 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-24px)] overflow-y-auto overscroll-contain rounded-[5px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0c1523] p-3 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-200">
                Cabinet Material &amp; Color Studio
              </span>
              <button
                type="button"
                aria-label="Close Material Studio"
                onClick={() => setPanelMode("none")}
                className="rounded p-0.5 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-ink-100"
              >
                <X size={13} />
              </button>
            </div>

            {room && (room.roomColorMode ?? "category") === "category" && (
              <div className="rounded-[4px] border border-sky-300/60 bg-sky-50/80 px-2 py-1.5 text-[10.5px] text-sky-900 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-200">
                Picking a finish automatically switches 3D preview to Material Finishes mode.
              </div>
            )}

            <CabinetMaterialStudio
              cabinets={cabinets}
              selectedCabinet={selectedCab}
              onSelectCabinet={onSelectCabinet}
              settings={settings}
              onChangeSettings={setSettings}
              onUpdateCabinet={(id, fn) => setCabinets((prev) => prev.map((c) => (c.id === id ? fn(c) : c)))}
              onUpdateAllCabinets={(fn) => setCabinets((prev) => prev.map(fn))}
              room={room}
              onChangeRoom={onChangeRoom}
              onRevealFinishMode={() => {
                if (room && (room.roomColorMode ?? "category") === "category") {
                  onToggleColorMode?.();
                }
              }}
              compact
            />
          </div>
        )}

        {panelMode === "spacing" && (
          <div className="absolute right-3 top-3 z-20 w-[min(270px,calc(100%-24px))] max-h-[calc(100%-24px)] overflow-y-auto overscroll-contain rounded-[5px] border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0c1523] p-3 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-200">
                Spacing & Material Opacity
              </span>
              <button
                type="button"
                aria-label="Close Spacing and Opacity"
                onClick={() => setPanelMode("none")}
                className="rounded p-0.5 text-ink-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-ink-100"
              >
                <X size={13} />
              </button>
            </div>

            <Field label={`Cabinet spacing mm${followLayout && anyLaid ? " (unplaced only)" : ""}`}>
              <Num value={spacing} min={0} max={2000} onChange={(v) => setSpacing(Math.max(0, v))} />
            </Field>

            {setSettings && (
              <div className="space-y-2 border-t border-slate-200 dark:border-white/[0.07] pt-2">
                {([
                  ["opacityPlywood", "Plywood"],
                  ["opacityMdf", "MDF"],
                  ["opacityBack", "Back"],
                  ["opacityKick", "Kick"],
                ] as const).map(([k, label]) => (
                  <div key={k}>
                    <div className="flex items-center justify-between text-[11px] text-ink-300">
                      <span>{label}</span>
                      <span className="font-mono tabular-nums text-sky-700 dark:text-sky-300">
                        {Math.round(((settings[k] as number) ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round(((settings[k] as number) ?? 1) * 100)}
                      onChange={(e) => setSettings({ ...settings, [k]: parseInt(e.target.value) / 100 })}
                      className="w-full accent-sky-600 dark:accent-sky-400 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <ThreeCanvas
          cabinets={visibleCabinets}
          settings={settings}
          spacing={spacing}
          showDims={showDims}
          doorsOpen={doorsOpen}
          drawersOpen={drawersOpen}
          explodeAmount={explodeAmount}
          followLayout={followLayout}
          panels={panels}
          room={room}
          selectedCabinetId={selectedId}
          selectionLocked={selectionLocked}
          onCabinetClick={(cab) => {
            if (cab) onSelectCabinet?.(cab.id);
          }}
          onReady={(v) => (viewer.current = v)}
          className="h-full w-full"
        />
      </div>

      {lightboxPng && (
        <div
          data-esc-layer="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="3D High-Resolution Render Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setLightboxPng(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0c1523] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] px-4 py-2.5">
              <div className="text-[12.5px] font-bold text-ink-100">
                High-Resolution 3D Render Preview
              </div>
              <div className="flex items-center gap-2">
                <Btn size="sm" variant="default" onClick={() => handleDownloadPng(lightboxPng)}>
                  <Download size={12} /> Download PNG
                </Btn>
                <Btn size="sm" variant="primary" onClick={() => void handlePresentationPack()}>
                  <FileText size={12} /> Presentation Pack
                </Btn>
                <Btn size="sm" variant="ghost" onClick={() => setLightboxPng(null)} aria-label="Close Preview">
                  <X size={14} /> Close (Esc)
                </Btn>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#eef2f7] dark:bg-[#070b12] p-4 flex items-center justify-center">
              <img src={lightboxPng} alt="3D Render Preview" className="max-h-[78vh] w-auto rounded border border-slate-300 dark:border-white/[0.1] shadow-lg" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
