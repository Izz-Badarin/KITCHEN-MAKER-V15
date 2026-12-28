import type {
  MachineToolProfile,
  MachineToolSlot,
  MiterAssembly,
  MiterCalibrationRecord,
  MiterEdge,
  MiterEdgeMode,
  MiterEdgeSide,
  MiterJoint,
  MiterPanel,
  MiterPanelRole,
  MiterPartEdgeMeta,
  MiterPresetKind,
  Part,
  Settings,
} from "../types";
import type { RotDeg } from "./nesting";
import type { Toolpath } from "./toolpath";

export const MITER_EDGE_SIDES: MiterEdgeSide[] = ["top", "right", "bottom", "left"];

export const MITER_EDGE_COLORS: Record<MiterEdgeMode, string> = {
  "miter-45": "#DC2626", // Red = 45° Miter
  straight: "#2563EB", // Blue = Straight
  none: "#64748B", // Grey = No Cut
};

export interface MiterCrossSectionGeometry {
  thicknessMm: number;
  skinThicknessMm: number;
  cutDepthMm: number;
  includedAngleDeg: number;
  halfAngleDeg: number;
  tipFlatWidthMm: number;
  tipRadiusMm: number;
  calibratedOffsetMm: number;
  /** Half-width of the V-groove opening at the top surface of the board */
  topHalfWidthMm: number;
  /** Total width of the V-groove opening at the top surface of the board */
  topFullWidthMm: number;
  /** Recommended centerline offset inward/outward from the finished edge */
  centerlineOffsetMm: number;
  /** Tool cutting length available on the configured V-bit (mm) */
  toolCuttingLengthMm: number;
  /** True when cutDepthMm <= toolCuttingLengthMm */
  reachOk: boolean;
  /** Shortfall in mm when reachOk is false */
  reachShortfallMm: number;
}

export interface MiterValidationIssue {
  id: string;
  level: "error" | "warning";
  code: string;
  message: string;
  panelId?: string;
  edgeId?: string;
}

export interface MiterNestPreviewItem {
  panelId: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotDeg: RotDeg;
  miterSides: MiterEdgeSide[];
  /** Sheet-space sides (after rotDeg) carrying a 45° miter cut. */
  rotatedMiterSides?: MiterEdgeSide[];
  /** Sheet-space non-miter sides paired cleanly beside a neighbor's non-miter side. */
  pairedStraightSides?: MiterEdgeSide[];
  grainLock: boolean;
}

export interface MiterNestPreviewResult {
  sheetW: number;
  sheetH: number;
  marginMm: number;
  gapMm: number;
  /** Active V90 cutter diameter used for sweep clearance (default 40mm). */
  vbitDiameterMm: number;
  /** Half of vbitDiameterMm (default 20mm). */
  vbitRadiusMm: number;
  /** Required edge-to-edge gap when a 45° miter edge faces another part (default 22mm). */
  miterClearanceMm: number;
  /** Number of adjacent non-miter straight-to-straight edge pairs achieved. */
  pairedStraightCount: number;
  items: MiterNestPreviewItem[];
  unplacedCount: number;
  utilizationPct: number;
}

export interface MiterEdgeSuggestion {
  key: string;
  edgeAId: string;
  edgeBId: string;
  panelALabel: string;
  panelASide: MiterEdgeSide;
  panelBLabel: string;
  panelBSide: MiterEdgeSide;
  lengthMm: number;
}

const uidLocal = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;

export function defaultCalibration(): MiterCalibrationRecord {
  return {
    verified: false,
    bevelAngleOk: false,
    jointFitOk: false,
    remainingSkinOk: false,
    surfaceQualityOk: false,
    measuredOffsetMm: 0,
    operatorName: "",
  };
}

/** Default ATC slot for the 90° Ø40mm miter V-bit (T13 V90 40mm). */
export const DEFAULT_MITER_VBIT_TOOL_NUMBER = 13;

/** Default maximum step-down per pass for the T13 V90 40mm cutter (mm). */
export const DEFAULT_MITER_VBIT_STEP_DOWN_MM = 7.5;

/** Default cutting diameter for the T13 V90 40mm cutter (mm). */
export const DEFAULT_MITER_VBIT_DIAMETER_MM = 40;

/** Extra safety margin beyond the V-bit radius when clearing a neighbor part (mm). */
export const DEFAULT_MITER_EDGE_SAFETY_MM = 2;

/** Find the active V-bit tool slot (prefers T13 V90 40mm if present, then any enabled/disabled V-bit slot). */
export function resolveMiterVBitTool(
  profile?: MachineToolProfile | null,
  preferredToolNumber?: number,
): MachineToolSlot | undefined {
  if (!profile?.tools?.length) return undefined;
  if (Number.isInteger(preferredToolNumber)) {
    const exact = profile.tools.find(
      (t) => t.toolNumber === preferredToolNumber && t.toolShape === "v-bit",
    );
    if (exact) return exact;
  }
  const t13Enabled = profile.tools.find(
    (t) => t.toolNumber === DEFAULT_MITER_VBIT_TOOL_NUMBER && t.enabled && t.toolShape === "v-bit",
  );
  if (t13Enabled) return t13Enabled;
  const enabledV = profile.tools.find((t) => t.enabled && t.toolShape === "v-bit");
  if (enabledV) return enabledV;
  const t13V = profile.tools.find(
    (t) => t.toolNumber === DEFAULT_MITER_VBIT_TOOL_NUMBER && t.toolShape === "v-bit",
  );
  if (t13V) return t13V;
  return profile.tools.find((t) => t.toolShape === "v-bit");
}

/**
 * Compute real physical V-bit miter cross-section geometry from board thickness,
 * optional bottom skin, and the configured V-bit's angle / tip flat / radius / offset.
 */
export function computeMiterCrossSection(
  thicknessMm: number,
  skinThicknessMm: number,
  vbit?: MachineToolSlot | null,
  calibrationOffsetOverride?: number,
): MiterCrossSectionGeometry {
  const thickness = Math.max(1, Number.isFinite(thicknessMm) ? thicknessMm : 18);
  const skin = Math.max(0, Math.min(thickness - 0.5, Number.isFinite(skinThicknessMm) ? skinThicknessMm : 0));
  const cutDepth = Math.max(0.5, thickness - skin);
  const includedAngleDeg =
    vbit && Number.isFinite(vbit.includedAngleDeg) && vbit.includedAngleDeg! > 0
      ? vbit.includedAngleDeg!
      : 90;
  const halfAngleDeg = includedAngleDeg / 2;
  const halfAngleRad = (halfAngleDeg * Math.PI) / 180;
  const tipFlatWidthMm =
    vbit && Number.isFinite(vbit.tipFlatWidthMm) && vbit.tipFlatWidthMm! >= 0
      ? vbit.tipFlatWidthMm!
      : 0;
  const tipRadiusMm =
    vbit && Number.isFinite(vbit.tipRadiusMm) && vbit.tipRadiusMm! >= 0
      ? vbit.tipRadiusMm!
      : 0;
  const calibratedOffsetMm =
    calibrationOffsetOverride != null && Number.isFinite(calibrationOffsetOverride)
      ? calibrationOffsetOverride
      : vbit && Number.isFinite(vbit.calibratedOffsetMm)
        ? vbit.calibratedOffsetMm!
        : 0;

  // Accounting for tip flat and tip radius on the bevel geometry:
  const effectiveTipHalf = tipFlatWidthMm / 2 + tipRadiusMm * (1 - Math.sin(halfAngleRad));
  const topHalfWidthMm = cutDepth * Math.tan(halfAngleRad) + effectiveTipHalf;
  const topFullWidthMm = topHalfWidthMm * 2;
  // Centerline of a 45° edge bevel sits at the board edge adjusted by tip flat/radius and calibration
  const centerlineOffsetMm = calibratedOffsetMm + tipFlatWidthMm / 2;
  const rawCuttingLen = vbit?.cuttingLength ?? 0;
  const toolCuttingLengthMm = Number.isFinite(rawCuttingLen) && rawCuttingLen > 0 ? rawCuttingLen : 0;
  const reachOk = toolCuttingLengthMm > 0 && cutDepth <= toolCuttingLengthMm + 1e-4;
  const reachShortfallMm = reachOk ? 0 : Math.max(0, cutDepth - toolCuttingLengthMm);

  return {
    thicknessMm: Number(thickness.toFixed(3)),
    skinThicknessMm: Number(skin.toFixed(3)),
    cutDepthMm: Number(cutDepth.toFixed(3)),
    includedAngleDeg,
    halfAngleDeg,
    tipFlatWidthMm,
    tipRadiusMm,
    calibratedOffsetMm,
    topHalfWidthMm: Number(topHalfWidthMm.toFixed(3)),
    topFullWidthMm: Number(topFullWidthMm.toFixed(3)),
    centerlineOffsetMm: Number(centerlineOffsetMm.toFixed(3)),
    toolCuttingLengthMm,
    reachOk,
    reachShortfallMm: Number(reachShortfallMm.toFixed(3)),
  };
}

function makeEdge(
  panelId: string,
  side: MiterEdgeSide,
  mode: MiterEdgeMode,
  toolNumber: number,
  bevelFace: "back" | "front" = "back",
): MiterEdge {
  return {
    id: `${panelId}__${side}`,
    side,
    mode,
    miterAngleDeg: 45,
    bevelFace,
    toolNumber,
  };
}

function makePanel(
  id: string,
  label: string,
  role: MiterPanelRole,
  finishedW: number,
  finishedH: number,
  thickness: number,
  edgeModes: Partial<Record<MiterEdgeSide, MiterEdgeMode>>,
  toolNumber: number,
  grainLock = false,
  pos3d?: MiterPanel["pos3d"],
): MiterPanel {
  const edges: Record<MiterEdgeSide, MiterEdge> = {
    top: makeEdge(id, "top", edgeModes.top ?? "straight", toolNumber),
    right: makeEdge(id, "right", edgeModes.right ?? "straight", toolNumber),
    bottom: makeEdge(id, "bottom", edgeModes.bottom ?? "straight", toolNumber),
    left: makeEdge(id, "left", edgeModes.left ?? "straight", toolNumber),
  };
  return {
    id,
    label,
    role,
    finishedW: Math.max(10, Number(finishedW.toFixed(2))),
    finishedH: Math.max(10, Number(finishedH.toFixed(2))),
    blankW: Math.max(10, Number(finishedW.toFixed(2))),
    blankH: Math.max(10, Number(finishedH.toFixed(2))),
    thickness: Math.max(3, Number(thickness.toFixed(2))),
    grainLock,
    edges,
    pos3d,
  };
}

/** Recalculate each panel's blank dimensions & 3D assembly coordinates based on finished dimensions. */
export function recalculateMiterAssembly(assembly: MiterAssembly): MiterAssembly {
  const t = Math.max(3, assembly.thickness);
  const w = Math.max(50, assembly.finishedWidth);
  const d = Math.max(50, assembly.finishedDepth);
  const eh = Math.max(t, assembly.edgeHeight);

  const panels = assembly.panels.map((p) => {
    let fw = p.finishedW;
    let fh = p.finishedH;
    let pos3d = p.pos3d;

    if (assembly.preset.startsWith("tabletop-")) {
      if (p.role === "main-face") {
        fw = w;
        fh = d;
        pos3d = { x: 0, y: eh / 2 - t / 2, z: 0, rxDeg: -90, ryDeg: 0, rzDeg: 0 };
      } else if (p.role === "edge-front") {
        fw = w;
        fh = eh;
        pos3d = { x: 0, y: 0, z: d / 2 - t / 2, rxDeg: 0, ryDeg: 0, rzDeg: 0 };
      } else if (p.role === "edge-back") {
        fw = w;
        fh = eh;
        pos3d = { x: 0, y: 0, z: -d / 2 + t / 2, rxDeg: 0, ryDeg: 180, rzDeg: 0 };
      } else if (p.role === "edge-left") {
        fw = d;
        fh = eh;
        pos3d = { x: -w / 2 + t / 2, y: 0, z: 0, rxDeg: 0, ryDeg: -90, rzDeg: 0 };
      } else if (p.role === "edge-right") {
        fw = d;
        fh = eh;
        pos3d = { x: w / 2 - t / 2, y: 0, z: 0, rxDeg: 0, ryDeg: 90, rzDeg: 0 };
      }
    } else if (assembly.preset === "box") {
      if (p.role === "top") {
        fw = w;
        fh = d;
        pos3d = { x: 0, y: eh / 2 - t / 2, z: 0, rxDeg: -90, ryDeg: 0, rzDeg: 0 };
      } else if (p.role === "bottom") {
        fw = w;
        fh = d;
        pos3d = { x: 0, y: -eh / 2 + t / 2, z: 0, rxDeg: 90, ryDeg: 0, rzDeg: 0 };
      } else if (p.role === "side-left") {
        fw = eh;
        fh = d;
        pos3d = { x: -w / 2 + t / 2, y: 0, z: 0, rxDeg: 0, ryDeg: -90, rzDeg: 0 };
      } else if (p.role === "side-right") {
        fw = eh;
        fh = d;
        pos3d = { x: w / 2 - t / 2, y: 0, z: 0, rxDeg: 0, ryDeg: 90, rzDeg: 0 };
      } else if (p.role === "front") {
        fw = w;
        fh = eh;
        pos3d = { x: 0, y: 0, z: d / 2 - t / 2, rxDeg: 0, ryDeg: 0, rzDeg: 0 };
      } else if (p.role === "back") {
        fw = w;
        fh = eh;
        pos3d = { x: 0, y: 0, z: -d / 2 + t / 2, rxDeg: 0, ryDeg: 180, rzDeg: 0 };
      }
    }

    // Separate mitered panels with 45° outer bevels match outer finished dimensions.
    return {
      ...p,
      finishedW: Number(fw.toFixed(2)),
      finishedH: Number(fh.toFixed(2)),
      blankW: Number(fw.toFixed(2)),
      blankH: Number(fh.toFixed(2)),
      thickness: t,
      pos3d,
    };
  });

  // Re-evaluate joint compatibility after recalculating dimensions / thickness
  const edgeIndex = new Map<string, { panel: MiterPanel; edge: MiterEdge; len: number }>();
  for (const p of panels) {
    for (const side of MITER_EDGE_SIDES) {
      const len = side === "top" || side === "bottom" ? p.finishedW : p.finishedH;
      edgeIndex.set(p.edges[side].id, { panel: p, edge: p.edges[side], len });
    }
  }
  const joints: MiterJoint[] = assembly.joints
    .filter((j) => edgeIndex.has(j.edgeAId) && edgeIndex.has(j.edgeBId))
    .map((j) => {
      const a = edgeIndex.get(j.edgeAId)!;
      const b = edgeIndex.get(j.edgeBId)!;
      return {
        ...j,
        lengthMatchOk: Math.abs(a.len - b.len) <= 0.5,
        thicknessMatchOk: Math.abs(a.panel.thickness - b.panel.thickness) <= 0.25,
      };
    });

  return {
    ...assembly,
    thickness: t,
    finishedWidth: w,
    finishedDepth: d,
    edgeHeight: eh,
    panels,
    joints,
  };
}

/** Create a fresh MDF Miter Assembly from a preset. */
export function createMiterAssembly(
  preset: MiterPresetKind,
  opts?: {
    id?: string;
    name?: string;
    finishedWidth?: number;
    finishedDepth?: number;
    edgeHeight?: number;
    thickness?: number;
    skinThicknessMm?: number;
    toolNumber?: number;
    materialId?: string;
  },
): MiterAssembly {
  const id = opts?.id ?? uidLocal("miter");
  const w = opts?.finishedWidth ?? (preset === "box" ? 600 : 1200);
  const d = opts?.finishedDepth ?? (preset === "box" ? 400 : 600);
  const eh = opts?.edgeHeight ?? (preset === "box" ? 400 : 50);
  const thickness = opts?.thickness ?? 18;
  const skinThicknessMm = opts?.skinThicknessMm ?? 0;
  const toolNumber = opts?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER;

  const panels: MiterPanel[] = [];
  const labelMap: Record<MiterPresetKind, string> = {
    "tabletop-4": "4-Edge Mitered Tabletop (5 panels)",
    "tabletop-3": "3-Edge Mitered Tabletop (4 panels)",
    "tabletop-2": "2-Edge Mitered Tabletop (3 panels)",
    "tabletop-1": "1-Edge Mitered Tabletop (2 panels)",
    box: "Mitered Closed Box (6 panels)",
    custom: "Custom Miter Assembly",
  };

  if (preset.startsWith("tabletop-")) {
    const count = preset === "tabletop-4" ? 4 : preset === "tabletop-3" ? 3 : preset === "tabletop-2" ? 2 : 1;
    const includeFront = true;
    const includeRight = count >= 2;
    const includeBack = count >= 3;
    const includeLeft = count >= 4;

    panels.push(
      makePanel(
        `${id}_main`,
        "Main Face",
        "main-face",
        w,
        d,
        thickness,
        {
          bottom: includeFront ? "miter-45" : "straight",
          right: includeRight ? "miter-45" : "straight",
          top: includeBack ? "miter-45" : "straight",
          left: includeLeft ? "miter-45" : "straight",
        },
        toolNumber,
      ),
    );
    if (includeFront) {
      panels.push(
        makePanel(
          `${id}_front`,
          "Front Return",
          "edge-front",
          w,
          eh,
          thickness,
          {
            top: "miter-45",
            left: includeLeft ? "miter-45" : "straight",
            right: includeRight ? "miter-45" : "straight",
            bottom: "straight",
          },
          toolNumber,
        ),
      );
    }
    if (includeRight) {
      panels.push(
        makePanel(
          `${id}_right`,
          "Right Return",
          "edge-right",
          d,
          eh,
          thickness,
          {
            top: "miter-45",
            left: includeFront ? "miter-45" : "straight",
            right: includeBack ? "miter-45" : "straight",
            bottom: "straight",
          },
          toolNumber,
        ),
      );
    }
    if (includeBack) {
      panels.push(
        makePanel(
          `${id}_back`,
          "Back Return",
          "edge-back",
          w,
          eh,
          thickness,
          {
            top: "miter-45",
            left: includeRight ? "miter-45" : "straight",
            right: includeLeft ? "miter-45" : "straight",
            bottom: "straight",
          },
          toolNumber,
        ),
      );
    }
    if (includeLeft) {
      panels.push(
        makePanel(
          `${id}_left`,
          "Left Return",
          "edge-left",
          d,
          eh,
          thickness,
          {
            top: "miter-45",
            left: includeBack ? "miter-45" : "straight",
            right: includeFront ? "miter-45" : "straight",
            bottom: "straight",
          },
          toolNumber,
        ),
      );
    }
  } else if (preset === "box") {
    const allMiter = { top: "miter-45", right: "miter-45", bottom: "miter-45", left: "miter-45" } as const;
    panels.push(makePanel(`${id}_top`, "Top Panel", "top", w, d, thickness, allMiter, toolNumber));
    panels.push(makePanel(`${id}_bottom`, "Bottom Panel", "bottom", w, d, thickness, allMiter, toolNumber));
    panels.push(makePanel(`${id}_left`, "Left Side", "side-left", eh, d, thickness, allMiter, toolNumber));
    panels.push(makePanel(`${id}_right`, "Right Side", "side-right", eh, d, thickness, allMiter, toolNumber));
    panels.push(makePanel(`${id}_front`, "Front Panel", "front", w, eh, thickness, allMiter, toolNumber));
    panels.push(makePanel(`${id}_back`, "Back Panel", "back", w, eh, thickness, allMiter, toolNumber));
  } else {
    panels.push(
      makePanel(
        `${id}_p1`,
        "Panel 1",
        "custom",
        w,
        d,
        thickness,
        { top: "straight", right: "straight", bottom: "straight", left: "straight" },
        toolNumber,
      ),
    );
  }

  return recalculateMiterAssembly({
    id,
    name: opts?.name ?? labelMap[preset],
    preset,
    finishedWidth: w,
    finishedDepth: d,
    edgeHeight: eh,
    thickness,
    materialId: opts?.materialId,
    skinThicknessMm,
    includeInProject: true,
    panels,
    joints: [],
    dismissedSuggestionKeys: [],
    calibration: defaultCalibration(),
  });
}

/** Add a custom panel (never auto-assigns T13 miter). */
export function addCustomMiterPanel(
  assembly: MiterAssembly,
  opts?: { label?: string; finishedW?: number; finishedH?: number; toolNumber?: number },
): MiterAssembly {
  const idx = assembly.panels.length + 1;
  const pid = uidLocal(`${assembly.id}_p${idx}`);
  const panel = makePanel(
    pid,
    opts?.label ?? `Panel ${idx}`,
    "custom",
    opts?.finishedW ?? Math.min(600, assembly.finishedWidth),
    opts?.finishedH ?? Math.max(80, assembly.edgeHeight),
    assembly.thickness,
    { top: "straight", right: "straight", bottom: "straight", left: "straight" },
    opts?.toolNumber ?? DEFAULT_MITER_VBIT_TOOL_NUMBER,
  );
  return {
    ...assembly,
    panels: [...assembly.panels, panel],
  };
}

/** Duplicate an existing panel cleanly with fresh unique IDs and no stale mating links. */
export function duplicateMiterPanel(assembly: MiterAssembly, panelId: string): MiterAssembly {
  const src = assembly.panels.find((p) => p.id === panelId);
  if (!src) return assembly;
  const newId = uidLocal(`${assembly.id}_dup`);
  const copy: MiterPanel = {
    ...src,
    id: newId,
    label: `${src.label} Copy`,
    edges: {
      top: { ...src.edges.top, id: `${newId}__top`, matingEdgeId: undefined },
      right: { ...src.edges.right, id: `${newId}__right`, matingEdgeId: undefined },
      bottom: { ...src.edges.bottom, id: `${newId}__bottom`, matingEdgeId: undefined },
      left: { ...src.edges.left, id: `${newId}__left`, matingEdgeId: undefined },
    },
  };
  return {
    ...assembly,
    panels: [...assembly.panels, copy],
  };
}

const TABLETOP_STRIP_TO_MAIN_SIDE: Partial<Record<MiterPanelRole, MiterEdgeSide>> = {
  "edge-front": "bottom",
  "edge-right": "right",
  "edge-back": "top",
  "edge-left": "left",
};

/** Delete a panel, prune dangling joints, and reclassify affected neighbor edges to straight (zero orphaned T11 passes). */
export function deleteMiterPanel(assembly: MiterAssembly, panelId: string): MiterAssembly {
  const target = assembly.panels.find((p) => p.id === panelId);
  if (!target) return assembly;
  const removedEdgeIds = new Set(MITER_EDGE_SIDES.map((s) => target.edges[s].id));
  const clearedMainSide = TABLETOP_STRIP_TO_MAIN_SIDE[target.role];

  const panels = assembly.panels
    .filter((p) => p.id !== panelId)
    .map((p) => {
      const nextEdges = { ...p.edges };
      for (const s of MITER_EDGE_SIDES) {
        const edge = nextEdges[s];
        const wasMatedToRemoved = Boolean(edge.matingEdgeId && removedEdgeIds.has(edge.matingEdgeId));
        const wasRemovedTabletopSide = p.role === "main-face" && clearedMainSide === s;
        if (wasMatedToRemoved || wasRemovedTabletopSide) {
          nextEdges[s] = {
            ...edge,
            mode: edge.mode === "miter-45" ? "straight" : edge.mode,
            matingEdgeId: undefined,
          };
        }
      }
      return { ...p, edges: nextEdges };
    });

  const joints = assembly.joints.filter(
    (j) => !removedEdgeIds.has(j.edgeAId) && !removedEdgeIds.has(j.edgeBId),
  );
  const dismissedSuggestionKeys = (assembly.dismissedSuggestionKeys ?? []).filter(
    (key) => ![...removedEdgeIds].some((eid) => key.includes(eid)),
  );

  return recalculateMiterAssembly({
    ...assembly,
    panels,
    joints,
    dismissedSuggestionKeys,
  });
}

/** Toggle a tabletop edge strip ON (straight by default — never auto-assigns T13) or OFF (full referential cleanup). */
export function toggleTabletopEdgeStrip(
  assembly: MiterAssembly,
  role: "edge-front" | "edge-right" | "edge-back" | "edge-left",
  enabled: boolean,
  toolNumber = DEFAULT_MITER_VBIT_TOOL_NUMBER,
): MiterAssembly {
  const existing = assembly.panels.find((p) => p.role === role);
  if (!enabled) {
    return existing ? deleteMiterPanel(assembly, existing.id) : assembly;
  }
  if (existing) return assembly;
  const labelMap: Record<typeof role, string> = {
    "edge-front": "Front Return",
    "edge-right": "Right Return",
    "edge-back": "Back Return",
    "edge-left": "Left Return",
  };
  const isSide = role === "edge-left" || role === "edge-right";
  const strip = makePanel(
    uidLocal(`${assembly.id}_${role}`),
    labelMap[role],
    role,
    isSide ? assembly.finishedDepth : assembly.finishedWidth,
    assembly.edgeHeight,
    assembly.thickness,
    { top: "straight", right: "straight", bottom: "straight", left: "straight" },
    toolNumber,
  );
  return recalculateMiterAssembly({
    ...assembly,
    panels: [...assembly.panels, strip],
  });
}

/** Compute equal step-down Z pass depths for a miter bevel cut. */
export function computeMiterStepDownPasses(
  cutDepthMm: number,
  maxStepDownMm?: number,
): number[] {
  if (!Number.isFinite(cutDepthMm) || cutDepthMm <= 0) return [];
  const step = Number.isFinite(maxStepDownMm) && (maxStepDownMm ?? 0) > 0 ? maxStepDownMm! : cutDepthMm;
  const count = Math.max(1, Math.ceil(cutDepthMm / step));
  return Array.from({ length: count }, (_, idx) => Number(((cutDepthMm * (idx + 1)) / count).toFixed(3)));
}

/** Update a single edge's mode without mutating other edges (AT-04). When moving off miter-45, clears mating joint. */
export function setMiterEdgeMode(
  assembly: MiterAssembly,
  panelId: string,
  side: MiterEdgeSide,
  mode: MiterEdgeMode,
  toolNumber?: number,
): MiterAssembly {
  let targetEdgeId: string | undefined;
  const targetPanel = assembly.panels.find((p) => p.id === panelId);
  if (targetPanel) targetEdgeId = targetPanel.edges[side].id;

  const panels = assembly.panels.map((p) => {
    if (p.id === panelId) {
      const edge = p.edges[side];
      return {
        ...p,
        edges: {
          ...p.edges,
          [side]: {
            ...edge,
            mode,
            toolNumber: toolNumber ?? edge.toolNumber,
            matingEdgeId: mode === "miter-45" ? edge.matingEdgeId : undefined,
          },
        },
      };
    }
    if (mode !== "miter-45" && targetEdgeId) {
      const nextEdges = { ...p.edges };
      for (const s of MITER_EDGE_SIDES) {
        if (nextEdges[s].matingEdgeId === targetEdgeId) {
          nextEdges[s] = { ...nextEdges[s], matingEdgeId: undefined };
        }
      }
      return { ...p, edges: nextEdges };
    }
    return p;
  });

  const joints =
    mode !== "miter-45" && targetEdgeId
      ? assembly.joints.filter((j) => j.edgeAId !== targetEdgeId && j.edgeBId !== targetEdgeId)
      : assembly.joints;

  return { ...assembly, panels, joints };
}

/** Toggle grain lock across all panels in an MDF miter assembly (default OFF = no grain). */
export function setMiterAssemblyGrainLock(
  assembly: MiterAssembly,
  grainLock: boolean,
): MiterAssembly {
  return {
    ...assembly,
    panels: assembly.panels.map((p) => ({ ...p, grainLock })),
  };
}

/** Update a single edge's target miter/bevel angle (5°–85°, default 45°) for T13 V90 40mm angle cuts. */
export function setMiterEdgeAngle(
  assembly: MiterAssembly,
  panelId: string,
  side: MiterEdgeSide,
  miterAngleDeg: number,
): MiterAssembly {
  const clamped = Math.max(5, Math.min(85, Number.isFinite(miterAngleDeg) ? Number(miterAngleDeg.toFixed(1)) : 45));
  let targetEdgeId: string | undefined;
  const panels = assembly.panels.map((p) => {
    if (p.id !== panelId) return p;
    const edge = p.edges[side];
    targetEdgeId = edge.id;
    return {
      ...p,
      edges: {
        ...p.edges,
        [side]: {
          ...edge,
          miterAngleDeg: clamped,
        },
      },
    };
  });
  const joints = targetEdgeId
    ? assembly.joints.map((j) =>
        j.edgeAId === targetEdgeId || j.edgeBId === targetEdgeId ? { ...j, angleDeg: clamped } : j,
      )
    : assembly.joints;
  return { ...assembly, panels, joints };
}

/** Pair two edges explicitly if they have compatible lengths and thicknesses (AT-05). */
export function pairMiterEdges(
  assembly: MiterAssembly,
  edgeAId: string,
  edgeBId: string,
): { ok: true; assembly: MiterAssembly } | { ok: false; reason: string } {
  if (edgeAId === edgeBId) return { ok: false, reason: "Cannot mate an edge to itself." };
  let foundA: { panel: MiterPanel; edge: MiterEdge; len: number } | undefined;
  let foundB: { panel: MiterPanel; edge: MiterEdge; len: number } | undefined;
  for (const p of assembly.panels) {
    for (const s of MITER_EDGE_SIDES) {
      const e = p.edges[s];
      const len = s === "top" || s === "bottom" ? p.finishedW : p.finishedH;
      if (e.id === edgeAId) foundA = { panel: p, edge: e, len };
      if (e.id === edgeBId) foundB = { panel: p, edge: e, len };
    }
  }
  if (!foundA || !foundB) return { ok: false, reason: "One or both selected edges do not exist." };
  if (foundA.panel.id === foundB.panel.id) {
    return { ok: false, reason: "Select mating edges on two different panels." };
  }
  if (Math.abs(foundA.len - foundB.len) > 0.5) {
    return {
      ok: false,
      reason: `Incompatible mating lengths: ${foundA.panel.label} (${foundA.len.toFixed(1)}mm) vs ${foundB.panel.label} (${foundB.len.toFixed(1)}mm).`,
    };
  }
  if (Math.abs(foundA.panel.thickness - foundB.panel.thickness) > 0.25) {
    return {
      ok: false,
      reason: `Incompatible panel thicknesses: ${foundA.panel.thickness.toFixed(1)}mm vs ${foundB.panel.thickness.toFixed(1)}mm.`,
    };
  }

  const jointId = [edgeAId, edgeBId].sort().join("::");
  const existingIdx = assembly.joints.findIndex((j) => j.id === jointId);
  const nextJoint: MiterJoint = {
    id: jointId,
    edgeAId,
    edgeBId,
    status: "accepted",
    angleDeg: 45,
    lengthMatchOk: true,
    thicknessMatchOk: true,
  };
  const joints =
    existingIdx >= 0
      ? assembly.joints.map((j, i) => (i === existingIdx ? nextJoint : j))
      : [...assembly.joints, nextJoint];

  const panels = assembly.panels.map((p) => {
    const nextEdges = { ...p.edges };
    for (const s of MITER_EDGE_SIDES) {
      if (nextEdges[s].id === edgeAId) {
        nextEdges[s] = { ...nextEdges[s], mode: "miter-45", matingEdgeId: edgeBId };
      } else if (nextEdges[s].id === edgeBId) {
        nextEdges[s] = { ...nextEdges[s], mode: "miter-45", matingEdgeId: edgeAId };
      }
    }
    return { ...p, edges: nextEdges };
  });

  return { ok: true, assembly: { ...assembly, panels, joints } };
}

/** Suggest optional mating-edge pairs that share equal length & thickness without auto-assigning T11. */
export function suggestMiterMatingPairs(assembly: MiterAssembly): MiterEdgeSuggestion[] {
  const dismissed = new Set(assembly.dismissedSuggestionKeys ?? []);
  const paired = new Set<string>();
  for (const j of assembly.joints) {
    if (j.status === "accepted") {
      paired.add(j.edgeAId);
      paired.add(j.edgeBId);
    }
  }
  const edges: { panel: MiterPanel; edge: MiterEdge; len: number }[] = [];
  for (const p of assembly.panels) {
    for (const s of MITER_EDGE_SIDES) {
      const e = p.edges[s];
      if (e.mode !== "miter-45" || paired.has(e.id)) continue;
      const len = s === "top" || s === "bottom" ? p.finishedW : p.finishedH;
      edges.push({ panel: p, edge: e, len });
    }
  }

  const out: MiterEdgeSuggestion[] = [];
  const used = new Set<string>();
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i];
    if (used.has(a.edge.id)) continue;
    for (let j = i + 1; j < edges.length; j++) {
      const b = edges[j];
      if (used.has(b.edge.id) || a.panel.id === b.panel.id) continue;
      if (Math.abs(a.len - b.len) > 0.5 || Math.abs(a.panel.thickness - b.panel.thickness) > 0.25) continue;
      const key = [a.edge.id, b.edge.id].sort().join("::");
      if (dismissed.has(key)) continue;
      used.add(a.edge.id);
      used.add(b.edge.id);
      out.push({
        key,
        edgeAId: a.edge.id,
        edgeBId: b.edge.id,
        panelALabel: a.panel.label,
        panelASide: a.edge.side,
        panelBLabel: b.panel.label,
        panelBSide: b.edge.side,
        lengthMm: a.len,
      });
      break;
    }
  }
  return out;
}

/**
 * Rotate a panel-local edge side (`top`/`right`/`bottom`/`left`) into sheet-space
 * side after counter-clockwise `rotDeg` rotation (`0°/90°/180°/270°`) (AT-07).
 */
export function rotateMiterEdgeSide(side: MiterEdgeSide, rotDeg: RotDeg): MiterEdgeSide {
  const order: MiterEdgeSide[] = ["bottom", "right", "top", "left"]; // CCW around rect
  const idx = order.indexOf(side);
  const steps = ((((Math.round(rotDeg / 90)) % 4) + 4) % 4);
  return order[(idx + steps) % 4];
}

/** Convert an edge side into local segment endpoints [x1, y1] -> [x2, y2] in panel space (origin bottom-left). */
export function miterEdgeLocalSegment(
  side: MiterEdgeSide,
  w: number,
  h: number,
  offsetMm = 0,
): [[number, number], [number, number]] {
  const o = offsetMm;
  switch (side) {
    case "bottom":
      return [
        [0, o],
        [w, o],
      ];
    case "top":
      return [
        [w, h - o],
        [0, h - o],
      ];
    case "left":
      return [
        [o, h],
        [o, 0],
      ];
    case "right":
      return [
        [w - o, 0],
        [w - o, h],
      ];
  }
}

/** Build toolpaths for a single part's mitered edges in panel-local coordinates (used by gcode.ts). */
export function buildPartMiterToolpaths(
  part: Part,
  profile: MachineToolProfile,
): Toolpath[] {
  const metas = part.miterEdges?.filter((e) => e.mode === "miter-45") ?? [];
  if (!metas.length) return [];
  const paths: Toolpath[] = [];
  for (const meta of metas) {
    const vbit = resolveMiterVBitTool(profile, meta.toolNumber);
    const toolNumber = vbit?.toolNumber ?? meta.toolNumber;
    const toolDiameter = vbit?.diameter ?? 0;
    const [p1, p2] = miterEdgeLocalSegment(meta.side, part.w, part.h, meta.centerlineOffsetMm);
    paths.push({
      id: `miter-${meta.side}-${meta.edgeId}`,
      kind: "groove",
      stage: "miter",
      points: [p1, p2],
      closed: false,
      toolNumber,
      toolDiameter,
      depth: meta.cutDepthMm,
    });
  }
  return paths;
}

/** Extract local edge sides carrying a 45° miter cut from a project `Part`. */
export function partMiterSides(part: Pick<Part, "miterEdges">): Set<MiterEdgeSide> {
  const out = new Set<MiterEdgeSide>();
  for (const e of part.miterEdges ?? []) {
    if (e.mode === "miter-45") out.add(e.side);
  }
  return out;
}

/** Map local miter sides into sheet-space sides after orthogonal rotation and optional mirror flips. */
export function rotatedMiterSides(
  sides: Iterable<MiterEdgeSide>,
  rotDeg: RotDeg,
  mirrorX = false,
  mirrorY = false,
): Set<MiterEdgeSide> {
  const out = new Set<MiterEdgeSide>();
  for (const s of sides) {
    let rs = rotateMiterEdgeSide(s, rotDeg);
    if (mirrorX) {
      if (rs === "left") rs = "right";
      else if (rs === "right") rs = "left";
    }
    if (mirrorY) {
      if (rs === "top") rs = "bottom";
      else if (rs === "bottom") rs = "top";
    }
    out.add(rs);
  }
  return out;
}

/** Minimum edge-to-edge gap (mm) protecting a neighbor part from a V-bit miter sweep. */
export function miterClearanceGapMm(
  baseGapMm: number,
  vbitDiameterMm = DEFAULT_MITER_VBIT_DIAMETER_MM,
  safetyMm = DEFAULT_MITER_EDGE_SAFETY_MM,
): number {
  const safeBase = Math.max(0, Number.isFinite(baseGapMm) ? baseGapMm : 6.01);
  const radius = Math.max(0, (Number.isFinite(vbitDiameterMm) && vbitDiameterMm > 0 ? vbitDiameterMm : DEFAULT_MITER_VBIT_DIAMETER_MM) / 2);
  const safety = Math.max(0, Number.isFinite(safetyMm) ? safetyMm : DEFAULT_MITER_EDGE_SAFETY_MM);
  return Number(Math.max(safeBase, radius + safety).toFixed(2));
}

export interface MiterRectLike {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Sheet-space sides carrying a 45° miter cut. */
  miterSides: Set<MiterEdgeSide>;
}

/**
 * Determine the required clearance gap between two sheet-space rectangles based on
 * which sides face each other. Straight-to-straight keeps `baseGapMm`; any pair where
 * at least one facing side is `miter-45` requires `max(baseGapMm, vbitRadius + safetyMm)`.
 */
export function requiredMiterGapBetweenRects(
  a: MiterRectLike,
  b: MiterRectLike,
  baseGapMm: number,
  vbitRadiusMm = DEFAULT_MITER_VBIT_DIAMETER_MM / 2,
  safetyMm = DEFAULT_MITER_EDGE_SAFETY_MM,
): {
  requiredGap: number;
  axis: "x" | "y" | "diag";
  pairKind: "straight-straight" | "miter-straight" | "miter-miter";
  aSide: MiterEdgeSide;
  bSide: MiterEdgeSide;
} {
  const safeMiterGap = Math.max(baseGapMm, vbitRadiusMm + safetyMm);
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const gapX = a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
  const gapY = a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h);

  const pickPair = (aSide: MiterEdgeSide, bSide: MiterEdgeSide, axis: "x" | "y" | "diag") => {
    const aMiter = a.miterSides.has(aSide);
    const bMiter = b.miterSides.has(bSide);
    const pairKind: "straight-straight" | "miter-straight" | "miter-miter" =
      aMiter && bMiter ? "miter-miter" : aMiter || bMiter ? "miter-straight" : "straight-straight";
    return {
      requiredGap: pairKind === "straight-straight" ? baseGapMm : safeMiterGap,
      axis,
      pairKind,
      aSide,
      bSide,
    };
  };

  if (overlapY > 0.5 && overlapX <= 0.5) {
    return a.x <= b.x ? pickPair("right", "left", "x") : pickPair("left", "right", "x");
  }
  if (overlapX > 0.5 && overlapY <= 0.5) {
    return a.y <= b.y ? pickPair("top", "bottom", "y") : pickPair("bottom", "top", "y");
  }
  if (gapX >= gapY) {
    return a.x <= b.x ? pickPair("right", "left", "x") : pickPair("left", "right", "x");
  }
  return a.y <= b.y ? pickPair("top", "bottom", "y") : pickPair("bottom", "top", "y");
}

function rectsMiterClear(
  a: MiterRectLike,
  b: MiterRectLike,
  baseGapMm: number,
  vbitRadiusMm: number,
  safetyMm: number,
): boolean {
  const safeMiterGap = Math.max(baseGapMm, vbitRadiusMm + safetyMm);
  const sepX = a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
  const sepY = a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
  // Definitely far apart in both axes beyond the maximum possible V90 reach
  if (sepX >= safeMiterGap - 0.01 || sepY >= safeMiterGap - 0.01) return true;
  const req = requiredMiterGapBetweenRects(a, b, baseGapMm, vbitRadiusMm, safetyMm);
  const sep = req.axis === "x" ? sepX : req.axis === "y" ? sepY : Math.hypot(Math.max(0, sepX), Math.max(0, sepY));
  return sep >= req.requiredGap - 0.01;
}

/**
 * Miter-aware nesting preview that protects every 45° edge from the V90 cutter sweep
 * while rotating parts (0°/90°/180°/270°, or 0°/180° when grain-locked) so straight
 * (non-45°) sides pair side-by-side at tight kerf spacing.
 */
export function buildMiterNestPreview(
  assembly: MiterAssembly,
  sheetW = 2440,
  sheetH = 1220,
  marginMm = 10,
  gapMm = 6.01,
  vbitDiameterMm = DEFAULT_MITER_VBIT_DIAMETER_MM,
): MiterNestPreviewResult {
  const safeDia = Number.isFinite(vbitDiameterMm) && vbitDiameterMm > 0 ? vbitDiameterMm : DEFAULT_MITER_VBIT_DIAMETER_MM;
  const vbitRadiusMm = Number((safeDia / 2).toFixed(2));
  const miterClearanceMm = miterClearanceGapMm(gapMm, safeDia, DEFAULT_MITER_EDGE_SAFETY_MM);
  const usableW = Math.max(100, sheetW - 2 * marginMm);
  const usableH = Math.max(100, sheetH - 2 * marginMm);

  const sorted = [...assembly.panels].sort((a, b) => {
    const aMit = MITER_EDGE_SIDES.filter((s) => a.edges[s].mode === "miter-45").length;
    const bMit = MITER_EDGE_SIDES.filter((s) => b.edges[s].mode === "miter-45").length;
    const areaDiff = b.blankW * b.blankH - a.blankW * a.blankH;
    if (Math.abs(areaDiff) > 5000) return areaDiff;
    return bMit - aMit;
  });

  const placedItems: MiterNestPreviewItem[] = [];
  const placedRects: MiterRectLike[] = [];
  let unplacedCount = 0;

  for (const p of sorted) {
    const localMiterSides = MITER_EDGE_SIDES.filter((s) => p.edges[s].mode === "miter-45");
    // 180° preserves wood grain direction, so grain-locked panels can still flip straight sides together.
    const rotOptions: RotDeg[] = p.grainLock ? [0, 180] : [0, 90, 180, 270];

    const xCoords = new Set<number>([marginMm]);
    const yCoords = new Set<number>([marginMm]);
    for (const pr of placedRects) {
      xCoords.add(pr.x);
      xCoords.add(pr.x + pr.w + gapMm);
      xCoords.add(pr.x + pr.w + miterClearanceMm);
      yCoords.add(pr.y);
      yCoords.add(pr.y + pr.h + gapMm);
      yCoords.add(pr.y + pr.h + miterClearanceMm);
    }

    const xs = Array.from(xCoords).filter((v) => v >= marginMm - 0.01 && v <= marginMm + usableW).sort((a, b) => a - b);
    const ys = Array.from(yCoords).filter((v) => v >= marginMm - 0.01 && v <= marginMm + usableH).sort((a, b) => a - b);

    let bestChoice: {
      x: number;
      y: number;
      w: number;
      h: number;
      rotDeg: RotDeg;
      rotSides: Set<MiterEdgeSide>;
      score: number;
    } | null = null;

    for (const rotDeg of rotOptions) {
      const swap = rotDeg === 90 || rotDeg === 270;
      const w = swap ? p.blankH : p.blankW;
      const h = swap ? p.blankW : p.blankH;
      if (w > usableW + 0.01 || h > usableH + 0.01) continue;
      const rotSides = rotatedMiterSides(localMiterSides, rotDeg);

      for (const y of ys) {
        if (y + h > marginMm + usableH + 0.01) continue;
        for (const x of xs) {
          if (x + w > marginMm + usableW + 0.01) continue;
          const cand: MiterRectLike = { x, y, w, h, miterSides: rotSides };

          let ok = true;
          for (const pr of placedRects) {
            if (!rectsMiterClear(cand, pr, gapMm, vbitRadiusMm, DEFAULT_MITER_EDGE_SAFETY_MM)) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;

          // Score: prefer tight straight-to-straight neighbor pairing & miter sides facing sheet margin/open space
          let score = x * 1.15 + y * 0.85;
          // Reward placing non-miter sides right against outer sheet edges too
          if (x <= marginMm + 0.5 && !rotSides.has("left")) score -= 8;
          if (y <= marginMm + 0.5 && !rotSides.has("bottom")) score -= 8;
          // Reward facing miter edges outward to empty outer margins (less V90 interference)
          if (x <= marginMm + 0.5 && rotSides.has("left")) score -= 35;
          if (y <= marginMm + 0.5 && rotSides.has("bottom")) score -= 35;
          if (x + w >= marginMm + usableW - 1 && rotSides.has("right")) score -= 25;
          if (y + h >= marginMm + usableH - 1 && rotSides.has("top")) score -= 25;

          for (const pr of placedRects) {
            const ovY = Math.min(cand.y + cand.h, pr.y + pr.h) - Math.max(cand.y, pr.y);
            const ovX = Math.min(cand.x + cand.w, pr.x + pr.w) - Math.max(cand.x, pr.x);
            const req = requiredMiterGapBetweenRects(cand, pr, gapMm, vbitRadiusMm, DEFAULT_MITER_EDGE_SAFETY_MM);
            const sep = req.axis === "x"
              ? (cand.x <= pr.x ? pr.x - (cand.x + cand.w) : cand.x - (pr.x + pr.w))
              : (cand.y <= pr.y ? pr.y - (cand.y + cand.h) : cand.y - (pr.y + pr.h));

            if (req.axis === "x" && ovY > 10 && sep >= -0.01 && sep <= miterClearanceMm + 8) {
              if (req.pairKind === "straight-straight" && sep <= gapMm + 2) score -= 220;
              else if (req.pairKind === "miter-straight") score += 160;
              else if (req.pairKind === "miter-miter") score += 70;
            } else if (req.axis === "y" && ovX > 10 && sep >= -0.01 && sep <= miterClearanceMm + 8) {
              if (req.pairKind === "straight-straight" && sep <= gapMm + 2) score -= 220;
              else if (req.pairKind === "miter-straight") score += 160;
              else if (req.pairKind === "miter-miter") score += 70;
            }
          }

          if (!bestChoice || score < bestChoice.score) {
            bestChoice = { x, y, w, h, rotDeg, rotSides, score };
          }
        }
      }
    }

    if (bestChoice) {
      const rect: MiterRectLike = {
        x: bestChoice.x,
        y: bestChoice.y,
        w: bestChoice.w,
        h: bestChoice.h,
        miterSides: bestChoice.rotSides,
      };
      placedRects.push(rect);
      placedItems.push({
        panelId: p.id,
        label: p.label,
        x: Number(bestChoice.x.toFixed(2)),
        y: Number(bestChoice.y.toFixed(2)),
        w: bestChoice.w,
        h: bestChoice.h,
        rotDeg: bestChoice.rotDeg,
        miterSides: localMiterSides,
        rotatedMiterSides: Array.from(bestChoice.rotSides),
        pairedStraightSides: [],
        grainLock: p.grainLock,
      });
    } else {
      unplacedCount++;
    }
  }

  // Record which straight (non-45°) sides achieved tight pairing with a neighbor's straight side
  const pairedSets: Set<MiterEdgeSide>[] = placedItems.map(() => new Set<MiterEdgeSide>());
  let pairedStraightCount = 0;
  for (let i = 0; i < placedRects.length; i++) {
    for (let j = i + 1; j < placedRects.length; j++) {
      const a = placedRects[i];
      const b = placedRects[j];
      const ovY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      const ovX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const req = requiredMiterGapBetweenRects(a, b, gapMm, vbitRadiusMm, DEFAULT_MITER_EDGE_SAFETY_MM);
      const sep = req.axis === "x"
        ? (a.x <= b.x ? b.x - (a.x + a.w) : a.x - (b.x + b.w))
        : (a.y <= b.y ? b.y - (a.y + a.h) : a.y - (b.y + b.h));
      const hasOverlap = (req.axis === "x" && ovY > 10) || (req.axis === "y" && ovX > 10);
      if (hasOverlap && req.pairKind === "straight-straight" && sep >= -0.01 && sep <= gapMm + 4) {
        pairedSets[i].add(req.aSide);
        pairedSets[j].add(req.bSide);
        pairedStraightCount++;
      }
    }
  }
  placedItems.forEach((it, idx) => {
    it.pairedStraightSides = Array.from(pairedSets[idx]);
  });

  const usedArea = placedItems.reduce((s, it) => s + it.w * it.h, 0);
  const sheetArea = Math.max(1, sheetW * sheetH);
  return {
    sheetW,
    sheetH,
    marginMm,
    gapMm,
    vbitDiameterMm: safeDia,
    vbitRadiusMm,
    miterClearanceMm,
    pairedStraightCount,
    items: placedItems,
    unplacedCount,
    utilizationPct: Number(((usedArea / sheetArea) * 100).toFixed(1)),
  };
}

/** Validate a miter assembly against the active machine profile & T11 geometry. */
export function validateMiterAssembly(
  assembly: MiterAssembly,
  profile?: MachineToolProfile | null,
  settings?: Pick<Settings, "sheetW" | "sheetH" | "sheetMargin"> | null,
): MiterValidationIssue[] {
  const issues: MiterValidationIssue[] = [];
  const miteredEdges: { panel: MiterPanel; edge: MiterEdge }[] = [];
  for (const p of assembly.panels) {
    for (const s of MITER_EDGE_SIDES) {
      if (p.edges[s].mode === "miter-45") miteredEdges.push({ panel: p, edge: p.edges[s] });
    }
  }

  if (assembly.panels.length === 0) {
    issues.push({
      id: "empty-panels",
      level: "error",
      code: "NO_PANELS",
      message: "Add at least one panel to the miter assembly.",
    });
    return issues;
  }

  // Sheet fit check
  if (settings) {
    const maxW = Math.max(10, settings.sheetW - 2 * settings.sheetMargin);
    const maxH = Math.max(10, settings.sheetH - 2 * settings.sheetMargin);
    for (const p of assembly.panels) {
      const fitsNormal = p.blankW <= maxW && p.blankH <= maxH;
      const fitsRot = !p.grainLock && p.blankH <= maxW && p.blankW <= maxH;
      if (!fitsNormal && !fitsRot) {
        issues.push({
          id: `fit-${p.id}`,
          level: "error",
          code: "EXCEEDS_SHEET",
          panelId: p.id,
          message: `Panel "${p.label}" (${p.blankW}×${p.blankH}mm) exceeds usable sheet (${maxW}×${maxH}mm).`,
        });
      }
    }
  }

  // Mating compatibility check
  for (const j of assembly.joints) {
    if (!j.lengthMatchOk) {
      issues.push({
        id: `joint-len-${j.id}`,
        level: "error",
        code: "MATING_LENGTH_MISMATCH",
        message: `Mated joint ${j.id} has mismatched edge lengths.`,
      });
    }
    if (!j.thicknessMatchOk) {
      issues.push({
        id: `joint-thk-${j.id}`,
        level: "error",
        code: "MATING_THICKNESS_MISMATCH",
        message: `Mated joint ${j.id} has mismatched panel thicknesses.`,
      });
    }
  }

  // Skin thickness guard
  if (assembly.skinThicknessMm < 0 || assembly.skinThicknessMm >= assembly.thickness - 0.5) {
    issues.push({
      id: "invalid-skin",
      level: "error",
      code: "INVALID_SKIN",
      message: `Remaining skin thickness (${assembly.skinThicknessMm}mm) must be >= 0 and less than board thickness - 0.5mm.`,
    });
  }

  if (miteredEdges.length > 0) {
    const vbit = resolveMiterVBitTool(profile, miteredEdges[0].edge.toolNumber);
    if (!vbit) {
      issues.push({
        id: "missing-vbit",
        level: "error",
        code: "MISSING_VBIT_TOOL",
        message: "No V-bit miter cutter (e.g., T13 V90 40mm) is configured in the active machine tool library.",
      });
    } else {
      if (!vbit.enabled) {
        issues.push({
          id: "disabled-vbit",
          level: "error",
          code: "DISABLED_VBIT_TOOL",
          message: `V-bit tool T${vbit.toolNumber} (${vbit.name}) is disabled in the active machine library.`,
        });
      }
      const includedAngle = vbit.includedAngleDeg ?? 90;
      if (Math.abs(includedAngle - 90) > 0.5) {
        issues.push({
          id: "angle-vbit",
          level: "error",
          code: "INVALID_VBIT_ANGLE",
          message: `T${vbit.toolNumber} included angle is ${includedAngle}° — a 45° miter requires a 90° V-bit.`,
        });
      }
      const xsec = computeMiterCrossSection(
        assembly.thickness,
        assembly.skinThicknessMm,
        vbit,
        assembly.calibration.measuredOffsetMm,
      );
      if (!xsec.reachOk) {
        issues.push({
          id: "reach-vbit",
          level: "error",
          code: "VBIT_REACH_EXCEEDED",
          message: `T${vbit.toolNumber} cutting length (${xsec.toolCuttingLengthMm}mm) cannot reach required miter depth ${xsec.cutDepthMm}mm (${assembly.thickness}mm board − ${assembly.skinThicknessMm}mm skin; short by ${xsec.reachShortfallMm}mm). Add a bottom skin or fit a longer-reach 90° V-bit.`,
        });
      }
      if (vbit.maxStepDown <= 0 || vbit.feedRate <= 0 || vbit.plungeRate <= 0) {
        issues.push({
          id: "rates-vbit",
          level: "error",
          code: "VBIT_RATES_INVALID",
          message: `T${vbit.toolNumber} requires positive step-down, feed rate, and plunge rate.`,
        });
      }
    }

    // Sample test-cut calibration gate
    const cal = assembly.calibration;
    if (!cal.verified || !cal.bevelAngleOk || !cal.jointFitOk || !cal.remainingSkinOk || !cal.surfaceQualityOk) {
      issues.push({
        id: "calibration-unverified",
        level: "warning",
        code: "CALIBRATION_REQUIRED",
        message: "Sample test-cut calibration is incomplete — confirm bevel angle, joint fit, skin thickness, and surface quality before production cutting.",
      });
    }
  }

  return issues;
}

/** Check whether production CNC export is allowed for a miter assembly. */
export function canExportMiterProduction(
  assembly: MiterAssembly,
  profile?: MachineToolProfile | null,
  settings?: Pick<Settings, "sheetW" | "sheetH" | "sheetMargin"> | null,
): { ok: boolean; errors: MiterValidationIssue[]; warnings: MiterValidationIssue[] } {
  const all = validateMiterAssembly(assembly, profile, settings);
  const errors = all.filter((i) => i.level === "error");
  const warnings = all.filter((i) => i.level === "warning");
  return {
    ok: errors.length === 0 && warnings.every((w) => w.code !== "CALIBRATION_REQUIRED"),
    errors,
    warnings,
  };
}

/**
 * Convert included MDF Miter Assemblies into standard project `Part[]`
 * so they flow seamlessly through Cut List → Sheet Nesting → CNC Sim → Syntec E60.
 */
export function buildMiterPartsForProject(
  assemblies: MiterAssembly[] | undefined | null,
  profile?: MachineToolProfile | null,
): Part[] {
  if (!assemblies?.length) return [];
  const parts: Part[] = [];
  for (const asm of assemblies) {
    if (!asm.includeInProject) continue;
    const vbit = resolveMiterVBitTool(profile);
    const xsec = computeMiterCrossSection(
      asm.thickness,
      asm.skinThicknessMm,
      vbit,
      asm.calibration.measuredOffsetMm,
    );
    for (const panel of asm.panels) {
      const miterEdges: MiterPartEdgeMeta[] = MITER_EDGE_SIDES
        .map((side) => panel.edges[side])
        .filter((e) => e.mode === "miter-45")
        .map((e) => ({
          edgeId: e.id,
          side: e.side,
          mode: e.mode,
          matingEdgeId: e.matingEdgeId,
          miterAngleDeg: e.miterAngleDeg,
          bevelFace: e.bevelFace,
          toolNumber: vbit?.toolNumber ?? e.toolNumber,
          cutDepthMm: xsec.cutDepthMm,
          skinThicknessMm: asm.skinThicknessMm,
          centerlineOffsetMm: xsec.centerlineOffsetMm,
        }));

      parts.push({
        cabId: `miter:${asm.id}`,
        cabName: asm.name,
        name: `${panel.label} (Miter)`,
        material: "mdf",
        matId: asm.materialId,
        w: panel.blankW,
        h: panel.blankH,
        thickness: panel.thickness,
        qty: 1,
        grain: panel.grainLock,
        band: { top: false, bottom: false, left: false, right: false },
        holes: [],
        grooves: [],
        shape: "rect",
        outline: [],
        note: "",
        miterAssemblyId: asm.id,
        miterPanelId: panel.id,
        miterEdges: miterEdges.length > 0 ? miterEdges : undefined,
      });
    }
  }
  return parts;
}
