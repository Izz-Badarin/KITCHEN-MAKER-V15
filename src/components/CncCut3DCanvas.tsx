import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CncSimMove } from "../lib/gcode";
import { effectiveRotDeg, placedOutline, type Sheet } from "../lib/nesting";
import { analyzeToolpathSafety, type ToolpathSafetyFinding } from "../lib/toolpathSafety";
import { rotateMiterEdgeSide } from "../lib/miterDesigner";
import type { MachineToolSlot, MiterEdgeSide } from "../types";
import { buildCutterAssembly, computeCutWidthAtDepthMm, cutterSpecKey, disposeObject3DResources, type CutterAssembly } from "../three/cutterModels";
import { resolveMachineBedLayout, type CncBedOrientation } from "./cnc/cncTypes";
import { Btn } from "./ui";

export interface CncCut3DCanvasProps {
  sheet: Sheet;
  margin: number;
  moves: CncSimMove[];
  progress: number; // 0..100
  playing: boolean;
  theme: "light" | "dark";
  screwHoles?: { x: number; y: number; diameter: number; depth: number }[];
  activeToolDiameter?: number;
  activeToolShape?: MachineToolSlot["toolShape"];
  tools?: MachineToolSlot[];
  originCorner?: "bottom-left" | "bottom-right" | "top-left" | "top-right";
  workAreaX?: number;
  workAreaY?: number;
  homeX?: number;
  homeY?: number;
  bedOrientation?: CncBedOrientation;
  safeZ?: number;
  exactStopG61?: boolean;
  onChangeProgress?: (pct: number) => void;
}

type CamPreset = "fit-bed" | "fit-sheet" | "iso" | "top" | "front" | "side";

const MM = 0.001;

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "");
    return /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

function stockPalette(material: Sheet["material"]) {
  if (material === "mdf") {
    return { base: "#d6cec0", grain: "rgba(155,142,122,0.16)", shallow: "#9c886f", deep: "#695843", side: "#c4baa8" };
  }
  if (material === "back") {
    return { base: "#b49674", grain: "rgba(95,70,45,0.22)", shallow: "#7c5b3b", deep: "#513922", side: "#9e7f5e" };
  }
  return { base: "#d8b98a", grain: "rgba(140,95,48,0.2)", shallow: "#9f7141", deep: "#694524", side: "#be9b68" };
}

function moveStateAtProgress(moves: CncSimMove[], progress: number): {
  moveIndex: number;
  frac: number;
  toolPos: [number, number, number];
  activeMove: CncSimMove | null;
} {
  if (!moves.length) {
    return { moveIndex: -1, frac: 0, toolPos: [0, 0, 15], activeMove: null };
  }
  const clamped = Math.max(0, Math.min(100, progress));
  const weights = moves.map((m) => Math.max(0.25, m.distanceMm));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const target = (totalW * clamped) / 100;
  let acc = 0;
  for (let i = 0; i < moves.length; i++) {
    const w = weights[i];
    if (target <= acc + w || i === moves.length - 1) {
      const f = w > 0 ? Math.max(0, Math.min(1, (target - acc) / w)) : 1;
      const m = moves[i];
      const pos: [number, number, number] = [
        m.from[0] + (m.to[0] - m.from[0]) * f,
        m.from[1] + (m.to[1] - m.from[1]) * f,
        m.from[2] + (m.to[2] - m.from[2]) * f,
      ];
      return { moveIndex: i, frac: f, toolPos: pos, activeMove: m };
    }
    acc += w;
  }
  const last = moves[moves.length - 1];
  return { moveIndex: moves.length - 1, frac: 1, toolPos: [...last.to], activeMove: last };
}

export function CncCut3DCanvas({
  sheet,
  margin,
  moves,
  progress,
  playing,
  theme,
  screwHoles = [],
  activeToolDiameter = 6,
  activeToolShape,
  tools = [],
  originCorner = "bottom-left",
  workAreaX = 1220,
  workAreaY = 3050,
  homeX = 0,
  homeY = 3050,
  bedOrientation = "horizontal",
  safeZ = 70,
  exactStopG61 = false,
  onChangeProgress,
}: CncCut3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [presetTick, setPresetTick] = useState<{ preset: CamPreset; tick: number }>({ preset: "fit-bed", tick: 0 });
  const [contextError, setContextError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [selectedWarningId, setSelectedWarningId] = useState<string | null>(null);
  const hasMiterParts = useMemo(
    () => sheet.placed.some((p) => p.part.miterEdges?.some((e) => e.mode === "miter-45")),
    [sheet.placed],
  );
  const [partsViewMode, setPartsViewMode] = useState<"stock" | "both" | "parts">(() =>
    sheet.placed.some((p) => p.part.miterEdges?.some((e) => e.mode === "miter-45")) ? "both" : "stock",
  );
  useEffect(() => {
    if (hasMiterParts) setPartsViewMode("both");
  }, [sheet.index, hasMiterParts]);

  const safety = useMemo(
    () =>
      analyzeToolpathSafety({
        moves,
        sheetW: sheet.sheetW,
        sheetH: sheet.sheetH,
        thickness: sheet.thickness,
        margin,
        safeZ,
        toolDiameter: activeToolDiameter,
        screwHoles,
        placedParts: sheet.placed.map((p) => ({ name: p.part.name, x: p.x, y: p.y, w: p.w, h: p.h })),
      }),
    [moves, sheet.sheetW, sheet.sheetH, sheet.thickness, sheet.placed, margin, safeZ, activeToolDiameter, screwHoles],
  );

  useEffect(() => {
    if (safety.errorCount > 0 || safety.warningCount > 0) {
      setWarningsOpen(true);
    }
  }, [safety.errorCount, safety.warningCount]);

  const jumpToFinding = (finding: ToolpathSafetyFinding) => {
    setSelectedWarningId(finding.id);
    if (!onChangeProgress || !moves.length) return;
    const weights = moves.map((m) => Math.max(0.25, m.distanceMm));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    for (let i = 0; i < Math.min(finding.moveIndex, moves.length); i++) {
      acc += weights[i];
    }
    const moveW = weights[finding.moveIndex] ?? 0;
    const pct = Math.max(0, Math.min(100, ((acc + moveW * 0.5) / totalW) * 100));
    onChangeProgress(Number(pct.toFixed(2)));
  };

  const bedLayout = useMemo(
    () =>
      resolveMachineBedLayout({
        sheetW: sheet.sheetW,
        sheetH: sheet.sheetH,
        workAreaX,
        workAreaY,
        homeX,
        homeY,
        origin: originCorner,
      }),
    [sheet.sheetW, sheet.sheetH, workAreaX, workAreaY, homeX, homeY, originCorner],
  );

  const latestPropsRef = useRef({
    sheet,
    margin,
    moves,
    progress,
    playing,
    theme,
    screwHoles,
    activeToolDiameter,
    activeToolShape,
    tools,
    partsViewMode,
    originCorner,
    bedLayout,
    bedOrientation,
  });
  latestPropsRef.current = {
    sheet,
    margin,
    moves,
    progress,
    playing,
    theme,
    screwHoles,
    activeToolDiameter,
    activeToolShape,
    tools,
    partsViewMode,
    originCorner,
    bedLayout,
    bedOrientation,
  };

  const requestSceneRedrawRef = useRef<(() => void) | null>(null);
  const applyPresetRef = useRef<((preset: CamPreset) => void) | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let raf = 0;
    let resizeTimer: number | undefined;
    let afterDrawTimer: number | undefined;
    let renderDirty = true;
    let renderBusy = false;
    let lastW = 0;
    let lastH = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setContextError("WebGL 3D preview is unavailable in this browser context.");
      return;
    }
    setContextError(null);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      renderDirty = true;
      requestRender();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

    const isSoftwareGl = detectSoftwareGl(renderer.getContext());
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = theme === "light" ? 0.52 : 0.45;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.01, 60);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 0.25;
    controls.maxDistance = 14;

    const ambLight = new THREE.AmbientLight(0xffffff, theme === "light" ? 0.55 : 0.45);
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x2a241e, theme === "light" ? 0.55 : 0.42);
    const keyLight = new THREE.DirectionalLight(0xfffaf0, theme === "light" ? 1.32 : 1.48);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.01;
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.26);
    scene.add(ambLight, hemiLight, keyLight, keyLight.target, fillLight, rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Dynamic state caches for progressive carving on active sheet top surface
    const texW = 1024;
    const texH = Math.max(256, Math.round((1024 * bedLayout.sheetSpanShort) / Math.max(1, bedLayout.sheetSpanLong)));
    const albedoCanvas = document.createElement("canvas");
    albedoCanvas.width = texW;
    albedoCanvas.height = texH;
    const albedoCtx = albedoCanvas.getContext("2d")!;

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = texW;
    bumpCanvas.height = texH;
    const bumpCtx = bumpCanvas.getContext("2d")!;

    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.anisotropy = 4;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.anisotropy = 4;

    // Physical machine working bed (e.g. 3050 x 1220 mm) centered at world (0, 0, 0)
    const totalLongM = bedLayout.totalLong * MM;
    const totalShortM = bedLayout.totalShort * MM;
    const bedLongM = bedLayout.bedLong * MM;
    const bedShortM = bedLayout.bedShort * MM;
    const sheetLongM = bedLayout.sheetSpanLong * MM;
    const sheetShortM = bedLayout.sheetSpanShort * MM;
    const thkM = sheet.thickness * MM;
    const spoilColor = theme === "light" ? "#302b27" : "#1a1714";
    const pal = stockPalette(sheet.material);

    const bedToWorld = (u: number, v: number, zTopRel: number): [number, number, number] => [
      (u - bedLayout.totalLong / 2) * MM,
      thkM + zTopRel * MM,
      -(v - bedLayout.totalShort / 2) * MM,
    ];
    const sheetToWorld = (sx: number, sy: number, zTopRel: number): [number, number, number] => {
      const [u, v] = bedLayout.sheetToBed(sx, sy);
      return bedToWorld(u, v, zTopRel);
    };

    // Sheet center in world space (anchored at u=0, v=0 corner of the bed)
    const sheetCenterX = (bedLayout.sheetSpanLong / 2 - bedLayout.totalLong / 2) * MM;
    const sheetCenterZ = -(bedLayout.sheetSpanShort / 2 - bedLayout.totalShort / 2) * MM;

    // 1. Machine Spoilboard Table & Envelope Rail (1220 x 3050 mm)
    const tablePad = 0.04;
    const tableGeo = new THREE.BoxGeometry(bedLongM + tablePad * 2, 0.032, bedShortM + tablePad * 2);
    const tableMat = new THREE.MeshStandardMaterial({ color: spoilColor, roughness: 0.92, metalness: 0.04 });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.set(
      (bedLayout.bedLong / 2 - bedLayout.totalLong / 2) * MM,
      -0.016,
      -(bedLayout.bedShort / 2 - bedLayout.totalShort / 2) * MM,
    );
    tableMesh.receiveShadow = true;
    rootGroup.add(tableMesh);

    // Spoilboard 100mm grid & 500mm major gantry grid
    const gridPts: number[] = [];
    const majorGridPts: number[] = [];
    for (let u = 0; u <= bedLayout.totalLong; u += 100) {
      const wx = (u - bedLayout.totalLong / 2) * MM;
      const arr = u % 500 === 0 ? majorGridPts : gridPts;
      arr.push(wx, 0.0005, totalShortM / 2, wx, 0.0005, -totalShortM / 2);
    }
    for (let v = 0; v <= bedLayout.totalShort; v += 100) {
      const wz = -(v - bedLayout.totalShort / 2) * MM;
      const arr = v % 500 === 0 ? majorGridPts : gridPts;
      arr.push(-totalLongM / 2, 0.0005, wz, totalLongM / 2, 0.0005, wz);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridPts, 3));
    rootGroup.add(
      new THREE.LineSegments(
        gridGeo,
        new THREE.LineBasicMaterial({ color: theme === "light" ? 0x64748b : 0x334155, transparent: true, opacity: 0.25 }),
      ),
    );
    const majorGridGeo = new THREE.BufferGeometry();
    majorGridGeo.setAttribute("position", new THREE.Float32BufferAttribute(majorGridPts, 3));
    rootGroup.add(
      new THREE.LineSegments(
        majorGridGeo,
        new THREE.LineBasicMaterial({ color: theme === "light" ? 0x94a3b8 : 0x475569, transparent: true, opacity: 0.55 }),
      ),
    );

    // Machine working area perimeter frame
    const [b0x, , b0z] = bedToWorld(0, 0, -sheet.thickness + 0.8);
    const [b1x, , b1z] = bedToWorld(bedLayout.bedLong, bedLayout.bedShort, -sheet.thickness + 0.8);
    const borderGeo = new THREE.BufferGeometry();
    borderGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          b0x, 0.001, b0z, b1x, 0.001, b0z,
          b1x, 0.001, b0z, b1x, 0.001, b1z,
          b1x, 0.001, b1z, b0x, 0.001, b1z,
          b0x, 0.001, b1z, b0x, 0.001, b0z,
        ],
        3,
      ),
    );
    rootGroup.add(new THREE.LineSegments(borderGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })));

    // 2. Stock Sheet Slab seated on Machine Spoilboard
    const sideMat = new THREE.MeshStandardMaterial({
      color: pal.side,
      roughness: 0.78,
      metalness: 0.02,
      transparent: partsViewMode !== "stock",
      opacity: partsViewMode === "parts" ? 0.08 : partsViewMode === "both" ? 0.42 : 1,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: albedoTex,
      bumpMap: bumpTex,
      bumpScale: Math.min(0.018, thkM * 0.85),
      roughness: 0.72,
      metalness: 0.02,
      transparent: partsViewMode !== "stock",
      opacity: partsViewMode === "parts" ? 0.08 : partsViewMode === "both" ? 0.56 : 1,
      depthWrite: partsViewMode === "stock",
    });
    const slabGeo = new THREE.BoxGeometry(sheetLongM, thkM, sheetShortM);
    const slabMesh = new THREE.Mesh(slabGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    slabMesh.position.set(sheetCenterX, thkM / 2, sheetCenterZ);
    slabMesh.castShadow = partsViewMode === "stock";
    slabMesh.receiveShadow = true;
    rootGroup.add(slabMesh);

    // 2b. Finished 3D Beveled Part Solids (shows exact 45° mitered & straight cut part shapes)
    const partsGroup = new THREE.Group();
    if (partsViewMode !== "stock") {
      const partBodyMat = new THREE.MeshStandardMaterial({
        color: sheet.material === "mdf" ? 0xd4b58c : sheet.material === "back" ? 0xb49674 : 0xdcb882,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      const partEdgeMat = new THREE.LineBasicMaterial({
        color: theme === "light" ? 0x1e293b : 0xe2e8f0,
        transparent: true,
        opacity: 0.7,
      });
      const miterFaceAccentMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25,
        roughness: 0.45,
        metalness: 0.12,
        side: THREE.DoubleSide,
      });

      const pushSheetQuad = (
        arr: number[],
        a: [number, number, number],
        b: [number, number, number],
        c: [number, number, number],
        d: [number, number, number],
      ) => {
        arr.push(...a, ...b, ...c, ...a, ...c, ...d);
      };

      for (const placed of sheet.placed) {
        const px0 = placed.x + margin;
        const py0 = placed.y + margin;
        const pw = placed.w;
        const ph = placed.h;
        const t = Math.max(2, sheet.thickness);
        const rot = effectiveRotDeg(placed);
        const miterMetas = placed.part.miterEdges?.filter((e) => e.mode === "miter-45") ?? [];

        const insetTop: Record<MiterEdgeSide, number> = { top: 0, right: 0, bottom: 0, left: 0 };
        const hasMiterSide: Record<MiterEdgeSide, boolean> = { top: false, right: false, bottom: false, left: false };
        let skinMm = 0;

        for (const meta of miterMetas) {
          let rs = rotateMiterEdgeSide(meta.side, rot);
          if (placed.mirrorX) {
            if (rs === "left") rs = "right";
            else if (rs === "right") rs = "left";
          }
          if (placed.mirrorY) {
            if (rs === "top") rs = "bottom";
            else if (rs === "bottom") rs = "top";
          }
          const eSkin = Math.max(0, Number.isFinite(meta.skinThicknessMm) ? meta.skinThicknessMm : 0);
          skinMm = Math.max(skinMm, eSkin);
          const cutD = Math.max(0.5, t - eSkin);
          const ang = Math.max(5, Math.min(85, Number.isFinite(meta.miterAngleDeg) ? meta.miterAngleDeg! : 45));
          const maxHalf = rs === "left" || rs === "right" ? pw / 2 : ph / 2;
          insetTop[rs] = Math.max(insetTop[rs], Math.min(Math.max(0, maxHalf - 1), cutD * Math.tan((ang * Math.PI) / 180)));
          hasMiterSide[rs] = true;
        }

        const zTopRel = 0.25; // tiny lift above spoilboard so top bevel reads cleanly
        const zBotRel = -t;
        const zMidRel = -t + Math.min(t - 0.5, skinMm);

        const topW: [number, number, number][] = [
          sheetToWorld(px0 + insetTop.left, py0 + insetTop.bottom, zTopRel),
          sheetToWorld(px0 + pw - insetTop.right, py0 + insetTop.bottom, zTopRel),
          sheetToWorld(px0 + pw - insetTop.right, py0 + ph - insetTop.top, zTopRel),
          sheetToWorld(px0 + insetTop.left, py0 + ph - insetTop.top, zTopRel),
        ];
        const botW: [number, number, number][] = [
          sheetToWorld(px0, py0, zBotRel),
          sheetToWorld(px0 + pw, py0, zBotRel),
          sheetToWorld(px0 + pw, py0 + ph, zBotRel),
          sheetToWorld(px0, py0 + ph, zBotRel),
        ];

        const bodyPos: number[] = [];
        const bevelPos: number[] = [];
        pushSheetQuad(bodyPos, topW[0], topW[1], topW[2], topW[3]);
        pushSheetQuad(bodyPos, botW[1], botW[0], botW[3], botW[2]);

        const midW: [number, number, number][] = skinMm > 0.2
          ? [
              sheetToWorld(px0, py0, zMidRel),
              sheetToWorld(px0 + pw, py0, zMidRel),
              sheetToWorld(px0 + pw, py0 + ph, zMidRel),
              sheetToWorld(px0, py0 + ph, zMidRel),
            ]
          : botW;

        const sideOrder: [MiterEdgeSide, number, number][] = [
          ["bottom", 0, 1],
          ["right", 1, 2],
          ["top", 2, 3],
          ["left", 3, 0],
        ];
        for (const [side, i0, i1] of sideOrder) {
          if (hasMiterSide[side]) {
            pushSheetQuad(bevelPos, midW[i0], midW[i1], topW[i1], topW[i0]);
          } else {
            pushSheetQuad(bodyPos, midW[i0], midW[i1], topW[i1], topW[i0]);
          }
          if (skinMm > 0.2) {
            pushSheetQuad(bodyPos, botW[i0], botW[i1], midW[i1], midW[i0]);
          }
        }

        const bodyGeo = new THREE.BufferGeometry();
        bodyGeo.setAttribute("position", new THREE.Float32BufferAttribute(bodyPos, 3));
        bodyGeo.computeVertexNormals();
        const bodyMesh = new THREE.Mesh(bodyGeo, partBodyMat);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        partsGroup.add(bodyMesh);
        partsGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 15), partEdgeMat));

        if (bevelPos.length > 0) {
          const bevGeo = new THREE.BufferGeometry();
          bevGeo.setAttribute("position", new THREE.Float32BufferAttribute(bevelPos, 3));
          bevGeo.computeVertexNormals();
          const bevMesh = new THREE.Mesh(bevGeo, miterFaceAccentMat);
          bevMesh.receiveShadow = true;
          partsGroup.add(bevMesh);
          partsGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(bevGeo, 12), partEdgeMat));
        }
      }
      rootGroup.add(partsGroup);
    }

    // 3. Nested part outlines on top surface
    const outlineVerts: number[] = [];
    for (const placed of sheet.placed) {
      const poly = placedOutline(placed).map(([px, py]) => [px + placed.x + margin, py + placed.y + margin] as [number, number]);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const wa = sheetToWorld(a[0], a[1], 0.35);
        const wb = sheetToWorld(b[0], b[1], 0.35);
        outlineVerts.push(wa[0], wa[1], wa[2], wb[0], wb[1], wb[2]);
      }
    }
    if (outlineVerts.length) {
      const outGeo = new THREE.BufferGeometry();
      outGeo.setAttribute("position", new THREE.Float32BufferAttribute(outlineVerts, 3));
      const outMat = new THREE.LineBasicMaterial({ color: theme === "light" ? 0x0f172a : 0xe2e8f0, transparent: true, opacity: 0.58 });
      rootGroup.add(new THREE.LineSegments(outGeo, outMat));
    }

    // 4. Work Origin (X0 Y0) Datum Triad & Park Corner Post
    const [oxW, oyW, ozW] = bedToWorld(bedLayout.originBed[0], bedLayout.originBed[1], 0.8);
    const originSignX = bedLayout.originBed[0] > bedLayout.sheetSpanLong / 2 ? -1 : 1;
    const originSignZ = bedLayout.originBed[1] > bedLayout.sheetSpanShort / 2 ? 1 : -1;
    const originGeo = new THREE.BufferGeometry();
    originGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          oxW, oyW, ozW, oxW + originSignX * 0.09, oyW, ozW,
          oxW, oyW, ozW, oxW, oyW, ozW - originSignZ * 0.09,
          oxW, oyW, ozW, oxW, oyW + 0.06, ozW,
        ],
        3,
      ),
    );
    rootGroup.add(new THREE.LineSegments(originGeo, new THREE.LineBasicMaterial({ color: 0xef4444 })));

    // Park / Home Beacon
    const [pkX, , pkZ] = bedToWorld(bedLayout.parkBed[0], bedLayout.parkBed[1], 0);
    const parkPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.055, 14),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.4 }),
    );
    parkPin.position.set(pkX, 0.0275, pkZ);
    rootGroup.add(parkPin);

    // 5. Instanced clamp screw heads
    if (screwHoles.length) {
      const screwGeo = new THREE.CylinderGeometry(0.0045, 0.0025, 0.004, 14);
      const screwMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.32, metalness: 0.82 });
      const clampInstances = new THREE.InstancedMesh(screwGeo, screwMat, screwHoles.length);
      const dummy = new THREE.Object3D();
      screwHoles.forEach((hole, i) => {
        const [wx, wy, wz] = sheetToWorld(hole.x, hole.y, 0.8);
        dummy.position.set(wx, wy, wz);
        dummy.updateMatrix();
        clampInstances.setMatrixAt(i, dummy.matrix);
      });
      clampInstances.instanceMatrix.needsUpdate = true;
      rootGroup.add(clampInstances);
    }

    // 5b. Dashed usable sheet margin boundary
    if (margin > 0.5 && sheet.sheetW > margin * 2 && sheet.sheetH > margin * 2) {
      const mPts: THREE.Vector3[] = [
        new THREE.Vector3(...sheetToWorld(margin, margin, 0.55)),
        new THREE.Vector3(...sheetToWorld(sheet.sheetW - margin, margin, 0.55)),
        new THREE.Vector3(...sheetToWorld(sheet.sheetW - margin, sheet.sheetH - margin, 0.55)),
        new THREE.Vector3(...sheetToWorld(margin, sheet.sheetH - margin, 0.55)),
        new THREE.Vector3(...sheetToWorld(margin, margin, 0.55)),
      ];
      const mGeo = new THREE.BufferGeometry().setFromPoints(mPts);
      const mMat = new THREE.LineDashedMaterial({
        color: safety.marginViolations > 0 ? 0xf59e0b : 0x64748b,
        dashSize: 0.035,
        gapSize: 0.02,
        transparent: true,
        opacity: safety.marginViolations > 0 ? 0.9 : 0.42,
      });
      const marginLine = new THREE.Line(mGeo, mMat);
      marginLine.computeLineDistances();
      rootGroup.add(marginLine);
    }

    // 5c. Toolpath safety beacons (red spikes for errors, amber halos for warnings)
    if (safety.findings.length > 0) {
      const spikeGeo = new THREE.CylinderGeometry(0.005, 0.011, 0.075, 10);
      const haloGeo = new THREE.RingGeometry(0.016, 0.026, 20);
      for (const f of safety.findings.slice(0, 40)) {
        const isErr = f.severity === "error";
        const isSel = f.id === selectedWarningId;
        const [wx, wy, wz] = sheetToWorld(f.x, f.y, Math.max(0.9, f.z));
        const halo = new THREE.Mesh(
          haloGeo,
          new THREE.MeshBasicMaterial({
            color: isSel ? 0x38bdf8 : isErr ? 0xef4444 : 0xf59e0b,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isSel ? 0.95 : 0.78,
          }),
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(wx, wy + 0.002, wz);
        rootGroup.add(halo);
        if (isErr || isSel) {
          const spike = new THREE.Mesh(
            spikeGeo,
            new THREE.MeshStandardMaterial({
              color: isSel ? 0x0ea5e9 : 0xef4444,
              emissive: isSel ? 0x0284c7 : 0x7f1d1d,
              emissiveIntensity: 0.45,
              roughness: 0.35,
            }),
          );
          spike.position.set(wx, wy + 0.038, wz);
          rootGroup.add(spike);
        }
      }
    }

    // 6. Toolpath 3D trace buffers (rapid vs cut)
    const maxMoves = Math.max(1, moves.length);
    const rapidPosArr = new Float32Array(maxMoves * 6);
    const cutPosArr = new Float32Array(maxMoves * 6);
    const cutColArr = new Float32Array(maxMoves * 6);

    const rapidGeo = new THREE.BufferGeometry();
    rapidGeo.setAttribute("position", new THREE.BufferAttribute(rapidPosArr, 3));
    rapidGeo.setDrawRange(0, 0);
    const rapidMat = new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 });
    rootGroup.add(new THREE.LineSegments(rapidGeo, rapidMat));

    const cutGeo = new THREE.BufferGeometry();
    cutGeo.setAttribute("position", new THREE.BufferAttribute(cutPosArr, 3));
    cutGeo.setAttribute("color", new THREE.BufferAttribute(cutColArr, 3));
    cutGeo.setDrawRange(0, 0);
    const cutMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 });
    rootGroup.add(new THREE.LineSegments(cutGeo, cutMat));

    // 7. Dynamic Multi-Part CNC Spindle + Exact Cutter Profile (V90 cone, fluted endmill, drill, hinge boring)
    const spindleGroup = new THREE.Group();
    rootGroup.add(spindleGroup);
    const toolByNumber = new Map(tools.map((t) => [t.toolNumber, t]));
    let activeCutter: CutterAssembly = buildCutterAssembly({
      toolShape: activeToolShape ?? "end-mill",
      diameterMm: activeToolDiameter,
      includedAngleDeg: activeToolShape === "v-bit" ? 90 : undefined,
      cuttingLengthMm: Math.max(sheet.thickness + 4, 20),
      scale: MM,
      showContactRing: true,
      showSpindleNose: true,
    });
    spindleGroup.add(activeCutter.group);

    const ensureCutterForMove = (move: CncSimMove | null) => {
      const curTools = latestPropsRef.current.tools;
      const meta = move ? (toolByNumber.get(move.toolNumber) ?? curTools.find((t) => t.toolNumber === move.toolNumber)) : undefined;
      const desiredShape = move?.toolShape ?? meta?.toolShape ?? latestPropsRef.current.activeToolShape ?? "end-mill";
      const desiredDia = move?.toolDiameter ?? meta?.diameter ?? latestPropsRef.current.activeToolDiameter ?? 6;
      const desiredAngle = move?.includedAngleDeg ?? meta?.includedAngleDeg ?? (desiredShape === "v-bit" ? 90 : undefined);
      const desiredLen = meta?.cuttingLength ?? (desiredShape === "v-bit" ? 20 : Math.max(sheet.thickness + 6, 24));
      const nextSpec = {
        toolShape: desiredShape,
        diameterMm: desiredDia,
        includedAngleDeg: desiredAngle,
        cuttingLengthMm: desiredLen,
        scale: MM,
        showContactRing: true,
        showSpindleNose: true,
      };
      const nextKey = cutterSpecKey(nextSpec);
      if (nextKey !== activeCutter.key) {
        spindleGroup.remove(activeCutter.group);
        disposeObject3DResources(activeCutter.group);
        activeCutter = buildCutterAssembly(nextSpec);
        spindleGroup.add(activeCutter.group);
      }
    };

    const paintFreshStock = () => {
      albedoCtx.fillStyle = pal.base;
      albedoCtx.fillRect(0, 0, texW, texH);
      albedoCtx.strokeStyle = pal.grain;
      albedoCtx.lineWidth = 1.4;
      for (let i = 0; i < 90; i++) {
        const y = (i / 90) * texH;
        albedoCtx.beginPath();
        albedoCtx.moveTo(0, y);
        for (let x = 0; x <= texW; x += 64) {
          albedoCtx.lineTo(x, y + Math.sin(x * 0.012 + i * 0.7) * 2.5);
        }
        albedoCtx.stroke();
      }
      bumpCtx.fillStyle = "#ffffff";
      bumpCtx.fillRect(0, 0, texW, texH);
    };

    const drawMoveOnCanvas = (m: CncSimMove, frac = 1) => {
      if (m.kind === "rapid" || m.kind === "retract") return;
      const sxTex = texW / Math.max(1, bedLayout.sheetSpanLong);
      const syTex = texH / Math.max(1, bedLayout.sheetSpanShort);
      const [u1, v1] = bedLayout.sheetToBed(m.from[0], m.from[1]);
      const tx = m.from[0] + (m.to[0] - m.from[0]) * frac;
      const ty = m.from[1] + (m.to[1] - m.from[1]) * frac;
      const tz = m.from[2] + (m.to[2] - m.from[2]) * frac;
      const [u2, v2] = bedLayout.sheetToBed(tx, ty);

      const x1 = u1 * sxTex;
      const y1 = (bedLayout.sheetSpanShort - v1) * syTex;
      const x2 = u2 * sxTex;
      const y2 = (bedLayout.sheetSpanShort - v2) * syTex;

      const avgDepth = Math.max(0, -(m.from[2] + tz) / 2);
      if (avgDepth <= 0.01) return;
      const depthRatio = Math.min(1, avgDepth / Math.max(1, sheet.thickness));
      const toolMeta = toolByNumber.get(m.toolNumber);
      const shape = m.toolShape ?? toolMeta?.toolShape;
      const angleDeg = m.includedAngleDeg ?? toolMeta?.includedAngleDeg ?? 90;
      const effCutWidthMm = computeCutWidthAtDepthMm(m.toolDiameter, avgDepth, shape, angleDeg);
      const strokeW = Math.max(2, effCutWidthMm * Math.min(sxTex, syTex));

      albedoCtx.lineCap = "round";
      albedoCtx.lineJoin = "round";

      if (shape === "v-bit") {
        // Stepped sloped V-groove shading: outer wide lip (shallow) → inner deep tip (dark)
        const steps = 4;
        for (let s = 0; s < steps; s++) {
          const fracW = 1 - s / steps;
          const localDepthRatio = depthRatio * (0.35 + (s / (steps - 1)) * 0.65);
          albedoCtx.lineWidth = Math.max(1.5, strokeW * fracW);
          albedoCtx.strokeStyle = s === steps - 1 ? "#7f1d1d" : s >= 2 ? pal.deep : pal.shallow;
          albedoCtx.beginPath();
          albedoCtx.moveTo(x1, y1);
          albedoCtx.lineTo(x2, y2);
          albedoCtx.stroke();

          const g = Math.max(0, Math.min(255, Math.round(255 * (1 - localDepthRatio))));
          bumpCtx.lineCap = "round";
          bumpCtx.lineJoin = "round";
          bumpCtx.lineWidth = Math.max(1.5, strokeW * fracW);
          bumpCtx.strokeStyle = `rgb(${g},${g},${g})`;
          bumpCtx.beginPath();
          bumpCtx.moveTo(x1, y1);
          bumpCtx.lineTo(x2, y2);
          bumpCtx.stroke();
        }
        return;
      }

      albedoCtx.lineWidth = strokeW;
      albedoCtx.strokeStyle = depthRatio >= 0.97 ? spoilColor : depthRatio >= 0.55 ? pal.deep : pal.shallow;
      albedoCtx.beginPath();
      albedoCtx.moveTo(x1, y1);
      albedoCtx.lineTo(x2, y2);
      albedoCtx.stroke();

      const gray = Math.max(0, Math.min(255, Math.round(255 * (1 - depthRatio))));
      bumpCtx.lineCap = "round";
      bumpCtx.lineJoin = "round";
      bumpCtx.lineWidth = strokeW;
      bumpCtx.strokeStyle = `rgb(${gray},${gray},${gray})`;
      bumpCtx.beginPath();
      bumpCtx.moveTo(x1, y1);
      bumpCtx.lineTo(x2, y2);
      bumpCtx.stroke();
    };

    paintFreshStock();
    albedoTex.needsUpdate = true;
    bumpTex.needsUpdate = true;

    let drawnFullIndex = -1;
    let lastProgress = -1;

    const syncSimulationVisuals = () => {
      const { moves: curMoves, progress: curProg, activeToolDiameter: curToolDia, bedLayout: curBed } = latestPropsRef.current;
      const state = moveStateAtProgress(curMoves, curProg);

      if (state.moveIndex < drawnFullIndex || Math.abs(curProg - lastProgress) > 4 || curProg === 0) {
        paintFreshStock();
        for (let i = 0; i < state.moveIndex; i++) drawMoveOnCanvas(curMoves[i], 1);
        if (state.moveIndex >= 0 && curMoves[state.moveIndex]) drawMoveOnCanvas(curMoves[state.moveIndex], state.frac);
        drawnFullIndex = state.moveIndex - 1;
        albedoTex.needsUpdate = true;
        bumpTex.needsUpdate = true;
      } else if (state.moveIndex >= 0) {
        for (let i = Math.max(0, drawnFullIndex + 1); i < state.moveIndex; i++) drawMoveOnCanvas(curMoves[i], 1);
        if (curMoves[state.moveIndex]) drawMoveOnCanvas(curMoves[state.moveIndex], state.frac);
        drawnFullIndex = state.moveIndex - 1;
        albedoTex.needsUpdate = true;
        bumpTex.needsUpdate = true;
      }
      lastProgress = curProg;

      let rCount = 0;
      let cCount = 0;
      const limit = state.moveIndex;
      for (let i = 0; i <= limit && i < curMoves.length; i++) {
        const m = curMoves[i];
        const f = i === limit ? state.frac : 1;
        const prevOp = i > 0 ? curMoves[i - 1].operationId : "";
        const fromIsHome = m.operationId === "program-start" ? false : prevOp === "program-start";
        const toIsHome = m.operationId === "program-start" || m.operationId === "program-end-home";

        const [fu, fv] = curBed.simPointToBed([m.from[0], m.from[1]], fromIsHome);
        const [tu, tv] = curBed.simPointToBed([m.to[0], m.to[1]], toIsHome);
        const mu = fu + (tu - fu) * f;
        const mv = fv + (tv - fv) * f;
        const mz = m.from[2] + (m.to[2] - m.from[2]) * f;

        const p1 = bedToWorld(fu, fv, m.from[2]);
        const p2 = bedToWorld(mu, mv, mz);
        if (m.kind === "rapid" || m.kind === "retract") {
          const base = rCount * 3;
          rapidPosArr[base] = p1[0];
          rapidPosArr[base + 1] = p1[1];
          rapidPosArr[base + 2] = p1[2];
          rapidPosArr[base + 3] = p2[0];
          rapidPosArr[base + 4] = p2[1];
          rapidPosArr[base + 5] = p2[2];
          rCount += 2;
        } else {
          const base = cCount * 3;
          cutPosArr[base] = p1[0];
          cutPosArr[base + 1] = p1[1];
          cutPosArr[base + 2] = p1[2];
          cutPosArr[base + 3] = p2[0];
          cutPosArr[base + 4] = p2[1];
          cutPosArr[base + 5] = p2[2];

          const hex =
            m.kind === "ramp"
              ? 0x38bdf8
              : m.operationKind === "profile"
                ? 0xfb923c
                : m.operationKind === "cutout"
                  ? 0xc084fc
                  : 0xef4444;
          const col = new THREE.Color(hex);
          cutColArr[base] = col.r;
          cutColArr[base + 1] = col.g;
          cutColArr[base + 2] = col.b;
          cutColArr[base + 3] = col.r;
          cutColArr[base + 4] = col.g;
          cutColArr[base + 5] = col.b;
          cCount += 2;
        }
      }
      (rapidGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      rapidGeo.setDrawRange(0, rCount);
      (cutGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (cutGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      cutGeo.setDrawRange(0, cCount);

      const isHomeMove =
        state.activeMove?.operationId === "program-start" ||
        state.activeMove?.operationId === "program-end-home";
      const [tu, tv] = curBed.simPointToBed([state.toolPos[0], state.toolPos[1]], isHomeMove);
      const [tx, ty, tz] = bedToWorld(tu, tv, state.toolPos[2]);
      ensureCutterForMove(state.activeMove);
      spindleGroup.position.set(tx, ty, tz);
      activeCutter.contactRing.visible = state.toolPos[2] <= 0.5;
      void curToolDia;
    };

    const maxBedSpan = Math.max(totalLongM, totalShortM, 1.2);
    const maxSheetSpan = Math.max(sheetLongM, sheetShortM, 0.8);
    keyLight.position.set(maxBedSpan * 0.72, maxBedSpan * 1.1, maxBedSpan * 0.78);
    keyLight.target.position.set(0, 0, 0);
    keyLight.shadow.camera.left = -maxBedSpan * 0.75;
    keyLight.shadow.camera.right = maxBedSpan * 0.75;
    keyLight.shadow.camera.top = maxBedSpan * 0.75;
    keyLight.shadow.camera.bottom = -maxBedSpan * 0.75;
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = maxBedSpan * 4;
    keyLight.shadow.camera.updateProjectionMatrix();
    fillLight.position.set(-maxBedSpan * 0.78, maxBedSpan * 0.65, -maxBedSpan * 0.55);
    rimLight.position.set(0, maxBedSpan * 0.5, -maxBedSpan * 0.9);

    const setCameraPreset = (preset: CamPreset) => {
      if (preset === "fit-bed") {
        camera.position.set(maxBedSpan * 0.42, maxBedSpan * 0.85, maxBedSpan * 0.78);
        controls.target.set(0, 0, 0);
      } else if (preset === "fit-sheet") {
        camera.position.set(sheetCenterX + maxSheetSpan * 0.45, maxSheetSpan * 0.86, sheetCenterZ + maxSheetSpan * 0.82);
        controls.target.set(sheetCenterX, 0, sheetCenterZ);
      } else if (preset === "top") {
        const upOrient = latestPropsRef.current.bedOrientation;
        if (upOrient === "vertical") {
          camera.position.set(0.001, maxBedSpan * 1.25, 0);
        } else {
          camera.position.set(0, maxBedSpan * 1.25, 0.001);
        }
        controls.target.set(0, 0, 0);
      } else if (preset === "front") {
        camera.position.set(0, maxBedSpan * 0.42, maxBedSpan * 1.12);
        controls.target.set(0, 0, 0);
      } else if (preset === "side") {
        camera.position.set(maxBedSpan * 1.12, maxBedSpan * 0.42, 0);
        controls.target.set(0, 0, 0);
      } else {
        camera.position.set(sheetCenterX + maxSheetSpan * 0.75, maxSheetSpan * 0.86, sheetCenterZ + maxSheetSpan * 0.92);
        controls.target.set(sheetCenterX, 0, sheetCenterZ);
      }
      controls.update();
      renderDirty = true;
      requestRender();
    };
    applyPresetRef.current = setCameraPreset;

    const doResize = () => {
      if (disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 1 || h < 1 || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderDirty = true;
      requestRender();
    };

    const requestRender = () => {
      if (disposed || renderBusy || raf) return;
      renderDirty = true;
      raf = requestAnimationFrame(tick);
    };
    requestSceneRedrawRef.current = () => {
      renderDirty = true;
      requestRender();
    };

    const tick = () => {
      raf = 0;
      if (disposed) return;
      renderBusy = true;
      const ctrlMoved = controls.update();
      syncSimulationVisuals();
      if (latestPropsRef.current.playing) {
        activeCutter.rotor.rotation.y += 0.35;
      }
      scene.background = new THREE.Color(latestPropsRef.current.theme === "light" ? "#eef2f6" : "#060a10");
      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (!disposed && (ctrlMoved || renderDirty || latestPropsRef.current.playing)) {
          renderDirty = false;
          requestRender();
        }
      };
      renderDirty = false;
      if (isSoftwareGl) {
        afterDrawTimer = window.setTimeout(finish, 48);
      } else {
        finish();
      }
    };

    controls.addEventListener("change", () => requestRender());
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(doResize, 30);
    });
    ro.observe(container);
    doResize();
    setCameraPreset("fit-bed");

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      clearTimeout(afterDrawTimer);
      ro.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      controls.dispose();
      envTex.dispose();
      albedoTex.dispose();
      bumpTex.dispose();
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      requestSceneRedrawRef.current = null;
      applyPresetRef.current = null;
    };
  }, [
    sheet.index,
    sheet.sheetW,
    sheet.sheetH,
    sheet.thickness,
    sheet.material,
    sheet.placed,
    margin,
    moves.length,
    originCorner,
    activeToolDiameter,
    activeToolShape,
    partsViewMode,
    theme,
    bedLayout,
    safety,
    selectedWarningId,
  ]);

  useEffect(() => {
    requestSceneRedrawRef.current?.();
  }, [progress, playing, moves, theme, partsViewMode]);

  useEffect(() => {
    if (presetTick.tick > 0) applyPresetRef.current?.(presetTick.preset);
  }, [presetTick]);

  return (
    <div className="relative h-full w-full min-h-0 overflow-hidden bg-slate-100 dark:bg-[#060a10]">
      <div ref={hostRef} className="h-full w-full" aria-label={`3D CNC cut preview for sheet ${sheet.index + 1}`} />

      {(contextError || contextLost) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-100/95 dark:bg-[#060a10]/95 p-4 text-center" role="alert">
          <p className="text-xs font-semibold text-ink-100">
            {contextLost ? "3D WebGL context interrupted — awaiting GPU recovery." : contextError}
          </p>
          <p className="text-[11px] text-ink-400">
            Switch to 2D Bed for 1:1 toolpath inspection anytime.
          </p>
        </div>
      )}

      {!moves.length && !contextError && !contextLost && (
        <div className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 text-center text-xs text-ink-500" role="status">
          No visible toolpath moves. Check the operation and tool filters.
        </div>
      )}

      {/* Toolpath Safety & Depth Readout */}
      <div className="absolute left-2.5 top-2.5 z-10 flex max-w-[320px] flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white/95 dark:bg-[#09101a]/95 px-2 py-1 text-[10px] shadow-sm">
          <button
            type="button"
            onClick={() => setWarningsOpen((v) => !v)}
            className={`font-semibold whitespace-nowrap ${
              safety.errorCount > 0
                ? "text-red-600 dark:text-red-300"
                : safety.warningCount > 0
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {safety.errorCount > 0
              ? `${safety.errorCount} Collision${safety.errorCount === 1 ? "" : "s"}`
              : safety.warningCount > 0
                ? `${safety.warningCount} Warning${safety.warningCount === 1 ? "" : "s"}`
                : "Path Clear"}
            {safety.errorCount > 0 && safety.warningCount > 0 ? ` · ${safety.warningCount} Warn` : ""}
          </button>
          <span className="text-ink-500">·</span>
          <span className="font-mono tabular-nums text-ink-300">
            Cut {safety.maxCutDepthMm.toFixed(1)}/{sheet.thickness}mm
            {safety.throughCut ? " (through)" : ` (${safety.remainingStockMm.toFixed(1)}mm left)`}
          </span>
          {exactStopG61 && (
            <>
              <span className="text-ink-500">·</span>
              <span className="font-mono text-sky-700 dark:text-sky-300">G61</span>
            </>
          )}
        </div>

        {warningsOpen && (
          <div className="max-h-48 overflow-y-auto rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white/95 dark:bg-[#09101a]/95 p-2 shadow-sm text-[10.5px]">
            {safety.findings.length === 0 ? (
              <p className="text-emerald-700 dark:text-emerald-300">
                All toolpath moves clear clamps, sheet margins, and safe Z ({safeZ}mm).
              </p>
            ) : (
              <ul className="space-y-1">
                {safety.findings.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => jumpToFinding(f)}
                      className={`w-full rounded-[3px] px-1.5 py-1 text-left transition-colors hover:bg-slate-100 dark:hover:bg-white/[0.06] ${
                        selectedWarningId === f.id ? "bg-sky-50 dark:bg-sky-400/10 ring-1 ring-sky-500/40" : ""
                      }`}
                    >
                      <span className={`font-semibold uppercase text-[9.5px] ${f.severity === "error" ? "text-red-600 dark:text-red-300" : "text-amber-700 dark:text-amber-300"}`}>
                        {f.kind}
                      </span>
                      <span className="ml-1.5 font-mono text-[9.5px] text-ink-400">
                        X{f.x.toFixed(0)} Y{f.y.toFixed(0)} Z{f.z.toFixed(1)}
                      </span>
                      <div className="text-ink-200 leading-snug">{f.message}</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Camera Framing & 3D Part Shape Mode */}
      <div className="absolute right-2.5 top-2.5 z-10 flex flex-wrap items-center gap-1 rounded-[4px] border border-slate-300 dark:border-white/[0.12] bg-white/95 dark:bg-[#09101a]/95 p-1 shadow-sm">
        {(
          [
            { id: "stock", label: "Stock" },
            { id: "both", label: "Both" },
            { id: "parts", label: "Parts" },
          ] as const
        ).map((m) => (
          <Btn
            key={m.id}
            size="sm"
            variant={partsViewMode === m.id ? "primary" : "ghost"}
            className="!px-2 !py-0.5 text-[10px] whitespace-nowrap shrink-0"
            onClick={() => setPartsViewMode(m.id)}
          >
            {m.label}
          </Btn>
        ))}
        <span className="mx-0.5 h-3.5 w-px bg-slate-300 dark:bg-white/15" />
        {(
          [
            { id: "fit-bed", label: "Fit Bed" },
            { id: "fit-sheet", label: "Fit Sheet" },
            { id: "iso", label: "Iso" },
            { id: "top", label: "Top" },
            { id: "front", label: "Front" },
            { id: "side", label: "Side" },
          ] as const
        ).map((preset) => (
          <Btn
            key={preset.id}
            size="sm"
            variant="ghost"
            className="!px-2 !py-0.5 text-[10px] whitespace-nowrap shrink-0"
            onClick={() => setPresetTick((cur) => ({ preset: preset.id, tick: cur.tick + 1 }))}
          >
            {preset.label}
          </Btn>
        ))}
      </div>

      {/* Machine Bed & Path Telemetry Overlay */}
      <div className="pointer-events-none absolute left-2.5 bottom-2.5 z-10 flex flex-wrap items-center gap-2 rounded-[4px] border border-slate-300/80 dark:border-white/[0.1] bg-white/90 dark:bg-[#09101a]/90 px-2 py-1 font-mono text-[9.5px] text-ink-300">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-[1px] bg-[#fb923c]" />Profile</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-[1px] bg-[#38bdf8]" />Ramp</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-[1px] bg-[#ef4444]" />Drill/Miter</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-[1px] bg-[#22c55e]" />Rapid</span>
        <span className="text-ink-400">· Bed {bedLayout.bedShort}×{bedLayout.bedLong}mm · Drag orbit · Scroll zoom</span>
      </div>
    </div>
  );
}
