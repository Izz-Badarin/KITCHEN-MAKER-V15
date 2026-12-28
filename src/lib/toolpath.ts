import type { CncJobToolOverrides, MachineToolProfile, MachineToolSlot, Part } from "../types";
import { cutoutGeometryIssues } from "./cutoutChecks";
import {
  ATC_OPERATION_TOOLING_RULES_ID,
  ATC_DRAWER_SLOT_DEPTH,
  ATC_SHELF_DRAWER_HOLE_DEPTH,
  ATC_T5_LINEAR_CLEAR_DEPTH,
  ATC_T5_LINEAR_CLEAR_TOOL_NUMBER,
  CUSTOM_CNC_TOOL_LIBRARY_ID,
  findEnabled4mmFlatRouter,
  findEnabled6mmFlatRouter,
  findEnabledToolByNumber,
  isIzzatProfile,
  resolveAutoCutoutTool,
  resolveAutoGrooveTool,
  resolveAutoHoleTool,
} from "./atcTools";

export type ToolpathKind = "profile" | "cutout" | "hole" | "groove";
export type ToolpathStage = "miter" | "hole" | "groove" | "linear" | "cutout" | "profile";

export interface Toolpath {
  id: string;
  kind: ToolpathKind;
  /** Fine-grained machining order stage: miter (T11 bevels) -> hole -> groove (drawer) -> linear (slot/back-groove) -> cutout -> profile. */
  stage?: ToolpathStage;
  points?: [number, number][];
  center?: [number, number];
  radius?: number;
  closed: boolean;
  toolNumber: number;
  toolDiameter: number;
  /** Optional visual outer marker diameter (mm), e.g., Ø10mm clamp ring around a Ø4mm T2 pilot plunge. */
  markerDiameter?: number;
  depth?: number;
}

export interface ClampZone {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type WorkOrigin = "bottom-left" | "bottom-right" | "top-left" | "top-right";

export interface ToolpathSetup {
  stockWidth: number;
  stockHeight: number;
  stockThickness: number;
  safeZ: number;
  origin: WorkOrigin;
  clamps: ClampZone[];
}

export interface ToolpathIssue {
  level: "error" | "warning";
  message: string;
}

export interface ToolpathEstimate {
  cuttingDistanceMm: number;
  plungeDistanceMm: number;
  rapidDistanceMm: number;
  estimatedSeconds: number;
  passes: number;
}

export function toolpathGeometrySignature(part: Part): string {
  return JSON.stringify({
    w: part.w,
    h: part.h,
    thickness: part.thickness,
    shape: part.shape,
    outline: part.outline,
    holes: part.holes.map(({ x, y, dia, depth, kind }) => ({ x, y, dia, depth, kind })),
    grooves: part.grooves.map(({ x1, y1, x2, y2, width, kind }) => ({ x1, y1, x2, y2, width, kind })),
    cutouts: (part.cutouts ?? []).map(({ shape, x, y, width, height, diameter }) => ({ shape, x, y, width, height, diameter })),
  });
}

export function relativeDifferencePercent(actual: number, reference: number): number | null {
  if (!Number.isFinite(actual) || !Number.isFinite(reference) || reference <= 0) return null;
  return ((actual - reference) / reference) * 100;
}

/**
 * Divide a total cutting depth into EQUAL Z step-down passes not exceeding maxStepDown.
 * Example: totalDepth = 16.5mm, maxStepDown = 10mm -> [8.25, 16.5] (NOT [10, 16.5]).
 */
export function computeEqualStepDownDepths(totalDepth: number, maxStepDown: number): number[] {
  if (!Number.isFinite(totalDepth) || totalDepth <= 0) return [];
  const safeStep = Number.isFinite(maxStepDown) && maxStepDown > 0 ? maxStepDown : totalDepth;
  const passCount = Math.max(1, Math.ceil(totalDepth / safeStep - 1e-9));
  const equalStep = totalDepth / passCount;
  return Array.from({ length: passCount }, (_, index) =>
    index === passCount - 1 ? totalDepth : Number((equalStep * (index + 1)).toFixed(6)),
  );
}

const distance = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const DEFAULT_CLEARANCE_STEPOVER_PERCENT = 30;

function stepoverPercent(tool: MachineToolSlot): number {
  const raw = Number.isFinite(tool.stepOverPercent) && tool.stepOverPercent > 0
    ? tool.stepOverPercent
    : DEFAULT_CLEARANCE_STEPOVER_PERCENT;
  return Math.min(raw, DEFAULT_CLEARANCE_STEPOVER_PERCENT);
}

function selectedTool(profile: MachineToolProfile, toolNumber: number, kind: MachineToolSlot["kind"]): MachineToolSlot {
  const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber && candidate.enabled && candidate.kind === kind)
    ?? profile.tools?.find((candidate) => candidate.enabled && candidate.kind === kind);
  if (tool) return tool;
  return {
    toolNumber,
    name: kind === "drill" ? "Drill" : "Router tool",
    kind,
    enabled: true,
    diameter: profile.toolDiameter,
    maxStepDown: profile.maxStepDown,
    stepOverPercent: DEFAULT_CLEARANCE_STEPOVER_PERCENT,
    spindleSpeed: profile.spindleSpeed,
    feedRate: profile.feedRate,
    plungeRate: profile.plungeRate,
  };
}

function toolAssignments(
  input: number | MachineToolProfile,
  drillToolDiameter?: number,
  toolOverrides?: CncJobToolOverrides,
) {
  if (typeof input === "number") {
    const profile = {
      id: "legacy",
      name: "Legacy tool",
      controller: "grbl",
      spindleSpeed: 0,
      spindleSpeedConfigured: false,
      toolDiameter: input,
      maxStepDown: 3,
      feedRate: 2400,
      plungeRate: 600,
      rapidRate: 6000,
      tools: [],
      activeCutToolNumber: 1,
      activeDrillToolNumber: 2,
    } as MachineToolProfile;
    return {
      profile,
      cutTool: selectedTool(profile, 1, "router"),
      drillTool: { ...selectedTool(profile, 2, "router"), diameter: drillToolDiameter ?? input },
    };
  }
  const activeCut = selectedTool(input, input.activeCutToolNumber, "router");
  const overrideCut = findEnabledToolByNumber(input, toolOverrides?.cutToolNumber, false);
  const fourMmFlat = findEnabled4mmFlatRouter(input);
  const cutTool = overrideCut ?? activeCut;
  const drillTool =
    input.activeDrillToolNumber === 0
      ? (fourMmFlat ?? cutTool)
      : selectedTool(input, input.activeDrillToolNumber, "drill");
  return {
    profile: input,
    cutTool,
    drillTool,
  };
}

export function offsetPolygon(points: [number, number][], offset: number): [number, number][] | null {
  if (points.length < 3 || !points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) return null;
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;
  if (Math.abs(area) < 0.01) return null;
  const orientation = area > 0 ? 1 : -1;
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const dx = next[0] - point[0];
    const dy = next[1] - point[1];
    const length = Math.hypot(dx, dy);
    if (length < 0.01) return null;
    const nx = (orientation * dy) / length;
    const ny = (-orientation * dx) / length;
    return { point: [point[0] + nx * offset, point[1] + ny * offset] as [number, number], dx, dy };
  });
  if (edges.some((edge) => edge === null)) return null;
  const output: [number, number][] = [];
  for (let i = 0; i < edges.length; i++) {
    const previous = edges[(i + edges.length - 1) % edges.length]!;
    const current = edges[i]!;
    const determinant = previous.dx * current.dy - previous.dy * current.dx;
    if (Math.abs(determinant) < 1e-8) return null;
    const qx = current.point[0] - previous.point[0];
    const qy = current.point[1] - previous.point[1];
    const t = (qx * current.dy - qy * current.dx) / determinant;
    output.push([previous.point[0] + t * previous.dx, previous.point[1] + t * previous.dy]);
  }
  return output;
}

function rectanglePath(x: number, y: number, width: number, height: number, offset: number): [number, number][] | null {
  if (![x, y, width, height, offset].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const w = width + offset * 2;
  const h = height + offset * 2;
  if (w <= 0 || h <= 0) return null;
  return [[x - offset, y - offset], [x + width + offset, y - offset], [x + width + offset, y + height + offset], [x - offset, y + height + offset]];
}

function pathsForGroove(part: Part, grooveIndex: number, toolRadius: number, stepOverPercent: number): Omit<Toolpath, "toolNumber" | "toolDiameter">[] {
  const groove = part.grooves[grooveIndex];
  const horizontal = Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
  const toolDiameter = toolRadius * 2;
  if (groove.width < toolDiameter - 1e-6) return [];

  const crossSpan = Math.max(0, groove.width - toolDiameter);
  const maxSafeStepover = toolDiameter * 0.75;
  const laneSpacing = Math.max(0.25, Math.min(toolDiameter * Math.min(stepOverPercent, DEFAULT_CLEARANCE_STEPOVER_PERCENT) / 100, maxSafeStepover));
  const centerX = (groove.x1 + groove.x2) / 2;
  const centerY = (groove.y1 + groove.y2) / 2;

  const minX = (horizontal ? Math.min(groove.x1, groove.x2) : centerX - groove.width / 2) + toolRadius;
  const maxX = (horizontal ? Math.max(groove.x1, groove.x2) : centerX + groove.width / 2) - toolRadius;
  const minY = (horizontal ? centerY - groove.width / 2 : Math.min(groove.y1, groove.y2)) + toolRadius;
  const maxY = (horizontal ? centerY + groove.width / 2 : Math.max(groove.y1, groove.y2)) - toolRadius;

  if (horizontal ? maxX <= minX + 1e-6 : maxY <= minY + 1e-6) return [];

  const spanX = Math.max(0, maxX - minX);
  const spanY = Math.max(0, maxY - minY);

  // Single-width slot (cutter matches groove width): one clean full-width center pass.
  if (Math.min(spanX, spanY) <= 0.05) {
    const line: [number, number][] = horizontal
      ? [[minX, (minY + maxY) / 2], [maxX, (minY + maxY) / 2]]
      : [[(minX + maxX) / 2, minY], [(minX + maxX) / 2, maxY]];
    return [{
      id: `groove-${grooveIndex}-pass-1`,
      kind: "groove",
      points: line,
      closed: false,
    }];
  }

  // Standard two-wall groove (positive floor overlap: grooveWidth < 2 * toolDiameter - 0.1):
  // One closed 4-move rectangular loop completely clears the floor because the two
  // opposing passes overlap by > 0.1mm — no redundant center spine.
  if (crossSpan < toolDiameter - 0.1) {
    return [{
      id: `groove-${grooveIndex}-pass-1`,
      kind: "groove",
      points: [
        [maxX, maxY],
        [minX, maxY],
        [minX, minY],
        [maxX, minY],
      ],
      closed: true,
    }];
  }

  // Wide groove (grooveWidth >= 2 * toolDiameter - 0.1): concentric inward rings emitted INSIDE-OUT,
  // ending with the exact closed rectangular finish pass on the groove pocket boundary.
  const rings: { points: [number, number][]; closed: boolean }[] = [];
  let inset = 0;
  for (let guard = 0; guard < 200; guard++) {
    const l = minX + inset;
    const r = maxX - inset;
    const b = minY + inset;
    const t = maxY - inset;
    if (r - l <= 0.05 || t - b <= 0.05) {
      if (horizontal && r > l + 0.01) {
        const my = (minY + maxY) / 2;
        rings.push({ points: [[l, my], [r, my]], closed: false });
      } else if (!horizontal && t > b + 0.01) {
        const mx = (minX + maxX) / 2;
        rings.push({ points: [[mx, b], [mx, t]], closed: false });
      }
      break;
    }
    rings.push({
      points: [
        [l, b],
        [r, b],
        [r, t],
        [l, t],
      ],
      closed: true,
    });
    inset += laneSpacing;
  }

  // Reverse so cutting proceeds inside-out (core clearing first, exact perimeter finish last).
  const ordered = rings.reverse();
  return ordered.map((ring, index) => ({
    id: `groove-${grooveIndex}-pass-${index + 1}`,
    kind: "groove",
    points: ring.points,
    closed: ring.closed,
  }));
}

export function generateToolpaths(
  part: Part,
  toolInput: number | MachineToolProfile,
  drillToolDiameter?: number,
  toolOverrides?: CncJobToolOverrides,
): Toolpath[] {
  const { cutTool, drillTool } = toolAssignments(toolInput, drillToolDiameter, toolOverrides);
  const toolDiameter = cutTool.diameter;
  if (!Number.isFinite(toolDiameter) || toolDiameter <= 0 || !Number.isFinite(drillTool.diameter) || drillTool.diameter <= 0) return [];
  const profileObj = typeof toolInput === "number" ? undefined : toolInput;
  const atcTooling = Boolean(profileObj && profileObj.operationToolingId === ATC_OPERATION_TOOLING_RULES_ID);
  const t5RawTool = atcTooling && profileObj
    ? profileObj.tools.find((tool) => tool.toolNumber === ATC_T5_LINEAR_CLEAR_TOOL_NUMBER)
    : undefined;
  const t5ClearTool = t5RawTool && t5RawTool.enabled && t5RawTool.kind === "router" ? t5RawTool : undefined;
  const default4mmRouter = findEnabled4mmFlatRouter(profileObj);
  const default6mmRouter = findEnabled6mmFlatRouter(profileObj);
  const holeOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.holeToolNumber, true);
  const drawerGrooveOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.drawerGrooveToolNumber, false);
  const linearGrooveOverrideTool = findEnabledToolByNumber(profileObj, toolOverrides?.linearGrooveToolNumber, false);
  const kerfOffsetMm =
    profileObj && typeof profileObj.kerfOffsetMm === "number" && Number.isFinite(profileObj.kerfOffsetMm)
      ? Math.max(-0.5, Math.min(0.5, profileObj.kerfOffsetMm))
      : 0;
  const holeDiameterOffsetMm =
    profileObj && typeof profileObj.holeDiameterOffsetMm === "number" && Number.isFinite(profileObj.holeDiameterOffsetMm)
      ? Math.max(-0.5, Math.min(0.5, profileObj.holeDiameterOffsetMm))
      : 0;
  const use4mmSmallPartsOn6mm =
    toolOverrides?.use4mmForSmallPartsOn6mmSheet !== false &&
    !isIzzatProfile(profileObj);
  const profileTool =
    use4mmSmallPartsOn6mm &&
    Math.abs(cutTool.diameter - 6) <= 0.1 &&
    default4mmRouter &&
    default4mmRouter.toolNumber !== cutTool.toolNumber &&
    Math.min(part.w, part.h) <= 120
      ? default4mmRouter
      : cutTool;
  const profileToolDiameter = profileTool.diameter;
  const radius = Math.max(0.1, profileToolDiameter / 2 + kerfOffsetMm);
  const boundary = part.shape === "poly" && part.outline.length >= 3
    ? offsetPolygon(part.outline, radius)
    : rectanglePath(0, 0, part.w, part.h, radius);
  const paths: Toolpath[] = [];
  if (boundary) paths.push({ id: "part-profile", kind: "profile", stage: "profile", points: boundary, closed: true, toolNumber: profileTool.toolNumber, toolDiameter: profileToolDiameter });

  const useAuto4635Rules = Boolean(
    profileObj &&
    (atcTooling ||
      profileObj.activeDrillToolNumber === 0 ||
      profileObj.controller === "syntec-atc" ||
      profileObj.toolLibraryId === CUSTOM_CNC_TOOL_LIBRARY_ID),
  );

  for (const cutout of part.cutouts ?? []) {
    const minSpan = cutout.shape === "circle"
      ? (cutout.diameter ?? 0)
      : Math.min(cutout.width ?? 0, cutout.height ?? 0);
    const cutoutTool =
      (!toolOverrides?.cutToolNumber && useAuto4635Rules
        ? resolveAutoCutoutTool(profileObj, minSpan, cutTool)
        : cutTool) ?? cutTool;
    const cutoutRadius = cutoutTool.diameter / 2;
    if (cutout.shape === "circle") {
      const pathRadius = (cutout.diameter ?? 0) / 2 - cutoutRadius;
      if (pathRadius > 0) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", stage: "cutout", center: [cutout.x, cutout.y], radius: pathRadius, closed: true, toolNumber: cutoutTool.toolNumber, toolDiameter: cutoutTool.diameter });
    } else {
      const points = rectanglePath(cutout.x, cutout.y, cutout.width ?? 0, cutout.height ?? 0, -cutoutRadius);
      if (points) paths.push({ id: `cutout-${cutout.id}`, kind: "cutout", stage: "cutout", points, closed: true, toolNumber: cutoutTool.toolNumber, toolDiameter: cutoutTool.diameter });
    }
  }

  part.holes.forEach((hole, index) => {
    const assignedHoleTool =
      holeOverrideTool ??
      (useAuto4635Rules
        ? resolveAutoHoleTool(
            profileObj,
            hole.dia,
            hole.kind,
            default4mmRouter ?? cutTool,
            toolOverrides?.shelfDrawerHoleToolChoice,
          ) ?? cutTool
        : atcTooling
          ? default4mmRouter ?? cutTool
          : drillTool.kind === "drill" && Math.abs(hole.dia - drillTool.diameter) <= 0.1
            ? drillTool
            : drillTool.kind === "router" ? drillTool : (default4mmRouter ?? cutTool));
    const holeDepth = atcTooling && (hole.kind === "shelf" || hole.kind === "slide")
      ? ATC_SHELF_DRAWER_HOLE_DEPTH
      : hole.depth;
    const isIzzatT5StraightHole =
      assignedHoleTool.kind === "drill" &&
      assignedHoleTool.toolNumber === 5 &&
      (hole.kind === "shelf" || hole.kind === "slide") &&
      hole.dia >= 4.75 &&
      hole.dia <= 5.15 &&
      Math.abs(assignedHoleTool.diameter - 4.9) <= 0.15;
    const isExactStraightDrill =
      Math.abs(hole.dia - assignedHoleTool.diameter) <= 0.1 || isIzzatT5StraightHole;
    if (isExactStraightDrill) {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        stage: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: assignedHoleTool.toolNumber,
        toolDiameter: assignedHoleTool.diameter,
        depth: holeDepth,
      });
      return;
    }
    const holeTool = assignedHoleTool;
    const effectiveHoleDia = Math.max(holeTool.diameter, hole.dia + holeDiameterOffsetMm);
    const pathRadius = (effectiveHoleDia - holeTool.diameter) / 2;
    if (pathRadius > 0.05) {
      const laneSpacing = Math.max(0.25, Math.min(holeTool.diameter * stepoverPercent(holeTool) / 100, holeTool.diameter * 0.75));
      const radii: number[] = [];
      for (let radius = pathRadius; radius > 0.05; radius -= laneSpacing) {
        radii.push(radius);
      }
      // Clear center core first only when the hole exceeds 2× tool diameter (prevents a loose center slug).
      // For holes <= 2× tool diameter (e.g. Ø4.9–Ø8mm on a 4mm slot drill), a single circular orbit clears 100%.
      if (pathRadius > holeTool.diameter / 2) {
        paths.push({
          id: `hole-${index}-center`,
          kind: "hole",
          stage: "hole",
          center: [hole.x, hole.y],
          radius: 0,
          closed: false,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth,
        });
      }
      const insideOutRadii = radii.reverse();
      const emitRings = pathRadius > holeTool.diameter / 2 ? insideOutRadii : [pathRadius];
      emitRings.forEach((radius, idx) => {
        paths.push({
          id: `hole-${index}-ring-${idx + 1}`,
          kind: "hole",
          stage: "hole",
          center: [hole.x, hole.y],
          radius,
          closed: true,
          toolNumber: holeTool.toolNumber,
          toolDiameter: holeTool.diameter,
          depth: holeDepth,
        });
      });
    } else {
      paths.push({
        id: `hole-${index}`,
        kind: "hole",
        stage: "hole",
        center: [hole.x, hole.y],
        radius: 0,
        closed: false,
        toolNumber: holeTool.toolNumber,
        toolDiameter: holeTool.diameter,
        depth: holeDepth,
      });
    }
  });
  part.grooves.forEach((groove, index) => {
    const isDrawerGroove = groove.kind !== "slot" && groove.kind !== "back-groove";
    let grooveTool = cutTool;
    if (isDrawerGroove) {
      grooveTool =
        drawerGrooveOverrideTool ??
        (useAuto4635Rules
          ? resolveAutoGrooveTool(profileObj, groove.width, groove.kind, cutTool) ?? cutTool
          : default4mmRouter ?? (cutTool.diameter <= groove.width + 0.01 ? cutTool : grooveTool));
    } else if (linearGrooveOverrideTool && linearGrooveOverrideTool.diameter <= groove.width + 0.01) {
      grooveTool = linearGrooveOverrideTool;
    } else if (useAuto4635Rules) {
      grooveTool = resolveAutoGrooveTool(profileObj, groove.width, groove.kind, cutTool) ?? default6mmRouter ?? default4mmRouter ?? cutTool;
    } else if (profileObj && groove.width >= 6 - 0.01 && (Math.abs(cutTool.diameter - 6) <= 0.1 || cutTool.diameter > 6)) {
      const preferred6mm =
        Math.abs(cutTool.diameter - 6) <= 0.1 && cutTool.toolShape !== "ball-nose"
          ? cutTool
          : default6mmRouter;
      if (preferred6mm) {
        grooveTool = preferred6mm;
      } else if (atcTooling) {
        grooveTool = groove.kind === "slot"
          ? (default4mmRouter ?? cutTool)
          : t5ClearTool && t5ClearTool.diameter <= groove.width + 0.01 && (groove.kind !== "back-groove" || groove.width >= t5ClearTool.diameter)
            ? t5ClearTool
            : (profileObj.tools
                .filter((tool) => tool.enabled && tool.kind === "router" && tool.diameter > 0 && tool.diameter <= groove.width + 0.01)
                .sort((a, b) => {
                  const aPref = a.toolShape === "end-mill" || a.toolShape === "grooving-cutter" ? 1 : 0;
                  const bPref = b.toolShape === "end-mill" || b.toolShape === "grooving-cutter" ? 1 : 0;
                  if (aPref !== bPref) return bPref - aPref;
                  return b.diameter - a.diameter;
                })[0] ?? default4mmRouter ?? cutTool);
      }
    } else if (atcTooling && profileObj) {
      if (groove.kind === "slot") {
        grooveTool = default4mmRouter ?? cutTool;
      } else if (t5ClearTool && t5ClearTool.diameter <= groove.width + 0.01 && (groove.kind !== "back-groove" || groove.width >= t5ClearTool.diameter)) {
        grooveTool = t5ClearTool;
      } else {
        const fittingRouters = profileObj.tools
          .filter((tool) => tool.enabled && tool.kind === "router" && tool.diameter > 0 && tool.diameter <= groove.width + 0.01)
          .sort((a, b) => {
            const aPref = a.toolShape === "end-mill" || a.toolShape === "grooving-cutter" ? 1 : 0;
            const bPref = b.toolShape === "end-mill" || b.toolShape === "grooving-cutter" ? 1 : 0;
            if (aPref !== bPref) return bPref - aPref;
            return b.diameter - a.diameter;
          });
        grooveTool = fittingRouters[0] ?? default4mmRouter ?? cutTool;
      }
    }
    const grooveRadius = grooveTool.diameter / 2;
    const grooveDepth = isDrawerGroove
      ? Math.min(part.thickness, ATC_DRAWER_SLOT_DEPTH)
      : groove.kind === "slot" && atcTooling
        ? ATC_DRAWER_SLOT_DEPTH
        : atcTooling
          ? Math.min(part.thickness, ATC_T5_LINEAR_CLEAR_DEPTH)
          : undefined;
    paths.push(...pathsForGroove(part, index, grooveRadius, stepoverPercent(grooveTool)).map((path) => ({
      ...path,
      stage: isDrawerGroove ? ("groove" as const) : ("linear" as const),
      toolNumber: grooveTool.toolNumber,
      toolDiameter: grooveTool.diameter,
      ...(grooveDepth != null ? { depth: grooveDepth } : {}),
    })));
  });
  return paths;
}

function pathLength(path: Toolpath): number {
  if (path.center && path.radius != null) return Math.PI * 2 * path.radius;
  const points = path.points ?? [];
  const segments = points.slice(1).reduce((sum, point, index) => sum + distance(points[index], point), 0);
  return segments + (path.closed && points.length > 2 ? distance(points[points.length - 1], points[0]) : 0);
}

function pathBounds(path: Toolpath, expansion: number): { left: number; right: number; bottom: number; top: number } | null {
  if (path.center && path.radius != null) {
    const radius = path.radius + expansion;
    return { left: path.center[0] - radius, right: path.center[0] + radius, bottom: path.center[1] - radius, top: path.center[1] + radius };
  }
  const points = path.points ?? [];
  if (!points.length) return null;
  return {
    left: Math.min(...points.map(([x]) => x)) - expansion,
    right: Math.max(...points.map(([x]) => x)) + expansion,
    bottom: Math.min(...points.map(([, y]) => y)) - expansion,
    top: Math.max(...points.map(([, y]) => y)) + expansion,
  };
}

function pointRectDistance(x: number, y: number, rect: { left: number; right: number; bottom: number; top: number }): number {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.bottom - y, 0, y - rect.top));
}

function segmentsIntersect(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const cross = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return abC * abD < 0 && cdA * cdB < 0;
}

function pointSegmentDistance(point: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + t * dx), point[1] - (a[1] + t * dy));
}

function segmentRectDistance(a: [number, number], b: [number, number], rect: { left: number; right: number; bottom: number; top: number }): number {
  const corners: [number, number][] = [[rect.left, rect.bottom], [rect.right, rect.bottom], [rect.right, rect.top], [rect.left, rect.top]];
  if (
    (a[0] >= rect.left && a[0] <= rect.right && a[1] >= rect.bottom && a[1] <= rect.top) ||
    (b[0] >= rect.left && b[0] <= rect.right && b[1] >= rect.bottom && b[1] <= rect.top) ||
    corners.some((corner, index) => segmentsIntersect(a, b, corner, corners[(index + 1) % corners.length]))
  ) return 0;
  return Math.min(
    pointRectDistance(a[0], a[1], rect),
    pointRectDistance(b[0], b[1], rect),
    ...corners.map((corner) => pointSegmentDistance(corner, a, b)),
  );
}

function pathHitsClamp(path: Toolpath, clamp: ClampZone, toolRadius: number): boolean {
  const rect = { left: clamp.x, right: clamp.x + clamp.width, bottom: clamp.y, top: clamp.y + clamp.height };
  if (path.center && path.radius != null) {
    const minDistance = pointRectDistance(path.center[0], path.center[1], rect);
    const maxDistance = Math.max(
      ...[
        [rect.left, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, rect.top],
        [rect.left, rect.top],
      ].map(([x, y]) => Math.hypot(path.center![0] - x, path.center![1] - y)),
    );
    return minDistance <= path.radius + toolRadius && maxDistance >= Math.max(0, path.radius - toolRadius);
  }
  const points = path.points ?? [];
  const segments: (readonly [[number, number], [number, number]])[] = points.slice(1).map((point, index) => [points[index], point]);
  if (path.closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
  return segments.some(([a, b]) => segmentRectDistance(a, b, rect) <= toolRadius);
}

export function validateToolpathSetup(
  part: Part,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  paths = generateToolpaths(part, profile),
  validateOpts?: { allowCutterEdgeOverhang?: boolean },
): ToolpathIssue[] {
  const issues: ToolpathIssue[] = [];
  for (const message of cutoutGeometryIssues(part)) issues.push({ level: "error", message });
  for (let i = 0; i < part.holes.length; i++) {
    for (let j = i + 1; j < part.holes.length; j++) {
      const a = part.holes[i];
      const b = part.holes[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.dia + b.dia) / 2 - 0.01) {
        issues.push({ level: "error", message: `${a.kind} and ${b.kind} drilling holes overlap; their cutter sweeps collide.` });
      }
    }
    const hole = part.holes[i];
    for (const groove of part.grooves) {
      const bounds = { left: Math.min(groove.x1, groove.x2), right: Math.max(groove.x1, groove.x2), bottom: Math.min(groove.y1, groove.y2), top: Math.max(groove.y1, groove.y2) };
      const nearestX = Math.max(bounds.left, Math.min(hole.x, bounds.right));
      const nearestY = Math.max(bounds.bottom, Math.min(hole.y, bounds.top));
      if (Math.hypot(hole.x - nearestX, hole.y - nearestY) < hole.dia / 2 - 0.01) {
        issues.push({ level: "error", message: `${hole.kind} drilling hole intersects a ${groove.kind === "slot" ? "slot" : "groove"} cutter path.` });
      }
    }
  }
  for (let i = 0; i < part.grooves.length; i++) {
    const a = part.grooves[i];
    const aBounds = { left: Math.min(a.x1, a.x2), right: Math.max(a.x1, a.x2), bottom: Math.min(a.y1, a.y2), top: Math.max(a.y1, a.y2) };
    for (let j = i + 1; j < part.grooves.length; j++) {
      const b = part.grooves[j];
      const bBounds = { left: Math.min(b.x1, b.x2), right: Math.max(b.x1, b.x2), bottom: Math.min(b.y1, b.y2), top: Math.max(b.y1, b.y2) };
      if (aBounds.left < bBounds.right && aBounds.right > bBounds.left && aBounds.bottom < bBounds.top && aBounds.top > bBounds.bottom) {
        issues.push({ level: "error", message: `${a.kind === "slot" ? "Slot" : "Groove"} and ${b.kind === "slot" ? "slot" : "groove"} cutter sweeps intersect.` });
      }
    }
  }
  const { cutTool, drillTool } = toolAssignments(profile);
  const drillToolIsUsed = profile.activeDrillToolNumber !== 0 &&
    paths.some((path) => path.toolNumber === profile.activeDrillToolNumber);
  const positiveValues = [
    [`T${cutTool.toolNumber} cutter diameter`, cutTool.diameter],
    [`T${cutTool.toolNumber} maximum step-down`, cutTool.maxStepDown],
    [`T${cutTool.toolNumber} cut feed`, cutTool.feedRate],
    [`T${cutTool.toolNumber} plunge feed`, cutTool.plungeRate],
    ...(drillToolIsUsed ? [
      [`T${drillTool.toolNumber} drill diameter`, drillTool.diameter],
      [`T${drillTool.toolNumber} drill step-down`, drillTool.maxStepDown],
      [`T${drillTool.toolNumber} drill feed`, drillTool.feedRate],
      [`T${drillTool.toolNumber} drill plunge feed`, drillTool.plungeRate],
    ] as const : []),
    ["rapid rate", profile.rapidRate],
    ["stock width", setup.stockWidth],
    ["stock height", setup.stockHeight],
    ["stock thickness", setup.stockThickness],
    ["safe Z", setup.safeZ],
  ] as const;
  for (const [label, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) issues.push({ level: "error", message: `${label} must be a finite value greater than zero.` });
  }
  const toolNumbersUsed = new Set(paths.map((path) => path.toolNumber));
  for (const toolNumber of toolNumbersUsed) {
    const tool = profile.tools?.find((candidate) => candidate.toolNumber === toolNumber);
    if (!tool && profile.tools?.length) {
      issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is missing from the machine profile.` });
      continue;
    }
    if (!tool) continue;
    if (!tool.enabled) issues.push({ level: "error", message: `T${toolNumber} is assigned to a toolpath but is disabled in the machine profile.` });
    const unsupportedImportedShape = Boolean(tool.sourceRecordType) &&
      (tool.toolShape === "unknown" || !["end-mill", "slot-drill", "drill"].includes(tool.toolShape ?? ""));
    if (unsupportedImportedShape) {
      issues.push({ level: "error", message: `T${toolNumber} is ${tool.toolShape}; the 2D toolpath simulator only supports round end mills and drills.` });
    }
    const processValuesCheckedAbove = toolNumber === cutTool.toolNumber ||
      (drillToolIsUsed && toolNumber === drillTool.toolNumber);
    if (!processValuesCheckedAbove &&
      [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push({ level: "error", message: `T${toolNumber} must have positive finite diameter, step-down, cutting feed, and plunge feed values.` });
    }
    const spindleSpeed = tool.spindleSpeed > 0
      ? tool.spindleSpeed
      : profile.spindleSpeedConfigured ? profile.spindleSpeed : 0;
    if (!Number.isFinite(spindleSpeed) || spindleSpeed <= 0) {
      issues.push({ level: "error", message: `T${toolNumber} must have a positive finite spindle RPM from its TDB record or machine profile.` });
    }
    if (!Number.isFinite(tool.stepOverPercent) || tool.stepOverPercent <= 0 || tool.stepOverPercent > 100) {
      issues.push({ level: "error", message: `T${toolNumber} stepover must be greater than zero and at most 100% of cutter diameter.` });
    }
  }
  for (const path of paths) {
    if (path.depth != null && (!Number.isFinite(path.depth) || path.depth <= 0 || path.depth > part.thickness)) {
      issues.push({ level: "error", message: `${path.kind} toolpath depth must be greater than zero and no deeper than the part thickness (${part.thickness}mm).` });
    }
  }
  if (setup.stockThickness + 0.01 < part.thickness) {
    issues.push({ level: "error", message: `Stock thickness (${setup.stockThickness}mm) is less than the part cutting depth (${part.thickness}mm).` });
  }
  if (!paths.some((path) => path.kind === "profile")) {
    issues.push({ level: "error", message: "The part outline cannot be offset into a valid cutter path." });
  }
  part.holes.forEach((hole, holeIndex) => {
    const holePaths = paths.filter((path) => path.id === `hole-${holeIndex}` || path.id.startsWith(`hole-${holeIndex}-`));
    const pathTool = holePaths.length ? profile.tools?.find((tool) => tool.toolNumber === holePaths[0].toolNumber) : undefined;
    const holeTool = pathTool ?? (drillTool.kind === "drill" ? drillTool : cutTool);
    if (holeTool.kind === "drill") {
      if (holeTool.diameter > hole.dia) {
        issues.push({ level: "error", message: `T${holeTool.toolNumber} drill Ø${holeTool.diameter}mm is larger than the ${hole.kind} hole Ø${hole.dia}mm.` });
      } else if (Math.abs(hole.dia - holeTool.diameter) > 0.1) {
        issues.push({ level: "warning", message: `${hole.kind} hole Ø${hole.dia}mm differs from T${holeTool.toolNumber} drill Ø${holeTool.diameter}mm; check the intended drilling strategy.` });
      }
    } else if (holeTool.diameter > hole.dia + 0.05) {
      issues.push({ level: "error", message: `T${holeTool.toolNumber} router Ø${holeTool.diameter}mm cannot clear the ${hole.kind} hole Ø${hole.dia}mm.` });
    }
    if (holePaths.some((path) => path.depth != null && path.depth > part.thickness)) {
      issues.push({ level: "error", message: `The ${hole.kind} hole depth exceeds the part thickness.` });
    }
  });
  (part.cutouts ?? []).forEach((cutout) => {
    const tooSmall = cutout.shape === "circle"
      ? (cutout.diameter ?? 0) <= cutTool.diameter
      : Math.min(cutout.width ?? 0, cutout.height ?? 0) <= cutTool.diameter;
    if (tooSmall) issues.push({ level: "error", message: `Cutout "${cutout.label || cutout.id}" is too small for T${cutTool.toolNumber} (Ø${cutTool.diameter}mm).` });
  });
  part.grooves.forEach((groove, index) => {
    const groovePath = paths.find((path) => path.id.startsWith(`groove-${index}-`));
    const grooveTool = groovePath ? profile.tools?.find((tool) => tool.toolNumber === groovePath.toolNumber) : undefined;
    const tool = grooveTool ?? cutTool;
    if (groove.width + 0.01 < tool.diameter) issues.push({ level: "error", message: `${groove.kind === "slot" ? "Slot" : "Groove"} width ${groove.width}mm is smaller than T${tool.toolNumber} (Ø${tool.diameter}mm).` });
  });

  const stockLeft = (part.w - setup.stockWidth) / 2;
  const stockBottom = (part.h - setup.stockHeight) / 2;
  for (const path of paths) {
    const swept = pathBounds(path, path.toolDiameter / 2);
    if (swept) {
      const over: string[] = [];
      if (swept.left < stockLeft - 0.01) over.push(`Left by ${(stockLeft - swept.left).toFixed(1)}mm`);
      if (swept.right > stockLeft + setup.stockWidth + 0.01) over.push(`Right by ${(swept.right - (stockLeft + setup.stockWidth)).toFixed(1)}mm`);
      if (swept.bottom < stockBottom - 0.01) over.push(`Bottom by ${(stockBottom - swept.bottom).toFixed(1)}mm`);
      if (swept.top > stockBottom + setup.stockHeight + 0.01) over.push(`Top by ${(swept.top - (stockBottom + setup.stockHeight)).toFixed(1)}mm`);
      if (over.length) {
        issues.push({
          level: validateOpts?.allowCutterEdgeOverhang ? "warning" : "error",
          message: validateOpts?.allowCutterEdgeOverhang
            ? `Reduced margin: the ${path.kind} cutter path (T${path.toolNumber} Ø${path.toolDiameter}mm) passes close to/past the raw stock edge (${over.join(", ")}). Back panel fits physically — verify clamps before cutting.`
            : `The ${path.kind} cutter path (T${path.toolNumber} Ø${path.toolDiameter}mm) overhangs the configured stock: ${over.join(", ")}. Increase sheet margin (≥${Number((path.toolDiameter + 0.01).toFixed(2))}mm) and re-nest, or switch to a smaller bit.`,
        });
        break;
      }
    }
    if (!swept) continue;
    for (const clamp of setup.clamps) {
      if (![clamp.x, clamp.y, clamp.width, clamp.height].every(Number.isFinite) || clamp.width <= 0 || clamp.height <= 0) {
        issues.push({ level: "error", message: "Clamp zones must have finite coordinates and positive width/height." });
        break;
      }
      const clampRight = clamp.x + clamp.width;
      const clampTop = clamp.y + clamp.height;
      if (clamp.x < stockLeft || clamp.y < stockBottom || clampRight > stockLeft + setup.stockWidth || clampTop > stockBottom + setup.stockHeight) {
        issues.push({ level: "warning", message: `Clamp "${clamp.id}" extends outside the configured stock area.` });
      }
      if (pathHitsClamp(path, clamp, path.toolDiameter / 2)) {
        issues.push({ level: "error", message: `T${path.toolNumber} ${path.kind} cutter sweep may hit clamp "${clamp.id}".` });
      }
    }
  }
  return issues;
}

export function estimatePartToolpath(part: Part, profile: MachineToolProfile): ToolpathEstimate {
  const { cutTool, drillTool } = toolAssignments(profile);
  const paths = generateToolpaths(part, profile);
  const toolForPath = (path: Toolpath) =>
    profile.tools.find((tool) => tool.toolNumber === path.toolNumber) ??
    (path.toolNumber === drillTool.toolNumber ? drillTool : cutTool);
  const depthForPath = (path: Toolpath) => path.depth ?? (path.kind === "hole"
    ? part.holes[Number(path.id.slice("hole-".length).split("-")[0])]?.depth ?? 0
    : part.thickness);
  const passesForPath = (path: Toolpath) => Math.max(1, Math.ceil(depthForPath(path) / toolForPath(path).maxStepDown));
  const cuttingDistanceMm = paths.reduce((sum, path) => sum + pathLength(path) * passesForPath(path), 0) * part.qty;
  const plungeDistanceMm = paths.reduce((sum, path) =>
    sum + (path.kind === "hole" && path.radius === 0 ? depthForPath(path) * passesForPath(path) : 0), 0) * part.qty;
  const operationCount = paths.length;
  const rapidDistanceMm = Math.max(0, operationCount - 1) * Math.hypot(part.w, part.h) * part.qty;
  const cuttingSeconds = paths.reduce((sum, path) => {
    const tool = toolForPath(path);
    return sum + (pathLength(path) * passesForPath(path) * part.qty) / tool.feedRate * 60;
  }, 0);
  const plungeSeconds = paths.reduce((sum, path) => {
    if (path.kind !== "hole" || path.radius !== 0) return sum;
    const tool = toolForPath(path);
    return sum + (depthForPath(path) * passesForPath(path) * part.qty) / tool.plungeRate * 60;
  }, 0);
  const rapidSeconds = rapidDistanceMm / profile.rapidRate * 60;
  const passes = paths.reduce((sum, path) => sum + passesForPath(path), 0) * part.qty;
  return { cuttingDistanceMm, plungeDistanceMm, rapidDistanceMm, estimatedSeconds: cuttingSeconds + plungeSeconds + rapidSeconds, passes };
}

export function formatEstimate(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "Unavailable";
  if (seconds < 60) return `${seconds.toFixed(0)} sec`;
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
}

/**
 * Deterministic greedy nearest-neighbor ordering starting from `startCursor`.
 * Always selects the closest unvisited item (by Euclidean distance) to the current cursor.
 */
export function orderItemsNearestNeighbor<T>(
  items: T[],
  startCursor: [number, number],
  getStart: (item: T) => [number, number],
  getEnd: (item: T) => [number, number] = getStart,
): { ordered: T[]; endCursor: [number, number] } {
  if (items.length <= 1) {
    const endCursor = items.length === 1 ? getEnd(items[0]) : startCursor;
    return { ordered: items.slice(), endCursor };
  }
  const remaining = items.slice();
  const ordered: T[] = [];
  let cursor: [number, number] = [startCursor[0], startCursor[1]];
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const pt = getStart(remaining[i]);
      const dx = pt[0] - cursor[0];
      const dy = pt[1] - cursor[1];
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq - 1e-9) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    const nextEnd = getEnd(chosen);
    cursor = [nextEnd[0], nextEnd[1]];
  }
  return { ordered, endCursor: cursor };
}

