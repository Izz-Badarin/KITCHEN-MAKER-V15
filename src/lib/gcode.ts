import type {
  CncController,
  CncHoldDownMode,
  CncJobToolOverrides,
  CncMaterialZZero,
  CncParkMode,
  CncWorkOffset,
  MachineToolProfile,
  MachineToolSlot,
  Part,
} from "../types";
import { DRAWER_SLIDE_GROOVE_OVERHANG_MM, NEST_MIN_EDGE_MARGIN_MM, effectiveRotDeg, isBackPanelPart, nestSheetEdgeMargins, transformLocalPoint, type Sheet, type PlacedPart } from "./nesting";
export { DRAWER_SLIDE_GROOVE_OVERHANG_MM };
import { computeEqualStepDownDepths, generateToolpaths, orderItemsNearestNeighbor, validateToolpathSetup, type Toolpath, type ToolpathSetup } from "./toolpath";
import {
  ATC_CLAMP_HOLE_DIAMETER,
  ATC_OPERATION_TOOLING_RULES_ID,
  IZZAT_MACHINE_PROFILE_ID,
  IZZAT_T5_DRILL_DIAMETER_MM,
  QARNAWI_CLAMP_PILOT_DIAMETER,
  clampPilotDepthForProfile,
  qarnawiClampPilotDepthForMaterial,
  QARNAWI_MACHINE_PROFILE_ID,
  findEnabled4mmFlatRouter,
  findEnabledToolByNumber,
  findIzzatT5DrillTool,
  isIzzatProfile,
  isQarnawiProfile,
  izzatToolPhaseRank,
} from "./atcTools";
import { buildPartMiterToolpaths, resolveMiterVBitTool } from "./miterDesigner";
import { isNonRectPolygonPart, placedPolyPoints, polygonsMinDistance } from "./polygonNest";

function isWorkshopLockedBottomZProfile(profile: MachineToolProfile): boolean {
  return (
    (profile.controller === "syntec-atc" || profile.controller === "artcam-atc") &&
    (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID)
  );
}

const CNC_CLAMP_HOLE_EDGE_CLEARANCE = 10;

export interface CncSimMove {
  lineNumber: number; // 1-based line in program
  kind: "rapid" | "plunge" | "ramp" | "cut" | "retract" | "dwell";
  operationKind: "hole" | "groove" | "cutout" | "profile" | "system";
  operationId: string;
  toolNumber: number;
  toolDiameter: number;
  /** Physical cutter profile (v-bit, end-mill, compression, drill, hinge-boring, etc.). */
  toolShape?: MachineToolSlot["toolShape"];
  /** Included tip angle in degrees (used for v-bit conical geometry & kerf width, e.g. 90°). */
  includedAngleDeg?: number;
  passNumber: number;
  totalPasses: number;
  /** Sheet-space coordinates (mm): X=[0..W], Y=[0..H], Z relative to sheet top (0=top, <0=cut depth, >0=clearance) */
  from: [number, number, number];
  to: [number, number, number];
  feedRate: number;
  distanceMm: number;
}

export interface CncProgramOptions {
  grooveDepth: number;
  tabCount: number;
  tabWidth: number;
  tabThickness: number;
  toolNumber?: number;
  startNodesByPart?: Record<number, number>;
  emitMetricG21?: boolean;
  workOffset?: CncWorkOffset;
  materialZZero?: CncMaterialZZero;
  rampEnabled?: boolean;
  rampLengthMm?: number;
  holdDownMode?: CncHoldDownMode;
  onionSkinMm?: number;
  useCannedDrill?: boolean;
  vacuumControl?: boolean;
  parkMode?: CncParkMode;
  optimizeRapids?: boolean;
  machineHomeX?: number;
  machineHomeY?: number;
  machineParkZ?: number;
  pieceNumbersByPartIndex?: Record<number, number | null>;
  /** Emit G61 exact-stop mode (defaults to false to match Syntec E60 G90 G80 G54 reference format) */
  exactStopG61?: boolean;
  /** Slow the entire outer profile cut (all passes) of the last-cut part to 1/3 XY cutting feed using the same bit; plunge rate unchanged. */
  slowLastPartCutEnabled?: boolean;
  /** Internal target profile ID resolved from the active sheet cut order. */
  slowLastPartProfileId?: string;
}

export interface CncProgramResult {
  program: string;
  issues: string[];
  moves?: CncSimMove[];
  extension?: ".nc" | ".TXT" | ".tap";
}

function validateSyntecMachineCoordinates(
  options: CncProgramOptions,
  stockThickness: number,
  bottomReferenced: boolean,
  profile?: MachineToolProfile,
): string[] {
  if (options.machineHomeX != null && !Number.isFinite(options.machineHomeX) ||
    options.machineHomeY != null && !Number.isFinite(options.machineHomeY)) {
    return ["Syntec home X and Y coordinates must be finite values."];
  }
  const parkZ = options.machineParkZ ?? profile?.parkZ ?? 120;
  if (bottomReferenced) {
    return !Number.isFinite(parkZ) || parkZ <= stockThickness
      ? [`Syntec park Z must be a finite value above the stock thickness (${number(stockThickness)}mm).`]
      : [];
  }
  return !Number.isFinite(parkZ) || parkZ <= 0
    ? ["Syntec park Z must be a finite positive value above top of material (Z=0)."]
    : [];
}

export interface CncSheetScrewHoleSpec {
  x: number;
  y: number;
  diameter: number;
  depth: number;
  toolNumber: number;
  markerDiameter?: number;
  pilotMode?: "t2-pilot" | "t5-pilot";
  /** Edge of the last-cut part guarded by this clamp hole ("bottom" default, "left" on any sheet). */
  side?: "bottom" | "left";
  /** True when manually moved or added by the user (allows <12.5mm center offset with warning). */
  manual?: boolean;
  /** Center-to-nearest-part distance (mm) when strictly less than 12.5mm on a manual override hole. */
  warnCloseMm?: number;
}

export interface CncSheetOptions extends CncProgramOptions {
  sheetMargin: number;
  partOrder?: number[];
  screwHoles?: CncSheetScrewHoleSpec[];
  requireClampHoles?: boolean;
  screwHolePartClearance?: number;
  /** Optional per-operation ATC tool overrides (holes / drawer grooves / linear grooves / cuts). */
  toolOverrides?: CncJobToolOverrides;
}

function controllerName(controller: CncController): string {
  if (controller === "grbl") return "GRBL";
  if (controller === "mach3") return "Mach3";
  if (controller === "linuxcnc") return "LinuxCNC";
  if (controller === "iso-tap") return "ISO G-code (mm)";
  if (controller === "artcam-atc") return "ArtCAM ATC reference";
  return "Syntec-MM-Arcs-ATC";
}

export function cncProgramExtension(controller: CncController): ".nc" | ".TXT" | ".tap" {
  if (controller === "syntec-atc" || controller === "artcam-atc") return ".TXT";
  if (controller === "iso-tap") return ".tap";
  return ".nc";
}

export function cncProgramFormatLabel(controller: CncController): string {
  if (controller === "syntec-atc") return "Syntec-MM-Arcs-ATC (*.TXT)";
  if (controller === "artcam-atc") return "ArtCAM ATC reference · one tool (*.TXT)";
  if (controller === "iso-tap") return "ISO G-code · mm (*.tap)";
  return `${controllerName(controller)} (*.nc)`;
}

function safeComment(value: string): string {
  return value
    .replace(/[Øø]/g, "D")
    .replace(/[()\r\n]/g, " ")
    .replace(/[^\x20-\x7E]/g, "?")
    .trim()
    .slice(0, 100);
}

function number(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function artcamNumber(value: number): string {
  return value.toFixed(4);
}

function contourPoints(path: Toolpath): [number, number][] {
  if (path.center && path.radius != null) {
    if (path.radius <= 0) return [path.center];
    const segments = Math.max(48, Math.ceil(Math.PI * 2 * path.radius / 2));
    return Array.from({ length: segments + 1 }, (_, index) => {
      const angle = (index / segments) * Math.PI * 2;
      return [path.center![0] + Math.cos(angle) * path.radius!, path.center![1] + Math.sin(angle) * path.radius!];
    });
  }
  const points = path.points ?? [];
  if (path.closed && points.length > 2) return [...points, points[0]];
  return points;
}

function pathDepth(part: Part, path: Toolpath, options: CncProgramOptions): number {
  if (Number.isFinite(path.depth)) return path.depth!;
  if (path.kind === "hole") {
    const index = Number(path.id.slice("hole-".length).split("-")[0]);
    return part.holes[index]?.depth ?? 0;
  }
  if (path.kind === "groove") return options.grooveDepth;
  return part.thickness;
}

function xyAtOrigin(
  [x, y]: [number, number],
  setup: ToolpathSetup,
  stockLeft: number,
  stockBottom: number,
): [number, number] {
  const localX = x - stockLeft;
  const localY = y - stockBottom;
  return [
    setup.origin.includes("right") ? setup.stockWidth - localX : localX,
    setup.origin.includes("top") ? setup.stockHeight - localY : localY,
  ];
}

function pathLength(points: [number, number][]): number {
  return points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0);
}

function cumulativeDistances(points: [number, number][]): number[] {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    distances.push(distances[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
  }
  return distances;
}

export function conventionalCutPoints(
  path: Toolpath,
  points: [number, number][],
  origin: ToolpathSetup["origin"],
): [number, number][] {
  if (!path.closed || path.kind === "groove" || points.length < 3) return points;
  const [firstX, firstY] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const contour = points.length > 3 && Math.hypot(firstX - lastX, firstY - lastY) < 1e-8
    ? points.slice(0, -1)
    : points;
  const area = contour.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = contour[(index + 1) % contour.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;
  if (Math.abs(area) < 1e-8) return points;

  const machineDirection = path.kind === "profile" ? 1 : -1;
  const originMirrorsDirection = origin.includes("right") !== origin.includes("top");
  const desiredDirection = machineDirection * (originMirrorsDirection ? -1 : 1);
  if (Math.sign(area) === desiredDirection) return points;

  const reversed = [contour[0], ...contour.slice(1).reverse()];
  if (contour.length !== points.length) reversed.push(contour[0]);
  return reversed;
}

function pointAtDistance(points: [number, number][], distance: number): [number, number] {
  let remaining = distance;
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (remaining <= segmentLength || index === points.length - 1) {
      const ratio = segmentLength === 0 ? 0 : Math.min(1, remaining / segmentLength);
      return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
    }
    remaining -= segmentLength;
  }
  return points[points.length - 1];
}

function contourBreaks(points: [number, number][], tabCount: number, tabWidth: number): number[] {
  const length = pathLength(points);
  const breaks = new Set<number>([0, length]);
  let travelled = 0;
  for (let index = 1; index < points.length; index++) {
    travelled += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    breaks.add(travelled);
  }
  for (let index = 0; index < tabCount; index++) {
    const center = ((index + 0.5) * length) / tabCount;
    breaks.add(Math.max(0, center - tabWidth / 2));
    breaks.add(Math.min(length, center + tabWidth / 2));
  }
  return [...breaks].sort((a, b) => a - b);
}

export function generateCncProgram(
  part: Part,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncProgramOptions,
): CncProgramResult {
  const paths = generateToolpaths(part, profile);
  const issues = validateToolpathSetup(part, profile, setup, paths)
    .filter((issue) => issue.level === "error")
    .map((issue) => issue.message);
  const cutTool = profile.tools?.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const drillTool = profile.activeDrillToolNumber === 0
    ? undefined
    : profile.tools?.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  const isSupportedController =
    profile.controller === "grbl" ||
    profile.controller === "mach3" ||
    profile.controller === "linuxcnc" ||
    profile.controller === "iso-tap" ||
    profile.controller === "syntec-atc" ||
    profile.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings → Workshop.");
  }
  if (!cutTool?.enabled || cutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!drillTool?.enabled || drillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  for (const [label, tool] of [["cutter", cutTool], ...(drillTool ? [["drill", drillTool] as const] : [])] as const) {
    if (tool && [tool.diameter, tool.maxStepDown, tool.feedRate, tool.plungeRate].some((value) => !Number.isFinite(value) || value <= 0)) {
      issues.push(`The active ${label} must have positive finite diameter, step-down, cutting feed, and plunge feed values.`);
    }
  }
  part.holes.forEach((hole, index) => {
    const holePath = paths.find((path) => path.id === `hole-${index}` || path.id.startsWith(`hole-${index}-`));
    const holeDepth = holePath?.depth ?? hole.depth;
    if (!Number.isFinite(holeDepth) || holeDepth <= 0 || holeDepth > part.thickness) {
      issues.push(`Hole ${index + 1} depth must be greater than zero and no deeper than the part.`);
    }
    const holeTool = holePath ? profile.tools.find((tool) => tool.toolNumber === holePath.toolNumber) : undefined;
    if (holeTool?.kind === "drill" && Math.abs(hole.dia - holeTool.diameter) > 0.1) {
      issues.push(`Hole ${index + 1} is Ø${number(hole.dia)}mm but T${holeTool.toolNumber} is Ø${number(holeTool.diameter)}mm; direct drilling will not create the specified diameter.`);
    }
    if (holeTool?.kind === "router" && holeTool.diameter > hole.dia + 0.05) {
      issues.push(`Hole ${index + 1} is too small to area-clear with T${holeTool.toolNumber} (Ø${number(holeTool.diameter)}mm).`);
    }
  });
  if (part.grooves.length > 0 && profile.operationToolingId !== ATC_OPERATION_TOOLING_RULES_ID &&
    (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > part.thickness)) {
    issues.push("Groove depth must be greater than zero and no deeper than the part thickness.");
  }
  const holdDownMode = options.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= part.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the part thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= part.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the part thickness.");
    }
  }
  const isBottomRef = isWorkshopLockedBottomZProfile(profile) || options.materialZZero !== "top";
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (!paths.some((path) => path.toolNumber === options.toolNumber)) issues.push(`No part operations use T${options.toolNumber ?? "(selected tool)"}.`);
    if (isBottomRef && setup.safeZ <= setup.stockThickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && isBottomRef && setup.safeZ <= setup.stockThickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options, setup.stockThickness, isBottomRef, profile));
  }
  if (usesTabs) {
    for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength(contourPoints(path));
      if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) {
        issues.push(`${path.id}: tab width/count exceed the contour length.`);
      }
      if (options.tabWidth <= path.toolDiameter) {
        issues.push(`${path.id}: holding tab width must exceed the ${number(path.toolDiameter)}mm cutter diameter.`);
      }
    }
  }
  for (const issue of validateToolpathSetup(part, profile, setup, paths)) {
    if (issue.level === "warning" && issue.message.startsWith("Clamp ") && issue.message.includes("extends outside")) {
      issues.push(issue.message);
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };

  const outputPaths = profile.controller === "artcam-atc"
    ? paths.filter((path) => path.toolNumber === options.toolNumber)
    : paths;
  return renderProgram(part, profile, setup, options, outputPaths, (part.w - setup.stockWidth) / 2, (part.h - setup.stockHeight) / 2);
}

function placedPoint(placed: PlacedPart, margin: number, [x, y]: [number, number]): [number, number] {
  const deg = effectiveRotDeg(placed);
  const mx = Boolean(placed.mirrorX);
  const my = Boolean(placed.mirrorY);
  const local: [number, number] =
    deg === 0 && !mx && !my
      ? [x, y]
      : transformLocalPoint(x, y, placed.part.w, placed.part.h, deg, mx, my);
  return [placed.x + margin + local[0], placed.y + margin + local[1]];
}

export function cncProfileStartNodePoints(points: [number, number][]): [number, number][] {
  if (points.length < 2) return points;
  return points.flatMap((point, index) => {
    const next = points[(index + 1) % points.length];
    return [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2] as [number, number]];
  });
}

export function cncRestoreProfileStartNodePoints(
  rotatedPoints: [number, number][],
  selectedNode: number,
): [number, number][] {
  if (!rotatedPoints.length || !Number.isFinite(selectedNode)) return rotatedPoints;
  const offset = ((Math.trunc(selectedNode) % rotatedPoints.length) + rotatedPoints.length) % rotatedPoints.length;
  return rotatedPoints.map((_, index) =>
    rotatedPoints[(index - offset + rotatedPoints.length) % rotatedPoints.length],
  );
}

export function cncSheetPartOrder(
  sheet: Sheet,
  _clampHoles: [number, number][] = [],
  margin = 0,
): number[] {
  if (!sheet.placed.length) return [];
  const parts = sheet.placed.map((placed, index) => ({
    index,
    partNumber: placed.part.partNumber,
    originDistance: Math.hypot(placed.x + margin, placed.y + margin),
    area: placed.w * placed.h,
    x: placed.x,
    y: placed.y,
  }));
  const baseOrder = parts.some((part) => Number.isFinite(part.partNumber))
    ? parts
        .sort((a, b) => {
          const aNumber = Number.isFinite(a.partNumber) ? a.partNumber! : Number.POSITIVE_INFINITY;
          const bNumber = Number.isFinite(b.partNumber) ? b.partNumber! : Number.POSITIVE_INFINITY;
          return aNumber - bNumber || a.index - b.index;
        })
        .map((placed) => placed.index)
    : parts
        .sort((a, b) =>
          b.originDistance - a.originDistance ||
          a.area - b.area ||
          b.y - a.y || b.x - a.x || a.index - b.index,
        )
        .map((placed) => placed.index);

  const hintLast = sheet.qarnawiClampLastPartIndex;
  if (
    typeof hintLast === "number" &&
    Number.isInteger(hintLast) &&
    hintLast >= 0 &&
    hintLast < sheet.placed.length
  ) {
    return [...baseOrder.filter((idx) => idx !== hintLast), hintLast];
  }
  return baseOrder;
}

export function cncSheetDefaultStartNodes(
  sheet: Sheet,
  profile: MachineToolProfile,
  margin: number,
  partOrder: number[],
  screwHoles: CncSheetScrewHoleSpec[] = [],
): Record<number, number> {
  const leftClampHoles = screwHoles.filter((h) => h.side === "left");
  const lastIdx = partOrder.length > 0 ? partOrder[partOrder.length - 1] : sheet.placed.length - 1;
  const leftHoleCentroid: [number, number] | null =
    leftClampHoles.length > 0
      ? [
          leftClampHoles.reduce((s, h) => s + h.x, 0) / leftClampHoles.length,
          leftClampHoles.reduce((s, h) => s + h.y, 0) / leftClampHoles.length,
        ]
      : null;

  // Always start on the edge facing the SHORT side of the sheet (1220mm), never the long side (2440/3050mm),
  // except on the last-cut part when clamp holes sit on its left edge (snap start point near those holes).
  const shortSideIsXLeft = sheet.sheetH < sheet.sheetW;
  return Object.fromEntries(sheet.placed.flatMap((placed, index) => {
    const profilePath = generateToolpaths(placed.part, profile)
      .find((path) => path.kind === "profile" && path.closed && path.points?.length);
    if (!profilePath?.points) return [];
    const nodes = cncProfileStartNodePoints(profilePath.points);
    const placedNodes = nodes.map((point) => placedPoint(placed, margin, point));
    if (leftHoleCentroid && index === lastIdx) {
      const minX = Math.min(...placedNodes.map(([x]) => x));
      const leftEdgeNodes = placedNodes
        .map((point, node) => ({ point, node }))
        .filter(({ point }) => point[0] <= minX + 1e-5);
      const candidates = leftEdgeNodes.length
        ? leftEdgeNodes
        : placedNodes.map((point, node) => ({ point, node }));
      const nodeIndex = candidates.sort((a, b) => {
        const da = Math.hypot(a.point[0] - leftHoleCentroid[0], a.point[1] - leftHoleCentroid[1]);
        const db = Math.hypot(b.point[0] - leftHoleCentroid[0], b.point[1] - leftHoleCentroid[1]);
        if (Math.abs(da - db) > 1e-4) return da - db;
        const aMid = a.node % 2 === 1 ? 0 : 1;
        const bMid = b.node % 2 === 1 ? 0 : 1;
        return aMid - bMid || a.node - b.node;
      })[0]?.node ?? 0;
      return [[index, nodeIndex]];
    }
    if (shortSideIsXLeft) {
      const minX = Math.min(...placedNodes.map(([x]) => x));
      const centerY = (Math.min(...placedNodes.map(([, y]) => y)) + Math.max(...placedNodes.map(([, y]) => y))) / 2;
      const shortEdgeMidpoints = placedNodes
        .map((point, node) => ({ point, node }))
        .filter(({ node, point }) => node % 2 === 1 && point[0] <= minX + 1e-5);
      const candidates = shortEdgeMidpoints.length
        ? shortEdgeMidpoints
        : placedNodes.map((point, node) => ({ point, node })).filter(({ node }) => node % 2 === 1);
      const nodeIndex = candidates.sort((a, b) =>
        Math.abs(a.point[1] - centerY) - Math.abs(b.point[1] - centerY) || a.node - b.node,
      )[0]?.node ?? 0;
      return [[index, nodeIndex]];
    }
    const minY = Math.min(...placedNodes.map(([, y]) => y));
    const centerX = (Math.min(...placedNodes.map(([x]) => x)) + Math.max(...placedNodes.map(([x]) => x))) / 2;
    const shortEdgeMidpoints = placedNodes
      .map((point, node) => ({ point, node }))
      .filter(({ node, point }) => node % 2 === 1 && point[1] <= minY + 1e-5);
    const candidates = shortEdgeMidpoints.length
      ? shortEdgeMidpoints
      : placedNodes.map((point, node) => ({ point, node })).filter(({ node }) => node % 2 === 1);
    const nodeIndex = candidates.sort((a, b) =>
      Math.abs(a.point[0] - centerX) - Math.abs(b.point[0] - centerX) || a.node - b.node,
    )[0]?.node ?? 0;
    return [[index, nodeIndex]];
  }));
}

export function generateCncSheetToolpaths(
  sheet: Sheet,
  profile: MachineToolProfile,
  margin: number,
  grooveDepth: number,
  partOrder?: number[],
  startNodesByPart: Record<number, number> = {},
  screwHoles: CncSheetOptions["screwHoles"] = [],
  toolOverrides?: CncJobToolOverrides,
): Toolpath[] {
  const indexes = Array.from({ length: sheet.placed.length }, (_, index) => index);
  const requestedOrder = partOrder ?? cncSheetPartOrder(sheet);
  const orderIndexes = [...new Set(requestedOrder.filter((index) => Number.isInteger(index) && index >= 0 && index < indexes.length))];
  const orderedIndexes = [...orderIndexes, ...indexes.filter((index) => !orderIndexes.includes(index))];
  const defaultStartNodes = cncSheetDefaultStartNodes(sheet, profile, margin, orderedIndexes, screwHoles);
  const partRanks = new Map(orderedIndexes.map((index, rank) => [index, rank]));
  const rawPartPaths = orderedIndexes.flatMap((index) => {
    const placed = sheet.placed[index];
    const cncPart = drawerSlideGrooveForCnc(placed.part, profile, toolOverrides);
    const miterPaths = placed.part.miterEdges?.length
      ? buildPartMiterToolpaths(placed.part, profile)
      : [];
    const basePaths = generateToolpaths(cncPart, profile, undefined, toolOverrides);
    return [...miterPaths, ...basePaths]
      .map((path, operationIndex) => ({ path, operationIndex }))
      .map(({ path, operationIndex }) => {
        const requestedNode = startNodesByPart[index] ?? defaultStartNodes[index] ?? 0;
        const profilePoints = path.kind === "profile" && path.closed && path.points?.length
          ? cncProfileStartNodePoints(path.points)
          : path.points;
        const pointCount = profilePoints?.length ?? 0;
        const nodeIndex = pointCount && Number.isFinite(requestedNode)
          ? ((Math.trunc(requestedNode) % pointCount) + pointCount) % pointCount
          : 0;
        const points = path.kind === "profile" && path.closed && profilePoints?.length
          ? profilePoints.map((_, pointIndex) => profilePoints[(pointIndex + nodeIndex) % profilePoints.length])
          : path.points;
        return {
          path: {
            ...path,
            id: `part-${index + 1}-${path.id}`,
            ...(path.center ? { center: placedPoint(placed, margin, path.center) } : {}),
            ...(points ? { points: points.map((point) => placedPoint(placed, margin, point)) } : {}),
            depth: path.depth ?? (path.kind === "groove" ? grooveDepth : placed.part.thickness),
          },
          operationIndex,
          partIndex: index,
        };
      });
  });

  // Two-phase ATC grouping: keep all ops for the same tool strictly contiguous,
  // running T11 miter bevels first (if present), then Phase 1 (holes/drawer-groove/4mm router),
  // and profile-only tools last so parts stay held down during beveling and auxiliary ops.
  const toolHasMiterOp = new Map<number, boolean>();
  const toolHasInternalOp = new Map<number, boolean>();
  for (const item of rawPartPaths) {
    if (item.path.stage === "miter") toolHasMiterOp.set(item.path.toolNumber, true);
    if (item.path.kind !== "profile") toolHasInternalOp.set(item.path.toolNumber, true);
  }
  const fourMmToolNum = findEnabled4mmFlatRouter(profile)?.toolNumber;
  const activeCutNum = profile.activeCutToolNumber;
  const firstHoleTool = rawPartPaths.find((item) => item.path.kind === "hole")?.path.toolNumber;
  const preferredPhase1Tool =
    toolOverrides?.holeToolNumber ??
    (fourMmToolNum != null && fourMmToolNum !== activeCutNum && toolHasInternalOp.get(fourMmToolNum)
      ? fourMmToolNum
      : firstHoleTool ??
        (profile.activeDrillToolNumber > 0
          ? profile.activeDrillToolNumber
          : (fourMmToolNum ?? activeCutNum)));
  const isIzzat = isIzzatProfile(profile);
  const toolPhaseRank = (toolNumber: number) => {
    if (isIzzat) {
      return izzatToolPhaseRank(profile, toolNumber, activeCutNum, Boolean(toolHasMiterOp.get(toolNumber)));
    }
    if (toolHasMiterOp.get(toolNumber)) return -1;
    const slot = profile.tools.find((t) => t.toolNumber === toolNumber);
    if (toolNumber === preferredPhase1Tool && toolHasInternalOp.get(toolNumber) && toolNumber !== activeCutNum) return 0;
    if (slot?.kind === "drill" && toolHasInternalOp.get(toolNumber)) return 1;
    if (toolHasInternalOp.get(toolNumber) && toolNumber !== activeCutNum) return 2;
    if (toolHasInternalOp.get(toolNumber)) return 3;
    return 4;
  };
  const stagePriority = (path: Toolpath): number => {
    if (path.stage === "miter") return -1;
    if (path.stage === "hole" || path.kind === "hole") return 0;
    if (path.stage === "groove") return 1;
    if (path.stage === "linear") return 2;
    if (path.stage === "cutout" || path.kind === "cutout") return 3;
    if (path.stage === "profile" || path.kind === "profile") return 4;
    return 1;
  };
  const profileToolSet = new Set<number>();
  for (const item of rawPartPaths) {
    if (item.path.kind === "profile") profileToolSet.add(item.path.toolNumber);
  }
  const hasInterleavedOrSwappedProfiles =
    !isIzzat &&
    toolOverrides?.use4mmForSmallPartsOn6mmSheet !== false &&
    (profileToolSet.size > 1 || (profileToolSet.size === 1 && !profileToolSet.has(activeCutNum)));
  const partPaths = rawPartPaths.sort((a, b) => {
    if (hasInterleavedOrSwappedProfiles) {
      const aProf = a.path.kind === "profile" ? 1 : 0;
      const bProf = b.path.kind === "profile" ? 1 : 0;
      if (aProf !== bProf) return aProf - bProf;
      if (aProf === 1) {
        return (partRanks.get(a.partIndex) ?? 0) - (partRanks.get(b.partIndex) ?? 0) ||
          a.operationIndex - b.operationIndex;
      }
    }
    return toolPhaseRank(a.path.toolNumber) - toolPhaseRank(b.path.toolNumber) ||
      a.path.toolNumber - b.path.toolNumber ||
      stagePriority(a.path) - stagePriority(b.path) ||
      (partRanks.get(a.partIndex) ?? 0) - (partRanks.get(b.partIndex) ?? 0) ||
      a.operationIndex - b.operationIndex;
  }).map(({ path }) => path);

  const screwHolePaths: Toolpath[] = (screwHoles ?? []).map((hole, index) => ({
    id: `sheet-screw-hole-${index + 1}`,
    kind: "hole",
    stage: "hole",
    center: [hole.x, hole.y],
    radius: 0,
    closed: false,
    toolNumber: hole.toolNumber,
    toolDiameter: hole.diameter,
    depth: hole.depth,
    ...(hole.markerDiameter != null ? { markerDiameter: hole.markerDiameter } : {}),
  }));
  if (isIzzat && screwHolePaths.length > 0) {
    // Merge Izzat clamp pilot holes into the same phase-sorted pool so T5 runs in ONE contiguous phase.
    const merged: Toolpath[] = [];
    const entries: Array<{ path: Toolpath; isScrew: boolean; idx: number }> = [
      ...screwHolePaths.map((path, idx) => ({ path, isScrew: true, idx })),
      ...partPaths.map((path, idx) => ({ path, isScrew: false, idx })),
    ];
    entries.sort((a, b) => {
      const ra = toolPhaseRank(a.path.toolNumber);
      const rb = toolPhaseRank(b.path.toolNumber);
      if (ra !== rb) return ra - rb;
      if (a.path.toolNumber !== b.path.toolNumber) return a.path.toolNumber - b.path.toolNumber;
      if (a.isScrew !== b.isScrew) return a.isScrew ? -1 : 1;
      return a.idx - b.idx;
    });
    for (const e of entries) merged.push(e.path);
    return merged;
  }
  return [...screwHolePaths, ...partPaths];
}

function drawerSlideGrooveForCnc(part: Part, profile: MachineToolProfile, toolOverrides?: CncJobToolOverrides): Part {
  const slideLength = part.drawerSlideLengthMm;
  if (typeof slideLength !== "number" || !Number.isFinite(slideLength) || slideLength <= 0 || !part.grooves.length) return part;
  const drawerGrooveTool =
    findEnabledToolByNumber(profile, toolOverrides?.drawerGrooveToolNumber, false) ??
    findEnabled4mmFlatRouter(profile) ??
    profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  return {
    ...part,
    grooves: part.grooves.map((groove) => {
      if (groove.kind === "slot") return groove;
      const horizontal = part.drawerSlideAxis
        ? part.drawerSlideAxis === "x"
        : Math.abs(groove.x2 - groove.x1) >= Math.abs(groove.y2 - groove.y1);
      const sideLength = horizontal ? part.w : part.h;
      if (sideLength <= 0) return groove;
      const overhangMm =
        typeof part.drawerSlideGrooveOverhangMm === "number" &&
        Number.isFinite(part.drawerSlideGrooveOverhangMm) &&
        part.drawerSlideGrooveOverhangMm >= 0
          ? part.drawerSlideGrooveOverhangMm
          : DRAWER_SLIDE_GROOVE_OVERHANG_MM;
      const grooveLength = sideLength + 2 * overhangMm;
      const acrossOffset = horizontal
        ? (Math.min(groove.y1, groove.y2) + Math.max(groove.y1, groove.y2)) / 2
        : (Math.min(groove.x1, groove.x2) + Math.max(groove.x1, groove.x2)) / 2;
      const start = (sideLength - grooveLength) / 2;
      const end = start + grooveLength;
      const width = Math.max(groove.width, drawerGrooveTool?.diameter ?? 4);
      if (horizontal) {
        return {
          ...groove,
          x1: start,
          y1: acrossOffset - width / 2,
          x2: end,
          y2: acrossOffset + width / 2,
          width,
        };
      }
      return {
        ...groove,
        x1: acrossOffset - width / 2,
        y1: start,
        x2: acrossOffset + width / 2,
        y2: end,
        width,
      };
    }),
  };
}

export function cncSheetClampHoleLocations(
  sheet: Sheet,
  margin: number,
  diameter = ATC_CLAMP_HOLE_DIAMETER,
  partClearance = 5,
  origin: ToolpathSetup["origin"] = "bottom-left",
  clampAxis: "X" | "Y" = "X",
): [number, number][] {
  if (!sheet.placed.length || ![margin, diameter, partClearance].every(Number.isFinite) || margin < 0 || diameter <= 0 || partClearance < 0) return [];
  const holeRadius = diameter / 2;
  const edgeSafe = holeRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE;
  const sideX = origin.includes("left") ? edgeSafe : sheet.sheetW - edgeSafe;
  const sideY = origin.includes("bottom") ? edgeSafe : sheet.sheetH - edgeSafe;
  const candidates: [number, number][] = [];
  const positionsAlong = (length: number) => {
    const start = edgeSafe;
    const end = length - edgeSafe;
    if (end < start) return [];
    const intervals = Math.max(2, Math.ceil((end - start) / 250));
    return Array.from({ length: intervals + 1 }, (_, index) => start + (end - start) * index / intervals);
  };
  if (clampAxis === "X") positionsAlong(sheet.sheetH).forEach((y) => candidates.push([sideX, y]));
  else positionsAlong(sheet.sheetW).forEach((x) => candidates.push([x, sideY]));
  const validHole = ([x, y]: [number, number]) => sheet.placed.every((placed) => {
    const left = placed.x + margin;
    const right = left + placed.w;
    const bottom = placed.y + margin;
    const top = bottom + placed.h;
    const dx = Math.max(left - x, 0, x - right);
    const dy = Math.max(bottom - y, 0, y - top);
    return Math.hypot(dx, dy) >= holeRadius + partClearance;
  });
  const holes: [number, number][] = [];
  for (const candidate of candidates) {
    if (!validHole(candidate) || holes.some(([x, y]) => Math.hypot(x - candidate[0], y - candidate[1]) < 30)) continue;
    holes.push(candidate);
  }
  return holes;
}

/**
 * Finds the enabled T4 Ø4mm tool used for Mohammad (Qarnawi) clamp pilot plunges (falls back to any enabled Ø4mm router).
 */
export function findQarnawiClampPilotTool(profile: MachineToolProfile | undefined) {
  if (!profile || !isQarnawiProfile(profile)) return undefined;
  const t4 = profile.tools.find(
    (t) =>
      t.toolNumber === 4 &&
      t.enabled &&
      Math.abs(t.diameter - QARNAWI_CLAMP_PILOT_DIAMETER) <= 0.15,
  );
  return t4 ?? findEnabled4mmFlatRouter(profile);
}

/** True for workshop profiles supporting clamp pilot holes (Mohammad T4 & Izzat T5). */
export function isClampPilotCapableProfile(profile: MachineToolProfile | undefined): boolean {
  return isQarnawiProfile(profile) || isIzzatProfile(profile);
}

/** Target clamp pilot hole diameter (mm) for the given machine profile. */
export function clampPilotDiameterForProfile(profile: MachineToolProfile | undefined): number {
  return isIzzatProfile(profile) ? IZZAT_T5_DRILL_DIAMETER_MM : QARNAWI_CLAMP_PILOT_DIAMETER;
}

/** Finds the active clamp pilot tool for Mohammad (T4 Ø4mm) or Izzat (T5 Ø4.9mm drill). */
export function findClampPilotTool(profile: MachineToolProfile | undefined) {
  if (!profile) return undefined;
  if (isIzzatProfile(profile)) return findIzzatT5DrillTool(profile);
  if (isQarnawiProfile(profile)) return findQarnawiClampPilotTool(profile);
  return undefined;
}

export const QARNAWI_CLAMP_MIN_CENTER_OFFSET = 12.5;

export function measureMinClampCenterOffset(
  sheet: Sheet,
  margin: number,
  x: number,
  y: number,
): number {
  if (!sheet.placed.length) return Number.POSITIVE_INFINITY;
  let best = Number.POSITIVE_INFINITY;
  for (const placed of sheet.placed) {
    const pLeft = placed.x + margin;
    const pRight = pLeft + placed.w;
    const pBottom = placed.y + margin;
    const pTop = pBottom + placed.h;
    const dx = Math.max(pLeft - x, 0, x - pRight);
    const dy = Math.max(pBottom - y, 0, y - pTop);
    const d = Math.hypot(dx, dy);
    if (d < best) best = d;
  }
  return best;
}

export interface ClampHolePlacementValidation {
  ok: boolean;
  reason?: "edge" | "on-part" | "bit-margin" | "between-parts";
  message?: string;
  minClearanceMm: number;
  requiredMm: number;
}

function pointInPolygon2D(px: number, py: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDist2D(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-12) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function signedDistanceToPlacedPart(
  placed: PlacedPart,
  margin: number,
  x: number,
  y: number,
): number {
  if (isNonRectPolygonPart(placed.part)) {
    const localPoly = placedPolyPoints(placed);
    if (localPoly.length >= 3) {
      const worldPoly: [number, number][] = localPoly.map(([lx, ly]) => [lx + margin, ly + margin]);
      if (pointInPolygon2D(x, y, worldPoly)) return -1;
      let minD = Number.POSITIVE_INFINITY;
      for (let i = 0; i < worldPoly.length; i++) {
        const a = worldPoly[i];
        const b = worldPoly[(i + 1) % worldPoly.length];
        const d = pointToSegmentDist2D(x, y, a[0], a[1], b[0], b[1]);
        if (d < minD) minD = d;
      }
      return minD;
    }
  }
  const pLeft = placed.x + margin;
  const pRight = pLeft + placed.w;
  const pBottom = placed.y + margin;
  const pTop = pBottom + placed.h;
  if (x >= pLeft && x <= pRight && y >= pBottom && y <= pTop) return -1;
  const dx = Math.max(pLeft - x, 0, x - pRight);
  const dy = Math.max(pBottom - y, 0, y - pTop);
  return Math.hypot(dx, dy);
}

/**
 * Shared safe center-to-part clearance threshold (mm) for manual clamp-hole placement.
 * Guarantees at least 12.5mm center offset AND clears the active router bit travel path + pilot radius + 2mm safety margin.
 * Any narrow gap between adjacent parts smaller than `2 * safeOffset` (i.e. < 25mm) is automatically blocked.
 */
export function clampHoleSafePartOffsetMm(
  activeCutBitDiameterMm = 6,
  pilotDiameterMm = IZZAT_T5_DRILL_DIAMETER_MM,
): number {
  const cutDia = Number.isFinite(activeCutBitDiameterMm) && activeCutBitDiameterMm > 0 ? activeCutBitDiameterMm : 6;
  const pilotR = Number.isFinite(pilotDiameterMm) && pilotDiameterMm > 0 ? pilotDiameterMm / 2 : IZZAT_T5_DRILL_DIAMETER_MM / 2;
  return Math.max(QARNAWI_CLAMP_MIN_CENTER_OFFSET, cutDia + pilotR + 2);
}

/**
 * Hard-validates a candidate manual clamp-hole coordinate `(x, y)` in canonical sheet space `[0..sheetW] × [0..sheetH]`.
 * Blocks placement on the sheet outer edge, inside rectangular or polygon parts, inside the router-bit cut path,
 * and inside narrow margins/gaps between adjacent parts.
 */
export function validateManualClampHolePlacement(
  sheet: Sheet,
  margin: number,
  x: number,
  y: number,
  options?: {
    activeCutBitDiameterMm?: number;
    pilotDiameterMm?: number;
    markerDiameterMm?: number;
    edgeClearanceMm?: number;
  },
): ClampHolePlacementValidation {
  const markerDia = options?.markerDiameterMm ?? ATC_CLAMP_HOLE_DIAMETER;
  const markerRadius = markerDia / 2;
  const edgeClearance = options?.edgeClearanceMm ?? CNC_CLAMP_HOLE_EDGE_CLEARANCE;
  const edgeSafe = markerRadius + edgeClearance;
  const safeOffset = clampHoleSafePartOffsetMm(options?.activeCutBitDiameterMm, options?.pilotDiameterMm);

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return {
      ok: false,
      reason: "edge",
      message: "Invalid hole coordinates",
      minClearanceMm: 0,
      requiredMm: edgeSafe,
    };
  }

  const edgeDist = Math.min(x, sheet.sheetW - x, y, sheet.sheetH - y);
  if (edgeDist < edgeSafe - 1e-4) {
    return {
      ok: false,
      reason: "edge",
      message: "Too close to sheet edge",
      minClearanceMm: Math.max(0, Math.round(edgeDist * 10) / 10),
      requiredMm: edgeSafe,
    };
  }

  let closest = Number.POSITIVE_INFINITY;
  let secondClosest = Number.POSITIVE_INFINITY;
  let closestPartName = "";

  for (const placed of sheet.placed) {
    const d = signedDistanceToPlacedPart(placed, margin, x, y);
    if (d <= 0) {
      return {
        ok: false,
        reason: "on-part",
        message: "On part",
        minClearanceMm: 0,
        requiredMm: safeOffset,
      };
    }
    if (d < closest) {
      secondClosest = closest;
      closest = d;
      closestPartName = placed.part.name;
    } else if (d < secondClosest) {
      secondClosest = d;
    }
  }

  if (closest < safeOffset - 1e-4) {
    const rounded = Math.max(0, Math.round(closest * 10) / 10);
    if (secondClosest < safeOffset - 1e-4) {
      return {
        ok: false,
        reason: "between-parts",
        message: "Inside bit margin between parts",
        minClearanceMm: rounded,
        requiredMm: safeOffset,
      };
    }
    return {
      ok: false,
      reason: "bit-margin",
      message: closestPartName ? `Too close to "${closestPartName}"` : "Inside router bit path",
      minClearanceMm: rounded,
      requiredMm: safeOffset,
    };
  }

  return {
    ok: true,
    minClearanceMm: Number.isFinite(closest) ? Math.round(closest * 10) / 10 : Number.POSITIVE_INFINITY,
    requiredMm: safeOffset,
  };
}


function placeQarnawiSideClampHoles(
  sheet: Sheet,
  t2ToolNumber: number,
  pilotDepth: number,
  margin: number,
  lastIdx: number,
  side: "bottom" | "left",
): CncSheetScrewHoleSpec[] {
  const lastPlaced = sheet.placed[lastIdx];
  if (!lastPlaced) return [];

  const markerDiameter = ATC_CLAMP_HOLE_DIAMETER;
  const markerRadius = markerDiameter / 2;
  const edgeSafe = markerRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE;
  // Minimum 12.5mm from hole center to nearest part edge (7.5mm from Ø10mm marker edge).
  const minPartGap = QARNAWI_CLAMP_MIN_CENTER_OFFSET - markerRadius; // 7.5mm
  const minSpacing = 30;
  const minDist = QARNAWI_CLAMP_MIN_CENTER_OFFSET; // 12.5mm

  const isFree = (x: number, y: number, chosen: CncSheetScrewHoleSpec[]): boolean => {
    if (x < edgeSafe || x > sheet.sheetW - edgeSafe || y < edgeSafe || y > sheet.sheetH - edgeSafe) return false;
    if (chosen.some((h) => Math.hypot(h.x - x, h.y - y) < minSpacing)) return false;
    const partClear = sheet.placed.every((placed) => {
      const pLeft = placed.x + margin;
      const pRight = pLeft + placed.w;
      const pBottom = placed.y + margin;
      const pTop = pBottom + placed.h;
      const dx = Math.max(pLeft - x, 0, x - pRight);
      const dy = Math.max(pBottom - y, 0, y - pTop);
      return Math.hypot(dx, dy) >= minDist;
    });
    if (!partClear) return false;
    // Direct corridor check: no other part may sit between the clamp hole and the guarded edge of lastPlaced.
    const lastLeft = lastPlaced.x + margin;
    const lastBottom = lastPlaced.y + margin;
    return sheet.placed.every((placed, idx) => {
      if (idx === lastIdx) return true;
      const pLeft = placed.x + margin;
      const pRight = pLeft + placed.w;
      const pBottom = placed.y + margin;
      const pTop = pBottom + placed.h;
      if (side === "bottom") {
        const cLeft = x - markerRadius;
        const cRight = x + markerRadius;
        const cBottom = y + markerRadius;
        const cTop = lastBottom;
        if (cTop <= cBottom) return true;
        return !(pRight > cLeft + 1e-4 && pLeft < cRight - 1e-4 && pTop > cBottom + 1e-4 && pBottom < cTop - 1e-4);
      }
      const cLeft = x + markerRadius;
      const cRight = lastLeft;
      const cBottom = y - markerRadius;
      const cTop = y + markerRadius;
      if (cRight <= cLeft) return true;
      return !(pRight > cLeft + 1e-4 && pLeft < cRight - 1e-4 && pTop > cBottom + 1e-4 && pBottom < cTop - 1e-4);
    });
  };

  const buildCenteredCandidates = (lo: number, hi: number, out: number[]) => {
    const push = (val: number) => {
      const rounded = Math.round(val * 100) / 100;
      if (rounded >= lo - 1e-6 && rounded <= hi + 1e-6 && !out.some((c) => Math.abs(c - rounded) < 0.5)) {
        out.push(Math.max(lo, Math.min(hi, rounded)));
      }
    };
    const mid = (lo + hi) / 2;
    const maxOffset = (hi - lo) / 2;
    push(mid);
    for (let offset = 2; offset <= maxOffset; offset += 2) {
      push(mid - offset);
      push(mid + offset);
    }
    push(lo);
    push(hi);
  };

  const left = lastPlaced.x + margin;
  const right = left + lastPlaced.w;
  const bottomY = lastPlaced.y + margin;
  const topY = bottomY + lastPlaced.h;

  if (side === "bottom") {
    const maxY = Math.min(sheet.sheetH - edgeSafe, bottomY - markerRadius - minPartGap);
    if (maxY < edgeSafe) return [];

    const targetCount = lastPlaced.w >= 260 ? 3 : 2;
    const fractions = targetCount === 3 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
    const minX = Math.max(edgeSafe, left + markerRadius);
    const maxX = Math.min(sheet.sheetW - edgeSafe, right - markerRadius);
    if (maxX < minX) return [];

    const blockedIntervals: Array<[number, number]> = [];
    sheet.placed.forEach((placed, idx) => {
      if (idx === lastIdx) return;
      const pLeft = placed.x + margin;
      const pRight = pLeft + placed.w;
      if (pRight + minDist <= minX || pLeft - minDist >= maxX) return;
      const bLo = Math.max(edgeSafe, placed.y + margin - minDist);
      const bHi = Math.min(maxY, placed.y + margin + placed.h + minDist);
      if (bHi > bLo) blockedIntervals.push([bLo, bHi]);
    });
    blockedIntervals.sort((a, b) => a[0] - b[0]);

    const freeBands: Array<[number, number]> = [];
    let cursor = edgeSafe;
    for (const [bLo, bHi] of blockedIntervals) {
      if (bLo > cursor) freeBands.push([cursor, bLo]);
      cursor = Math.max(cursor, bHi);
    }
    if (maxY >= cursor) freeBands.push([cursor, maxY]);
    freeBands.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));

    const yCandidates: number[] = [];
    for (const [lo, hi] of freeBands) buildCenteredCandidates(lo, hi, yCandidates);
    buildCenteredCandidates(edgeSafe, maxY, yCandidates);

    for (const y of yCandidates) {
      const holes: CncSheetScrewHoleSpec[] = [];
      for (const frac of fractions) {
        const clampedIdealX = Math.max(minX, Math.min(maxX, left + lastPlaced.w * frac));
        for (const dx of [0, -10, 10, -20, 20, -35, 35, -50, 50]) {
          const cx = Math.round((clampedIdealX + dx) * 100) / 100;
          if (cx < minX || cx > maxX) continue;
          if (isFree(cx, y, holes)) {
            holes.push({
              x: cx,
              y,
              diameter: QARNAWI_CLAMP_PILOT_DIAMETER,
              depth: pilotDepth,
              toolNumber: t2ToolNumber,
              markerDiameter,
              pilotMode: "t2-pilot",
              side: "bottom",
            });
            break;
          }
        }
      }
      if (holes.length === targetCount) return holes.sort((a, b) => a.x - b.x);
    }

    for (const y of yCandidates) {
      const holes: CncSheetScrewHoleSpec[] = [];
      const fallbackFracs = targetCount === 3 ? [0.3, 0.7, 0.5, 0.15, 0.85] : [0.3, 0.7, 0.5];
      for (const frac of fallbackFracs) {
        const cx = Math.round(Math.max(minX, Math.min(maxX, left + lastPlaced.w * frac)) * 100) / 100;
        if (isFree(cx, y, holes)) {
          holes.push({
            x: cx,
            y,
            diameter: QARNAWI_CLAMP_PILOT_DIAMETER,
            depth: pilotDepth,
            toolNumber: t2ToolNumber,
            markerDiameter,
            pilotMode: "t2-pilot",
            side: "bottom",
          });
          if (holes.length >= targetCount) break;
        }
      }
      if (holes.length >= Math.min(2, targetCount)) return holes.sort((a, b) => a.x - b.x);
    }
    return [];
  }

  // Left-edge vertical column of clamp pilot holes (allowed on the last sheet in a group).
  const maxX = Math.min(sheet.sheetW - edgeSafe, left - markerRadius - minPartGap);
  if (maxX < edgeSafe) return [];

  const targetCount = lastPlaced.h >= 260 ? 3 : 2;
  const fractions = targetCount === 3 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
  const minY = Math.max(edgeSafe, bottomY + markerRadius);
  const maxY = Math.min(sheet.sheetH - edgeSafe, topY - markerRadius);
  if (maxY < minY) return [];

  const blockedIntervals: Array<[number, number]> = [];
  sheet.placed.forEach((placed, idx) => {
    if (idx === lastIdx) return;
    const pBottom = placed.y + margin;
    const pTop = pBottom + placed.h;
    if (pTop + minDist <= minY || pBottom - minDist >= maxY) return;
    const bLo = Math.max(edgeSafe, placed.x + margin - minDist);
    const bHi = Math.min(maxX, placed.x + margin + placed.w + minDist);
    if (bHi > bLo) blockedIntervals.push([bLo, bHi]);
  });
  blockedIntervals.sort((a, b) => a[0] - b[0]);

  const freeBands: Array<[number, number]> = [];
  let cursor = edgeSafe;
  for (const [bLo, bHi] of blockedIntervals) {
    if (bLo > cursor) freeBands.push([cursor, bLo]);
    cursor = Math.max(cursor, bHi);
  }
  if (maxX >= cursor) freeBands.push([cursor, maxX]);
  freeBands.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));

  const xCandidates: number[] = [];
  for (const [lo, hi] of freeBands) buildCenteredCandidates(lo, hi, xCandidates);
  buildCenteredCandidates(edgeSafe, maxX, xCandidates);

  for (const x of xCandidates) {
    const holes: CncSheetScrewHoleSpec[] = [];
    for (const frac of fractions) {
      const clampedIdealY = Math.max(minY, Math.min(maxY, bottomY + lastPlaced.h * frac));
      for (const dy of [0, -10, 10, -20, 20, -35, 35, -50, 50]) {
        const cy = Math.round((clampedIdealY + dy) * 100) / 100;
        if (cy < minY || cy > maxY) continue;
        if (isFree(x, cy, holes)) {
          holes.push({
            x,
            y: cy,
            diameter: QARNAWI_CLAMP_PILOT_DIAMETER,
            depth: pilotDepth,
            toolNumber: t2ToolNumber,
            markerDiameter,
            pilotMode: "t2-pilot",
            side: "left",
          });
          break;
        }
      }
    }
    if (holes.length === targetCount) return holes.sort((a, b) => a.y - b.y);
  }

  for (const x of xCandidates) {
    const holes: CncSheetScrewHoleSpec[] = [];
    const fallbackFracs = targetCount === 3 ? [0.3, 0.7, 0.5, 0.15, 0.85] : [0.3, 0.7, 0.5];
    for (const frac of fallbackFracs) {
      const cy = Math.round(Math.max(minY, Math.min(maxY, bottomY + lastPlaced.h * frac)) * 100) / 100;
      if (isFree(x, cy, holes)) {
        holes.push({
          x,
          y: cy,
          diameter: QARNAWI_CLAMP_PILOT_DIAMETER,
          depth: pilotDepth,
          toolNumber: t2ToolNumber,
          markerDiameter,
          pilotMode: "t2-pilot",
          side: "left",
        });
        if (holes.length >= targetCount) break;
      }
    }
    if (holes.length >= Math.min(2, targetCount)) return holes.sort((a, b) => a.y - b.y);
  }
  return [];
}

/**
 * Places 2 (span < 260mm) or 3 (span >= 260mm) Ø10mm-marker clamp pilot holes
 * centered strictly outside the bottom edge (or left edge on the last sheet) of the last-cut part in free margin.
 * Each hole emits a direct vertical Ø4mm × pilotDepth plunge on T2 (no Ø10 clear, no pause).
 */
export function buildQarnawiBottomClampHoles(
  sheet: Sheet,
  profile: MachineToolProfile | undefined,
  margin: number,
  partOrder: number[] = [],
  partClearance = 5,
  options?: { allowLeft?: boolean; preferredSide?: "bottom" | "left" },
): CncSheetScrewHoleSpec[] {
  if (!sheet.placed.length || !isQarnawiProfile(profile) || !Number.isFinite(margin) || margin < 0) return [];
  const t2Tool = findQarnawiClampPilotTool(profile);
  if (!t2Tool) return [];
  const pilotDepth = qarnawiClampPilotDepthForMaterial(sheet.material);
  if (sheet.thickness <= pilotDepth) return [];

  const lastIdxCandidate = partOrder.length > 0 ? partOrder[partOrder.length - 1] : sheet.placed.length - 1;
  const lastIdx =
    Number.isInteger(lastIdxCandidate) && lastIdxCandidate >= 0 && lastIdxCandidate < sheet.placed.length
      ? lastIdxCandidate
      : sheet.placed.length - 1;

  void partClearance;
  const allowLeft = options?.allowLeft ?? true;
  const preferredSide = options?.preferredSide ?? sheet.qarnawiClampSide ?? "bottom";
  const sideOrder: Array<"bottom" | "left"> =
    preferredSide === "left" && allowLeft
      ? ["left", "bottom"]
      : allowLeft
        ? ["bottom", "left"]
        : ["bottom"];

  for (const side of sideOrder) {
    const holes = placeQarnawiSideClampHoles(sheet, t2Tool.toolNumber, pilotDepth, margin, lastIdx, side);
    if (holes.length > 0) return holes;
  }
  return [];
}

/**
 * Resolves active Mohammad clamp pilot holes for a sheet:
 * - If a manual override array is present (even empty), uses those exact coordinates with live
 *   pilot depth / T2 tool number and flags `warnCloseMm` when center-to-part offset < 12.5mm.
 * - Otherwise runs automatic placement (strictly ≥12.5mm center-to-part offset).
 */
export function resolveQarnawiSheetClampHoles(
  sheet: Sheet,
  profile: MachineToolProfile | undefined,
  margin: number,
  partOrder: number[] = [],
  partClearance = 5,
  manualHoles?: Array<{ x: number; y: number; side?: "bottom" | "left" }>,
  options?: { allowLeft?: boolean; preferredSide?: "bottom" | "left"; autoEnabled?: boolean },
): CncSheetScrewHoleSpec[] {
  if (!sheet.placed.length || !isQarnawiProfile(profile) || !Number.isFinite(margin) || margin < 0) return [];
  const t2Tool = findQarnawiClampPilotTool(profile);
  if (!t2Tool) return [];
  const pilotDepth = qarnawiClampPilotDepthForMaterial(sheet.material);
  if (sheet.thickness <= pilotDepth) return [];

  if (manualHoles !== undefined) {
    return manualHoles.map((h) => {
      const dist = measureMinClampCenterOffset(sheet, margin, h.x, h.y);
      const warnCloseMm = dist < QARNAWI_CLAMP_MIN_CENTER_OFFSET - 1e-4
        ? Math.max(0, Math.round(dist * 10) / 10)
        : undefined;
      return {
        x: Math.round(h.x * 100) / 100,
        y: Math.round(h.y * 100) / 100,
        diameter: QARNAWI_CLAMP_PILOT_DIAMETER,
        depth: pilotDepth,
        toolNumber: t2Tool.toolNumber,
        markerDiameter: ATC_CLAMP_HOLE_DIAMETER,
        pilotMode: "t2-pilot" as const,
        ...(h.side ? { side: h.side } : {}),
        manual: true,
        ...(warnCloseMm !== undefined ? { warnCloseMm } : {}),
      };
    });
  }
  if (options?.autoEnabled === false) return [];
  return buildQarnawiBottomClampHoles(sheet, profile, margin, partOrder, partClearance, options);
}

/**
 * Resolves active clamp pilot holes for BOTH Mohammad (T4 Ø4mm, material-specific depth)
 * and Izzat (T5 Ø4.9mm drill, fixed 3mm depth in ALL materials).
 */
export function resolveSheetClampHoles(
  sheet: Sheet,
  profile: MachineToolProfile | undefined,
  margin: number,
  partOrder: number[] = [],
  partClearance = 5,
  manualHoles?: Array<{ x: number; y: number; side?: "bottom" | "left" }>,
  options?: { allowLeft?: boolean; preferredSide?: "bottom" | "left"; autoEnabled?: boolean },
): CncSheetScrewHoleSpec[] {
  if (!sheet.placed.length || !isClampPilotCapableProfile(profile) || !Number.isFinite(margin) || margin < 0) return [];
  if (isQarnawiProfile(profile)) {
    return resolveQarnawiSheetClampHoles(sheet, profile, margin, partOrder, partClearance, manualHoles, options);
  }
  // Izzat profile: T5 (Ø4.9mm) drill, fixed 3mm depth across ALL materials.
  const t5Tool = findIzzatT5DrillTool(profile);
  if (!t5Tool) return [];
  const pilotDepth = clampPilotDepthForProfile(profile, sheet.material);
  if (sheet.thickness <= pilotDepth) return [];
  if (manualHoles !== undefined) {
    return manualHoles.map((h) => {
      const dist = measureMinClampCenterOffset(sheet, margin, h.x, h.y);
      const warnCloseMm = dist < QARNAWI_CLAMP_MIN_CENTER_OFFSET - 1e-4
        ? Math.max(0, Math.round(dist * 10) / 10)
        : undefined;
      return {
        x: Math.round(h.x * 100) / 100,
        y: Math.round(h.y * 100) / 100,
        diameter: IZZAT_T5_DRILL_DIAMETER_MM,
        depth: pilotDepth,
        toolNumber: t5Tool.toolNumber,
        markerDiameter: ATC_CLAMP_HOLE_DIAMETER,
        pilotMode: "t5-pilot" as const,
        ...(h.side ? { side: h.side } : {}),
        manual: true,
        ...(warnCloseMm !== undefined ? { warnCloseMm } : {}),
      };
    });
  }
  if (!options?.autoEnabled) return [];
  // Reuse bottom/left free-margin placement geometry with Izzat's T5 Ø4.9mm @ 3mm spec.
  const lastIdxCandidate = partOrder.length > 0 ? partOrder[partOrder.length - 1] : sheet.placed.length - 1;
  const lastIdx =
    Number.isInteger(lastIdxCandidate) && lastIdxCandidate >= 0 && lastIdxCandidate < sheet.placed.length
      ? lastIdxCandidate
      : sheet.placed.length - 1;
  const allowLeft = options?.allowLeft ?? true;
  const preferredSide = options?.preferredSide ?? sheet.qarnawiClampSide ?? "bottom";
  const sideOrder: Array<"bottom" | "left"> =
    preferredSide === "left" && allowLeft ? ["left", "bottom"] : allowLeft ? ["bottom", "left"] : ["bottom"];
  for (const side of sideOrder) {
    const base = placeQarnawiSideClampHoles(sheet, t5Tool.toolNumber, pilotDepth, margin, lastIdx, side);
    if (base.length > 0) {
      return base.map((h) => ({
        ...h,
        diameter: IZZAT_T5_DRILL_DIAMETER_MM,
        depth: pilotDepth,
        toolNumber: t5Tool.toolNumber,
        pilotMode: "t5-pilot" as const,
      }));
    }
  }
  return [];
}

export function canMoveCncPart(
  sheet: Sheet,
  partIndex: number,
  x: number,
  y: number,
  margin: number,
  clearance: number,
  origin: ToolpathSetup["origin"] = "bottom-left",
  clampAxis: "X" | "Y" = "X",
): boolean {
  const moving = sheet.placed[partIndex];
  if (!moving || ![x, y, margin, clearance].every(Number.isFinite) || margin < 0 || clearance < 0) return false;
  const { left: leftMargin, right: rightMargin, bottom: bottomMargin, top: topMargin } =
    isBackPanelPart(moving.part)
      ? { left: 0, right: 0, bottom: 0, top: 0 }
      : sheet.minSheetMarginFallback
        ? { left: NEST_MIN_EDGE_MARGIN_MM, right: NEST_MIN_EDGE_MARGIN_MM, bottom: NEST_MIN_EDGE_MARGIN_MM, top: NEST_MIN_EDGE_MARGIN_MM }
        : nestSheetEdgeMargins(margin, clearance, origin, clampAxis);
  if (x + margin < leftMargin || y + margin < bottomMargin ||
    x + moving.w + margin > sheet.sheetW - rightMargin ||
    y + moving.h + margin > sheet.sheetH - topMargin) return false;
  return sheet.placed.every((other, otherIndex) => {
    if (otherIndex === partIndex) return true;
    const separated = x + moving.w + clearance <= other.x ||
      other.x + other.w + clearance <= x ||
      y + moving.h + clearance <= other.y ||
      other.y + other.h + clearance <= y;
    return separated;
  });
}

export function generateCncSheetProgram(
  sheet: Sheet,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncSheetOptions,
  unplacedCount = 0,
): CncProgramResult {
  const issues: string[] = [];
  if (!sheet.placed.length) issues.push("The selected sheet has no placed parts.");
  if (unplacedCount > 0) issues.push(`${unplacedCount} part(s) remain unplaced in this material group; resolve nesting before generating a sheet program.`);
  if (Math.abs(setup.stockWidth - sheet.sheetW) > 0.01 || Math.abs(setup.stockHeight - sheet.sheetH) > 0.01) {
    issues.push("Simulation stock dimensions must match the selected nested sheet.");
  }
  if ((profile.controller === "artcam-atc" || profile.controller === "syntec-atc") && Math.abs(setup.stockThickness - sheet.thickness) > 0.01) {
    issues.push(`${profile.controller === "syntec-atc" ? "Syntec" : "ArtCAM-reference"} stock thickness must match the selected nested sheet for bottom-referenced Z output.`);
  }
  if (!Number.isFinite(options.sheetMargin) || options.sheetMargin < 0) issues.push("Sheet margin must be a finite non-negative value.");
  if (options.requireClampHoles && (options.screwHoles?.length ?? 0) < 3) {
    issues.push(`At least 3 clamp holes must fit along the selected X0 or Y0 edge; adjust the layout or disable clamp holes.`);
  }
  const holdDownMode = options.holdDownMode ?? "none";
  const usesTabs = holdDownMode === "tabs" || holdDownMode === "both";
  const usesOnionSkin = holdDownMode === "onion-skin" || holdDownMode === "both";
  if (usesTabs) {
    if (!Number.isInteger(options.tabCount) || options.tabCount < 2) issues.push("Use at least two holding tabs on each closed contour.");
    if (!Number.isFinite(options.tabWidth) || options.tabWidth <= 0) issues.push("Tab width must be greater than zero.");
    if (!Number.isFinite(options.tabThickness) || options.tabThickness <= 0 || options.tabThickness >= sheet.thickness) {
      issues.push("Tab thickness must be greater than zero and less than the sheet thickness.");
    }
  }
  if (usesOnionSkin) {
    const skin = options.onionSkinMm ?? 0;
    if (!Number.isFinite(skin) || skin <= 0 || skin >= sheet.thickness) {
      issues.push("Onion-skin thickness must be greater than zero and less than the sheet thickness.");
    }
  }

  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  const activeDrillTool = profile.activeDrillToolNumber === 0
    ? undefined
    : profile.tools.find((tool) => tool.toolNumber === profile.activeDrillToolNumber);
  if (!activeCutTool?.enabled || activeCutTool.kind !== "router") issues.push("The active cutting tool must be enabled and configured as a router/end mill.");
  if (profile.activeDrillToolNumber !== 0 && (!activeDrillTool?.enabled || activeDrillTool.kind !== "drill")) {
    issues.push("The active drilling tool must be enabled and configured as a drill, or disable the drill assignment to route holes with the cutter.");
  }
  const isSupportedController =
    profile.controller === "grbl" ||
    profile.controller === "mach3" ||
    profile.controller === "linuxcnc" ||
    profile.controller === "iso-tap" ||
    profile.controller === "syntec-atc" ||
    profile.controller === "artcam-atc";
  if (!isSupportedController) {
    issues.push("Choose a supported CNC post-processor in Settings → Workshop.");
  }
  if (!sheet.placed.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const isBottomRef = isWorkshopLockedBottomZProfile(profile) || options.materialZZero !== "top";
  if (profile.controller === "artcam-atc") {
    if (!Number.isInteger(options.toolNumber)) issues.push("Select one tool for the ArtCAM-reference single-tool file.");
    else if (!profile.tools.some((tool) => tool.toolNumber === options.toolNumber && tool.enabled)) {
      issues.push(`T${options.toolNumber} must be an enabled tool in the active machine profile.`);
    }
    if (isBottomRef && setup.safeZ <= sheet.thickness) issues.push("ArtCAM-reference safe Z must be above the sheet top surface (stock thickness).");
  }
  if (profile.controller === "syntec-atc" && isBottomRef && setup.safeZ <= sheet.thickness) {
    issues.push("Syntec safe Z must be above the sheet top surface (stock thickness) because this post uses bottom-referenced Z.");
  }
  if (profile.controller === "syntec-atc") {
    issues.push(...validateSyntecMachineCoordinates(options, sheet.thickness, isBottomRef, profile));
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };

  const paths = generateCncSheetToolpaths(
    sheet, profile, options.sheetMargin, options.grooveDepth, options.partOrder, options.startNodesByPart, options.screwHoles, options.toolOverrides,
  );
  // Safety guard: guarantee every logical feature is machined by exactly ONE tool and never duplicated,
  // and on Izzat profiles verify each bit runs in at most one contiguous phase (zero tool ping-pong).
  {
    const featureToolMap = new Map<string, number>();
    const seenExactIds = new Set<string>();
    for (const p of paths) {
      if (seenExactIds.has(p.id)) {
        issues.push(`Duplicate toolpath detected for "${p.id}" — blocked to avoid re-cutting.`);
      } else {
        seenExactIds.add(p.id);
      }
      const featureKey = p.id.replace(/-(?:center|ring-\d+)$/, "");
      const prevTool = featureToolMap.get(featureKey);
      if (prevTool != null && prevTool !== p.toolNumber) {
        issues.push(
          `Feature "${featureKey}" assigned to multiple tools (T${prevTool} and T${p.toolNumber}) — blocked to avoid double machining.`,
        );
      } else {
        featureToolMap.set(featureKey, p.toolNumber);
      }
    }
    if (isIzzatProfile(profile)) {
      const finishedTools = new Set<number>();
      let prevTn: number | null = null;
      for (const p of paths) {
        if (prevTn !== null && p.toolNumber !== prevTn) {
          finishedTools.add(prevTn);
          if (finishedTools.has(p.toolNumber)) {
            issues.push(
              `Izzat ATC sequence repeats tool T${p.toolNumber} across separate phases — blocked to prevent extra tool changes.`,
            );
          }
        }
        prevTn = p.toolNumber;
      }
    }
  }
  // Strict V-bit reach & presence guard for MDF Miter Designer parts
  for (const [pIdx, placed] of sheet.placed.entries()) {
    const miterEdges = placed.part.miterEdges?.filter((e) => e.mode === "miter-45") ?? [];
    if (!miterEdges.length) continue;
    const vbit = resolveMiterVBitTool(profile, miterEdges[0].toolNumber);
    if (!vbit) {
      issues.push(`Part ${pIdx + 1} (${placed.part.name}): missing V-bit miter tool (T${miterEdges[0].toolNumber}) in machine library.`);
      continue;
    }
    if (!vbit.enabled) {
      issues.push(`Part ${pIdx + 1} (${placed.part.name}): V-bit tool T${vbit.toolNumber} is disabled in machine library.`);
      continue;
    }
    const angle = vbit.includedAngleDeg ?? 90;
    if (Math.abs(angle - 90) > 0.5) {
      issues.push(`Part ${pIdx + 1} (${placed.part.name}): V-bit T${vbit.toolNumber} included angle is ${angle}°, expected 90°.`);
    }
    const cuttingLength = vbit.cuttingLength ?? 0;
    for (const me of miterEdges) {
      if (me.cutDepthMm > cuttingLength + 1e-4) {
        issues.push(
          `Part ${pIdx + 1} (${placed.part.name}): miter depth ${me.cutDepthMm.toFixed(2)}mm exceeds T${vbit.toolNumber} cutting length (${cuttingLength.toFixed(2)}mm).`,
        );
      }
    }
  }
  for (const path of paths) {
    if (path.kind !== "groove" || !path.points?.length) continue;
    const ownerIndex = Number(path.id.match(/^part-(\d+)-/)?.[1]) - 1;
    const owner = sheet.placed[ownerIndex]?.part;
    if (!owner || typeof owner.drawerSlideLengthMm !== "number") continue;
    const radius = path.toolDiameter / 2;
    const minX = Math.min(...path.points.map(([x]) => x)) - radius;
    const maxX = Math.max(...path.points.map(([x]) => x)) + radius;
    const minY = Math.min(...path.points.map(([, y]) => y)) - radius;
    const maxY = Math.max(...path.points.map(([, y]) => y)) + radius;
    if (minX < 0 || minY < 0 || maxX > sheet.sheetW || maxY > sheet.sheetH) {
      issues.push(`${path.id}: selected slide groove cutter envelope extends outside the sheet; reposition the part or use a shorter slide.`);
      continue;
    }
    const collision = sheet.placed.find((placed, index) => {
      if (index === ownerIndex) return false;
      const left = placed.x + options.sheetMargin;
      const right = left + placed.w;
      const bottom = placed.y + options.sheetMargin;
      const top = bottom + placed.h;
      return minX < right && maxX > left && minY < top && maxY > bottom;
    });
    if (collision) {
      issues.push(`${path.id}: selected slide groove cutter envelope would cut neighboring part "${collision.part.name}"; move the part or use a shorter slide.`);
    }
  }
  for (const [index, hole] of (options.screwHoles ?? []).entries()) {
    const isIzzatT5Pilot = hole.pilotMode === "t5-pilot";
    const isPilot = hole.pilotMode === "t2-pilot" || isIzzatT5Pilot;
    const expectedPilotDia = isIzzatT5Pilot ? IZZAT_T5_DRILL_DIAMETER_MM : QARNAWI_CLAMP_PILOT_DIAMETER;
    if (![hole.x, hole.y, hole.diameter, hole.depth].every(Number.isFinite) || hole.diameter <= 0 ||
      hole.depth <= 0 || hole.depth > sheet.thickness) {
      issues.push(`Screw hole ${index + 1} must have finite coordinates and a positive depth no greater than the sheet thickness.`);
      continue;
    }
    if (hole.depth >= sheet.thickness) {
      issues.push(`Sheet clamping hole ${index + 1} must not pass through the sheet.`);
    }
    if (isPilot) {
      const markerDia = hole.markerDiameter ?? ATC_CLAMP_HOLE_DIAMETER;
      if (Math.abs(hole.diameter - expectedPilotDia) > 0.15) {
        issues.push(`Clamp pilot hole ${index + 1} must use a Ø${expectedPilotDia}mm pilot bit.`);
      }
      if (Math.abs(markerDia - ATC_CLAMP_HOLE_DIAMETER) > 0.1) {
        issues.push(`Clamp pilot hole ${index + 1} marker must be Ø${ATC_CLAMP_HOLE_DIAMETER}mm.`);
      }
    } else if (Math.abs(hole.diameter - ATC_CLAMP_HOLE_DIAMETER) > 0.1) {
      issues.push(`Sheet clamping hole ${index + 1} must be Ø${ATC_CLAMP_HOLE_DIAMETER}mm.`);
    }
    const markerRadius = Math.max(hole.diameter, hole.markerDiameter ?? hole.diameter) / 2;
    const isManualOverride = isPilot && hole.manual === true;
    const edgeReq = isManualOverride ? hole.diameter / 2 : markerRadius + CNC_CLAMP_HOLE_EDGE_CLEARANCE;
    if (hole.x < edgeReq ||
      sheet.sheetW - hole.x < edgeReq ||
      hole.y < edgeReq ||
      sheet.sheetH - hole.y < edgeReq) {
      issues.push(
        isManualOverride
          ? `Manual clamp hole ${index + 1} must stay inside the sheet boundaries.`
          : `Screw hole ${index + 1} must keep at least ${CNC_CLAMP_HOLE_EDGE_CLEARANCE}mm between the hole edge and the sheet edge.`,
      );
    }
    const tool = profile.tools.find((candidate) => candidate.toolNumber === hole.toolNumber);
    if (isPilot) {
      if (!tool?.enabled || (tool.kind !== "router" && tool.kind !== "drill") || Math.abs(tool.diameter - hole.diameter) > 0.15) {
        issues.push(`Clamp pilot hole ${index + 1} requires an enabled T${hole.toolNumber} Ø${number(hole.diameter)}mm bit.`);
      }
    } else if (!tool?.enabled || tool.kind !== "drill" || Math.abs(tool.diameter - hole.diameter) > 0.1) {
      issues.push(`Screw hole ${index + 1} requires an enabled T${hole.toolNumber} drill matching the Ø${number(hole.diameter)}mm hole.`);
    }
    if (!isManualOverride) {
      const partGapReq = isPilot ? Math.min(options.screwHolePartClearance ?? 0, 2) : (options.screwHolePartClearance ?? 0);
      for (const placed of sheet.placed) {
        const left = placed.x + options.sheetMargin;
        const right = left + placed.w;
        const bottom = placed.y + options.sheetMargin;
        const top = bottom + placed.h;
        const dx = Math.max(left - hole.x, 0, hole.x - right);
        const dy = Math.max(bottom - hole.y, 0, hole.y - top);
        const minDistance = markerRadius + partGapReq;
        if (Math.hypot(dx, dy) < minDistance - 1e-4) {
          issues.push(`Screw hole ${index + 1} is too close to part "${placed.part.name}"; move the part or disable screw holes.`);
          break;
        }
      }
    }
  }
  if (profile.controller === "artcam-atc" && !paths.some((path) => path.toolNumber === options.toolNumber)) {
    issues.push(`No sheet operations use T${options.toolNumber ?? "(selected tool)"}.`);
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };
  const sheetPart: Part = {
    ...sheet.placed[0].part,
    cabName: "Nested sheet",
    name: `Sheet ${sheet.index + 1}`,
    w: sheet.sheetW,
    h: sheet.sheetH,
    thickness: sheet.thickness,
    qty: 1,
    shape: "rect",
    outline: [],
    holes: [],
    grooves: [],
    cutouts: [],
  };
  for (const [index, placed] of sheet.placed.entries()) {
    const partPaths = generateToolpaths(placed.part, profile, undefined, options.toolOverrides);
    const maxProfileToolDia = Math.max(
      activeCutTool?.diameter ?? 0,
      ...partPaths.map((p) => (p.kind === "profile" ? p.toolDiameter : 0)),
    );
    // Profile path is offset outward by radius, and validateToolpathSetup expands by radius again (= full diameter).
    const allowance = Math.max(options.sheetMargin, maxProfileToolDia) + 1;
    const localSetup: ToolpathSetup = {
      ...setup,
      stockWidth: placed.part.w + allowance * 2,
      stockHeight: placed.part.h + allowance * 2,
      stockThickness: sheet.thickness,
      clamps: [],
    };
    issues.push(...validateToolpathSetup(placed.part, profile, localSetup, partPaths)
      .filter((issue) => issue.level === "error")
      .map((issue) => `Part ${index + 1} (${placed.part.name}): ${issue.message}`));
    if (placed.part.grooves.length > 0 &&
      (!Number.isFinite(options.grooveDepth) || options.grooveDepth <= 0 || options.grooveDepth > placed.part.thickness)) {
      issues.push(`Part ${index + 1} (${placed.part.name}): groove depth must be greater than zero and no deeper than the part.`);
    }
  }
  const allowTightBackStockOverhang =
    sheet.placed.length > 0 &&
    sheet.placed.every((p) => {
      const bl = options.sheetMargin + p.x;
      const bb = options.sheetMargin + p.y;
      const br = bl + p.w;
      const bt = bb + p.h;
      const insideRaw = bl >= -0.05 && bb >= -0.05 && br <= sheet.sheetW + 0.05 && bt <= sheet.sheetH + 0.05;
      if (!insideRaw) return false;
      const minEdge = Math.max(0, options.sheetMargin, (activeCutTool?.diameter ?? 0) + 0.01);
      const insideSafe =
        bl >= minEdge - 0.05 &&
        bb >= minEdge - 0.05 &&
        br <= sheet.sheetW - minEdge + 0.05 &&
        bt <= sheet.sheetH - minEdge + 0.05;
      const isVerified6mmMinEdge =
        sheet.recommendedCutBitMm === 6 && (sheet.effectiveGapMm ?? 0) >= 6.01 - 0.001;
      const insideMin25 =
        (Boolean(sheet.minSheetMarginFallback) || isVerified6mmMinEdge) &&
        bl >= NEST_MIN_EDGE_MARGIN_MM - 0.05 &&
        bb >= NEST_MIN_EDGE_MARGIN_MM - 0.05 &&
        br <= sheet.sheetW - NEST_MIN_EDGE_MARGIN_MM + 0.05 &&
        bt <= sheet.sheetH - NEST_MIN_EDGE_MARGIN_MM + 0.05;
      return insideSafe || insideMin25 || isBackPanelPart(p.part);
    });
  issues.push(
    ...validateToolpathSetup(sheetPart, profile, setup, paths, {
      allowCutterEdgeOverhang: allowTightBackStockOverhang,
    })
      .filter((issue) => issue.level === "error")
      .map((issue) => issue.message),
  );
  if (usesTabs) {
    for (const path of paths.filter((candidate) => candidate.closed && candidate.kind !== "hole")) {
      const length = pathLength(contourPoints(path));
      if (options.tabCount > 0 && options.tabWidth * options.tabCount >= length) issues.push(`${path.id}: tab width/count exceed the contour length.`);
      if (activeCutTool && options.tabWidth <= activeCutTool.diameter) issues.push(`${path.id}: holding tab width must exceed the ${number(activeCutTool.diameter)}mm cutter diameter.`);
    }
  }
  // Hard safety guard: inter-part gap MUST be at least the larger profile bit diameter
  // diameter cutting either neighbor so the outer cut can never clip or shorten an adjacent part.
  if (sheet.placed.length >= 2) {
    const profileDiaByPart = new Map<number, number>();
    for (const path of paths) {
      if (path.kind !== "profile") continue;
      const m = /^part-(\d+)-/.exec(path.id);
      if (!m) continue;
      const idx = Number(m[1]) - 1;
      if (Number.isInteger(idx) && idx >= 0 && idx < sheet.placed.length) {
        profileDiaByPart.set(idx, Math.max(profileDiaByPart.get(idx) ?? 0, path.toolDiameter));
      }
    }
    const polys: ([number, number][] | null)[] = new Array(sheet.placed.length).fill(null);
    const getPoly = (idx: number): [number, number][] => {
      let poly = polys[idx];
      if (!poly) {
        const pp = sheet.placed[idx];
        poly = isNonRectPolygonPart(pp.part)
          ? placedPolyPoints(pp)
          : [
              [pp.x, pp.y],
              [pp.x + pp.w, pp.y],
              [pp.x + pp.w, pp.y + pp.h],
              [pp.x, pp.y + pp.h],
            ];
        polys[idx] = poly;
      }
      return poly;
    };
    const defaultDia = activeCutTool?.diameter ?? 0;
    for (let i = 0; i < sheet.placed.length; i++) {
      const a = sheet.placed[i];
      const diaA = profileDiaByPart.get(i) ?? defaultDia;
      const aPoly = isNonRectPolygonPart(a.part);
      for (let j = i + 1; j < sheet.placed.length; j++) {
        const b = sheet.placed[j];
        const diaB = profileDiaByPart.get(j) ?? defaultDia;
        const requiredGap = Math.max(diaA, diaB);
        if (requiredGap <= 0) continue;
        const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
        const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
        const boxDist = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
        if (boxDist > requiredGap + 0.001) continue;
        const dist = aPoly || isNonRectPolygonPart(b.part)
          ? polygonsMinDistance(getPoly(i), getPoly(j))
          : boxDist;
        const exactBackGapCap = sheet.recommendedCutBitMm === 3 ? 3.001 : 4.001;
        const allowExactBackPair =
          Boolean(sheet.zeroMarginBackPair) &&
          isBackPanelPart(a.part) &&
          isBackPanelPart(b.part) &&
          requiredGap <= exactBackGapCap &&
          dist >= requiredGap - 0.001;
        if (!allowExactBackPair && dist < requiredGap - 0.001) {
          issues.push(
            `Part ${i + 1} (${a.part.name}) & Part ${j + 1} (${b.part.name}): gap ${dist.toFixed(2)}mm must be at least Ø${number(requiredGap)}mm bit diameter to avoid cutting a neighbor shorter.`,
          );
        }
      }
    }
  }
  if (issues.length) return { program: "", issues: [...new Set(issues)], moves: [] };

  let outputPaths = profile.controller === "artcam-atc"
    ? paths.filter((path) => path.toolNumber === options.toolNumber)
    : paths;
  // Determine initial spindle position in sheet coordinates for nearest-hole start
  const sheetStartCursor: [number, number] = (() => {
    if (profile.controller === "syntec-atc") {
      const hx = options.machineHomeX ?? profile.homeX ?? 0;
      const hy = options.machineHomeY ?? profile.homeY ?? 0;
      return [
        setup.origin.includes("right") ? setup.stockWidth - hx : hx,
        setup.origin.includes("top") ? setup.stockHeight - hy : hy,
      ];
    }
    return [
      setup.origin.includes("right") ? setup.stockWidth : 0,
      setup.origin.includes("top") ? setup.stockHeight : 0,
    ];
  })();
  const requestedOrder = options.partOrder ?? cncSheetPartOrder(sheet);
  const lastPartIdx = requestedOrder.at(-1);
  const lastProfileId = lastPartIdx != null ? `part-${lastPartIdx + 1}-part-profile` : undefined;
  if (profile.controller === "syntec-atc") {
    // Syntec ATC: always order drill holes globally by nearest neighbor per tool,
    // while preserving printed piece-number order for outer profile cuts.
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup.origin, sheetStartCursor);
  } else if (options.optimizeRapids === true) {
    outputPaths = optimizeSheetPathOrder(outputPaths, setup.origin, lastProfileId, sheetStartCursor);
  } else {
    outputPaths = optimizeSheetHolesOnly(outputPaths, setup.origin, sheetStartCursor);
  }
  const pieceNumbersByPartIndex = Object.fromEntries(
    sheet.placed.map((placed, index) => [index, Number.isFinite(placed.part.partNumber) ? placed.part.partNumber! : null]),
  );
  const slowLastPartProfileId = options.slowLastPartCutEnabled === true ? lastProfileId : undefined;
  return renderProgram(
    sheetPart,
    profile,
    setup,
    { ...options, pieceNumbersByPartIndex, slowLastPartProfileId },
    outputPaths,
    0,
    0,
  );
}

function pathAnchorPoints(path: Toolpath, origin: ToolpathSetup["origin"]): { start: [number, number]; end: [number, number] } {
  if (path.center && path.radius === 0) {
    return { start: path.center, end: path.center };
  }
  const pts = conventionalCutPoints(path, contourPoints(path), origin);
  if (!pts.length) return { start: [0, 0], end: [0, 0] };
  return { start: pts[0], end: pts[pts.length - 1] };
}

function holeFeatureKey(path: Toolpath): string {
  const m = path.id.match(/^((?:part-\d+-)?hole-\d+)-(?:ring-\d+|center)$/);
  return m ? `${path.toolNumber}:hole:${m[1]}` : `${path.toolNumber}:path:${path.id}`;
}

function orderHoleUnitsNearest(
  holes: Toolpath[],
  origin: ToolpathSetup["origin"],
  startCursor: [number, number],
): { ordered: Toolpath[]; endCursor: [number, number] } {
  if (holes.length <= 1) {
    const endCursor = holes.length === 1 ? pathAnchorPoints(holes[0], origin).end : startCursor;
    return { ordered: holes.slice(), endCursor };
  }
  const groups = new Map<string, Toolpath[]>();
  for (const h of holes) {
    const key = holeFeatureKey(h);
    const list = groups.get(key);
    if (list) list.push(h);
    else groups.set(key, [h]);
  }
  const units = Array.from(groups.values());
  const { ordered, endCursor } = orderItemsNearestNeighbor(
    units,
    startCursor,
    (unit) => {
      const first = unit[0];
      return first.center ?? pathAnchorPoints(first, origin).start;
    },
    (unit) => {
      const last = unit[unit.length - 1];
      return last.center ?? pathAnchorPoints(last, origin).end;
    },
  );
  return { ordered: ordered.flat(), endCursor };
}

/**
 * Reorders ONLY drill/hole operations globally by nearest neighbor per tool while
 * preserving exact ordering for grooves, cutouts, and outer profile cuts (e.g. Syntec piece-number order).
 */
function optimizeSheetHolesOnly(
  paths: Toolpath[],
  origin: ToolpathSetup["origin"],
  startCursor: [number, number],
): Toolpath[] {
  const out: Toolpath[] = [];
  let cursor: [number, number] = [startCursor[0], startCursor[1]];
  let i = 0;
  while (i < paths.length) {
    const p = paths[i];
    if (p.kind !== "hole") {
      out.push(p);
      cursor = pathAnchorPoints(p, origin).end;
      i++;
      continue;
    }
    const toolNum = p.toolNumber;
    const isScrew = p.id.startsWith("sheet-screw-hole-");
    const run: Toolpath[] = [];
    while (
      i < paths.length &&
      paths[i].kind === "hole" &&
      paths[i].toolNumber === toolNum &&
      paths[i].id.startsWith("sheet-screw-hole-") === isScrew
    ) {
      run.push(paths[i]);
      i++;
    }
    const { ordered, endCursor } = orderHoleUnitsNearest(run, origin, cursor);
    out.push(...ordered);
    cursor = endCursor;
  }
  return out;
}

function optimizeSheetPathOrder(
  paths: Toolpath[],
  origin: ToolpathSetup["origin"],
  lastProfileId?: string,
  startCursor: [number, number] = [0, 0],
): Toolpath[] {
  const screwHoles = paths.filter((p) => p.id.startsWith("sheet-screw-hole-"));
  const rest = paths.filter((p) => !p.id.startsWith("sheet-screw-hole-"));
  const ordered: Toolpath[] = [];
  let cursor: [number, number] = [startCursor[0], startCursor[1]];

  const pickNearest = (pool: Toolpath[], pinnedLastId?: string) => {
    const remaining = [...pool];
    let pinned: Toolpath | undefined;
    if (pinnedLastId) {
      const idx = remaining.findIndex((p) => p.id === pinnedLastId);
      if (idx >= 0) pinned = remaining.splice(idx, 1)[0];
    }
    const { ordered: sorted, endCursor } = orderItemsNearestNeighbor(
      remaining,
      cursor,
      (p) => pathAnchorPoints(p, origin).start,
      (p) => pathAnchorPoints(p, origin).end,
    );
    ordered.push(...sorted);
    cursor = endCursor;
    if (pinned) {
      ordered.push(pinned);
      cursor = pathAnchorPoints(pinned, origin).end;
    }
  };

  // Only hoist screw holes before `rest` when doing so doesn't split another tool phase (e.g. Izzat V-bit before T5).
  const firstHolePath = rest.find((p) => p.kind === "hole");
  const firstNonScrewTool = rest[0]?.toolNumber;
  const screwCanHoist =
    screwHoles.length > 0 &&
    screwHoles.every((sp) => {
      const appearsInRest = rest.some((rp) => rp.toolNumber === sp.toolNumber);
      if (!appearsInRest) return true;
      return firstNonScrewTool === sp.toolNumber || (!firstHolePath && rest[0]?.kind !== "hole");
    });

  const mergedScrewByTool = new Map<number, Toolpath[]>();
  if (screwCanHoist) {
    const { ordered: sortedScrews, endCursor } = orderHoleUnitsNearest(screwHoles, origin, cursor);
    ordered.push(...sortedScrews);
    cursor = endCursor;
  } else {
    for (const sp of screwHoles) {
      const list = mergedScrewByTool.get(sp.toolNumber) ?? [];
      list.push(sp);
      mergedScrewByTool.set(sp.toolNumber, list);
    }
  }
  const kinds: Toolpath["kind"][] = ["hole", "groove", "cutout", "profile"];
  for (const kind of kinds) {
    const bucket = rest.filter((p) => p.kind === kind);
    const extraTools = kind === "hole" ? [...mergedScrewByTool.keys()].filter((tn) => !bucket.some((p) => p.toolNumber === tn)) : [];
    if (!bucket.length && !extraTools.length) continue;
    const toolOrder: number[] = [];
    for (const p of bucket) {
      if (!toolOrder.includes(p.toolNumber)) toolOrder.push(p.toolNumber);
    }
    for (const tn of extraTools) toolOrder.push(tn);
    for (let ti = 0; ti < toolOrder.length; ti++) {
      const tn = toolOrder[ti];
      const sub = bucket.filter((p) => p.toolNumber === tn);
      const mergedScrews = kind === "hole" ? mergedScrewByTool.get(tn) ?? [] : [];
      if (kind === "hole") {
        const combined = mergedScrews.length ? [...mergedScrews, ...sub] : sub;
        const { ordered: sortedHoles, endCursor } = orderHoleUnitsNearest(combined, origin, cursor);
        ordered.push(...sortedHoles);
        cursor = endCursor;
        mergedScrewByTool.delete(tn);
      } else {
        const pinId = kind === "profile" && lastProfileId && sub.some((p) => p.id === lastProfileId)
          ? lastProfileId
          : undefined;
        pickNearest(sub, pinId);
      }
    }
  }
  return ordered;
}

interface PassStep {
  passDepth: number;
  useTabs: boolean;
}

function buildPassSchedule(
  path: Toolpath,
  depth: number,
  stepDown: number,
  options: CncProgramOptions,
  isArtcamReference: boolean,
  pointCount: number,
): PassStep[] {
  const isTabbedCapable =
    path.kind !== "hole" &&
    (!isArtcamReference || path.kind === "profile") &&
    path.closed &&
    pointCount > 2;
  const holdDownMode = options.holdDownMode ?? "none";
  const onionSkin = options.onionSkinMm ?? 0;

  if (
    path.kind === "profile" &&
    isTabbedCapable &&
    (holdDownMode === "onion-skin" || holdDownMode === "both") &&
    Number.isFinite(onionSkin) &&
    onionSkin > 0 &&
    onionSkin < depth
  ) {
    const roughDepth = depth - onionSkin;
    const roughDepths = computeEqualStepDownDepths(roughDepth, stepDown);
    const schedule: PassStep[] = roughDepths.map((passDepth) => ({ passDepth, useTabs: false }));
    schedule.push({ passDepth: depth, useTabs: holdDownMode === "both" });
    return schedule;
  }

  const depths = computeEqualStepDownDepths(depth, stepDown);
  return depths.map((passDepth, index) => ({
    passDepth,
    useTabs: (holdDownMode === "tabs" || holdDownMode === "both") && isTabbedCapable && index === depths.length - 1,
  }));
}

function buildRampPrefix(
  sheetPts: [number, number][],
  rampLength: number,
): { rampPts: [number, number][]; rampDistances: number[]; rampEndIndex: number; remainingStartDist: number } {
  const dists = cumulativeDistances(sheetPts);
  const totalLen = dists[dists.length - 1] ?? 0;
  if (sheetPts.length < 2 || totalLen <= 1e-6) {
    return { rampPts: sheetPts.slice(0, 1), rampDistances: [0], rampEndIndex: 0, remainingStartDist: 0 };
  }
  const target = Math.max(0.5, Math.min(rampLength, totalLen));
  const rampPts: [number, number][] = [sheetPts[0]];
  const rampDistances: number[] = [0];
  let endIndex = 1;
  for (let i = 1; i < sheetPts.length; i++) {
    if (dists[i] <= target + 1e-6) {
      rampPts.push(sheetPts[i]);
      rampDistances.push(dists[i]);
      endIndex = i;
      if (Math.abs(dists[i] - target) <= 1e-6) break;
    } else {
      const segLen = dists[i] - dists[i - 1];
      const ratio = segLen > 0 ? (target - dists[i - 1]) / segLen : 1;
      const ix = sheetPts[i - 1][0] + (sheetPts[i][0] - sheetPts[i - 1][0]) * ratio;
      const iy = sheetPts[i - 1][1] + (sheetPts[i][1] - sheetPts[i - 1][1]) * ratio;
      rampPts.push([ix, iy]);
      rampDistances.push(target);
      endIndex = i - 1;
      break;
    }
  }
  return { rampPts, rampDistances, rampEndIndex: endIndex, remainingStartDist: rampDistances[rampDistances.length - 1] };
}

function renderProgram(
  part: Part,
  profile: MachineToolProfile,
  setup: ToolpathSetup,
  options: CncProgramOptions,
  paths: Toolpath[],
  stockLeft: number,
  stockBottom: number,
): CncProgramResult {
  const activeCutTool = profile.tools.find((tool) => tool.toolNumber === profile.activeCutToolNumber);
  if (!activeCutTool) return { program: "", issues: ["The active cutting tool is not configured."], moves: [] };
  const toolRuns: { toolNumber: number; paths: Toolpath[] }[] = [];
  for (const path of paths) {
    const currentRun = toolRuns.at(-1);
    if (currentRun?.toolNumber === path.toolNumber) currentRun.paths.push(path);
    else toolRuns.push({ toolNumber: path.toolNumber, paths: [path] });
  }
  const isArtcamReference = profile.controller === "artcam-atc";
  const isSyntec = profile.controller === "syntec-atc";
  const isBottomReferenced =
    isWorkshopLockedBottomZProfile(profile) || ((isArtcamReference || isSyntec) && options.materialZZero !== "top");
  const workOffset: CncWorkOffset = options.workOffset ?? "G54";
  const parkMode: CncParkMode = options.parkMode ?? "safe-z";
  const vacuumControl = options.vacuumControl === true && !isSyntec;
  const emitMetricG21 = options.emitMetricG21 === true;
  const useCannedDrill = options.useCannedDrill === true;
  const rampEnabled = options.rampEnabled === true;
  const rampLengthMm = Math.max(2, Math.min(80, options.rampLengthMm ?? 20));
  const exactStopG61 = options.exactStopG61 === true;
  const useArcForAllPosts = true;
  const clearanceTopRel = isBottomReferenced ? setup.safeZ - setup.stockThickness : setup.safeZ;
  const machineHomeX = options.machineHomeX ?? profile.homeX ?? 0;
  const machineHomeY = options.machineHomeY ?? profile.homeY ?? 3050;
  const machineParkZ = options.machineParkZ ?? profile.parkZ ?? 120;

  const firstTool = toolRuns[0] && profile.tools.find((candidate) => candidate.toolNumber === toolRuns[0].toolNumber);
  if (isArtcamReference && (!options.toolNumber || toolRuns.length !== 1 || !firstTool)) {
    return { program: "", issues: ["ArtCAM-reference output requires exactly one configured tool per file."], moves: [] };
  }

  const lines: string[] = [];
  const moves: CncSimMove[] = [];
  let curPos: [number, number, number] = [0, 0, clearanceTopRel];
  const toolMetaByNumber = new Map(profile.tools.map((t) => [t.toolNumber, t]));

  const emitLine = (text: string) => {
    lines.push(text);
    return lines.length; // 1-based line index
  };

  const recordMove = (
    lineNumber: number,
    spec: {
      kind: CncSimMove["kind"];
      operationKind: CncSimMove["operationKind"];
      operationId: string;
      toolNumber: number;
      toolDiameter: number;
      passNumber: number;
      totalPasses: number;
      to: [number, number, number];
      feedRate: number;
    },
  ) => {
    const from: [number, number, number] = [curPos[0], curPos[1], curPos[2]];
    const to: [number, number, number] = [spec.to[0], spec.to[1], spec.to[2]];
    const distanceMm = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const toolMeta = toolMetaByNumber.get(spec.toolNumber);
    moves.push({
      lineNumber,
      kind: spec.kind,
      operationKind: spec.operationKind,
      operationId: spec.operationId,
      toolNumber: spec.toolNumber,
      toolDiameter: spec.toolDiameter,
      ...(toolMeta?.toolShape ? { toolShape: toolMeta.toolShape } : {}),
      ...(toolMeta?.includedAngleDeg ? { includedAngleDeg: toolMeta.includedAngleDeg } : {}),
      passNumber: spec.passNumber,
      totalPasses: spec.totalPasses,
      from,
      to,
      feedRate: spec.feedRate,
      distanceMm,
    });
    curPos = to;
  };

  const emitArcSubMoves = (
    lineNumber: number,
    center: [number, number],
    fromPt: [number, number],
    toPt: [number, number],
    fromZ: number,
    toZ: number,
    clockwise: boolean,
    opKind: CncSimMove["operationKind"],
    opId: string,
    toolNumber: number,
    toolDiameter: number,
    passNumber: number,
    totalPasses: number,
    feedRate: number,
  ) => {
    const r = Math.hypot(fromPt[0] - center[0], fromPt[1] - center[1]);
    const a1 = Math.atan2(fromPt[1] - center[1], fromPt[0] - center[0]);
    let a2 = Math.atan2(toPt[1] - center[1], toPt[0] - center[0]);
    if (clockwise) {
      while (a2 >= a1 - 1e-6) a2 -= Math.PI * 2;
    } else {
      while (a2 <= a1 + 1e-6) a2 += Math.PI * 2;
    }
    const steps = 16;
    const isRamp = toZ < fromZ - 1e-5;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const ang = a1 + (a2 - a1) * t;
      const px = s === steps ? toPt[0] : center[0] + Math.cos(ang) * r;
      const py = s === steps ? toPt[1] : center[1] + Math.sin(ang) * r;
      const pz = fromZ + (toZ - fromZ) * t;
      recordMove(lineNumber, {
        kind: isRamp ? "ramp" : "cut",
        operationKind: opKind,
        operationId: opId,
        toolNumber,
        toolDiameter,
        passNumber,
        totalPasses,
        to: [px, py, pz],
        feedRate,
      });
    }
  };

  if (isArtcamReference && firstTool) {
    emitLine(`(CNC-PRO ${controllerName(profile.controller)} program - single tool)`);
    emitLine(`(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`);
    emitLine(`(XY work zero: ${setup.origin}; Z0: bottom of stock; verify ${workOffset} setup)`);
    emitLine(`(Verify the controller, tool length offset, spindle direction, workholding and clearances before cycle start)`);
    if (emitMetricG21) emitLine("G21");
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
    emitLine(`T${firstTool.toolNumber}`);
    emitLine(`G43 H${firstTool.toolNumber}`);
    emitLine(`(TOOL NUMBER:${firstTool.toolNumber}) (${firstTool.diameter.toFixed(3)} mm dia. ${safeComment(firstTool.name)})`);
    emitLine(`G0 Z${artcamNumber(setup.safeZ)}`);
    emitLine(`M3 S${artcamNumber(firstTool.spindleSpeed > 0 ? firstTool.spindleSpeed : profile.spindleSpeed)}`);
    if (vacuumControl) emitLine("M8");
  } else if (isSyntec) {
    emitLine(`(${safeComment(part.name)})`);
    emitLine(`(STOCK) (X=${setup.stockWidth.toFixed(3)}, Y=${setup.stockHeight.toFixed(3)}, Z=${setup.stockThickness.toFixed(3)})`);
    emitLine(`G90 G80 ${workOffset}`);
    if (exactStopG61) emitLine("G61");
  } else {
    emitLine(`(CNC-PRO ${controllerName(profile.controller)} program)`);
    emitLine(`(${safeComment(part.cabName)} - ${safeComment(part.name)})`);
    emitLine(`(Units: mm; XY work zero: ${setup.origin}; Z0: top of stock)`);
    emitLine(`(Verify tooling, work offsets, workholding, spindle direction and clearances before cycle start)`);
    emitLine("G21");
    emitLine("G90");
    emitLine("G17");
    emitLine("G94");
    emitLine(workOffset);
    if (exactStopG61) emitLine("G61");
    emitLine(`G0 Z${number(setup.safeZ)}`);
  }

  let directionCommentAdded = false;
  for (const [runIndex, { toolNumber, paths: toolPaths }] of toolRuns.entries()) {
    const tool = profile.tools.find((candidate) => candidate.toolNumber === toolNumber) ?? activeCutTool;
    const spindleSpeed = tool.spindleSpeed > 0 ? tool.spindleSpeed : profile.spindleSpeed;
    const rapidRate = profile.rapidRate > 0 ? profile.rapidRate : 6000;

    if (isArtcamReference) {
      if (toolNumber !== options.toolNumber) return { program: "", issues: ["ArtCAM-reference output cannot mix tools in one file."], moves: [] };
    } else if (isSyntec) {
      if (runIndex > 0) {
        const rLine = emitLine(`G0 Z${artcamNumber(machineParkZ)}`);
        recordMove(rLine, {
          kind: "retract",
          operationKind: "system",
          operationId: `tool-change-${toolNumber}`,
          toolNumber,
          toolDiameter: tool.diameter,
          passNumber: 1,
          totalPasses: 1,
          to: [curPos[0], curPos[1], machineParkZ],
          feedRate: rapidRate,
        });
        emitLine("M5");
        emitLine("G49");
      }
      emitLine(`T${toolNumber}`);
      emitLine(`(TOOL NUMBER:${toolNumber}) (${safeComment(tool.name)})`);
      emitLine(`G43 H${toolNumber}`);
      if (runIndex === 0) {
        emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)} M3 S${Math.round(spindleSpeed)}`);
      } else {
        const homeLine = emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)}`);
        recordMove(homeLine, {
          kind: "rapid",
          operationKind: "system",
          operationId: `tool-change-home-${toolNumber}`,
          toolNumber,
          toolDiameter: tool.diameter,
          passNumber: 1,
          totalPasses: 1,
          to: [machineHomeX, machineHomeY, machineParkZ],
          feedRate: rapidRate,
        });
        emitLine(`M3 S${Math.round(spindleSpeed)}`);
      }
    } else {
      emitLine("");
      emitLine(`(Tool T${toolNumber}: ${safeComment(tool.name)} dia ${number(tool.diameter)} mm)`);
      if (vacuumControl && runIndex > 0) emitLine("M9");
      emitLine("M5");
      if (profile.controller === "grbl") {
        emitLine(`M0 (Install T${toolNumber} - ${safeComment(tool.name)} - then resume)`);
      } else {
        emitLine(`T${toolNumber} M6`);
      }
      emitLine(`S${number(spindleSpeed)} M3`);
      emitLine("G4 P2");
      if (vacuumControl) emitLine("M8");
    }

    const format = isSyntec || isArtcamReference || isBottomReferenced ? artcamNumber : number;
    const clearanceZ = format(setup.safeZ);
    const plungeFeedStr = isSyntec ? String(Math.round(tool.plungeRate)) : format(tool.plungeRate);
    const cutFeedStr = isSyntec ? String(Math.round(tool.feedRate)) : format(tool.feedRate);
    const zCoord = (topRelDepth: number) =>
      isBottomReferenced
        ? artcamNumber(Math.max(0, setup.stockThickness + topRelDepth))
        : isSyntec || isArtcamReference
          ? artcamNumber(topRelDepth)
          : number(topRelDepth);

    // Group consecutive concentric rings/passes belonging to the same parent feature
    // (ArtCAM 2018 Offset Area Clearance: clear each Z layer inside-out with XY step-overs
    // at cut depth and direct Z plunges between layers, retracting to safe Z only once at exit).
    const areaClearanceGroupKey = (candidate: Toolpath): string | null => {
      const grooveMatch = candidate.id.match(/^((?:part-\d+-)?groove-\d+)-pass-\d+$/);
      if (grooveMatch) return `${candidate.toolNumber}:groove:${grooveMatch[1]}`;
      const holeMatch = candidate.id.match(/^((?:part-\d+-)?hole-\d+)-(?:ring-\d+|center)$/);
      if (holeMatch) return `${candidate.toolNumber}:hole:${holeMatch[1]}`;
      return null;
    };

    const featureGroups: Toolpath[][] = [];
    for (const candidate of toolPaths) {
      const gKey = areaClearanceGroupKey(candidate);
      const prevGroup = featureGroups.at(-1);
      if (gKey && prevGroup && areaClearanceGroupKey(prevGroup[0]) === gKey) {
        prevGroup.push(candidate);
      } else {
        featureGroups.push([candidate]);
      }
    }

    for (const group of featureGroups) {
      const leadPath = group[0]!;
      const groupDepth = Math.max(...group.map((p) => pathDepth(part, p, options)));
      const stepDown = tool.maxStepDown;
      if (!Number.isFinite(groupDepth) || groupDepth <= 0 || !Number.isFinite(stepDown) || stepDown <= 0) {
        return { program: "", issues: [`${leadPath.id}: operation depth and tool step-down must be positive finite values.`], moves: [] };
      }

      const preparedSubPaths = group
        .map((subPath) => {
          const pts = conventionalCutPoints(subPath, contourPoints(subPath), setup.origin);
          return { subPath, rawSheetPts: pts };
        })
        .filter((entry) => entry.rawSheetPts.length > 0);
      if (!preparedSubPaths.length) continue;

      if (!directionCommentAdded) {
        emitLine("(Cut direction: conventional; external profiles CCW, internal contours CW)");
        directionCommentAdded = true;
      }

      const isMultiRing = preparedSubPaths.length > 1;
      const singleEntry = preparedSubPaths[0]!;
      const isSingleDirectDrill = !isMultiRing && singleEntry.subPath.kind === "hole" && singleEntry.subPath.radius === 0;

      const isClampPilotDrill =
        singleEntry.subPath.id.startsWith("sheet-screw-hole-") && singleEntry.subPath.markerDiameter != null;
      if (isSingleDirectDrill && useCannedDrill && !isClampPilotDrill) {
        const path = singleEntry.subPath;
        const sheetPt = singleEntry.rawSheetPts[0];
        const mPt = xyAtOrigin(sheetPt, setup, stockLeft, stockBottom);
        const rTopRel = Math.min(clearanceTopRel, 2);
        const rZ = zCoord(rTopRel);
        const targetZ = zCoord(-groupDepth);

        emitLine("");
        emitLine(`(${safeComment(path.kind)}: ${safeComment(path.id)})`);
        const ownerNumber = Number(path.id.match(/^part-(\d+)-/)?.[1]);
        const pieceNumber = ownerNumber > 0 ? options.pieceNumbersByPartIndex?.[ownerNumber - 1] : null;
        if (pieceNumber != null && Number.isFinite(pieceNumber)) emitLine(`(PIECE NUMBER: ${pieceNumber})`);

        const lClear = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lClear, {
          kind: "retract", operationKind: path.kind, operationId: path.id,
          toolNumber, toolDiameter: path.toolDiameter, passNumber: 1, totalPasses: 1,
          to: [curPos[0], curPos[1], clearanceTopRel], feedRate: rapidRate,
        });
        const lRapid = emitLine(`G0 X${format(mPt[0])} Y${format(mPt[1])}`);
        recordMove(lRapid, {
          kind: "rapid", operationKind: path.kind, operationId: path.id,
          toolNumber, toolDiameter: path.toolDiameter, passNumber: 1, totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], clearanceTopRel], feedRate: rapidRate,
        });

        const isPeck = groupDepth > stepDown + 1e-5;
        const drillLine = isPeck
          ? `G83 X${format(mPt[0])} Y${format(mPt[1])} Z${targetZ} R${rZ} Q${format(stepDown)} F${plungeFeedStr}`
          : `G81 X${format(mPt[0])} Y${format(mPt[1])} Z${targetZ} R${rZ} F${plungeFeedStr}`;
        const lDrill = emitLine(drillLine);
        recordMove(lDrill, {
          kind: "plunge", operationKind: path.kind, operationId: path.id,
          toolNumber, toolDiameter: path.toolDiameter, passNumber: 1, totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], -groupDepth], feedRate: tool.plungeRate,
        });
        recordMove(lDrill, {
          kind: "retract", operationKind: path.kind, operationId: path.id,
          toolNumber, toolDiameter: path.toolDiameter, passNumber: 1, totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], rTopRel], feedRate: rapidRate,
        });
        emitLine("G80");
        const lExit = emitLine(`G0 Z${clearanceZ}`);
        recordMove(lExit, {
          kind: "retract", operationKind: path.kind, operationId: path.id,
          toolNumber, toolDiameter: path.toolDiameter, passNumber: 1, totalPasses: 1,
          to: [sheetPt[0], sheetPt[1], clearanceTopRel], feedRate: rapidRate,
        });
        continue;
      }

      const isSlowLastProfile = Boolean(
        options.slowLastPartProfileId &&
        leadPath.kind === "profile" &&
        leadPath.id === options.slowLastPartProfileId,
      );
      const activeCutFeed = isSlowLastProfile
        ? Math.max(1, isSyntec ? Math.round(tool.feedRate / 3) : Math.round((tool.feedRate / 3) * 100) / 100)
        : tool.feedRate;
      const activeCutFeedStr = isSlowLastProfile
        ? (isSyntec ? String(Math.round(activeCutFeed)) : format(activeCutFeed))
        : cutFeedStr;

      emitLine("");
      if (leadPath.id.startsWith("sheet-screw-hole-") && leadPath.markerDiameter != null) {
        emitLine(
          `(clamp-pilot: ${safeComment(leadPath.id)} marker Ø${number(leadPath.markerDiameter)}mm · pilot Ø${number(leadPath.toolDiameter)}mm x ${number(groupDepth)}mm)`,
        );
      } else {
        emitLine(`(${safeComment(leadPath.kind)}: ${safeComment(leadPath.id)})`);
      }
      const leadOwnerNumber = Number(leadPath.id.match(/^part-(\d+)-/)?.[1]);
      const leadPieceNumber = leadOwnerNumber > 0 ? options.pieceNumbersByPartIndex?.[leadOwnerNumber - 1] : null;
      if (leadPieceNumber != null && Number.isFinite(leadPieceNumber)) emitLine(`(PIECE NUMBER: ${leadPieceNumber})`);
      if (isSlowLastProfile) emitLine(`(last-part-slow-feed: F${activeCutFeedStr})`);

      const isSyntecDirectDrill =
        isSyntec &&
        !isMultiRing &&
        singleEntry.subPath.kind === "hole" &&
        singleEntry.subPath.radius === 0;
      const schedule = isSyntecDirectDrill
        ? [{ passDepth: groupDepth, useTabs: false }]
        : isMultiRing
          ? computeEqualStepDownDepths(groupDepth, stepDown).map((passDepth) => ({ passDepth, useTabs: false }))
          : buildPassSchedule(singleEntry.subPath, groupDepth, stepDown, options, isArtcamReference, singleEntry.rawSheetPts.length);
      const totalPasses = schedule.length;
      const emittedSubComments = new Set<string>([leadPath.id]);

      const machToSheet = ([mx, my]: [number, number]): [number, number] => [
        stockLeft + (setup.origin.includes("right") ? setup.stockWidth - mx : mx),
        stockBottom + (setup.origin.includes("top") ? setup.stockHeight - my : my),
      ];
      const isSyntecQuadHole = (candidate: Toolpath) =>
        isSyntec && candidate.kind === "hole" && Boolean(candidate.center) && candidate.radius != null && candidate.radius > 0;
      const syntecHoleQuadWaypoints = (centerMach: [number, number], radius: number): [number, number][] => {
        const startPt: [number, number] = [
          centerMach[0] - radius * Math.SQRT1_2,
          centerMach[1] - radius * Math.SQRT1_2,
        ];
        return [
          startPt, // ~225° entry lead-in
          [centerMach[0], centerMach[1] - radius], // 270° bottom
          [centerMach[0] + radius, centerMach[1]], // 0° right
          [centerMach[0], centerMach[1] + radius], // 90° top
          [centerMach[0] - radius, centerMach[1]], // 180° left
          startPt, // overlap back to ~225° to eliminate witness nib
        ];
      };

      // Entry rapid at safe Z happens ONCE for the entire feature.
      const entrySheetPt: [number, number] = isSyntecQuadHole(singleEntry.subPath)
        ? machToSheet(
            syntecHoleQuadWaypoints(
              xyAtOrigin(singleEntry.subPath.center!, setup, stockLeft, stockBottom),
              singleEntry.subPath.radius!,
            )[0],
          )
        : singleEntry.rawSheetPts[0];
      const entryMachPt = xyAtOrigin(entrySheetPt, setup, stockLeft, stockBottom);
      const lEntryClear = emitLine(`G0 Z${clearanceZ}`);
      recordMove(lEntryClear, {
        kind: "retract", operationKind: leadPath.kind, operationId: leadPath.id,
        toolNumber, toolDiameter: leadPath.toolDiameter, passNumber: 1, totalPasses,
        to: [curPos[0], curPos[1], clearanceTopRel], feedRate: rapidRate,
      });
      const lEntryRapid = emitLine(`G0 X${format(entryMachPt[0])} Y${format(entryMachPt[1])}`);
      recordMove(lEntryRapid, {
        kind: "rapid", operationKind: leadPath.kind, operationId: leadPath.id,
        toolNumber, toolDiameter: leadPath.toolDiameter, passNumber: 1, totalPasses,
        to: [entrySheetPt[0], entrySheetPt[1], clearanceTopRel], feedRate: rapidRate,
      });

      let prevPassDepth = 0;
      let lastToolX = entrySheetPt[0];
      let lastToolY = entrySheetPt[1];
      let lastToolDepth = 0;
      let lastOpKind: Toolpath["kind"] = leadPath.kind;
      let lastOpId = leadPath.id;

      for (let passIdx = 0; passIdx < totalPasses; passIdx++) {
        const passNumber = passIdx + 1;
        const { passDepth, useTabs } = schedule[passIdx];
        const cutZ = zCoord(-passDepth);

        for (let subIdx = 0; subIdx < preparedSubPaths.length; subIdx++) {
          const { subPath: path, rawSheetPts: baseSheetPts } = preparedSubPaths[subIdx];
          if (!emittedSubComments.has(path.id)) {
            emitLine(`(${safeComment(path.kind)}: ${safeComment(path.id)})`);
            emittedSubComments.add(path.id);
          }

          const shouldReverseOpenPass = !isMultiRing && !path.closed && passIdx % 2 === 1;
          const rawSheetPts = shouldReverseOpenPass ? [...baseSheetPts].reverse() : baseSheetPts;
          const originalDistances = cumulativeDistances(rawSheetPts);
          const contourLength = originalDistances[originalDistances.length - 1];
          const tabCenters = Array.from({ length: options.tabCount }, (_, index) => (index + 0.5) * contourLength / options.tabCount);
          const distances = useTabs ? contourBreaks(rawSheetPts, options.tabCount, options.tabWidth) : originalDistances;
          const sheetPassPts = useTabs ? distances.map((distance) => pointAtDistance(rawSheetPts, distance)) : rawSheetPts;
          const xy = sheetPassPts.map((point) => xyAtOrigin(point, setup, stockLeft, stockBottom));

          const quadHoleMode = isSyntecQuadHole(path) && !useTabs;
          const quadCenterMach = quadHoleMode ? xyAtOrigin(path.center!, setup, stockLeft, stockBottom) : undefined;
          const quadWaypoints = quadHoleMode && quadCenterMach ? syntecHoleQuadWaypoints(quadCenterMach, path.radius!) : undefined;
          const startMach = quadWaypoints ? quadWaypoints[0] : xy[0];
          const startSheet = quadWaypoints ? machToSheet(quadWaypoints[0]) : sheetPassPts[0];
          const isDirectDrill = path.kind === "hole" && path.radius === 0;
          const useArc = useArcForAllPosts && path.center && path.radius != null && path.radius > 0 && !useTabs;

          // Transition inside cleared area in XY at cut depth (zero positive-Z retracts).
          const needXYMove = Math.hypot(startSheet[0] - lastToolX, startSheet[1] - lastToolY) > 1e-4;
          if (passIdx > 0 || subIdx > 0) {
            if (needXYMove) {
              const linkZTopRel = -lastToolDepth;
              const lLink = emitLine(`G1 X${format(startMach[0])} Y${format(startMach[1])} F${activeCutFeedStr}`);
              recordMove(lLink, {
                kind: "cut", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [startSheet[0], startSheet[1], linkZTopRel], feedRate: activeCutFeed,
              });
              lastToolX = startSheet[0];
              lastToolY = startSheet[1];
            }
          }

          if (isDirectDrill) {
            if (isSyntec && lastToolDepth === 0) {
              const stockTopZ = zCoord(0);
              const lTopRapid = emitLine(`G0 Z${stockTopZ}`);
              recordMove(lTopRapid, {
                kind: "rapid", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [startSheet[0], startSheet[1], 0], feedRate: rapidRate,
              });
            }
            const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
            recordMove(lPlunge, {
              kind: "plunge", operationKind: path.kind, operationId: path.id,
              toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
              to: [startSheet[0], startSheet[1], -passDepth], feedRate: tool.plungeRate,
            });
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }

          // Use helical/line ramp on initial entry into the feature; subsequent rings step over
          // flat at cut depth and subsequent Z layers plunge directly inside the cleared region.
          // Syntec drawer-side groove closed loops and G3 quadrant holes plunge cleanly to cut Z.
          const isSyntecClosedDrawerGroove =
            isSyntec && path.kind === "groove" && path.stage === "groove" && path.closed;
          const useRampHere =
            rampEnabled &&
            !quadHoleMode &&
            !isSyntecClosedDrawerGroove &&
            (!isMultiRing || (passIdx === 0 && subIdx === 0));

          if (useArc) {
            const centerSheet = path.center!;
            const center = quadCenterMach ?? xyAtOrigin(centerSheet, setup, stockLeft, stockBottom);
            const originMirrors = setup.origin.includes("right") !== setup.origin.includes("top");

            if (quadHoleMode && quadWaypoints) {
              // Syntec CCW G3 quadrant circular interpolation with incremental I/J and lead-in overlap
              const sheetClockwise = originMirrors; // machine-space CCW (false) flips to CW when mirrored
              if (Math.abs(lastToolDepth - passDepth) > 1e-5 || (passIdx === 0 && subIdx === 0)) {
                const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
                recordMove(lPlunge, {
                  kind: "plunge", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [startSheet[0], startSheet[1], -passDepth], feedRate: tool.plungeRate,
                });
              }
              for (let qIdx = 1; qIdx < quadWaypoints.length; qIdx++) {
                const prevMach = quadWaypoints[qIdx - 1];
                const nextMach = quadWaypoints[qIdx];
                const qi = center[0] - prevMach[0];
                const qj = center[1] - prevMach[1];
                const feedSuffix = qIdx === 1 ? ` F${activeCutFeedStr}` : "";
                const lQuad = emitLine(
                  `G3 X${format(nextMach[0])} Y${format(nextMach[1])} I${format(qi)} J${format(qj)}${feedSuffix}`,
                );
                emitArcSubMoves(
                  lQuad,
                  centerSheet,
                  machToSheet(prevMach),
                  machToSheet(nextMach),
                  -passDepth,
                  -passDepth,
                  sheetClockwise,
                  path.kind,
                  path.id,
                  toolNumber,
                  path.toolDiameter,
                  passNumber,
                  totalPasses,
                  activeCutFeed,
                );
              }
              lastToolX = startSheet[0];
              lastToolY = startSheet[1];
              lastToolDepth = passDepth;
              lastOpKind = path.kind;
              lastOpId = path.id;
              continue;
            }

            const start = xy[0];
            const oppositeSheet: [number, number] = [centerSheet[0] - path.radius!, centerSheet[1]];
            const opposite = xyAtOrigin(oppositeSheet, setup, stockLeft, stockBottom);
            const clockwise = path.kind !== "profile";
            const sheetClockwise = originMirrors ? !clockwise : clockwise;
            const motion = clockwise ? "G2" : "G3";
            const i1 = center[0] - start[0];
            const j1 = center[1] - start[1];
            const i2 = center[0] - opposite[0];
            const j2 = center[1] - opposite[1];

            if (useRampHere) {
              const entryZTopRel = -prevPassDepth;
              const midZTopRel = -(prevPassDepth + (passDepth - prevPassDepth) / 2);
              if (Math.abs(lastToolDepth - prevPassDepth) > 1e-5 || (passIdx === 0 && subIdx === 0)) {
                const lStartPlunge = emitLine(`G1 Z${zCoord(entryZTopRel)} F${plungeFeedStr}`);
                recordMove(lStartPlunge, {
                  kind: "plunge", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [startSheet[0], startSheet[1], entryZTopRel], feedRate: tool.plungeRate,
                });
              }
              const lHelix1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} Z${zCoord(midZTopRel)} I${format(i1)} J${format(j1)} F${activeCutFeedStr}`,
              );
              emitArcSubMoves(
                lHelix1, centerSheet, startSheet, oppositeSheet, entryZTopRel, midZTopRel,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
              const lHelix2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} Z${cutZ} I${format(i2)} J${format(j2)}`,
              );
              emitArcSubMoves(
                lHelix2, centerSheet, oppositeSheet, startSheet, midZTopRel, -passDepth,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
              const lFlat1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} I${format(i1)} J${format(j1)} F${activeCutFeedStr}`,
              );
              emitArcSubMoves(
                lFlat1, centerSheet, startSheet, oppositeSheet, -passDepth, -passDepth,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
              const lFlat2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} I${format(i2)} J${format(j2)}${isSyntec ? "" : ` F${activeCutFeedStr}`}`,
              );
              emitArcSubMoves(
                lFlat2, centerSheet, oppositeSheet, startSheet, -passDepth, -passDepth,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
            } else {
              if (Math.abs(lastToolDepth - passDepth) > 1e-5 || (passIdx === 0 && subIdx === 0)) {
                const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
                recordMove(lPlunge, {
                  kind: "plunge", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [startSheet[0], startSheet[1], -passDepth], feedRate: tool.plungeRate,
                });
              }
              const lArc1 = emitLine(
                `${motion} X${format(opposite[0])} Y${format(opposite[1])} I${format(i1)} J${format(j1)} F${activeCutFeedStr}`,
              );
              emitArcSubMoves(
                lArc1, centerSheet, startSheet, oppositeSheet, -passDepth, -passDepth,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
              const lArc2 = emitLine(
                `${motion} X${format(start[0])} Y${format(start[1])} I${format(i2)} J${format(j2)}${isSyntec ? "" : ` F${activeCutFeedStr}`}`,
              );
              emitArcSubMoves(
                lArc2, centerSheet, oppositeSheet, startSheet, -passDepth, -passDepth,
                sheetClockwise, path.kind, path.id, toolNumber, path.toolDiameter, passNumber, totalPasses, activeCutFeed,
              );
            }
            lastToolX = startSheet[0];
            lastToolY = startSheet[1];
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }

          if (useRampHere && sheetPassPts.length >= 2) {
            const entryDepth = prevPassDepth;
            if (Math.abs(lastToolDepth - entryDepth) > 1e-5 || (passIdx === 0 && subIdx === 0)) {
              const lStartPlunge = emitLine(`G1 Z${zCoord(-entryDepth)} F${plungeFeedStr}`);
              recordMove(lStartPlunge, {
                kind: "plunge", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [startSheet[0], startSheet[1], -entryDepth], feedRate: tool.plungeRate,
              });
            }
            const { rampPts, rampDistances, rampEndIndex, remainingStartDist } = buildRampPrefix(sheetPassPts, rampLengthMm);
            const rampSpan = Math.max(1e-6, remainingStartDist);

            if (!path.closed) {
              // Zig-zag ramp on open grooves: ramp forward half-way down, ramp back to full depth, then cut full groove flat
              const midDepth = entryDepth + (passDepth - entryDepth) * 0.5;
              for (let i = 1; i < rampPts.length; i++) {
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (midDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${activeCutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz], feedRate: activeCutFeed,
                });
              }
              for (let i = rampPts.length - 2; i >= 0; i--) {
                const frac = 1 - rampDistances[i] / rampSpan;
                const rz = -(midDepth + (passDepth - midDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${activeCutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz], feedRate: activeCutFeed,
                });
              }
              for (let index = 1; index < xy.length; index++) {
                const point = xy[index];
                const sPt = sheetPassPts[index];
                const z = -passDepth;
                if (isSyntec || isArtcamReference || isBottomReferenced) {
                  const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
                  const lc = emitLine(isSyntec && index > 1 ? move : `G1 ${move} F${activeCutFeedStr}`);
                  recordMove(lc, {
                    kind: "cut", operationKind: path.kind, operationId: path.id,
                    toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                    to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(activeCutFeed)}`);
                  recordMove(lc, {
                    kind: "cut", operationKind: path.kind, operationId: path.id,
                    toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                    to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
                  });
                }
              }
              const endPt = sheetPassPts[sheetPassPts.length - 1];
              lastToolX = endPt[0];
              lastToolY = endPt[1];
            } else {
              // Closed contour ramp: ramp down along prefix (observing tabs if final pass), continue rest of loop, then clean initial wedge
              for (let i = 1; i < rampPts.length; i++) {
                const midpoint = ((rampDistances[i - 1] ?? 0) + (rampDistances[i] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const targetDepth = inTab ? Math.max(0, passDepth - options.tabThickness) : passDepth;
                const frac = rampDistances[i] / rampSpan;
                const rz = -(entryDepth + (targetDepth - entryDepth) * frac);
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lr = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(rz)} F${activeCutFeedStr}`);
                recordMove(lr, {
                  kind: "ramp", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], rz], feedRate: activeCutFeed,
                });
              }
              for (let index = rampEndIndex + 1; index < xy.length; index++) {
                const point = xy[index];
                const sPt = sheetPassPts[index];
                const prevDist = index === rampEndIndex + 1 ? Math.max(distances[index - 1] ?? 0, remainingStartDist) : (distances[index - 1] ?? 0);
                const midpoint = (prevDist + (distances[index] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options.tabThickness) : -passDepth;
                if (isSyntec || isArtcamReference || isBottomReferenced) {
                  const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
                  const lc = emitLine(isSyntec && index > rampEndIndex + 1 ? move : `G1 ${move} F${activeCutFeedStr}`);
                  recordMove(lc, {
                    kind: "cut", operationKind: path.kind, operationId: path.id,
                    toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                    to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
                  });
                } else {
                  const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(activeCutFeed)}`);
                  recordMove(lc, {
                    kind: "cut", operationKind: path.kind, operationId: path.id,
                    toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                    to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
                  });
                }
              }
              // Cleanup overlap over initial ramp segment at full depth
              for (let i = 1; i < rampPts.length; i++) {
                const midpoint = ((rampDistances[i - 1] ?? 0) + (rampDistances[i] ?? 0)) / 2;
                const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
                const z = inTab ? -Math.max(0, passDepth - options.tabThickness) : -passDepth;
                const mp = xyAtOrigin(rampPts[i], setup, stockLeft, stockBottom);
                const lc = emitLine(`G1 X${format(mp[0])} Y${format(mp[1])} Z${zCoord(z)} F${activeCutFeedStr}`);
                recordMove(lc, {
                  kind: "cut", operationKind: path.kind, operationId: path.id,
                  toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                  to: [rampPts[i][0], rampPts[i][1], z], feedRate: activeCutFeed,
                });
              }
              const endPt = rampPts[rampPts.length - 1] ?? sheetPassPts[sheetPassPts.length - 1];
              lastToolX = endPt[0];
              lastToolY = endPt[1];
            }
            lastToolDepth = passDepth;
            lastOpKind = path.kind;
            lastOpId = path.id;
            continue;
          }

          if (Math.abs(lastToolDepth - passDepth) > 1e-5 || (passIdx === 0 && subIdx === 0)) {
            const lPlunge = emitLine(`G1 Z${cutZ} F${plungeFeedStr}`);
            recordMove(lPlunge, {
              kind: "plunge", operationKind: path.kind, operationId: path.id,
              toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
              to: [startSheet[0], startSheet[1], -passDepth], feedRate: tool.plungeRate,
            });
          }

          let modalMoveX = startMach[0];
          let modalMoveY = startMach[1];
          let modalMoveZ = -passDepth;
          for (let index = 1; index < xy.length; index++) {
            const point = xy[index];
            const sPt = sheetPassPts[index];
            const midpoint = ((distances[index - 1] ?? 0) + (distances[index] ?? 0)) / 2;
            const inTab = useTabs && tabCenters.some((center) => Math.abs(midpoint - center) <= options.tabWidth / 2 + 1e-8);
            const z = inTab
              ? -Math.max(0, passDepth - options.tabThickness)
              : -passDepth;
            if (isSyntecClosedDrawerGroove) {
              const xChanged = Math.abs(point[0] - modalMoveX) > 1e-5;
              const yChanged = Math.abs(point[1] - modalMoveY) > 1e-5;
              const zChanged = Math.abs(z - modalMoveZ) > 1e-5;
              const parts: string[] = [];
              if (xChanged) parts.push(`X${artcamNumber(point[0])}`);
              if (yChanged) parts.push(`Y${artcamNumber(point[1])}`);
              if (zChanged) parts.push(`Z${zCoord(z)}`);
              const body = parts.length ? parts.join(" ") : `X${artcamNumber(point[0])} Y${artcamNumber(point[1])}`;
              const lc = emitLine(index === 1 ? `G1 ${body} F${activeCutFeedStr}` : ` ${body}`);
              recordMove(lc, {
                kind: "cut", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
              });
              modalMoveX = point[0];
              modalMoveY = point[1];
              modalMoveZ = z;
            } else if (isSyntec || isArtcamReference || isBottomReferenced) {
              const move = `X${artcamNumber(point[0])} Y${artcamNumber(point[1])} Z${zCoord(z)}`;
              const lc = emitLine(isSyntec && index > 1 ? move : `G1 ${move} F${activeCutFeedStr}`);
              recordMove(lc, {
                kind: "cut", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
              });
            } else {
              const lc = emitLine(`G1 X${number(point[0])} Y${number(point[1])} Z${number(z)} F${number(activeCutFeed)}`);
              recordMove(lc, {
                kind: "cut", operationKind: path.kind, operationId: path.id,
                toolNumber, toolDiameter: path.toolDiameter, passNumber, totalPasses,
                to: [sPt[0], sPt[1], z], feedRate: activeCutFeed,
              });
            }
          }
          const endPt = sheetPassPts[sheetPassPts.length - 1];
          lastToolX = endPt[0];
          lastToolY = endPt[1];
          lastToolDepth = passDepth;
          lastOpKind = path.kind;
          lastOpId = path.id;
        }
        prevPassDepth = passDepth;
      }

      // Exit retract to safe Z happens ONCE after all rings and Z layers finish.
      const lOpRetract = emitLine(`G0 Z${clearanceZ}`);
      recordMove(lOpRetract, {
        kind: "retract", operationKind: lastOpKind, operationId: lastOpId,
        toolNumber, toolDiameter: leadPath.toolDiameter, passNumber: totalPasses, totalPasses,
        to: [curPos[0], curPos[1], clearanceTopRel], feedRate: rapidRate,
      });
    }
  }

  emitLine("");
  if (isSyntec) {
    const lEndZ = emitLine(`G0 Z${artcamNumber(machineParkZ)}`);
    recordMove(lEndZ, {
      kind: "retract", operationKind: "system", operationId: "program-end",
      toolNumber: activeCutTool.toolNumber, toolDiameter: activeCutTool.diameter,
      passNumber: 1, totalPasses: 1,       to: [curPos[0], curPos[1], machineParkZ],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6000,
    });
    const lEndHome = emitLine(`G0 X${artcamNumber(machineHomeX)} Y${artcamNumber(machineHomeY)}`);
    recordMove(lEndHome, {
      kind: "rapid",
      operationKind: "system",
      operationId: "program-end-home",
      toolNumber: activeCutTool.toolNumber,
      toolDiameter: activeCutTool.diameter,
      passNumber: 1,
      totalPasses: 1,
      to: [machineHomeX, machineHomeY, machineParkZ],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6000,
    });
    emitLine("M5");
    emitLine("M30");
  } else {
    if (vacuumControl) emitLine("M9");
    emitLine("M5");
    const lEndZ = emitLine(`G0 Z${isArtcamReference ? artcamNumber(setup.safeZ) : number(setup.safeZ)}`);
    recordMove(lEndZ, {
      kind: "retract", operationKind: "system", operationId: "program-end",
      toolNumber: activeCutTool.toolNumber, toolDiameter: activeCutTool.diameter,
      passNumber: 1, totalPasses: 1, to: [curPos[0], curPos[1], clearanceTopRel],
      feedRate: profile.rapidRate > 0 ? profile.rapidRate : 6000,
    });
    if (parkMode === "g28") {
      emitLine("G91 G28 Z0");
      emitLine("G90");
    } else if (parkMode === "g53-z0") {
      emitLine("G53 G0 Z0");
    }
    emitLine("M30");
  }
  if (!isArtcamReference && !isSyntec) emitLine("%");
  return {
    program: lines.join("\n"),
    issues: [],
    moves,
    extension: cncProgramExtension(profile.controller),
  };
}
