import type {
  CncJobToolOverrides,
  CncOperationSpec,
  CncOperationType,
  CncPanelFace,
  CncProjectState,
  CncWorkOffset,
  ExtensionDrillSpindle,
  MachineToolProfile,
  MachineToolSlot,
  Part,
  Settings,
} from "../types";
import { nestSheetEdgeMargins, type PlacedPart, type Sheet } from "./nesting";
import { computeEqualStepDownDepths, offsetPolygon, orderItemsNearestNeighbor, toolpathGeometrySignature, type Toolpath, type ToolpathSetup, type WorkOrigin } from "./toolpath";
import { cncProfileStartNodePoints, conventionalCutPoints, type CncSimMove } from "./gcode";
import {
  CUSTOM_CNC_TOOL_LIBRARY_ID,
  IZZAT_MACHINE_PROFILE_ID,
  MIN_CNC_PLUNGE_RATE,
  QARNAWI_MACHINE_PROFILE_ID,
  findEnabled35mmHingeBoringTool,
  findEnabled4mmFlatRouter,
  findEnabledToolByNumber,
  isIzzatProfile,
  izzatToolPhaseRank,
  isValidMCodeToken,
  resolveAutoCutoutTool,
  resolveAutoGrooveTool,
  resolveAutoHoleTool,
  resolveEffectiveToolFeed,
  resolveEffectiveToolPlunge,
} from "./atcTools";

export function partCanonicalKey(part: Part): string {
  const role = part.panelKey ? `${part.panelKey}:${part.name}` : part.name;
  return `${part.cabId}::${role}::${part.material}`;
}

/**
 * Pick the best tool slot on the machine for a given operation type and feature diameter/width.
 */
export function selectToolForOperation(
  profile: MachineToolProfile,
  opType: CncOperationType,
  featureDiameterOrWidth: number,
  face: CncPanelFace = "top",
  holeKind?: string,
  izzatShelfDrawerChoice?: CncJobToolOverrides["shelfDrawerHoleToolChoice"],
): { tool: MachineToolSlot | null; drillSpindle: ExtensionDrillSpindle | null } {
  const drillUnit = profile.extensionDrillUnit;

  // 1. Extension Drill Unit spindle matching (when enabled on Machine 2 or any drill-block machine)
  if (drillUnit?.enabled) {
    if (face.startsWith("edge-") || opType === "drill-edge") {
      const axisTag =
        face === "edge-left" ? "horizontal-x+" :
        face === "edge-right" ? "horizontal-x-" :
        face === "edge-front" ? "horizontal-y+" : "horizontal-y-";
      const match =
        drillUnit.horizontalSpindles.find((s) => s.enabled && s.orientation === axisTag && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.6) ??
        drillUnit.horizontalSpindles.find((s) => s.enabled && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.6) ??
        drillUnit.horizontalSpindles.find((s) => s.enabled) ?? null;
      if (match) {
        const refDrill = profile.tools.find((t) => t.enabled && t.kind === "drill") ?? profile.tools[0] ?? null;
        return { tool: refDrill, drillSpindle: match };
      }
    }
    if (opType === "drill-hinge" || opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through") {
      const vMatch = drillUnit.verticalSpindles.find(
        (s) => s.enabled && Math.abs(s.diameter - featureDiameterOrWidth) <= 0.5,
      );
      if (vMatch) {
        const refDrill =
          profile.tools.find((t) => t.enabled && t.kind === "drill" && Math.abs(t.diameter - vMatch.diameter) <= 0.5) ??
          profile.tools.find((t) => t.enabled && t.kind === "drill") ??
          profile.tools[0] ?? null;
        return { tool: refDrill, drillSpindle: vMatch };
      }
    }
  }

  const enabled = profile.tools.filter((t) => t.enabled);
  const activeCut =
    enabled.find((t) => t.toolNumber === profile.activeCutToolNumber && t.kind === "router") ??
    enabled.find((t) => t.kind === "router") ??
    profile.tools.find((t) => t.toolNumber === profile.activeCutToolNumber) ??
    profile.tools[0] ??
    null;
  const singleMainToolMode = profile.activeDrillToolNumber === 0 && !drillUnit?.enabled;

  const useAuto4635 =
    !drillUnit?.enabled &&
    (singleMainToolMode || profile.controller === "syntec-atc" || profile.toolLibraryId === CUSTOM_CNC_TOOL_LIBRARY_ID);

  if (opType === "drill-hinge") {
    const hingeTool = findEnabled35mmHingeBoringTool(profile);
    if (hingeTool) return { tool: hingeTool, drillSpindle: null };
    const fourMm = findEnabled4mmFlatRouter(profile);
    if (fourMm) return { tool: fourMm, drillSpindle: null };
    if (activeCut && activeCut.diameter > 0 && activeCut.diameter < featureDiameterOrWidth) {
      return { tool: activeCut, drillSpindle: null };
    }
  }

  if (opType === "drill-shelf" || opType === "drill-blind" || opType === "drill-through") {
    if (useAuto4635) {
      const picked = resolveAutoHoleTool(
        profile,
        featureDiameterOrWidth,
        holeKind,
        activeCut ?? undefined,
        izzatShelfDrawerChoice,
      );
      if (picked) return { tool: picked, drillSpindle: null };
    }
    const exactDrill = enabled.find((t) => t.kind === "drill" && Math.abs(t.diameter - featureDiameterOrWidth) <= 0.35);
    if (exactDrill) return { tool: exactDrill, drillSpindle: null };
    const smallerRouter = enabled
      .filter((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= featureDiameterOrWidth + 0.05)
      .sort((a, b) => b.diameter - a.diameter)[0];
    if (smallerRouter) return { tool: smallerRouter, drillSpindle: null };
  }

  if (opType === "groove" || opType === "rabbet") {
    if (singleMainToolMode && activeCut && activeCut.diameter > 0 && activeCut.diameter <= featureDiameterOrWidth + 0.05) {
      return { tool: activeCut, drillSpindle: null };
    }
    if (featureDiameterOrWidth >= 6 - 0.01) {
      const flat6 = enabled
        .filter((t) => t.kind === "router" && Math.abs(t.diameter - 6) <= 0.05 && t.toolShape !== "ball-nose")
        .sort((a, b) => {
          const rank = (s?: string) => (s === "grooving-cutter" || s === "end-mill" || s === "slot-drill" ? 2 : s === "compression" || s === "downcut" || s === "upcut" ? 1 : 0);
          return rank(b.toolShape) - rank(a.toolShape);
        })[0];
      if (flat6) return { tool: flat6, drillSpindle: null };
    }
    const groover =
      enabled.find((t) => (t.toolShape === "grooving-cutter" || t.toolShape === "end-mill") && t.diameter <= featureDiameterOrWidth + 0.05 && Math.abs(t.diameter - featureDiameterOrWidth) <= 0.1) ??
      enabled.find((t) => t.toolShape === "grooving-cutter" && t.diameter <= featureDiameterOrWidth + 0.05) ??
      enabled.find((t) => t.toolNumber === 5 && t.diameter <= featureDiameterOrWidth + 0.05) ??
      enabled
        .filter((t) => t.kind === "router" && t.diameter > 0 && t.diameter <= featureDiameterOrWidth + 0.05)
        .sort((a, b) => b.diameter - a.diameter)[0];
    if (groover) return { tool: groover, drillSpindle: null };
  }

  if (opType === "engrave") {
    const vbit = enabled.find((t) => t.toolShape === "v-bit") ?? enabled.find((t) => t.kind === "router" && t.diameter <= 6);
    if (vbit) return { tool: vbit, drillSpindle: null };
  }

  return { tool: activeCut, drillSpindle: null };
}

/**
 * Automatically extract canonical MachiningOperation specs from real Part geometry.
 * Applies user overrides and attaches manual operations while detecting geometry changes.
 */
export function recognizePartOperations(
  part: Part,
  profile: MachineToolProfile,
  settings: Settings,
  cncState?: CncProjectState,
  toolOverrides?: CncJobToolOverrides,
): CncOperationSpec[] {
  const partKey = partCanonicalKey(part);
  const sig = toolpathGeometrySignature(part);
  const savedSig = cncState?.partGeometrySignatures?.[partKey];
  const isOutdated = Boolean(savedSig && savedSig !== sig);
  const overrides = cncState?.operationOverrides ?? {};
  const grooveDefaultDepth = settings.cncSimulation?.grooveDepth ?? 8;

  const ops: CncOperationSpec[] = [];

  const applyOverride = (op: CncOperationSpec): CncOperationSpec => {
    const ov = overrides[op.id];
    if (!ov) return op;
    return {
      ...op,
      ...ov,
      cutDirection: "conventional",
      outdated: isOutdated,
    };
  };

  // 1. Holes: Hinge cups, hinge screws, shelf pins, drawer slide bores, fitting bores, through/blind
  part.holes.forEach((hole, index) => {
    const isHingeScrew = hole.kind === "hinge-screw";
    const isHinge = !isHingeScrew && (hole.kind === "hinge" || Math.abs(hole.dia - 35) <= 1);
    const isShelf = hole.kind === "shelf";
    const isRail = hole.kind === "rail";
    const isFitting = hole.kind === "fitting";
    const isThrough = hole.kind === "through" || hole.depth >= part.thickness - 0.1;

    // Detect edge-fitting candidate only when explicitly near edge & machine has horizontal spindles
    const opType: CncOperationType = isHinge
      ? "drill-hinge"
      : isThrough
        ? "drill-through"
        : isShelf
          ? "drill-shelf"
          : "drill-blind";

    const overrideHoleTool = findEnabledToolByNumber(profile, toolOverrides?.holeToolNumber, true);
    const { tool: pickedTool, drillSpindle: pickedSpindle } = selectToolForOperation(
      profile,
      opType,
      hole.dia,
      "top",
      hole.kind,
      toolOverrides?.shelfDrawerHoleToolChoice,
    );
    const tool = overrideHoleTool ?? pickedTool;
    const drillSpindle = overrideHoleTool ? null : pickedSpindle;
    const toolNumber = tool?.toolNumber ?? profile.activeDrillToolNumber ?? profile.activeCutToolNumber;
    const dia = drillSpindle ? drillSpindle.diameter : (tool?.diameter || hole.dia);
    const stepDown = (tool?.maxStepDown && tool.maxStepDown > 0) ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = resolveEffectiveToolFeed(tool, profile.feedRate);
    const plunge = drillSpindle
      ? Math.max(MIN_CNC_PLUNGE_RATE, profile.extensionDrillUnit?.plungeRate ?? MIN_CNC_PLUNGE_RATE)
      : resolveEffectiveToolPlunge(tool, profile.plungeRate);
    const rpm = drillSpindle
      ? profile.extensionDrillUnit?.rpm ?? 4500
      : tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1000, profile.spindleSpeed || 15000);

    const kindLabel = isHinge
      ? "Hinge Cup Ø35"
      : isHingeScrew
        ? `Hinge Screw Ø${hole.dia}`
        : hole.kind === "through"
          ? `Through Bore Ø${hole.dia}`
          : isRail
            ? `Rail Bracket Ø${hole.dia}`
            : isShelf
              ? `Shelf Pin Ø${hole.dia}`
              : isFitting
                ? `Fitting Ø${hole.dia}`
                : hole.kind === "slide"
                  ? `Slide Bore Ø${hole.dia}`
                  : `Bore Ø${hole.dia}`;

    const opId = `${partKey}::hole-${index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `hole-${index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: `${kindLabel} #${index + 1}`,
      type: opType,
      face: "top",
      toolNumber,
      drillSpindleId: drillSpindle?.id,
      diameter: hole.dia,
      depth: Number.isFinite(hole.depth) && hole.depth > 0 ? hole.depth : Math.min(12, part.thickness),
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: hole.dia > dia + 0.5 ? "helix" : "plunge",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: hole.dia > dia + 0.5 ? "computer-left" : "center",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      center: [hole.x, hole.y],
    }));
  });

  // 2. Grooves / Back dados / Linear slots
  part.grooves.forEach((groove, index) => {
    const isBackGroove = groove.kind === "back-groove";
    const isSlot = groove.kind === "slot";
    const isDrawerGroove = !isBackGroove && !isSlot;
    const overrideDrawerGroove = isDrawerGroove
      ? findEnabledToolByNumber(profile, toolOverrides?.drawerGrooveToolNumber, false)
      : undefined;
    const overrideLinearGroove = !isDrawerGroove
      ? findEnabledToolByNumber(profile, toolOverrides?.linearGrooveToolNumber, false)
      : undefined;
    const autoGroove =
      !overrideDrawerGroove && !overrideLinearGroove
        ? resolveAutoGrooveTool(profile, groove.width, groove.kind, findEnabledToolByNumber(profile, profile.activeCutToolNumber, false))
        : undefined;
    const preferred4mm = isDrawerGroove && groove.width <= 6.05 ? findEnabled4mmFlatRouter(profile) : undefined;
    const { tool: pickedTool } = selectToolForOperation(profile, "groove", groove.width, "top");
    const tool = overrideDrawerGroove ?? overrideLinearGroove ?? autoGroove ?? preferred4mm ?? pickedTool;
    const toolNumber = tool?.toolNumber ?? profile.activeCutToolNumber;
    const stepDown = (tool?.maxStepDown && tool.maxStepDown > 0) ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = resolveEffectiveToolFeed(tool, profile.feedRate);
    const plunge = resolveEffectiveToolPlunge(tool, profile.plungeRate);
    const rpm = tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1000, profile.spindleSpeed || 15000);

    const opId = `${partKey}::groove-${index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `groove-${index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: isBackGroove ? `Back Groove (${groove.width}mm)` : isSlot ? `Linear Slot (${groove.width}mm)` : `Drawer Groove (${groove.width}mm)`,
      type: "groove",
      face: "top",
      toolNumber,
      diameter: groove.width,
      depth: isBackGroove ? Math.min(grooveDefaultDepth, part.thickness * 0.6) : isDrawerGroove ? Math.min(part.thickness, 10) : Math.min(part.thickness, grooveDefaultDepth),
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: "ramp",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: "center",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      points: [[groove.x1, groove.y1], [groove.x2, groove.y2]],
      grooveWidth: groove.width,
    }));
  });

  // 3. Internal Cutouts
  (part.cutouts ?? []).forEach((cutout, index) => {
    const minCutoutSpan = cutout.diameter ?? Math.min(cutout.width ?? 20, cutout.height ?? 20);
    const overrideCutTool = findEnabledToolByNumber(profile, toolOverrides?.cutToolNumber, false);
    const autoCutoutTool = !overrideCutTool
      ? resolveAutoCutoutTool(profile, minCutoutSpan, findEnabledToolByNumber(profile, profile.activeCutToolNumber, false))
      : undefined;
    const { tool: pickedCutoutTool } = selectToolForOperation(profile, "cutout", minCutoutSpan, "top");
    const tool = overrideCutTool ?? autoCutoutTool ?? pickedCutoutTool;
    const toolNumber = tool?.toolNumber ?? profile.activeCutToolNumber;
    const stepDown = (tool?.maxStepDown && tool.maxStepDown > 0) ? tool.maxStepDown : Math.max(3, profile.maxStepDown || 5);
    const feed = resolveEffectiveToolFeed(tool, profile.feedRate);
    const plunge = resolveEffectiveToolPlunge(tool, profile.plungeRate);
    const rpm = tool?.spindleSpeed && tool.spindleSpeed > 0 ? tool.spindleSpeed : Math.max(1000, profile.spindleSpeed || 15000);

    const opId = `${partKey}::cutout-${cutout.id || index}`;
    ops.push(applyOverride({
      id: opId,
      featureId: `cutout-${cutout.id || index}`,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      label: cutout.label?.trim() || `Cutout (${cutout.shape}) #${index + 1}`,
      type: "cutout",
      face: "top",
      toolNumber,
      diameter: cutout.shape === "circle" ? (cutout.diameter ?? 20) : (cutout.diameter ?? tool?.diameter ?? 4),
      depth: part.thickness,
      stepDown,
      stepOverPercent: Math.min(tool?.stepOverPercent ?? 30, 30),
      feedRate: feed,
      plungeRate: plunge,
      spindleRpm: rpm,
      entryStrategy: cutout.shape === "circle" ? "helix" : "ramp",
      exitStrategy: "retract",
      cutDirection: "conventional",
      compensation: "computer-left",
      enabled: !part.reference,
      locked: false,
      sourceOrigin: "auto",
      outdated: isOutdated,
      ...(cutout.shape === "circle"
        ? { center: [cutout.x, cutout.y] }
        : {
            rect: { x: cutout.x, y: cutout.y, width: cutout.width ?? 40, height: cutout.height ?? 30 },
            points: [
              [cutout.x, cutout.y],
              [cutout.x + (cutout.width ?? 40), cutout.y],
              [cutout.x + (cutout.width ?? 40), cutout.y + (cutout.height ?? 30)],
              [cutout.x, cutout.y + (cutout.height ?? 30)],
            ],
            closed: true,
          }),
    }));
  });

  // 4. Outer Contour Profile
  const outline: [number, number][] =
    part.shape === "poly" && part.outline.length > 2
      ? part.outline
      : [[0, 0], [part.w, 0], [part.w, part.h], [0, part.h]];
  const overrideProfileCutTool = findEnabledToolByNumber(profile, toolOverrides?.cutToolNumber, false);
  const { tool: pickedProfileTool } = selectToolForOperation(profile, "profile", part.w, "top");
  const cutTool = overrideProfileCutTool ?? pickedProfileTool;
  const cutToolNumber = cutTool?.toolNumber ?? profile.activeCutToolNumber;
  const cutStepDown = (cutTool?.maxStepDown && cutTool.maxStepDown > 0) ? cutTool.maxStepDown : Math.max(3, profile.maxStepDown || 6);
  const cutFeed = resolveEffectiveToolFeed(cutTool, profile.feedRate);
  const cutPlunge = resolveEffectiveToolPlunge(cutTool, profile.plungeRate);
  const cutRpm = cutTool?.spindleSpeed && cutTool.spindleSpeed > 0 ? cutTool.spindleSpeed : Math.max(1000, profile.spindleSpeed || 15000);

  ops.push(applyOverride({
    id: `${partKey}::profile`,
    featureId: "profile",
    partKey,
    partName: part.name,
    cabId: part.cabId,
    cabName: part.cabName,
    partGeometrySignature: sig,
    label: `Outer Contour (${Math.round(part.w)}×${Math.round(part.h)}mm)`,
    type: "profile",
    face: "top",
    toolNumber: cutToolNumber,
    diameter: cutTool?.diameter || profile.toolDiameter || 4,
    depth: part.thickness,
    stepDown: cutStepDown,
    stepOverPercent: Math.min(cutTool?.stepOverPercent ?? 30, 30),
    feedRate: cutFeed,
    plungeRate: cutPlunge,
    spindleRpm: cutRpm,
    entryStrategy: "ramp",
    exitStrategy: "lead-out",
    cutDirection: "conventional",
    compensation: "computer-left",
    enabled: !part.reference,
    locked: false,
    sourceOrigin: "auto",
    outdated: isOutdated,
    points: outline,
    closed: true,
  }));

  // 5. Append user custom operations for this part
  const custom = cncState?.customOperations?.[partKey] ?? [];
  for (const cOp of custom) {
    ops.push(applyOverride({
      ...cOp,
      partKey,
      partName: part.name,
      cabId: part.cabId,
      cabName: part.cabName,
      partGeometrySignature: sig,
      outdated: Boolean(cOp.partGeometrySignature && cOp.partGeometrySignature !== sig),
    }));
  }

  return ops;
}

const FONT_GLYPHS: Record<string, [number, number][][]> = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.38], [0.8, 0.38]]],
  B: [[[0, 0], [0, 1], [0.7, 1], [0.9, 0.8], [0.7, 0.52], [0, 0.52]], [[0.7, 0.52], [0.95, 0.28], [0.7, 0], [0, 0]]],
  C: [[[1, 0.85], [0.7, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0], [0.7, 0], [1, 0.15]]],
  D: [[[0, 0], [0, 1], [0.65, 1], [1, 0.7], [1, 0.3], [0.65, 0], [0, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.75, 0.5]]],
  F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.5], [0.75, 0.5]]],
  G: [[[1, 0.85], [0.7, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0], [0.85, 0], [0.85, 0.45], [0.5, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.2, 1], [0.8, 1]], [[0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
  L: [[[0, 1], [0, 0], [0.9, 0]]],
  M: [[[0, 0], [0, 1], [0.5, 0.4], [1, 1], [1, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [[[0.25, 0], [0.75, 0], [1, 0.3], [1, 0.7], [0.75, 1], [0.25, 1], [0, 0.7], [0, 0.3], [0.25, 0]]],
  P: [[[0, 0], [0, 1], [0.75, 1], [1, 0.8], [0.75, 0.5], [0, 0.5]]],
  R: [[[0, 0], [0, 1], [0.75, 1], [1, 0.8], [0.75, 0.5], [0, 0.5]], [[0.5, 0.5], [1, 0]]],
  S: [[[0.95, 0.85], [0.6, 1], [0.2, 1], [0, 0.78], [0.2, 0.55], [0.8, 0.45], [1, 0.22], [0.75, 0], [0.2, 0], [0, 0.15]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  "0": [[[0.2, 0], [0.8, 0], [1, 0.25], [1, 0.75], [0.8, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0]]],
  "1": [[[0.25, 0.8], [0.5, 1], [0.5, 0]], [[0.2, 0], [0.8, 0]]],
  "2": [[[0, 0.8], [0.3, 1], [0.75, 1], [1, 0.75], [0, 0], [1, 0]]],
  "3": [[[0, 0.85], [0.3, 1], [0.75, 1], [1, 0.78], [0.7, 0.52], [0.3, 0.52]], [[0.7, 0.52], [1, 0.25], [0.75, 0], [0.25, 0], [0, 0.15]]],
  "4": [[[0.75, 0], [0.75, 1], [0, 0.35], [1, 0.35]]],
  "5": [[[1, 1], [0.1, 1], [0, 0.55], [0.75, 0.55], [1, 0.3], [0.75, 0], [0.1, 0]]],
  "-": [[[0.2, 0.5], [0.8, 0.5]]],
};

function generateEngravingPolylines(text: string, originX: number, originY: number, heightMm = 14): [number, number][][] {
  const strokes: [number, number][][] = [];
  const charW = heightMm * 0.65;
  const advance = heightMm * 0.92;
  const clean = text.toUpperCase().slice(0, 24);
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === " ") continue;
    const glyph = FONT_GLYPHS[ch] ?? FONT_GLYPHS["-"];
    const gx = originX + i * advance;
    for (const seg of glyph) {
      strokes.push(seg.map(([nx, ny]) => [gx + nx * charW, originY + ny * heightMm] as [number, number]));
    }
  }
  return strokes;
}

/**
 * Generate real Toolpath[] geometry for any single CncOperationSpec (Point-to-Point & editor mode).
 */
export function generateOperationToolpaths(
  op: CncOperationSpec,
  part: Part,
  profile: MachineToolProfile,
): Toolpath[] {
  if (!op.enabled) return [];
  const tool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
  const toolDia = Math.max(0.5, tool?.diameter || op.diameter || 4);
  const stepOverPct = Math.min(Math.max(1, op.stepOverPercent || 30), 30);
  const stepOverMm = Math.max(0.25, toolDia * (stepOverPct / 100));

  if (op.type === "drill-through" || op.type === "drill-blind" || op.type === "drill-hinge" || op.type === "drill-shelf") {
    const c = op.center ?? [part.w / 2, part.h / 2];
    const targetDia = Math.max(0.5, op.diameter);
    if (op.drillSpindleId || (tool?.kind === "drill" && Math.abs(toolDia - targetDia) <= 0.6) || targetDia <= toolDia + 0.2) {
      return [{
        id: op.id,
        kind: "hole",
        center: c,
        radius: 0,
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: op.drillSpindleId ? targetDia : toolDia,
        depth: op.depth,
      }];
    }
    // Pocket clear larger hole with smaller router bit — ArtCAM 2018 inside-out order
    const outerRadius = Math.max(0.1, (targetDia - toolDia) / 2);
    const radii: number[] = [];
    for (let r = outerRadius; r > 0.05; r -= stepOverMm) {
      radii.push(Number(r.toFixed(3)));
    }
    const out: Toolpath[] = [{
      id: `${op.id}-center`,
      kind: "hole",
      center: c,
      radius: 0,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth,
    }];
    radii.reverse().forEach((r, idx) => {
      out.push({
        id: `${op.id}-ring-${idx + 1}`,
        kind: "hole",
        center: c,
        radius: r,
        closed: true,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth,
      });
    });
    return out;
  }

  if (op.type === "drill-edge") {
    const pos = op.edgePositionMm ?? part.h / 2;
    const edgePt: [number, number] =
      op.face === "edge-left" ? [0, pos] :
      op.face === "edge-right" ? [part.w, pos] :
      op.face === "edge-back" ? [pos, part.h] : [pos, 0];
    return [{
      id: op.id,
      kind: "hole",
      center: op.center ?? edgePt,
      radius: 0,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: op.diameter,
      depth: op.depth,
    }];
  }

  if (op.type === "pocket" && op.rect) {
    const { x, y, width, height } = op.rect;
    const inset = op.compensation === "center" ? 0 : toolDia / 2;
    const x1 = x + inset;
    const y1 = y + inset;
    const x2 = x + width - inset;
    const y2 = y + height - inset;
    if (x2 <= x1 || y2 <= y1) return [];
    const lanes: Toolpath[] = [];
    let passY = y1;
    let dir = 1;
    while (passY <= y2 + 1e-4) {
      const clampedY = Math.min(passY, y2);
      lanes.push({
        id: `${op.id}-lane-${lanes.length + 1}`,
        kind: "groove",
        points: dir > 0 ? [[x1, clampedY], [x2, clampedY]] : [[x2, clampedY], [x1, clampedY]],
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth,
      });
      if (clampedY >= y2 - 1e-4) break;
      passY += stepOverMm;
      dir *= -1;
    }
    // Finish perimeter of pocket
    lanes.push({
      id: `${op.id}-finish`,
      kind: "cutout",
      points: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]],
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth,
    });
    return lanes;
  }

  if ((op.type === "groove" || op.type === "rabbet") && op.points && op.points.length >= 2) {
    const [p1, p2] = op.points;
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy);
    if (len <= 0.1) return [];
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const w = Math.max(toolDia, op.grooveWidth ?? op.diameter ?? toolDia);
    const radius = toolDia / 2;
    const trimStart = len > toolDia ? radius : 0;
    const sx = p1[0] + ux * trimStart;
    const sy = p1[1] + uy * trimStart;
    const ex = p2[0] - ux * trimStart;
    const ey = p2[1] - uy * trimStart;
    const halfExtra = Math.max(0, (w - toolDia) / 2);
    const laneCount = halfExtra <= 0.05 ? 1 : Math.max(2, Math.ceil((halfExtra * 2) / stepOverMm) + 1);
    return Array.from({ length: laneCount }, (_, idx) => {
      const off = laneCount === 1 ? 0 : -halfExtra + (idx / (laneCount - 1)) * (halfExtra * 2);
      return {
        id: `${op.id}-pass-${idx + 1}`,
        kind: "groove" as const,
        points: [[sx + nx * off, sy + ny * off], [ex + nx * off, ey + ny * off]],
        closed: false,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth,
      };
    });
  }

  if (op.type === "cutout") {
    if (op.center && !op.rect) {
      const r = Math.max(0.5, (op.diameter ?? 20) / 2 - (op.compensation === "center" ? 0 : toolDia / 2));
      return [{
        id: op.id,
        kind: "cutout",
        center: op.center,
        radius: r,
        closed: true,
        toolNumber: op.toolNumber,
        toolDiameter: toolDia,
        depth: op.depth,
      }];
    }
    const pts = op.points ?? (op.rect ? [
      [op.rect.x, op.rect.y],
      [op.rect.x + op.rect.width, op.rect.y],
      [op.rect.x + op.rect.width, op.rect.y + op.rect.height],
      [op.rect.x, op.rect.y + op.rect.height],
    ] : []);
    if (pts.length < 3) return [];
    const compOffset = op.compensation === "center" ? 0 : -(toolDia / 2);
    const finalPts = compOffset === 0 ? pts : (offsetPolygon(pts, compOffset) ?? pts);
    return [{
      id: op.id,
      kind: "cutout",
      points: finalPts.length >= 3 ? finalPts : pts,
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth,
    }];
  }

  if (op.type === "engrave") {
    const start = op.center ?? [Math.min(part.w * 0.2, 40), Math.min(part.h * 0.5, 40)];
    const strokes = generateEngravingPolylines(op.engraveText || part.name, start[0], start[1], 14);
    return strokes.map((stroke, idx) => ({
      id: `${op.id}-stroke-${idx + 1}`,
      kind: "groove" as const,
      points: stroke,
      closed: false,
      toolNumber: op.toolNumber,
      toolDiameter: Math.min(toolDia, 2),
      depth: Math.max(0.3, Math.min(2, op.depth)),
    }));
  }

  if (op.type === "profile") {
    const pts = op.points && op.points.length >= 3
      ? op.points
      : [[0, 0], [part.w, 0], [part.w, part.h], [0, part.h]] as [number, number][];
    const outward =
      op.compensation === "center" || op.compensation === "controller-g41" || op.compensation === "controller-g42"
        ? 0
        : op.compensation === "computer-right"
          ? -(toolDia / 2)
          : toolDia / 2;
    const compensated = outward === 0 ? pts : (offsetPolygon(pts, outward) ?? pts);
    // Start outer profile cut at the midpoint of the edge nearest the SHORT side (1220mm) of the part/sheet
    const nodes = cncProfileStartNodePoints(compensated);
    const xs = nodes.map(([x]) => x);
    const ys = nodes.map(([, y]) => y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const shortIsXLeft = spanY < spanX;
    let midCandidates: { point: [number, number]; idx: number }[];
    let startIdx: number;
    if (shortIsXLeft) {
      const minX = Math.min(...xs);
      const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
      const edgeMids = nodes
        .map((point, idx) => ({ point, idx }))
        .filter(({ idx, point }) => idx % 2 === 1 && point[0] <= minX + 1e-4);
      midCandidates = edgeMids.length
        ? edgeMids
        : nodes.map((point, idx) => ({ point, idx })).filter(({ idx }) => idx % 2 === 1);
      startIdx = midCandidates.sort((a, b) =>
        Math.abs(a.point[1] - centerY) - Math.abs(b.point[1] - centerY) || a.idx - b.idx,
      )[0]?.idx ?? 0;
    } else {
      const minY = Math.min(...ys);
      const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
      const edgeMids = nodes
        .map((point, idx) => ({ point, idx }))
        .filter(({ idx, point }) => idx % 2 === 1 && point[1] <= minY + 1e-4);
      midCandidates = edgeMids.length
        ? edgeMids
        : nodes.map((point, idx) => ({ point, idx })).filter(({ idx }) => idx % 2 === 1);
      startIdx = midCandidates.sort((a, b) =>
        Math.abs(a.point[0] - centerX) - Math.abs(b.point[0] - centerX) || a.idx - b.idx,
      )[0]?.idx ?? 0;
    }
    const rotatedPts = nodes.length > 0
      ? nodes.map((_, i) => nodes[(i + startIdx) % nodes.length])
      : compensated;
    return [{
      id: op.id,
      kind: "profile",
      points: rotatedPts,
      closed: true,
      toolNumber: op.toolNumber,
      toolDiameter: toolDia,
      depth: op.depth,
    }];
  }

  return [];
}

/**
 * Re-nest unlocked parts strictly inside the material sheet rectangle around locked parts
 * (never overflowing onto the wider machine bed outside the sheet).
 */
export function reNestUnlockedPartsOnSheet(
  sheet: Sheet,
  lockedPartIndices: Set<number>,
  partClearance: number,
  margin: number,
  origin: WorkOrigin = "bottom-left",
  clampAxis: "X" | "Y" = "X",
): { sheet: Sheet; unplacedIndices: number[] } {
  const locked = sheet.placed.map((p, idx) => ({ p, idx })).filter(({ idx }) => lockedPartIndices.has(idx));
  const unlocked = sheet.placed.map((p, idx) => ({ p, idx })).filter(({ idx }) => !lockedPartIndices.has(idx));

  // Match the exact usable-sheet coordinate system used by nesting.ts & placedPoint():
  // placed.x/y live in [minX .. maxX - p.w], where placedPoint adds `margin` back.
  const effGap =
    typeof sheet.effectiveGapMm === "number" && Number.isFinite(sheet.effectiveGapMm) && sheet.effectiveGapMm >= 0
      ? sheet.effectiveGapMm
      : partClearance;
  const effMargin =
    typeof sheet.effectiveMarginMm === "number" && Number.isFinite(sheet.effectiveMarginMm) && sheet.effectiveMarginMm >= 0
      ? sheet.effectiveMarginMm
      : margin;
  const clr = Math.max(0, effGap);
  const edges = nestSheetEdgeMargins(effMargin, clr, origin, clampAxis);
  const minX = Math.max(0, edges.left - margin);
  const minY = Math.max(0, edges.bottom - margin);
  const usableW = Math.max(10, sheet.sheetW - margin * 2);
  const usableH = Math.max(10, sheet.sheetH - margin * 2);
  const maxX = Math.max(minX + 10, usableW - Math.max(0, edges.right - margin));
  const maxY = Math.max(minY + 10, usableH - Math.max(0, edges.top - margin));

  const fitsBounds = (cx: number, cy: number, w: number, h: number) =>
    cx >= minX - 1e-4 &&
    cy >= minY - 1e-4 &&
    cx + w <= maxX + 1e-4 &&
    cy + h <= maxY + 1e-4;

  const hitsAny = (occupied: { x: number; y: number; w: number; h: number }[], x: number, y: number, w: number, h: number) =>
    occupied.some(
      (o) =>
        x < o.x + o.w + clr - 1e-4 &&
        x + w + clr - 1e-4 > o.x &&
        y < o.y + o.h + clr - 1e-4 &&
        y + h + clr - 1e-4 > o.y,
    );

  // Use the sheet's actual locked/original coordinates as a tighter fallback bound when
  // alignment shifted parts slightly inside the margin.
  const lockedMinX = locked.reduce((m, { p }) => Math.min(m, p.x), minX);
  const lockedMinY = locked.reduce((m, { p }) => Math.min(m, p.y), minY);
  const lockedMaxX = locked.reduce((m, { p }) => Math.max(m, p.x + p.w), maxX);
  const lockedMaxY = locked.reduce((m, { p }) => Math.max(m, p.y + p.h), maxY);
  const boundMinX = Math.min(minX, lockedMinX);
  const boundMinY = Math.min(minY, lockedMinY);
  const boundMaxX = Math.max(maxX, lockedMaxX);
  const boundMaxY = Math.max(maxY, lockedMaxY);
  const fitsActiveBounds = (cx: number, cy: number, w: number, h: number) =>
    cx >= boundMinX - 1e-4 &&
    cy >= boundMinY - 1e-4 &&
    cx + w <= boundMaxX + 1e-4 &&
    cy + h <= boundMaxY + 1e-4;

  const tryStrategy = (
    sorter: (a: { p: PlacedPart; idx: number }, b: { p: PlacedPart; idx: number }) => number,
    scanOrder: "xy" | "yx",
    preferRotate: boolean,
  ) => {
    const placedOut: (PlacedPart | undefined)[] = new Array(sheet.placed.length);
    const occupied: { x: number; y: number; w: number; h: number }[] = [];
    for (const { p, idx } of locked) {
      placedOut[idx] = { ...p };
      occupied.push({ x: p.x, y: p.y, w: p.w, h: p.h });
    }
    const sorted = [...unlocked].sort(sorter);
    const unplaced: number[] = [];

    for (const { p, idx } of sorted) {
      const baseOrientations: { w: number; h: number; rotated: boolean }[] = [
        { w: p.w, h: p.h, rotated: p.rotated },
      ];
      if (!p.part.grain && Math.abs(p.w - p.h) > 1e-4) {
        baseOrientations.push({ w: p.h, h: p.w, rotated: !p.rotated });
      }
      const orientations = preferRotate ? [...baseOrientations].reverse() : baseOrientations;

      let chosen: { x: number; y: number; w: number; h: number; rotated: boolean } | null = null;
      const tryOrientations = (o: { w: number; h: number; rotated: boolean }) => {
        const xs = Array.from(new Set([
          boundMinX,
          minX,
          Number((boundMaxX - o.w).toFixed(2)),
          Number((maxX - o.w).toFixed(2)),
          ...occupied.flatMap((occ) => [
            Number((occ.x + occ.w + clr).toFixed(2)),
            Number((occ.x - o.w - clr).toFixed(2)),
            Number((occ.x).toFixed(2)),
          ]),
        ]))
          .filter((v) => v >= boundMinX - 1e-4 && v <= boundMaxX - o.w + 1e-4)
          .sort((a, b) => a - b);
        const ys = Array.from(new Set([
          boundMinY,
          minY,
          Number((boundMaxY - o.h).toFixed(2)),
          Number((maxY - o.h).toFixed(2)),
          ...occupied.flatMap((occ) => [
            Number((occ.y + occ.h + clr).toFixed(2)),
            Number((occ.y - o.h - clr).toFixed(2)),
            Number((occ.y).toFixed(2)),
          ]),
        ]))
          .filter((v) => v >= boundMinY - 1e-4 && v <= boundMaxY - o.h + 1e-4)
          .sort((a, b) => a - b);

        if (scanOrder === "yx") {
          for (const cx of xs) {
            for (const cy of ys) {
              if (!fitsActiveBounds(cx, cy, o.w, o.h)) continue;
              if (!hitsAny(occupied, cx, cy, o.w, o.h)) {
                return { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)), w: o.w, h: o.h, rotated: o.rotated };
              }
            }
          }
        } else {
          for (const cy of ys) {
            for (const cx of xs) {
              if (!fitsActiveBounds(cx, cy, o.w, o.h)) continue;
              if (!hitsAny(occupied, cx, cy, o.w, o.h)) {
                return { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)), w: o.w, h: o.h, rotated: o.rotated };
              }
            }
          }
        }
        return null;
      };

      for (const o of orientations) {
        const hit = tryOrientations(o);
        if (hit) {
          chosen = hit;
          break;
        }
      }

      if (chosen) {
        placedOut[idx] = { ...p, ...chosen };
        occupied.push({ x: chosen.x, y: chosen.y, w: chosen.w, h: chosen.h });
      } else {
        unplaced.push(idx);
      }
    }

    // Never dump an unplaced part blindly on top of placed parts:
    // keep its original placement ONLY if it fits cleanly without overlapping.
    const stillUnplaced: number[] = [];
    for (const idx of unplaced) {
      const orig = sheet.placed[idx];
      if (fitsBounds(orig.x, orig.y, orig.w, orig.h) && !hitsAny(occupied, orig.x, orig.y, orig.w, orig.h)) {
        placedOut[idx] = { ...orig };
        occupied.push({ x: orig.x, y: orig.y, w: orig.w, h: orig.h });
      } else {
        stillUnplaced.push(idx);
      }
    }

    const usedW = occupied.reduce((m, o) => Math.max(m, o.x + o.w), 0);
    const usedH = occupied.reduce((m, o) => Math.max(m, o.y + o.h), 0);
    return {
      placedOut,
      unplacedIndices: stillUnplaced,
      score: stillUnplaced.length * 1e9 + usedW * usedH + (usedW + usedH) * 100,
    };
  };

  const sorters: ((a: { p: PlacedPart; idx: number }, b: { p: PlacedPart; idx: number }) => number)[] = [
    (a, b) => (b.p.w * b.p.h) - (a.p.w * a.p.h) || Math.max(b.p.w, b.p.h) - Math.max(a.p.w, a.p.h),
    (a, b) => Math.max(b.p.w, b.p.h) - Math.max(a.p.w, a.p.h) || (b.p.w * b.p.h) - (a.p.w * a.p.h),
    (a, b) => b.p.h - a.p.h || b.p.w - a.p.w,
    (a, b) => b.p.w - a.p.w || b.p.h - a.p.h,
    (a, b) => a.p.x - b.p.x || a.p.y - b.p.y,
    (a, b) => a.p.y - b.p.y || a.p.x - b.p.x,
    (a, b) => a.idx - b.idx,
  ];

  let best = tryStrategy(sorters[0], "xy", false);
  for (const sorter of sorters) {
    for (const scan of ["xy", "yx"] as const) {
      for (const rot of [false, true]) {
        const cand = tryStrategy(sorter, scan, rot);
        if (cand.score < best.score) best = cand;
      }
    }
  }

  // Final safety: if every greedy strategy left any part unplaced, check whether keeping
  // unlocked parts at their original coordinates gives a strictly valid zero-overlap layout
  // around the locked parts (common on 100%-packed sheets filled with spare toe kicks).
  if (best.unplacedIndices.length > 0) {
    const origOccupied: { x: number; y: number; w: number; h: number }[] = [];
    let origValid = true;
    for (const p of sheet.placed) {
      if (hitsAny(origOccupied, p.x, p.y, p.w, p.h)) {
        origValid = false;
        break;
      }
      origOccupied.push({ x: p.x, y: p.y, w: p.w, h: p.h });
    }
    if (origValid) {
      return {
        sheet: {
          ...sheet,
          placed: sheet.placed.map((p) => ({ ...p })),
          strategy: `${sheet.strategy.replace(/\+locked$/, "")}+locked`,
        },
        unplacedIndices: [],
      };
    }
    return {
      sheet: { ...sheet, placed: sheet.placed.map((p) => ({ ...p })) },
      unplacedIndices: best.unplacedIndices,
    };
  }

  return {
    sheet: {
      ...sheet,
      placed: best.placedOut.map((p, idx) => p ?? { ...sheet.placed[idx] }),
      strategy: `${sheet.strategy.replace(/\+locked$/, "")}+locked`,
    },
    unplacedIndices: [],
  };
}

export interface PointToPointProgramOutput {
  program: string;
  moves: CncSimMove[];
  paths: Toolpath[];
  estimatedSeconds: number;
  issues: string[];
  extension: string;
}

/**
 * Generate a complete NC G-code program & synchronized simulation moves for a single panel
 * in Point-to-Point CNC mode (including Extension Drill Set Unit & horizontal edge boring).
 */
export function generatePointToPointProgram(
  part: Part,
  operations: CncOperationSpec[],
  profile: MachineToolProfile,
  setup: Pick<ToolpathSetup, "safeZ" | "origin">,
  options: {
    workOffset?: CncWorkOffset;
    materialZZero?: "top" | "bottom";
    useCannedDrill?: boolean;
    machineHomeX?: number;
    machineHomeY?: number;
    machineParkZ?: number;
    exactStopG61?: boolean;
  } = {},
): PointToPointProgramOutput {
  const activeOps = operations.filter((o) => o.enabled);
  const paths: Toolpath[] = [];
  const pathToOp = new Map<string, CncOperationSpec>();

  for (const op of activeOps) {
    const generated = generateOperationToolpaths(op, part, profile);
    for (const p of generated) {
      paths.push(p);
      pathToOp.set(p.id, op);
    }
  }

  if (!paths.length) {
    return {
      program: "",
      moves: [],
      paths: [],
      estimatedSeconds: 0,
      issues: ["No enabled machining operations on this panel."],
      extension: profile.controller === "syntec-atc" || profile.controller === "artcam-atc" ? ".TXT" : ".nc",
    };
  }

  const workOffset = options.workOffset ?? profile.defaultWorkOffset ?? "G54";
  const isSyntec = profile.controller === "syntec-atc" || profile.controller === "artcam-atc";
  const isWorkshopLocked =
    isSyntec && (profile.id === IZZAT_MACHINE_PROFILE_ID || profile.id === QARNAWI_MACHINE_PROFILE_ID);
  const isBottomReferenced = isWorkshopLocked || (isSyntec && options.materialZZero !== "top");
  const safeZ = isBottomReferenced
    ? (setup.safeZ > part.thickness ? setup.safeZ : part.thickness + 2)
    : Math.max(setup.safeZ, 5);
  const homeX = options.machineHomeX ?? profile.homeX ?? 0;
  const homeY = options.machineHomeY ?? profile.homeY ?? (isSyntec ? 3050 : 0);
  const parkZ = isBottomReferenced
    ? Math.max(part.thickness + 2, options.machineParkZ ?? profile.parkZ ?? 120)
    : Math.max(5, options.machineParkZ ?? profile.parkZ ?? safeZ);
  const safeZTopRel = isBottomReferenced ? safeZ - part.thickness : safeZ;
  const safeZStr = isSyntec ? safeZ.toFixed(4) : safeZ.toFixed(3);
  const rapidRate = profile.rapidRate > 0 ? profile.rapidRate : 10000;
  const drillUnit = profile.extensionDrillUnit;

  const lines: string[] = [];
  const moves: CncSimMove[] = [];
  let cur: [number, number, number] = [0, 0, safeZTopRel];
  let totalSeconds = 0;

  const emit = (text: string) => {
    lines.push(text);
    return lines.length;
  };
  const pushMove = (
    lineNumber: number,
    kind: CncSimMove["kind"],
    opKind: CncSimMove["operationKind"],
    opId: string,
    toolNumber: number,
    toolDiameter: number,
    passNumber: number,
    totalPasses: number,
    to: [number, number, number],
    feedRate: number,
  ) => {
    const dist = Math.hypot(to[0] - cur[0], to[1] - cur[1], to[2] - cur[2]);
    if (dist > 1e-6) {
      const effFeed = kind === "rapid" || kind === "retract" ? rapidRate : Math.max(100, feedRate);
      totalSeconds += (dist / effFeed) * 60;
      moves.push({
        lineNumber,
        kind,
        operationKind: opKind,
        operationId: opId,
        toolNumber,
        toolDiameter,
        passNumber,
        totalPasses,
        from: [...cur],
        to: [...to],
        feedRate: effFeed,
        distanceMm: dist,
      });
    }
    cur = [...to];
  };

  const toMach = (pt: [number, number]): [number, number] => {
    const mx = setup.origin.includes("right") ? part.w - pt[0] : pt[0];
    const my = setup.origin.includes("top") ? part.h - pt[1] : pt[1];
    return [mx, my];
  };
  const xyFmt = (val: number) => (isSyntec ? val.toFixed(4) : val.toFixed(3));
  const zOut = (topRelZ: number) =>
    isSyntec
      ? (isBottomReferenced ? Math.max(0, part.thickness + topRelZ) : topRelZ).toFixed(4)
      : topRelZ.toFixed(3);
  const cleanComment = (s: string) => s.replace(/[()]/g, "").trim();

  const exactStopG61 = options.exactStopG61 === true;
  if (isSyntec) {
    emit(`(${cleanComment(`${part.cabName} - ${part.name}`)})`);
    emit(`(STOCK) (X=${part.w.toFixed(3)}, Y=${part.h.toFixed(3)}, Z=${part.thickness.toFixed(3)})`);
    if (drillUnit?.enabled) {
      emit(`(EXTENSION DRILL UNIT ACTIVE: ${cleanComment(drillUnit.unitName)})`);
    }
    emit(`G90 G80 ${workOffset}`);
    if (exactStopG61) emit("G61");
  } else {
    emit(`(POINT-TO-POINT CNC PROGRAM · ${part.cabName} - ${part.name})`);
    emit(`(MACHINE: ${profile.name} · CONTROLLER: ${profile.controllerModel ?? profile.controller})`);
    emit(`(PANEL) (X=${part.w.toFixed(2)}, Y=${part.h.toFixed(2)}, Z=${part.thickness.toFixed(2)})`);
    if (drillUnit?.enabled) {
      emit(`(EXTENSION DRILL UNIT ACTIVE: ${drillUnit.unitName})`);
    }
    emit(`G21`);
    emit(`G90 G80 ${workOffset}`);
    if (exactStopG61) emit("G61");
    emit(`G0 Z${safeZStr}`);
  }

  // Two-phase grouping: keep drill-unit / 4mm hole ops first, then larger cutters (e.g. T6),
  // keeping every sub-path of the same tool & operation contiguous so at most 1 ATC change occurs.
  const toolHasInternalOp = new Map<string, boolean>();
  for (const path of paths) {
    const op = pathToOp.get(path.id);
    const isOuter = op?.type === "profile" || path.kind === "profile";
    const key = op?.drillSpindleId && drillUnit?.enabled ? `DRILL:${op.drillSpindleId}` : `T${op?.toolNumber ?? path.toolNumber}`;
    if (!isOuter) toolHasInternalOp.set(key, true);
  }
  const preferred4mmNum =
    profile.activeDrillToolNumber > 0
      ? profile.activeDrillToolNumber
      : (findEnabled4mmFlatRouter(profile)?.toolNumber ?? profile.activeCutToolNumber);
  const isIzzat = isIzzatProfile(profile);
  const phaseRankFor = (op: CncOperationSpec | undefined, path: Toolpath): number => {
    if (op?.drillSpindleId && drillUnit?.enabled) return 0;
    const tn = op?.toolNumber ?? path.toolNumber;
    if (isIzzat) {
      return izzatToolPhaseRank(profile, tn, profile.activeCutToolNumber, path.stage === "miter");
    }
    const key = `T${tn}`;
    if (tn === preferred4mmNum && toolHasInternalOp.get(key)) return 1;
    if (toolHasInternalOp.get(key)) return 2;
    return 3;
  };
  const stageRankFor = (op: CncOperationSpec | undefined, path: Toolpath): number => {
    if (op) {
      if (op.type === "groove" || op.type === "rabbet") {
        const gIdxMatch = op.featureId?.match(/^groove-(\d+)$/);
        const srcGroove = gIdxMatch ? part.grooves[Number(gIdxMatch[1])] : undefined;
        const isLinear =
          srcGroove?.kind === "slot" ||
          srcGroove?.kind === "back-groove" ||
          /^(Linear|Back)\b/i.test(op.label);
        return isLinear ? 2 : 1;
      }
      if (op.type === "pocket") return 3;
      if (op.type === "cutout") return 4;
      if (op.type === "profile") return 5;
      return 0;
    }
    if (path.stage === "hole" || path.kind === "hole") return 0;
    if (path.stage === "groove") return 1;
    if (path.stage === "linear") return 2;
    if (path.stage === "cutout" || path.kind === "cutout") return 4;
    if (path.stage === "profile" || path.kind === "profile") return 5;
    return 1;
  };
  const baseSortedPaths = [...paths].sort((a, b) => {
    const opA = pathToOp.get(a.id);
    const opB = pathToOp.get(b.id);
    const pDiff = phaseRankFor(opA, a) - phaseRankFor(opB, b);
    if (pDiff !== 0) return pDiff;
    const toolA = opA?.toolNumber ?? a.toolNumber;
    const toolB = opB?.toolNumber ?? b.toolNumber;
    if (toolA !== toolB) return toolA - toolB;
    const rDiff = stageRankFor(opA, a) - stageRankFor(opB, b);
    if (rDiff !== 0) return rDiff;
    if (opA && opB && opA.id !== opB.id) return opA.id.localeCompare(opB.id);
    return 0;
  });

  // Order drill/hole operations by global nearest neighbor per tool/spindle run
  // (keeping multi-ring concentric paths of the same hole operation grouped atomically).
  const initialCursor: [number, number] = isSyntec
    ? [
        setup.origin.includes("right") ? part.w - homeX : homeX,
        setup.origin.includes("top") ? part.h - homeY : homeY,
      ]
    : [
        setup.origin.includes("right") ? part.w : 0,
        setup.origin.includes("top") ? part.h : 0,
      ];
  const orderedPaths: Toolpath[] = [];
  let cursor: [number, number] = [initialCursor[0], initialCursor[1]];
  let bi = 0;
  while (bi < baseSortedPaths.length) {
    const p = baseSortedPaths[bi];
    const op = pathToOp.get(p.id);
    const isHoleOp =
      p.kind === "hole" ||
      p.stage === "hole" ||
      op?.type === "drill-through" ||
      op?.type === "drill-blind" ||
      op?.type === "drill-hinge" ||
      op?.type === "drill-shelf" ||
      op?.type === "drill-edge";
    if (!isHoleOp) {
      orderedPaths.push(p);
      const endPt = p.points?.at(-1) ?? p.center;
      if (endPt) cursor = [endPt[0], endPt[1]];
      bi++;
      continue;
    }
    const runTool = op?.toolNumber ?? p.toolNumber;
    const runPhase = phaseRankFor(op, p);
    const runSelector = op?.drillSpindleId && drillUnit?.enabled ? op.drillSpindleId : `T${runTool}`;
    const holeGroups = new Map<string, Toolpath[]>();
    while (bi < baseSortedPaths.length) {
      const cand = baseSortedPaths[bi];
      const candOp = pathToOp.get(cand.id);
      const candIsHole =
        cand.kind === "hole" ||
        cand.stage === "hole" ||
        candOp?.type === "drill-through" ||
        candOp?.type === "drill-blind" ||
        candOp?.type === "drill-hinge" ||
        candOp?.type === "drill-shelf" ||
        candOp?.type === "drill-edge";
      const candTool = candOp?.toolNumber ?? cand.toolNumber;
      const candPhase = phaseRankFor(candOp, cand);
      const candSelector = candOp?.drillSpindleId && drillUnit?.enabled ? candOp.drillSpindleId : `T${candTool}`;
      if (!candIsHole || candPhase !== runPhase || candSelector !== runSelector) break;
      const gKey = candOp?.id ?? cand.id;
      const bucket = holeGroups.get(gKey);
      if (bucket) bucket.push(cand);
      else holeGroups.set(gKey, [cand]);
      bi++;
    }
    const units = Array.from(holeGroups.values());
    const { ordered, endCursor } = orderItemsNearestNeighbor(
      units,
      cursor,
      (unit) => {
        const first = unit[0];
        return first.center ?? first.points?.[0] ?? cursor;
      },
      (unit) => {
        const last = unit[unit.length - 1];
        return last.center ?? last.points?.at(-1) ?? cursor;
      },
    );
    orderedPaths.push(...ordered.flat());
    cursor = endCursor;
  }

  let activeSelectorKey = "";
  const headState: { mode: "none" | "drill" | "spindle" } = { mode: "none" };
  let toolChanges = 0;

  const dustCfg = drillUnit?.dustHose;
  const emitDustHoseTransition = (nextMode: "none" | "drill" | "spindle") => {
    if (!dustCfg || dustCfg.mode !== "custom-mcodes" || nextMode === headState.mode) return;
    const emitIfValid = (code: string) => {
      const cleaned = code.trim().toUpperCase();
      if (isValidMCodeToken(cleaned)) emit(cleaned);
    };
    const dwell = Number.isFinite(dustCfg.dwellSeconds) && dustCfg.dwellSeconds > 0 ? dustCfg.dwellSeconds : 0;
    if (headState.mode === "drill" && nextMode !== "drill") emitIfValid(dustCfg.drillCloseMCode);
    if (headState.mode === "spindle" && nextMode !== "spindle") emitIfValid(dustCfg.spindleCloseMCode);
    if (nextMode === "drill") {
      emitIfValid(dustCfg.drillOpenMCode);
      if (dwell > 0) emit(`G04 P${dwell}`);
    } else if (nextMode === "spindle") {
      emitIfValid(dustCfg.spindleOpenMCode);
      if (dwell > 0) emit(`G04 P${dwell}`);
    }
    headState.mode = nextMode;
  };

  // Group consecutive paths sharing the same parent operation & tool selector
  // so grooves, pockets, large holes, and profiles stay down until finished.
  type DrillSpindleSpec = NonNullable<typeof drillUnit>["verticalSpindles"][number];
  const opGroups: { op: CncOperationSpec; selectorKey: string; spindle: DrillSpindleSpec | undefined; toolDesc: string; paths: Toolpath[] }[] = [];
  for (const path of orderedPaths) {
    const op = pathToOp.get(path.id);
    if (!op) continue;
    const spindle = op.drillSpindleId && drillUnit?.enabled
      ? [...drillUnit.verticalSpindles, ...drillUnit.horizontalSpindles].find((s) => s.id === op.drillSpindleId)
      : undefined;
    const selectorKey = spindle ? spindle.spindleCode : `T${op.toolNumber}`;
    const slotTool = profile.tools.find((t) => t.toolNumber === op.toolNumber);
    const toolDesc = cleanComment(slotTool?.name || `Tool T${op.toolNumber}`);
    const prev = opGroups.at(-1);
    if (prev && prev.op.id === op.id && prev.selectorKey === selectorKey) {
      prev.paths.push(path);
    } else {
      opGroups.push({ op, selectorKey, spindle, toolDesc, paths: [path] });
    }
  }

  for (const group of opGroups) {
    const { op, selectorKey, spindle, toolDesc, paths: groupPaths } = group;

    if (selectorKey !== activeSelectorKey) {
      const isFirstSelector = activeSelectorKey === "";
      if (!isFirstSelector) {
        if (isSyntec) {
          emit(`G0 Z${parkZ.toFixed(4)}`);
          emit(`M5`);
          emit(`G49`);
        } else {
          emit(`M5`);
        }
        toolChanges += 1;
        totalSeconds += 4.5;
      }
      activeSelectorKey = selectorKey;
      emitDustHoseTransition(spindle ? "drill" : "spindle");
      if (spindle) {
        emit(`(EXTENSION DRILL SPINDLE ${spindle.spindleCode}: ${spindle.label})`);
        emit(`${spindle.spindleCode}`);
        emit(`M3 S${Math.round(drillUnit?.rpm ?? op.spindleRpm)}`);
      } else if (isSyntec) {
        emit(`${selectorKey}`);
        if (isFirstSelector) {
          emit(`(TOOL NUMBER:${op.toolNumber}) (${toolDesc})`);
          emit(`G43 H${op.toolNumber}`);
          emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)} M3 S${Math.round(op.spindleRpm)}`);
        } else {
          emit(`G43 H${op.toolNumber}`);
          emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
          emit(`(TOOL NUMBER:${op.toolNumber}) (${toolDesc})`);
          emit(`M3 S${Math.round(op.spindleRpm)}`);
        }
      } else {
        emit(`${selectorKey}`);
        emit(`G43 H${op.toolNumber}`);
        emit(`M3 S${Math.round(op.spindleRpm)}`);
      }
    }

    const depth = Math.max(0.2, op.depth);
    const stepDown = Math.max(0.5, op.stepDown);
    const passDepths = computeEqualStepDownDepths(depth, stepDown);
    const passes = passDepths.length;
    const equalStep = passes > 0 ? depth / passes : depth;
    const leadPath = groupPaths[0]!;

    // Edge drilling move
    if (op.type === "drill-edge" && leadPath.center) {
      const halfZ = -part.thickness / 2;
      const retractLine = emit(`G0 Z${safeZStr}`);
      pushMove(retractLine, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [cur[0], cur[1], safeZTopRel], rapidRate);
      const approachOffset = op.face === "edge-left" ? -15 : op.face === "edge-right" ? 15 : 0;
      const approachYOffset = op.face === "edge-front" ? -15 : op.face === "edge-back" ? 15 : 0;
      const appPt: [number, number] = [leadPath.center[0] + approachOffset, leadPath.center[1] + approachYOffset];
      const [ax, ay] = toMach(appPt);
      const lApp = emit(`(EDGE BORE ${op.face.toUpperCase()} D${op.diameter} x ${depth.toFixed(1)}mm)`);
      emit(`G0 X${xyFmt(ax)} Y${xyFmt(ay)} Z${zOut(halfZ)}`);
      pushMove(lApp + 1, "rapid", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], halfZ], rapidRate);
      const boreTargetX = op.face === "edge-left" ? leadPath.center[0] + depth : op.face === "edge-right" ? leadPath.center[0] - depth : leadPath.center[0];
      const boreTargetY = op.face === "edge-front" ? leadPath.center[1] + depth : op.face === "edge-back" ? leadPath.center[1] - depth : leadPath.center[1];
      const [bx, by] = toMach([boreTargetX, boreTargetY]);
      const lCut = emit(`G1 X${xyFmt(bx)} Y${xyFmt(by)} F${Math.round(op.plungeRate)}`);
      pushMove(lCut, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [boreTargetX, boreTargetY, halfZ], op.plungeRate);
      const lOut = emit(`G0 X${xyFmt(ax)} Y${xyFmt(ay)}`);
      pushMove(lOut, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], halfZ], rapidRate);
      const lUp = emit(`G0 Z${safeZStr}`);
      pushMove(lUp, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [appPt[0], appPt[1], safeZTopRel], rapidRate);
      continue;
    }

    // Single direct vertical drill
    if (groupPaths.length === 1 && leadPath.center && leadPath.radius === 0) {
      const [mx, my] = toMach(leadPath.center);
      const lClr = emit(`G0 Z${safeZStr}`);
      pushMove(lClr, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [cur[0], cur[1], safeZTopRel], rapidRate);
      const lRap = emit(`G0 X${xyFmt(mx)} Y${xyFmt(my)}`);
      pushMove(lRap, "rapid", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], safeZTopRel], rapidRate);
      if (options.useCannedDrill !== false && !isSyntec) {
        const peck = depth > stepDown;
        const cmd = peck
          ? `G83 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-depth)} R${zOut(2)} Q${equalStep.toFixed(2)} F${Math.round(op.plungeRate)}`
          : `G81 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-depth)} R${zOut(2)} F${Math.round(op.plungeRate)}`;
        const lDrill = emit(cmd);
        pushMove(lDrill, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], -depth], op.plungeRate);
        emit(`G80`);
      } else {
        const lPlunge = emit(`G1 Z${zOut(-depth)} F${Math.round(op.plungeRate)}`);
        pushMove(lPlunge, "plunge", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], -depth], op.plungeRate);
      }
      const lRet = emit(`G0 Z${safeZStr}`);
      pushMove(lRet, "retract", "hole", op.id, op.toolNumber, op.diameter, 1, 1, [leadPath.center[0], leadPath.center[1], safeZTopRel], rapidRate);
      continue;
    }

    // Build point lists for every ring / lane / contour in the operation
    const prepared = groupPaths
      .map((path) => {
        if (path.center && path.radius === 0) {
          return { path, pts: [path.center], isCenterPlunge: true };
        }
        const rawPts: [number, number][] = path.center && path.radius != null && path.radius > 0
          ? Array.from({ length: 33 }, (_, i) => {
              const a = (i / 32) * Math.PI * 2;
              return [path.center![0] + Math.cos(a) * path.radius!, path.center![1] + Math.sin(a) * path.radius!] as [number, number];
            })
          : (path.closed && (path.points?.length ?? 0) > 2 ? [...path.points!, path.points![0]] : path.points ?? []);
        if (!rawPts.length) return null;
        return { path, pts: conventionalCutPoints(path, rawPts, setup.origin), isCenterPlunge: false };
      })
      .filter((item): item is { path: Toolpath; pts: [number, number][]; isCenterPlunge: boolean } => Boolean(item && item.pts.length));
    if (!prepared.length) continue;

    if (op.compensation === "controller-g41") emit(`G41 D${op.toolNumber}`);
    else if (op.compensation === "controller-g42") emit(`G42 D${op.toolNumber}`);

    // Entry rapid at safe Z happens ONCE per operation.
    const [esx, esy] = toMach(prepared[0].pts[0]);
    const lClr = emit(`G0 Z${safeZStr}`);
    pushMove(lClr, "retract", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, 1, passes, [cur[0], cur[1], safeZTopRel], rapidRate);
    const lRap = emit(`G0 X${xyFmt(esx)} Y${xyFmt(esy)}`);
    pushMove(lRap, "rapid", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, 1, passes, [prepared[0].pts[0][0], prepared[0].pts[0][1], safeZTopRel], rapidRate);

    let lastPt: [number, number] = prepared[0].pts[0];
    let lastDepth = 0;

    for (let pIdx = 0; pIdx < passes; pIdx++) {
      const passNumber = pIdx + 1;
      const passDepth = passDepths[pIdx] ?? depth;
      const isSingleOpen = prepared.length === 1 && !prepared[0].path.closed && !prepared[0].isCenterPlunge;

      for (let sIdx = 0; sIdx < prepared.length; sIdx++) {
        const { path, pts: basePts, isCenterPlunge } = prepared[sIdx];
        const pts = isSingleOpen && pIdx % 2 === 1 ? [...basePts].reverse() : basePts;
        const [sx, sy] = toMach(pts[0]);

        // Step over in XY at cut depth (zero positive-Z retract inside feature)
        if ((pIdx > 0 || sIdx > 0) && Math.hypot(pts[0][0] - lastPt[0], pts[0][1] - lastPt[1]) > 1e-4) {
          const lStep = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lStep, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -lastDepth], op.feedRate);
          lastPt = pts[0];
        }

        if (isCenterPlunge) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
          continue;
        }

        if (op.entryStrategy === "ramp" && pts.length >= 2 && pIdx === 0 && sIdx === 0) {
          const [rx, ry] = toMach(pts[1]);
          const lDown = emit(`G1 X${xyFmt(rx)} Y${xyFmt(ry)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`);
          pushMove(lDown, "ramp", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[1][0], pts[1][1], -passDepth], op.feedRate);
          const lBack = emit(`G1 X${xyFmt(sx)} Y${xyFmt(sy)} F${Math.round(op.feedRate)}`);
          pushMove(lBack, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.feedRate);
          lastDepth = passDepth;
        } else if (Math.abs(lastDepth - passDepth) > 1e-5 || (pIdx === 0 && sIdx === 0)) {
          const lPlunge = emit(`G1 Z${zOut(-passDepth)} F${Math.round(op.plungeRate)}`);
          pushMove(lPlunge, "plunge", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[0][0], pts[0][1], -passDepth], op.plungeRate);
          lastDepth = passDepth;
        }

        for (let i = 1; i < pts.length; i++) {
          const [mx, my] = toMach(pts[i]);
          const lCut = emit(
            isSyntec && i > 1
              ? `X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)}`
              : `G1 X${xyFmt(mx)} Y${xyFmt(my)} Z${zOut(-passDepth)} F${Math.round(op.feedRate)}`,
          );
          pushMove(lCut, "cut", path.kind, op.id, op.toolNumber, path.toolDiameter, passNumber, passes, [pts[i][0], pts[i][1], -passDepth], op.feedRate);
        }
        lastPt = pts[pts.length - 1];
      }
    }

    if (op.compensation === "controller-g41" || op.compensation === "controller-g42") emit(`G40`);
    const lEndRet = emit(`G0 Z${safeZStr}`);
    pushMove(lEndRet, "retract", leadPath.kind, op.id, op.toolNumber, leadPath.toolDiameter, passes, passes, [cur[0], cur[1], safeZTopRel], rapidRate);
  }

  if (headState.mode === "drill") {
    emitDustHoseTransition("none");
  }
  if (isSyntec) {
    emit(`G0 Z${parkZ.toFixed(4)}`);
    emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
    emit(`M5`);
    emit(`M30`);
  } else {
    emit(`M5`);
    emit(`G0 X${xyFmt(homeX)} Y${xyFmt(homeY)}`);
    emit(`M30`);
  }

  return {
    program: lines.join("\n"),
    moves,
    paths,
    estimatedSeconds: Math.round(totalSeconds + toolChanges * 2),
    issues: [],
    extension: isSyntec ? ".TXT" : ".nc",
  };
}
