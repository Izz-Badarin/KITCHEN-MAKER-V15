import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Copy,
  Cpu,
  Eye,
  Layers,
  LayoutGrid,
  Move3d,
  Package,
  Plus,
  Redo2,
  Ruler,
  Scissors,
  ShieldCheck,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";
import type {
  MachineToolSlot,
  MiterAssembly,
  MiterEdgeMode,
  MiterEdgeSide,
  MiterPresetKind,
  ProjectInfo,
  Settings,
} from "../types";
import {
  DEFAULT_MITER_VBIT_DIAMETER_MM,
  DEFAULT_MITER_VBIT_STEP_DOWN_MM,
  DEFAULT_MITER_VBIT_TOOL_NUMBER,
  MITER_EDGE_COLORS,
  MITER_EDGE_SIDES,
  addCustomMiterPanel,
  buildMiterNestPreview,
  canExportMiterProduction,
  computeMiterCrossSection,
  computeMiterStepDownPasses,
  createMiterAssembly,
  deleteMiterPanel,
  duplicateMiterPanel,
  pairMiterEdges,
  recalculateMiterAssembly,
  resolveMiterVBitTool,
  rotateMiterEdgeSide,
  setMiterAssemblyGrainLock,
  setMiterEdgeAngle,
  setMiterEdgeMode,
  suggestMiterMatingPairs,
  toggleTabletopEdgeStrip,
  validateMiterAssembly,
} from "../lib/miterDesigner";
import { emitToast } from "../lib/toast";
import { buildCutterAssembly, createBeveledMiterPanelGeometry, disposeObject3DResources } from "../three/cutterModels";
import { Btn, Chip } from "../components/ui";

type MiterViewportMode = "2d" | "3d" | "exploded" | "section" | "nest";

const PRESET_OPTIONS: { id: MiterPresetKind; label: string }[] = [
  { id: "tabletop-4", label: "Tabletop + 4 Edges (5 pcs)" },
  { id: "tabletop-3", label: "Tabletop + 3 Edges (4 pcs)" },
  { id: "tabletop-2", label: "Tabletop + 2 Edges (3 pcs)" },
  { id: "tabletop-1", label: "Tabletop + 1 Edge (2 pcs)" },
  { id: "box", label: "Complete Box (6 pcs)" },
  { id: "custom", label: "Custom Assembly" },
];

const EDGE_MODE_LABEL: Record<MiterEdgeMode, string> = {
  "miter-45": "45° Miter",
  straight: "Straight",
  none: "No Cut",
};

const EDGE_MODE_SHORT: Record<MiterEdgeMode, string> = {
  "miter-45": "45°",
  straight: "STR",
  none: "NONE",
};

function Miter3DViewport({
  assembly,
  explodeFactor,
  selectedPanelId,
  selectedEdgeSide,
  vbitTool,
}: {
  assembly: MiterAssembly;
  explodeFactor: number;
  selectedPanelId: string | null;
  selectedEdgeSide: MiterEdgeSide;
  vbitTool?: MachineToolSlot | null;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [showCutter, setShowCutter] = useState(true);
  const yawRef = useRef(0.65);
  const pitchRef = useRef(0.45);
  const distRef = useRef(Math.max(900, Math.max(assembly.finishedWidth, assembly.finishedDepth) * 1.45));
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      setWebglError(null);
    } catch {
      setWebglError("WebGL 3D preview is unavailable in this browser context. Use 2D Layout, Cross-Section, or Nesting Preview.");
      return;
    }

    const isSoftwareGl = (() => {
      try {
        const gl = renderer.getContext();
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const width = Math.max(320, host.clientWidth);
    const height = Math.max(260, host.clientHeight);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0f172a");

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.58;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 20000);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x261f1a, 0.72);
    scene.add(hemi);
    const dir1 = new THREE.DirectionalLight(0xfffaf0, 1.35);
    dir1.position.set(1200, 1600, 1000);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x93c5fd, 0.45);
    dir2.position.set(-1000, -500, -900);
    scene.add(dir2);

    const grid = new THREE.GridHelper(2400, 24, 0x334155, 0x1e293b);
    grid.position.y = -Math.max(200, assembly.edgeHeight) * 0.7;
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    const selectedEdgeId = assembly.panels.find((p) => p.id === selectedPanelId)?.edges[selectedEdgeSide]?.id;
    const matingEdgeId = assembly.panels.find((p) => p.id === selectedPanelId)?.edges[selectedEdgeSide]?.matingEdgeId;

    const expScale = explodeFactor * Math.max(120, assembly.edgeHeight * 2.6);
    let cutterRotor: THREE.Group | null = null;

    assembly.panels.forEach((p, idx) => {
      const t = Math.max(2, p.thickness);
      const isSelectedPanel = p.id === selectedPanelId;
      const geom = createBeveledMiterPanelGeometry(p, assembly.skinThicknessMm);
      const mdfMat = new THREE.MeshStandardMaterial({
        color: isSelectedPanel ? 0xd9b382 : 0xc8a97e,
        roughness: 0.7,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(geom, mdfMat);

      const edgesGeom = new THREE.EdgesGeometry(geom, 10);
      const lines = new THREE.LineSegments(
        edgesGeom,
        new THREE.LineBasicMaterial({ color: isSelectedPanel ? 0x38bdf8 : 0x334155 }),
      );
      mesh.add(lines);

      // Highlight every 45° miter edge + brighter highlight for active edge (red) and mating edge (amber)
      MITER_EDGE_SIDES.forEach((side) => {
        const edge = p.edges[side];
        const isActiveEdge = edge.id === selectedEdgeId;
        const isMatingEdge = Boolean(matingEdgeId && edge.id === matingEdgeId);
        if (edge.mode !== "miter-45" && !isActiveEdge && !isMatingEdge) return;

        const hw = p.finishedW / 2;
        const hh = p.finishedH / 2;
        const z = edge.bevelFace === "front" ? t / 2 + 0.8 : -t / 2 - 0.8;
        const pts: THREE.Vector3[] =
          side === "top"
            ? [new THREE.Vector3(-hw, hh, z), new THREE.Vector3(hw, hh, z)]
            : side === "bottom"
              ? [new THREE.Vector3(-hw, -hh, z), new THREE.Vector3(hw, -hh, z)]
              : side === "left"
                ? [new THREE.Vector3(-hw, -hh, z), new THREE.Vector3(-hw, hh, z)]
                : [new THREE.Vector3(hw, -hh, z), new THREE.Vector3(hw, hh, z)];

        const color = isActiveEdge ? 0xef4444 : isMatingEdge ? 0xf59e0b : 0xdc2626;
        const thick = isActiveEdge || isMatingEdge ? 8 : 4;
        const len = side === "top" || side === "bottom" ? p.finishedW : p.finishedH;
        const barGeom = new THREE.BoxGeometry(
          side === "top" || side === "bottom" ? len : thick,
          side === "top" || side === "bottom" ? thick : len,
          isActiveEdge || isMatingEdge ? 6 : 3,
        );
        const bar = new THREE.Mesh(barGeom, new THREE.MeshBasicMaterial({ color }));
        bar.position.copy(pts[0]).lerp(pts[1], 0.5);
        mesh.add(bar);
      });

      const pose = p.pos3d ?? {
        x: ((idx % 3) - 1) * (p.finishedW + 40),
        y: 0,
        z: Math.floor(idx / 3) * (p.finishedH + 40),
        rxDeg: 0,
        ryDeg: 0,
        rzDeg: 0,
      };
      const dir = new THREE.Vector3(pose.x, pose.y, pose.z);
      if (dir.lengthSq() > 1e-4) dir.normalize();
      else dir.set(0, 1, 0);

      mesh.position.set(
        pose.x + dir.x * expScale,
        pose.y + dir.y * expScale,
        pose.z + dir.z * expScale,
      );
      mesh.rotation.set(
        (pose.rxDeg * Math.PI) / 180,
        (pose.ryDeg * Math.PI) / 180,
        (pose.rzDeg * Math.PI) / 180,
      );
      // Mount real 90° Ø40mm V-bit cutter assembly directly onto the selected 45° miter edge
      if (showCutter && isSelectedPanel) {
        const activeEdge = p.edges[selectedEdgeSide];
        if (activeEdge.mode === "miter-45") {
          const hw = p.finishedW / 2;
          const hh = p.finishedH / 2;
          const cutDepth = Math.max(0.5, t - Math.max(0, assembly.skinThicknessMm));
          const isFront = activeEdge.bevelFace === "front";
          const tipZ = isFront ? t / 2 - cutDepth : -t / 2 + cutDepth;
          const cutter = buildCutterAssembly({
            toolShape: vbitTool?.toolShape ?? "v-bit",
            diameterMm: vbitTool?.diameter ?? DEFAULT_MITER_VBIT_DIAMETER_MM,
            includedAngleDeg: vbitTool?.includedAngleDeg ?? 90,
            cuttingLengthMm: vbitTool?.cuttingLength ?? 20,
            tipFlatWidthMm: vbitTool?.tipFlatWidthMm ?? 0,
            scale: 1,
            showContactRing: true,
            showSpindleNose: true,
          });
          // Position tip directly on the selected edge midpoint, pointing into the bevel face
          if (selectedEdgeSide === "top") cutter.group.position.set(0, hh, tipZ);
          else if (selectedEdgeSide === "bottom") cutter.group.position.set(0, -hh, tipZ);
          else if (selectedEdgeSide === "left") cutter.group.position.set(-hw, 0, tipZ);
          else cutter.group.position.set(hw, 0, tipZ);
          cutter.group.rotation.x = isFront ? Math.PI / 2 : -Math.PI / 2;
          cutter.contactRing.visible = false;
          mesh.add(cutter.group);
          cutterRotor = cutter.rotor;
        }
      }

      group.add(mesh);
    });

    const updateCamera = () => {
      const r = distRef.current;
      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      camera.position.set(
        r * Math.cos(pitch) * Math.sin(yaw),
        r * Math.sin(pitch),
        r * Math.cos(pitch) * Math.cos(yaw),
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    updateCamera();

    const onDown = (e: PointerEvent) => {
      dragRef.current = { active: true, x: e.clientX, y: e.clientY };
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      yawRef.current -= dx * 0.008;
      pitchRef.current = Math.max(-1.35, Math.min(1.45, pitchRef.current + dy * 0.008));
      updateCamera();
    };
    const onUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distRef.current = Math.max(250, Math.min(6000, distRef.current + e.deltaY * 1.4));
      updateCamera();
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = Math.max(320, host.clientWidth);
      const h = Math.max(260, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    ro.observe(host);

    let animRaf = 0;
    let disposed = false;
    const renderFrame = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };
    const animate = () => {
      if (disposed || isSoftwareGl || !cutterRotor) return;
      cutterRotor.rotation.y += 0.04;
      renderFrame();
      animRaf = requestAnimationFrame(animate);
    };
    if (!isSoftwareGl && cutterRotor) {
      animRaf = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(animRaf);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      envTex.dispose();
      disposeObject3DResources(scene);
      renderer.dispose();
    };
  }, [assembly, explodeFactor, selectedPanelId, selectedEdgeSide, showCutter, vbitTool]);

  if (webglError) {
    return (
      <div className="flex h-full min-h-[320px] items-center justify-center p-6 text-center text-[12px] text-amber-700 dark:text-amber-300 bg-slate-900/5 dark:bg-slate-900">
        {webglError}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full min-h-[320px]">
      <div ref={hostRef} className="h-full w-full cursor-grab active:cursor-grabbing select-none" />
      <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5 rounded-[4px] border border-slate-700 bg-slate-900/95 px-2 py-1 text-[10.5px] text-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => setShowCutter((v) => !v)}
          className={`cursor-pointer rounded px-2 py-0.5 font-mono font-semibold transition-colors ${
            showCutter ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
          }`}
        >
          {showCutter ? `Hide V${vbitTool?.includedAngleDeg ?? 90} Ø${vbitTool?.diameter ?? DEFAULT_MITER_VBIT_DIAMETER_MM}mm` : "Show V90 Cutter"}
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 rounded-[4px] border border-slate-700 bg-slate-900/90 px-2 py-1 font-mono text-[9.5px] text-slate-300">
        Studio 3D · Red = 45° bevel · Amber = mating joint · Drag orbit · Scroll zoom
      </div>
    </div>
  );
}

export function MiterDesignerTab({
  project,
  setProject,
  settings,
  onGoToNesting,
  onGoToCnc,
}: {
  project: ProjectInfo;
  setProject: (next: ProjectInfo | ((p: ProjectInfo) => ProjectInfo)) => void;
  settings: Settings;
  onGoToNesting?: () => void;
  onGoToCnc?: () => void;
}) {
  const activeProfile = useMemo(
    () =>
      settings.machineProfiles?.find((m) => m.id === settings.activeMachineProfileId) ??
      settings.machineProfiles?.[0] ??
      null,
    [settings.machineProfiles, settings.activeMachineProfileId],
  );
  const vbitTool = useMemo(() => resolveMiterVBitTool(activeProfile), [activeProfile]);

  const assemblies = project.miterAssemblies ?? [];
  const [activeId, setActiveId] = useState<string | null>(() => assemblies[0]?.id ?? null);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [selectedEdgeSide, setSelectedEdgeSide] = useState<MiterEdgeSide>("bottom");
  const [edgeSelectMode, setEdgeSelectMode] = useState(false);
  const [viewMode, setViewMode] = useState<MiterViewportMode>("2d");
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [newPreset, setNewPreset] = useState<MiterPresetKind>("tabletop-4");
  const [pairTargetEdgeId, setPairTargetEdgeId] = useState("");
  const [editingDimPanelId, setEditingDimPanelId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; panelId: string; side: MiterEdgeSide } | null>(null);
  const [undoStack, setUndoStack] = useState<MiterAssembly[][]>([]);
  const [redoStack, setRedoStack] = useState<MiterAssembly[][]>([]);

  const activeAssembly = useMemo(
    () => assemblies.find((a) => a.id === activeId) ?? assemblies[0] ?? null,
    [assemblies, activeId],
  );

  useEffect(() => {
    if (!activeAssembly) return;
    if (!selectedPanelId || !activeAssembly.panels.some((p) => p.id === selectedPanelId)) {
      setSelectedPanelId(activeAssembly.panels[0]?.id ?? null);
    }
  }, [activeAssembly, selectedPanelId]);

  const commitAssemblies = useCallback(
    (updater: (prev: MiterAssembly[]) => MiterAssembly[], recordUndo = true) => {
      setProject((prev) => {
        const cur = prev.miterAssemblies ?? [];
        const next = updater(cur);
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-24), cur]);
          setRedoStack([]);
        }
        return { ...prev, miterAssemblies: next };
      });
    },
    [setProject],
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (!u.length) return u;
      const previous = u[u.length - 1];
      setProject((p) => {
        setRedoStack((r) => [...r.slice(-24), p.miterAssemblies ?? []]);
        return { ...p, miterAssemblies: previous };
      });
      return u.slice(0, -1);
    });
  }, [setProject]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1];
      setProject((p) => {
        setUndoStack((u) => [...u.slice(-24), p.miterAssemblies ?? []]);
        return { ...p, miterAssemblies: next };
      });
      return r.slice(0, -1);
    });
  }, [setProject]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setEdgeSelectMode(false);
        setEditingDimPanelId(null);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const updateActive = (fn: (asm: MiterAssembly) => MiterAssembly) => {
    if (!activeAssembly) return;
    commitAssemblies((list) => list.map((a) => (a.id === activeAssembly.id ? fn(a) : a)));
  };

  const handleCreateAssembly = (preset: MiterPresetKind = newPreset) => {
    const created = createMiterAssembly(preset, {
      thickness: settings.mdfThk || 18,
      toolNumber: vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER,
      materialId: settings.defaultPlyId,
    });
    commitAssemblies((list) => [...list, created]);
    setActiveId(created.id);
    setSelectedPanelId(created.panels[0]?.id ?? null);
    emitToast(`Created ${created.name}.`, "ok");
  };

  const handleDeleteAssembly = () => {
    if (!activeAssembly) return;
    const removedId = activeAssembly.id;
    commitAssemblies((list) => list.filter((a) => a.id !== removedId));
    const remaining = assemblies.filter((a) => a.id !== removedId);
    setActiveId(remaining[0]?.id ?? null);
  };

  const selectedPanel =
    activeAssembly?.panels.find((p) => p.id === selectedPanelId) ?? activeAssembly?.panels[0] ?? null;
  const selectedEdge = selectedPanel?.edges[selectedEdgeSide] ?? null;

  const crossSection = useMemo(
    () =>
      activeAssembly
        ? computeMiterCrossSection(
            activeAssembly.thickness,
            activeAssembly.skinThicknessMm,
            vbitTool,
            activeAssembly.calibration.measuredOffsetMm,
          )
        : null,
    [activeAssembly, vbitTool],
  );

  const stepDownPasses = useMemo(
    () =>
      crossSection
        ? computeMiterStepDownPasses(crossSection.cutDepthMm, vbitTool?.maxStepDown)
        : [],
    [crossSection, vbitTool?.maxStepDown],
  );

  const validationIssues = useMemo(
    () => (activeAssembly ? validateMiterAssembly(activeAssembly, activeProfile, settings) : []),
    [activeAssembly, activeProfile, settings],
  );
  const errorCount = validationIssues.filter((i) => i.level === "error").length;
  const exportGate = useMemo(
    () => (activeAssembly ? canExportMiterProduction(activeAssembly, activeProfile, settings) : null),
    [activeAssembly, activeProfile, settings],
  );
  const suggestions = useMemo(
    () => (activeAssembly ? suggestMiterMatingPairs(activeAssembly) : []),
    [activeAssembly],
  );
  const nestPreview = useMemo(
    () =>
      activeAssembly
        ? buildMiterNestPreview(
            activeAssembly,
            settings.sheetW || 2440,
            settings.sheetH || 1220,
            settings.sheetMargin || 10,
            settings.partClearance || 6.01,
            vbitTool?.diameter ?? DEFAULT_MITER_VBIT_DIAMETER_MM,
          )
        : null,
    [activeAssembly, settings.sheetW, settings.sheetH, settings.sheetMargin, settings.partClearance, vbitTool?.diameter],
  );

  const totalMiterEdges = activeAssembly
    ? activeAssembly.panels.reduce(
        (sum, p) => sum + MITER_EDGE_SIDES.filter((s) => p.edges[s].mode === "miter-45").length,
        0,
      )
    : 0;

  const handleGenerateCnc = () => {
    if (!activeAssembly) return;
    if (!exportGate?.ok) {
      const firstErr = exportGate?.errors[0]?.message ?? exportGate?.warnings[0]?.message ?? "Complete validation and calibration first.";
      emitToast(`Production Syntec E60 export blocked: ${firstErr}`, "err");
      return;
    }
    if (onGoToCnc) onGoToCnc();
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-slate-50 dark:bg-slate-950 text-ink-100"
      onClick={() => contextMenu && setContextMenu(null)}
    >
      {/* Top Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d1626] px-3 py-2">
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200 dark:border-white/10 whitespace-nowrap">
          <Scissors size={15} className="text-red-600 dark:text-red-400" />
          <span className="text-[12.5px] font-semibold">MDF Miter Designer</span>
        </div>

        {assemblies.length > 0 && (
          <select
            value={activeAssembly?.id ?? ""}
            onChange={(e) => setActiveId(e.target.value)}
            className="h-7 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 text-[11.5px] font-medium text-ink-100"
          >
            {assemblies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.panels.length} pcs)
              </option>
            ))}
          </select>
        )}

        <select
          value={newPreset}
          onChange={(e) => setNewPreset(e.target.value as MiterPresetKind)}
          className="h-7 rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 text-[11.5px] text-ink-100"
        >
          {PRESET_OPTIONS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        <Btn size="sm" variant="primary" onClick={() => handleCreateAssembly(newPreset)}>
          <Plus size={12} /> New Design
        </Btn>

        {activeAssembly && (
          <>
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => updateActive((a) => addCustomMiterPanel(a, { toolNumber: vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER }))}
            >
              <Plus size={12} /> Add Panel
            </Btn>
            <Btn
              size="sm"
              variant={edgeSelectMode ? "primary" : "ghost"}
              onClick={() => {
                setViewMode("2d");
                setEdgeSelectMode((v) => !v);
              }}
            >
              <Scissors size={12} /> Select Edges
            </Btn>
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => setViewMode("3d")}
            >
              <Eye size={12} /> Preview
            </Btn>
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => {
                if (onGoToNesting) onGoToNesting();
                else setViewMode("nest");
              }}
            >
              <Package size={12} /> Nest
            </Btn>
            <Btn
              size="sm"
              variant="ghost"
              onClick={() => {
                const msg =
                  errorCount > 0
                    ? `${errorCount} blocking issue(s) found — see Validation panel.`
                    : exportGate?.ok
                      ? "Validation & calibration passed — ready for Syntec E60."
                      : "No blocking geometry errors — complete Test-Cut Calibration to unlock export.";
                emitToast(msg, errorCount > 0 ? "err" : exportGate?.ok ? "ok" : "warn");
              }}
            >
              <ShieldCheck size={12} /> Validate
            </Btn>
            <Btn
              size="sm"
              variant="primary"
              onClick={handleGenerateCnc}
              title={exportGate?.ok ? "Open CNC Sim & Syntec E60 Export" : "Blocked until validation & calibration pass"}
            >
              <Cpu size={12} /> Generate CNC
            </Btn>
            <Btn size="sm" variant="ghost" onClick={handleDeleteAssembly} title="Delete current assembly">
              <Trash2 size={12} className="text-red-500" />
            </Btn>
          </>
        )}

        <div className="ml-auto flex items-center gap-1">
          <Btn size="sm" variant="ghost" disabled={undoStack.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)">
            <Undo2 size={12} />
          </Btn>
          <Btn size="sm" variant="ghost" disabled={redoStack.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)">
            <Redo2 size={12} />
          </Btn>
        </div>
      </div>

      {!activeAssembly ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="rounded-full border border-red-500/30 bg-red-500/10 p-4">
            <Scissors size={28} className="text-red-600 dark:text-red-400" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-base font-semibold">Design 45° MDF Mitered Assemblies</h2>
            <p className="text-[12.5px] text-ink-400">
              Build 2–6+ panel MDF tabletops, wraps, or closed boxes with real T13 V90 40mm geometry, beveled 3D preview, reach blocking, and Syntec E60 export (miter bevels before profile cutting).
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {PRESET_OPTIONS.slice(0, 5).map((opt) => (
              <Btn key={opt.id} size="sm" variant="primary" onClick={() => handleCreateAssembly(opt.id)}>
                {opt.label}
              </Btn>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Panel — Design Structure (~270px) */}
          <aside className="w-[270px] shrink-0 overflow-y-auto border-r border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1322] p-3 space-y-4">
            <div className="space-y-2">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">Design Structure</div>
              <input
                type="text"
                value={activeAssembly.name}
                onChange={(e) => updateActive((a) => ({ ...a, name: e.target.value }))}
                className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-[11.5px] text-ink-100"
              />
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label className="flex flex-col gap-0.5 text-ink-400">
                  <span>Width (mm)</span>
                  <input
                    type="number"
                    min={50}
                    value={activeAssembly.finishedWidth}
                    onChange={(e) =>
                      updateActive((a) => recalculateMiterAssembly({ ...a, finishedWidth: Math.max(50, Number(e.target.value) || 50) }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-ink-400">
                  <span>Depth (mm)</span>
                  <input
                    type="number"
                    min={50}
                    value={activeAssembly.finishedDepth}
                    onChange={(e) =>
                      updateActive((a) => recalculateMiterAssembly({ ...a, finishedDepth: Math.max(50, Number(e.target.value) || 50) }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-ink-400">
                  <span>Edge Height</span>
                  <input
                    type="number"
                    min={12}
                    value={activeAssembly.edgeHeight}
                    onChange={(e) =>
                      updateActive((a) => recalculateMiterAssembly({ ...a, edgeHeight: Math.max(12, Number(e.target.value) || 12) }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-ink-400">
                  <span>MDF Thk (mm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={3}
                    value={activeAssembly.thickness}
                    onChange={(e) =>
                      updateActive((a) => recalculateMiterAssembly({ ...a, thickness: Math.max(3, Number(e.target.value) || 18) }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <label className="col-span-2 flex flex-col gap-0.5 text-ink-400">
                  <span>Bottom Skin Allowance (mm)</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={Math.max(0, activeAssembly.thickness - 1)}
                    value={activeAssembly.skinThicknessMm}
                    onChange={(e) =>
                      updateActive((a) => ({
                        ...a,
                        skinThicknessMm: Math.max(0, Math.min(a.thickness - 0.5, Number(e.target.value) || 0)),
                      }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <label className="col-span-2 flex flex-col gap-0.5 text-ink-400">
                  <span>Sheet Material</span>
                  <select
                    value={activeAssembly.materialId ?? ""}
                    onChange={(e) => updateActive((a) => ({ ...a, materialId: e.target.value || undefined }))}
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-[11px] text-ink-100"
                  >
                    <option value="">Default MDF ({activeAssembly.thickness}mm)</option>
                    {(settings.plyMaterials ?? []).map((mat) => (
                      <option key={mat.id} value={mat.id}>
                        {mat.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-ink-200 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={activeAssembly.includeInProject}
                  onChange={(e) => updateActive((a) => ({ ...a, includeInProject: e.target.checked }))}
                />
                Include in Cut List &amp; Sheet Nesting
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-ink-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeAssembly.panels.length > 0 && activeAssembly.panels.every((p) => p.grainLock)}
                  ref={(el) => {
                    if (el) {
                      const lockedCount = activeAssembly.panels.filter((p) => p.grainLock).length;
                      el.indeterminate = lockedCount > 0 && lockedCount < activeAssembly.panels.length;
                    }
                  }}
                  onChange={(e) => updateActive((a) => setMiterAssemblyGrainLock(a, e.target.checked))}
                />
                Grain lock (all panels)
              </label>
            </div>

            {/* Tabletop Edge-Strip Toggles */}
            {activeAssembly.preset.startsWith("tabletop-") && (
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">Edge Strip Toggles</div>
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  {([
                    ["edge-front", "Front"],
                    ["edge-right", "Right"],
                    ["edge-back", "Back"],
                    ["edge-left", "Left"],
                  ] as const).map(([role, label]) => {
                    const present = activeAssembly.panels.some((p) => p.role === role);
                    return (
                      <label
                        key={role}
                        className={`flex items-center gap-1.5 rounded-[3px] border px-2 py-1 cursor-pointer ${
                          present
                            ? "border-sky-500/50 bg-sky-500/10 text-ink-100"
                            : "border-slate-200 dark:border-white/10 text-ink-400"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={present}
                          onChange={(e) =>
                            updateActive((a) =>
                              toggleTabletopEdgeStrip(a, role, e.target.checked, vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER),
                            )
                          }
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Non-hue-only Edge Legend */}
            <div className="flex items-center justify-between rounded-[4px] border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08101c] px-2 py-1.5 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-red-700 dark:text-red-300">
                <span className="inline-block h-1 w-3 bg-[#DC2626]" /> 45°
              </span>
              <span className="flex items-center gap-1 text-blue-700 dark:text-blue-300">
                <span className="inline-block h-0.5 w-3 bg-[#2563EB]" /> STR
              </span>
              <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                <span className="inline-block h-0.5 w-3 border-t border-dashed border-[#64748B]" /> NONE
              </span>
            </div>

            {/* Panel List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">
                  Panels ({activeAssembly.panels.length})
                </span>
              </div>
              <div className="space-y-1">
                {activeAssembly.panels.map((p) => {
                  const mCount = MITER_EDGE_SIDES.filter((s) => p.edges[s].mode === "miter-45").length;
                  const active = p.id === selectedPanel?.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPanelId(p.id)}
                      className={`flex items-center justify-between rounded-[4px] border px-2 py-1.5 text-[11px] cursor-pointer ${
                        active
                          ? "border-sky-500 bg-sky-500/10 text-ink-100"
                          : "border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{p.label}</div>
                        <div className="font-mono text-[9.5px] text-ink-400 tabular-nums">
                          {p.blankW}×{p.blankH}mm · {mCount}× 45°
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="Duplicate panel"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateActive((a) => duplicateMiterPanel(a, p.id));
                          }}
                          className="rounded p-1 text-ink-400 hover:bg-slate-200 dark:hover:bg-white/[0.1]"
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          type="button"
                          title="Delete panel & clear mating joints"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateActive((a) => deleteMiterPanel(a, p.id));
                          }}
                          className="rounded p-1 text-red-500 hover:bg-red-500/15"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional Mating Suggestions (Accept / Change / Remove) */}
            {suggestions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Mating Suggestions ({suggestions.length})
                </div>
                {suggestions.map((sg) => (
                  <div
                    key={sg.key}
                    className="rounded-[4px] border border-amber-500/40 bg-amber-500/10 p-2 text-[10.5px] space-y-1.5"
                  >
                    <div>
                      <strong>{sg.panelALabel}</strong> ({sg.panelASide}) ↔ <strong>{sg.panelBLabel}</strong> ({sg.panelBSide}) · {sg.lengthMm}mm
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Btn
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const res = pairMiterEdges(activeAssembly, sg.edgeAId, sg.edgeBId);
                          if (res.ok) updateActive(() => res.assembly);
                          else emitToast(res.reason, "err");
                        }}
                      >
                        Accept
                      </Btn>
                      <Btn
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const [panelId, side] = sg.edgeAId.split("__");
                          if (panelId && MITER_EDGE_SIDES.includes(side as MiterEdgeSide)) {
                            setSelectedPanelId(panelId);
                            setSelectedEdgeSide(side as MiterEdgeSide);
                            setPairTargetEdgeId(sg.edgeBId);
                            setViewMode("2d");
                          }
                        }}
                      >
                        Change
                      </Btn>
                      <Btn
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          updateActive((a) => ({
                            ...a,
                            dismissedSuggestionKeys: [...(a.dismissedSuggestionKeys ?? []), sg.key],
                          }))
                        }
                      >
                        Remove
                      </Btn>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>

          {/* Center Interactive Viewport */}
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0d1626]/80 px-3 py-1.5">
              <div className="flex items-center gap-1">
                {([
                  { id: "2d", label: "2D Layout", icon: <LayoutGrid size={12} /> },
                  { id: "3d", label: "3D Assembly", icon: <Box size={12} /> },
                  { id: "exploded", label: "Exploded View", icon: <Move3d size={12} /> },
                  { id: "section", label: "Cross-Section", icon: <Ruler size={12} /> },
                  { id: "nest", label: "Nesting Preview", icon: <Layers size={12} /> },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setViewMode(tab.id);
                      if (tab.id === "exploded" && explodeFactor === 0) setExplodeFactor(0.6);
                    }}
                    className={`flex items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      viewMode === tab.id
                        ? "bg-sky-600 text-white"
                        : "text-ink-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              {(viewMode === "3d" || viewMode === "exploded") && (
                <label className="flex items-center gap-2 text-[11px] text-ink-300">
                  <span>Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explodeFactor}
                    onChange={(e) => setExplodeFactor(Number(e.target.value))}
                    className="w-28"
                  />
                  <span className="font-mono w-8 tabular-nums">{Math.round(explodeFactor * 100)}%</span>
                </label>
              )}
            </div>

            <div className="relative min-h-0 flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100/80 dark:bg-[#060d18]">
              {viewMode === "2d" && (
                <div className="flex flex-wrap items-center justify-center gap-6 max-w-full">
                  {activeAssembly.panels.map((p) => {
                    const maxDim = Math.max(p.blankW, p.blankH, 100);
                    const scale = Math.min(260 / maxDim, 1.4);
                    const rw = Math.max(108, p.blankW * scale);
                    const rh = Math.max(76, p.blankH * scale);
                    const isSel = p.id === selectedPanel?.id;
                    const activeMatingId = selectedEdge?.matingEdgeId;
                    const handleEdgeClick = (side: MiterEdgeSide) => {
                      setSelectedPanelId(p.id);
                      setSelectedEdgeSide(side);
                      if (edgeSelectMode) {
                        const cur = p.edges[side].mode;
                        const next: MiterEdgeMode = cur === "miter-45" ? "straight" : cur === "straight" ? "none" : "miter-45";
                        updateActive((a) => setMiterEdgeMode(a, p.id, side, next, vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER));
                      }
                    };
                    const edgeStyle = (side: MiterEdgeSide) => {
                      const e = p.edges[side];
                      const isActive = isSel && selectedEdgeSide === side;
                      const isMating = Boolean(activeMatingId && e.id === activeMatingId);
                      return {
                        stroke: isMating ? "#f59e0b" : MITER_EDGE_COLORS[e.mode],
                        strokeWidth: isActive ? 8 : isMating ? 7 : e.mode === "miter-45" ? 5 : 3,
                        strokeDasharray: e.mode === "none" ? "7 5" : undefined,
                      };
                    };
                    const pad = 28;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPanelId(p.id)}
                        className={`rounded-md border p-3 bg-white dark:bg-[#0d1626] shadow-sm cursor-pointer ${
                          isSel ? "border-sky-500 ring-2 ring-sky-500/25" : "border-slate-300 dark:border-white/[0.12]"
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold">{p.label}</span>
                          {editingDimPanelId === p.id ? (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                className="w-14 rounded border px-1 py-0.5 font-mono text-[10px] bg-white dark:bg-[#08101c]"
                                value={p.finishedW}
                                onChange={(e) =>
                                  updateActive((a) => ({
                                    ...a,
                                    panels: a.panels.map((x) =>
                                      x.id === p.id
                                        ? { ...x, finishedW: Math.max(10, Number(e.target.value) || 10), blankW: Math.max(10, Number(e.target.value) || 10) }
                                        : x,
                                    ),
                                  }))
                                }
                              />
                              ×
                              <input
                                type="number"
                                className="w-14 rounded border px-1 py-0.5 font-mono text-[10px] bg-white dark:bg-[#08101c]"
                                value={p.finishedH}
                                onChange={(e) =>
                                  updateActive((a) => ({
                                    ...a,
                                    panels: a.panels.map((x) =>
                                      x.id === p.id
                                        ? { ...x, finishedH: Math.max(10, Number(e.target.value) || 10), blankH: Math.max(10, Number(e.target.value) || 10) }
                                        : x,
                                    ),
                                  }))
                                }
                              />
                            </div>
                          ) : (
                            <span
                              title="Double-click to edit finished dimensions inline"
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingDimPanelId(p.id);
                              }}
                              className="font-mono text-[10px] text-ink-400 tabular-nums hover:text-sky-600"
                            >
                              {p.blankW}×{p.blankH}mm
                            </span>
                          )}
                        </div>
                        <svg width={rw + pad * 2} height={rh + pad * 2} viewBox={`0 0 ${rw + pad * 2} ${rh + pad * 2}`}>
                          <rect x={pad} y={pad} width={rw} height={rh} fill="#d6bc97" fillOpacity={0.35} stroke="#94a3b8" strokeWidth={1} />
                          {/* Top */}
                          <line
                            x1={pad} y1={pad} x2={pad + rw} y2={pad}
                            {...edgeStyle("top")}
                            strokeLinecap="round"
                            className="cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleEdgeClick("top"); }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedPanelId(p.id);
                              setSelectedEdgeSide("top");
                              setContextMenu({ x: e.clientX, y: e.clientY, panelId: p.id, side: "top" });
                            }}
                          />
                          <text x={pad + rw / 2} y={pad - 9} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px] font-mono">
                            {EDGE_MODE_SHORT[p.edges.top.mode]}
                          </text>
                          {/* Bottom */}
                          <line
                            x1={pad} y1={pad + rh} x2={pad + rw} y2={pad + rh}
                            {...edgeStyle("bottom")}
                            strokeLinecap="round"
                            className="cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleEdgeClick("bottom"); }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedPanelId(p.id);
                              setSelectedEdgeSide("bottom");
                              setContextMenu({ x: e.clientX, y: e.clientY, panelId: p.id, side: "bottom" });
                            }}
                          />
                          <text x={pad + rw / 2} y={pad + rh + 16} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px] font-mono">
                            {EDGE_MODE_SHORT[p.edges.bottom.mode]}
                          </text>
                          {/* Left */}
                          <line
                            x1={pad} y1={pad} x2={pad} y2={pad + rh}
                            {...edgeStyle("left")}
                            strokeLinecap="round"
                            className="cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleEdgeClick("left"); }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedPanelId(p.id);
                              setSelectedEdgeSide("left");
                              setContextMenu({ x: e.clientX, y: e.clientY, panelId: p.id, side: "left" });
                            }}
                          />
                          <text x={pad - 14} y={pad + rh / 2 + 3} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[8.5px] font-mono">
                            {EDGE_MODE_SHORT[p.edges.left.mode]}
                          </text>
                          {/* Right */}
                          <line
                            x1={pad + rw} y1={pad} x2={pad + rw} y2={pad + rh}
                            {...edgeStyle("right")}
                            strokeLinecap="round"
                            className="cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleEdgeClick("right"); }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedPanelId(p.id);
                              setSelectedEdgeSide("right");
                              setContextMenu({ x: e.clientX, y: e.clientY, panelId: p.id, side: "right" });
                            }}
                          />
                          <text x={pad + rw + 14} y={pad + rh / 2 + 3} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[8.5px] font-mono">
                            {EDGE_MODE_SHORT[p.edges.right.mode]}
                          </text>
                          <text x={pad + rw / 2} y={pad + rh / 2 + 4} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono">
                            {p.thickness}mm
                          </text>
                        </svg>
                        <div className="mt-0.5 text-[9.5px] text-ink-400">
                          {edgeSelectMode ? "Click edge to cycle mode · Esc to exit" : "Click to inspect · Right-click for edge menu"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(viewMode === "3d" || viewMode === "exploded") && (
                <div className="h-full w-full overflow-hidden rounded-md border border-slate-300 dark:border-white/[0.12]">
                  <Miter3DViewport
                    assembly={activeAssembly}
                    explodeFactor={explodeFactor}
                    selectedPanelId={selectedPanel?.id ?? null}
                    selectedEdgeSide={selectedEdgeSide}
                    vbitTool={vbitTool}
                  />
                </div>
              )}

              {viewMode === "section" && crossSection && (
                <div className="w-full max-w-[680px] rounded-md border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0d1626] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[12.5px] font-semibold">
                      T{vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER} {crossSection.includedAngleDeg}° V-Bit Joint Cross-Section
                    </div>
                    <Chip tone={crossSection.reachOk ? "green" : "red"}>
                      {crossSection.reachOk ? "Reach OK" : `Blocked · Short ${crossSection.reachShortfallMm}mm`}
                    </Chip>
                  </div>
                  <svg viewBox="0 0 560 300" className="w-full h-auto rounded border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08101c]">
                    {(() => {
                      const scale = 8;
                      const boardY = 85;
                      const boardH = crossSection.thicknessMm * scale;
                      const cutH = crossSection.cutDepthMm * scale;
                      const cx = 280;
                      const topHalf = crossSection.topHalfWidthMm * scale;
                      const tipHalf = (crossSection.tipFlatWidthMm / 2) * scale;
                      const maxReachY = boardY + crossSection.toolCuttingLengthMm * scale;
                      return (
                        <>
                          {/* MDF Board */}
                          <rect x={40} y={boardY} width={480} height={boardH} fill="#c8a97e" fillOpacity={0.55} stroke="#785a32" strokeWidth={2} />
                          {/* V-Groove cutout */}
                          <polygon
                            points={`${cx - topHalf},${boardY} ${cx + topHalf},${boardY} ${cx + tipHalf},${boardY + cutH} ${cx - tipHalf},${boardY + cutH}`}
                            fill="#0f172a"
                            stroke="#dc2626"
                            strokeWidth={2}
                          />
                          {/* Tool outline */}
                          <polygon
                            points={`${cx - topHalf},${boardY - 40} ${cx + topHalf},${boardY - 40} ${cx + topHalf},${boardY} ${cx + tipHalf},${boardY + cutH} ${cx - tipHalf},${boardY + cutH} ${cx - topHalf},${boardY}`}
                            fill="#38bdf8"
                            fillOpacity={0.18}
                            stroke="#0284c7"
                            strokeDasharray="4 3"
                            strokeWidth={1.5}
                          />
                          {/* Tool max reach line */}
                          {crossSection.toolCuttingLengthMm > 0 && (
                            <line x1={cx - 120} y1={maxReachY} x2={cx + 120} y2={maxReachY} stroke={crossSection.reachOk ? "#10b981" : "#dc2626"} strokeDasharray="5 3" strokeWidth={1.8} />
                          )}
                          {/* Centerline */}
                          <line x1={cx} y1={28} x2={cx} y2={boardY + boardH + 28} stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1.2} />
                          {/* Dimensions */}
                          <text x={cx} y={24} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[11px] font-mono">
                            Opening: {crossSection.topFullWidthMm}mm · {crossSection.includedAngleDeg}° V-bit
                          </text>
                          <text x={54} y={boardY + boardH / 2} className="fill-slate-800 dark:fill-slate-100 text-[11px] font-mono">
                            T={crossSection.thicknessMm}mm
                          </text>
                          <text x={392} y={boardY + cutH / 2} className="fill-red-600 dark:fill-red-300 text-[11px] font-mono">
                            Cut={crossSection.cutDepthMm}mm
                          </text>
                          <text x={392} y={boardY + boardH - 4} className="fill-emerald-700 dark:fill-emerald-300 text-[10.5px] font-mono">
                            Skin={crossSection.skinThicknessMm}mm
                          </text>
                          <text x={cx} y={boardY + boardH + 44} textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                            Tip flat: {crossSection.tipFlatWidthMm}mm · R: {crossSection.tipRadiusMm}mm · Offset: {crossSection.centerlineOffsetMm}mm · Reach: {crossSection.toolCuttingLengthMm}mm
                          </text>
                          <text x={cx} y={boardY + boardH + 60} textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                            Step-down passes ({stepDownPasses.length}): {stepDownPasses.map((d) => `${d}mm`).join(" → ") || "—"}
                          </text>
                          {!crossSection.reachOk && (
                            <rect x={40} y={258} width={480} height={30} rx={4} fill="#dc2626" fillOpacity={0.92} />
                          )}
                          {!crossSection.reachOk && (
                            <text x={280} y={277} textAnchor="middle" className="fill-white text-[10.5px] font-bold font-mono">
                              BLOCKED: T{vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER} reach ({crossSection.toolCuttingLengthMm}mm) &lt; cut depth ({crossSection.cutDepthMm}mm)
                            </text>
                          )}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              )}

              {viewMode === "nest" && nestPreview && (
                <div className="w-full max-w-[780px] rounded-md border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0d1626] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold">
                      Live Miter Nesting Preview ({nestPreview.sheetW}×{nestPreview.sheetH}mm)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Chip tone="cyan">Straight gap: {nestPreview.gapMm}mm</Chip>
                      <Chip tone="amber">V90 gap: {nestPreview.miterClearanceMm}mm (Ø{nestPreview.vbitDiameterMm})</Chip>
                      {nestPreview.pairedStraightCount > 0 && (
                        <Chip tone="green">{nestPreview.pairedStraightCount} paired straight</Chip>
                      )}
                      <Chip tone="green">{nestPreview.utilizationPct}% utilized</Chip>
                      {nestPreview.unplacedCount > 0 && <Chip tone="red">{nestPreview.unplacedCount} unplaced</Chip>}
                    </div>
                  </div>
                  <svg viewBox={`0 0 ${nestPreview.sheetW} ${nestPreview.sheetH}`} className="w-full h-auto rounded border border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-[#08101c]">
                    <rect
                      x={nestPreview.marginMm}
                      y={nestPreview.marginMm}
                      width={nestPreview.sheetW - 2 * nestPreview.marginMm}
                      height={nestPreview.sheetH - 2 * nestPreview.marginMm}
                      fill="none"
                      stroke="#64748b"
                      strokeDasharray="12 8"
                      strokeWidth={3}
                    />
                    {nestPreview.items.map((it) => {
                      const rotSides = it.rotatedMiterSides ?? it.miterSides.map((s) => rotateMiterEdgeSide(s, it.rotDeg));
                      const paired = it.pairedStraightSides ?? [];
                      const sweep = nestPreview.vbitRadiusMm;
                      // Convert bottom-left sheet coords (y increases upward) to SVG coords (y increases downward)
                      const svgY = nestPreview.sheetH - (it.y + it.h);
                      return (
                        <g key={it.panelId}>
                          {/* Translucent V90 sweep clearance halo outside every 45° miter edge */}
                          {rotSides.includes("top") && (
                            <rect x={it.x} y={svgY - sweep} width={it.w} height={sweep} fill="#ef4444" fillOpacity={0.14} stroke="#ef4444" strokeDasharray="8 6" strokeWidth={2} />
                          )}
                          {rotSides.includes("bottom") && (
                            <rect x={it.x} y={svgY + it.h} width={it.w} height={sweep} fill="#ef4444" fillOpacity={0.14} stroke="#ef4444" strokeDasharray="8 6" strokeWidth={2} />
                          )}
                          {rotSides.includes("left") && (
                            <rect x={it.x - sweep} y={svgY} width={sweep} height={it.h} fill="#ef4444" fillOpacity={0.14} stroke="#ef4444" strokeDasharray="8 6" strokeWidth={2} />
                          )}
                          {rotSides.includes("right") && (
                            <rect x={it.x + it.w} y={svgY} width={sweep} height={it.h} fill="#ef4444" fillOpacity={0.14} stroke="#ef4444" strokeDasharray="8 6" strokeWidth={2} />
                          )}
                          <rect x={it.x} y={svgY} width={it.w} height={it.h} fill="#c8a97e" fillOpacity={0.38} stroke="#334155" strokeWidth={4} />
                          {/* 45° miter edge highlights (red) */}
                          {rotSides.includes("top") && <line x1={it.x} y1={svgY} x2={it.x + it.w} y2={svgY} stroke="#dc2626" strokeWidth={12} />}
                          {rotSides.includes("bottom") && <line x1={it.x} y1={svgY + it.h} x2={it.x + it.w} y2={svgY + it.h} stroke="#dc2626" strokeWidth={12} />}
                          {rotSides.includes("left") && <line x1={it.x} y1={svgY} x2={it.x} y2={svgY + it.h} stroke="#dc2626" strokeWidth={12} />}
                          {rotSides.includes("right") && <line x1={it.x + it.w} y1={svgY} x2={it.x + it.w} y2={svgY + it.h} stroke="#dc2626" strokeWidth={12} />}
                          {/* Paired straight edge highlights (teal) */}
                          {paired.includes("top") && <line x1={it.x + 8} y1={svgY} x2={it.x + it.w - 8} y2={svgY} stroke="#0d9488" strokeWidth={10} />}
                          {paired.includes("bottom") && <line x1={it.x + 8} y1={svgY + it.h} x2={it.x + it.w - 8} y2={svgY + it.h} stroke="#0d9488" strokeWidth={10} />}
                          {paired.includes("left") && <line x1={it.x} y1={svgY + 8} x2={it.x} y2={svgY + it.h - 8} stroke="#0d9488" strokeWidth={10} />}
                          {paired.includes("right") && <line x1={it.x + it.w} y1={svgY + 8} x2={it.x + it.w} y2={svgY + it.h - 8} stroke="#0d9488" strokeWidth={10} />}
                          <text x={it.x + it.w / 2} y={svgY + it.h / 2} textAnchor="middle" dominantBaseline="middle" className="fill-slate-800 dark:fill-slate-100 text-[34px] font-mono">
                            {it.label} ({it.rotDeg}°)
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-ink-400">
                    <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-[2px] bg-[#dc2626]" />45° miter edge + {nestPreview.vbitRadiusMm}mm V90 sweep halo</span>
                    <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-[2px] bg-[#0d9488]" />Paired straight side (tight {nestPreview.gapMm}mm kerf)</span>
                  </div>
                </div>
              )}

              {/* Right-Click Context Menu for Edge Actions */}
              {contextMenu && (
                <div
                  className="fixed z-50 w-44 rounded-md border border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#0d1626] p-1 shadow-xl text-[11px]"
                  style={{ left: contextMenu.x, top: contextMenu.y }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {(["miter-45", "straight", "none"] as MiterEdgeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
                      onClick={() => {
                        updateActive((a) =>
                          setMiterEdgeMode(a, contextMenu.panelId, contextMenu.side, mode, vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER),
                        );
                        setContextMenu(null);
                      }}
                    >
                      <span>Set {EDGE_MODE_LABEL[mode]}</span>
                      <span className="font-mono text-[9.5px]" style={{ color: MITER_EDGE_COLORS[mode] }}>
                        {EDGE_MODE_SHORT[mode]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </main>

          {/* Right Panel — Properties Inspector (~290px) */}
          <aside className="w-[290px] shrink-0 overflow-y-auto border-l border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b1322] p-3 space-y-4">
            {/* Selected Panel & Edge Properties */}
            {selectedPanel && selectedEdge && (
              <div className="space-y-2 border-b border-slate-200 dark:border-white/10 pb-3">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">Panel &amp; Edge Properties</div>
                <input
                  type="text"
                  value={selectedPanel.label}
                  onChange={(e) =>
                    updateActive((a) => ({
                      ...a,
                      panels: a.panels.map((p) => (p.id === selectedPanel.id ? { ...p, label: e.target.value } : p)),
                    }))
                  }
                  className="w-full rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-[11.5px]"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-ink-400 tabular-nums">
                  <span>Fin: {selectedPanel.finishedW}×{selectedPanel.finishedH}</span>
                  <span>Blank: {selectedPanel.blankW}×{selectedPanel.blankH}</span>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-ink-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedPanel.grainLock}
                    onChange={(e) =>
                      updateActive((a) => ({
                        ...a,
                        panels: a.panels.map((p) => (p.id === selectedPanel.id ? { ...p, grainLock: e.target.checked } : p)),
                      }))
                    }
                  />
                  Lock grain orientation
                </label>

                <div className="grid grid-cols-4 gap-1 pt-1">
                  {MITER_EDGE_SIDES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedEdgeSide(s)}
                      className={`rounded-[3px] border py-1 text-[10px] font-semibold uppercase cursor-pointer ${
                        selectedEdgeSide === s
                          ? "border-sky-500 bg-sky-500/15 text-ink-100"
                          : "border-slate-200 dark:border-white/10 text-ink-400"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5 rounded-[4px] border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08101c] p-2 text-[11px]">
                  <div className="flex items-center justify-between font-semibold capitalize">
                    <span>{selectedEdgeSide} Edge</span>
                    <span className="font-mono text-[10px]" style={{ color: MITER_EDGE_COLORS[selectedEdge.mode] }}>
                      {selectedEdge.mode === "miter-45"
                        ? `${selectedEdge.miterAngleDeg}° · ${selectedEdge.miterAngleDeg}° Miter`
                        : `${EDGE_MODE_SHORT[selectedEdge.mode]} · ${EDGE_MODE_LABEL[selectedEdge.mode]}`}
                    </span>
                  </div>
                  <div className="font-mono text-[9.5px] text-ink-400 truncate" title={selectedEdge.id}>
                    ID: {selectedEdge.id} · Tool: T{vbitTool?.toolNumber ?? selectedEdge.toolNumber}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(["miter-45", "straight", "none"] as MiterEdgeMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          updateActive((a) => setMiterEdgeMode(a, selectedPanel.id, selectedEdgeSide, mode, vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER))
                        }
                        className={`rounded-[3px] border px-1.5 py-1 text-[9.5px] font-semibold cursor-pointer ${
                          selectedEdge.mode === mode
                            ? "border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                            : "border-slate-300 dark:border-white/[0.14]"
                        }`}
                      >
                        {EDGE_MODE_SHORT[mode]}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="text-ink-400">Bevel face</span>
                    <select
                      value={selectedEdge.bevelFace}
                      onChange={(e) =>
                        updateActive((a) => ({
                          ...a,
                          panels: a.panels.map((p) =>
                            p.id === selectedPanel.id
                              ? {
                                  ...p,
                                  edges: {
                                    ...p.edges,
                                    [selectedEdgeSide]: {
                                      ...p.edges[selectedEdgeSide],
                                      bevelFace: e.target.value as "back" | "front",
                                    },
                                  },
                                }
                              : p,
                          ),
                        }))
                      }
                      className="rounded border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0b1322] px-1.5 py-0.5 text-[10.5px]"
                    >
                      <option value="back">Back face</option>
                      <option value="front">Front face</option>
                    </select>
                  </div>
                  {selectedEdge.mode === "miter-45" && (
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="text-ink-400">Cut angle (°)</span>
                      <input
                        type="number"
                        min={5}
                        max={85}
                        step={0.5}
                        value={selectedEdge.miterAngleDeg}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (!Number.isFinite(val)) return;
                          updateActive((a) => setMiterEdgeAngle(a, selectedPanel.id, selectedEdgeSide, val));
                        }}
                        className="w-20 rounded border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0b1322] px-1.5 py-0.5 text-right font-mono text-[10.5px]"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1 pt-0.5">
                    <select
                      value={pairTargetEdgeId}
                      onChange={(e) => setPairTargetEdgeId(e.target.value)}
                      className="min-w-0 flex-1 rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0b1322] px-1.5 py-1 text-[10px]"
                    >
                      <option value="">Pair with edge…</option>
                      {activeAssembly.panels
                        .filter((p) => p.id !== selectedPanel.id)
                        .flatMap((p) =>
                          MITER_EDGE_SIDES.map((s) => (
                            <option key={p.edges[s].id} value={p.edges[s].id}>
                              {p.label} · {s} ({s === "top" || s === "bottom" ? p.finishedW : p.finishedH}mm)
                            </option>
                          )),
                        )}
                    </select>
                    <Btn
                      size="sm"
                      variant="ghost"
                      disabled={!pairTargetEdgeId}
                      onClick={() => {
                        const res = pairMiterEdges(activeAssembly, selectedEdge.id, pairTargetEdgeId);
                        if (res.ok) {
                          updateActive(() => res.assembly);
                          setPairTargetEdgeId("");
                          emitToast("Mating edges paired.", "ok");
                        } else {
                          emitToast(res.reason, "err");
                        }
                      }}
                    >
                      Pair
                    </Btn>
                  </div>
                </div>
              </div>
            )}

            {/* Toolpath & Validation Summary */}
            <div className="space-y-1.5 border-b border-slate-200 dark:border-white/10 pb-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">Toolpath &amp; Validation</span>
                <Chip tone={exportGate?.ok ? "green" : errorCount > 0 ? "red" : "amber"}>
                  {exportGate?.ok ? "Ready" : errorCount > 0 ? `${errorCount} Blocked` : "Calibrate"}
                </Chip>
              </div>
              {crossSection && (
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-[4px] border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08101c] p-2 font-mono text-[10px] tabular-nums">
                  <span className="text-ink-400">Cut depth:</span>
                  <span className="text-right">{crossSection.cutDepthMm}mm</span>
                  <span className="text-ink-400">Offset:</span>
                  <span className="text-right">{crossSection.centerlineOffsetMm}mm</span>
                  <span className="text-ink-400">Step-down:</span>
                  <span className="text-right">
                    {vbitTool ? `${vbitTool.maxStepDown}mm` : `${DEFAULT_MITER_VBIT_STEP_DOWN_MM}mm`}
                  </span>
                  <span className="text-ink-400">Passes:</span>
                  <span className="text-right">{stepDownPasses.length}×</span>
                  <span className="text-ink-400">Feed / RPM:</span>
                  <span className="text-right">
                    {vbitTool ? `F${vbitTool.feedRate} / ${vbitTool.spindleSpeed}` : "—"}
                  </span>
                </div>
              )}
              {vbitTool && Math.abs(vbitTool.maxStepDown - DEFAULT_MITER_VBIT_STEP_DOWN_MM) > 0.01 && (
                <div className="rounded-[4px] border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[10px] text-sky-800 dark:text-sky-200">
                  Tip: Recommended T13 V90 step-down is <span className="font-mono font-semibold">{DEFAULT_MITER_VBIT_STEP_DOWN_MM}mm</span> (currently {vbitTool.maxStepDown}mm in saved tool library).
                </div>
              )}
              {validationIssues.length === 0 ? (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={13} /> Validated — order: T{vbitTool?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER} Miter → Aux → Profile.
                </div>
              ) : (
                <div className="space-y-1">
                  {validationIssues.map((iss) => (
                    <div
                      key={iss.id}
                      className={`flex items-start gap-1.5 rounded-[4px] border p-2 text-[10.5px] ${
                        iss.level === "error"
                          ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                      }`}
                    >
                      {iss.level === "error" ? (
                        <XCircle size={12} className="shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                      )}
                      <span>{iss.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sample Test-Cut Calibration Gate */}
            <div className="space-y-2">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-ink-400">Test-Cut Calibration</div>
              <div className="space-y-1 text-[11px]">
                {([
                  ["bevelAngleOk", "45° bevel angle verified"],
                  ["jointFitOk", "Dry-fit miter joint closed"],
                  ["remainingSkinOk", "Remaining bottom skin verified"],
                  ["surfaceQualityOk", "Surface edge quality clean"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5 cursor-pointer text-ink-200">
                    <input
                      type="checkbox"
                      checked={activeAssembly.calibration[key]}
                      onChange={(e) =>
                        updateActive((a) => {
                          const cal = { ...a.calibration, [key]: e.target.checked };
                          cal.verified = cal.bevelAngleOk && cal.jointFitOk && cal.remainingSkinOk && cal.surfaceQualityOk;
                          cal.verifiedAt = cal.verified ? new Date().toISOString() : undefined;
                          return { ...a, calibration: cal };
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
                <label className="flex flex-col gap-0.5 pt-1 text-ink-400">
                  <span>Measured Tool Offset (mm)</span>
                  <input
                    type="number"
                    step={0.05}
                    value={activeAssembly.calibration.measuredOffsetMm}
                    onChange={(e) =>
                      updateActive((a) => ({
                        ...a,
                        calibration: { ...a.calibration, measuredOffsetMm: Number(e.target.value) || 0 },
                      }))
                    }
                    className="rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 font-mono tabular-nums text-ink-100"
                  />
                </label>
                <input
                  type="text"
                  placeholder="Operator name"
                  value={activeAssembly.calibration.operatorName}
                  onChange={(e) =>
                    updateActive((a) => ({
                      ...a,
                      calibration: { ...a.calibration, operatorName: e.target.value },
                    }))
                  }
                  className="w-full rounded-[3px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2 py-1 text-[11px] text-ink-100"
                />
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Bottom Status Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d1626] px-3 py-1.5 text-[10.5px] font-mono text-ink-400">
        <div>
          {activeAssembly
            ? `${selectedPanel?.label ?? "—"} · ${selectedEdge?.id ?? "—"} · ${activeAssembly.panels.length} panels · ${totalMiterEdges}× 45° edges · ${activeAssembly.thickness}mm MDF (skin ${activeAssembly.skinThicknessMm}mm)`
            : "No active assembly"}
        </div>
        <div>
          {vbitTool
            ? `T${vbitTool.toolNumber} (${vbitTool.enabled ? "enabled" : "disabled"}) · Reach ${vbitTool.cuttingLength ?? 0}mm · ${vbitTool.includedAngleDeg ?? 90}°`
            : "No V-bit configured"}
          {` · ${errorCount} blocking`}
        </div>
      </div>
    </div>
  );
}
