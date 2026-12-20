import type { CncSimMove } from "./gcode";

export type ToolpathWarningKind = "clamp" | "rapid-low-z" | "out-of-bounds" | "margin" | "pass-depth";
export type ToolpathWarningSeverity = "error" | "warning";

export interface ToolpathSafetyFinding {
  id: string;
  severity: ToolpathWarningSeverity;
  kind: ToolpathWarningKind;
  moveIndex: number;
  x: number;
  y: number;
  z: number;
  message: string;
}

export interface ToolpathSafetySummary {
  findings: ToolpathSafetyFinding[];
  errorCount: number;
  warningCount: number;
  clampHits: number;
  lowZRappids: number;
  outOfBounds: number;
  marginViolations: number;
  deepPasses: number;
  maxCutDepthMm: number;
  remainingStockMm: number;
  throughCut: boolean;
}

export interface AnalyzeToolpathSafetyInput {
  moves: CncSimMove[];
  sheetW: number;
  sheetH: number;
  thickness: number;
  margin: number;
  safeZ?: number;
  toolDiameter?: number;
  screwHoles?: { x: number; y: number; diameter: number; depth: number }[];
  maxPassDepthMm?: number;
  maxFindings?: number;
}

function pointToSegmentDist2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { dist: number; cx: number; cy: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), cx: ax, cy: ay, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}

/**
 * Pure move-indexed toolpath safety analyzer for the 3D CNC cut preview and
 * unified pre-export audit. Keeps every coordinate in sheet-space (mm).
 */
export function analyzeToolpathSafety(input: AnalyzeToolpathSafetyInput): ToolpathSafetySummary {
  const {
    moves,
    sheetW,
    sheetH,
    thickness,
    margin,
    safeZ = 70,
    toolDiameter = 6,
    screwHoles = [],
    maxFindings = 80,
  } = input;

  const maxPassDepthMm =
    input.maxPassDepthMm ?? Math.max(12, Number((toolDiameter * 2.5).toFixed(1)));
  const findings: ToolpathSafetyFinding[] = [];
  const seenKeys = new Set<string>();
  const nearMissClampTol = 12;
  const minRapidClearZ = Math.max(2, Math.min(5, safeZ * 0.1));
  const tol = 0.5;

  let errorCount = 0;
  let warningCount = 0;
  let clampHits = 0;
  let lowZRappids = 0;
  let outOfBounds = 0;
  let marginViolations = 0;
  let deepPasses = 0;
  let maxCutDepthMm = 0;

  const pushFinding = (f: Omit<ToolpathSafetyFinding, "id">) => {
    const dedupeKey = `${f.kind}:${f.severity}:${Math.round(f.x / 5)}:${Math.round(f.y / 5)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    if (f.severity === "error") errorCount++;
    else warningCount++;
    if (f.kind === "clamp") clampHits++;
    else if (f.kind === "rapid-low-z") lowZRappids++;
    else if (f.kind === "out-of-bounds") outOfBounds++;
    else if (f.kind === "margin") marginViolations++;
    else if (f.kind === "pass-depth") deepPasses++;
    if (findings.length < maxFindings) {
      findings.push({ ...f, id: `${f.kind}-${f.moveIndex}-${findings.length}` });
    }
  };

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const [x1, y1, z1] = m.from;
    const [x2, y2, z2] = m.to;
    const minZ = Math.min(z1, z2);
    const bitR = Math.max(1, (m.toolDiameter || toolDiameter) / 2);

    if (m.kind !== "rapid" && m.kind !== "retract" && minZ < 0) {
      const depth = -minZ;
      if (depth > maxCutDepthMm) maxCutDepthMm = depth;
    }

    // 1. Out-of-bounds XY check (allow park/system moves outside sheet when high above safe Z)
    const isCuttingOrLow = m.kind !== "rapid" && m.kind !== "retract" || minZ < safeZ * 0.6;
    if (isCuttingOrLow) {
      const outside =
        x2 < -tol || x2 > sheetW + tol || y2 < -tol || y2 > sheetH + tol ||
        x1 < -tol || x1 > sheetW + tol || y1 < -tol || y1 > sheetH + tol;
      if (outside) {
        const ox = Math.min(Math.max(x2, -20), sheetW + 20);
        const oy = Math.min(Math.max(y2, -20), sheetH + 20);
        pushFinding({
          severity: "error",
          kind: "out-of-bounds",
          moveIndex: i,
          x: ox,
          y: oy,
          z: z2,
          message: `Move #${i + 1} leaves sheet bounds (${sheetW}×${sheetH}mm) at X${x2.toFixed(0)} Y${y2.toFixed(0)} Z${z2.toFixed(1)}.`,
        });
      }
    }

    // 2. Rapid move too low over material
    const xyLen = Math.hypot(x2 - x1, y2 - y1);
    if (m.kind === "rapid" && xyLen > 1 && minZ < minRapidClearZ) {
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const inSheet = midX >= 0 && midX <= sheetW && midY >= 0 && midY <= sheetH;
      if (inSheet) {
        pushFinding({
          severity: minZ <= 0.1 ? "error" : "warning",
          kind: "rapid-low-z",
          moveIndex: i,
          x: midX,
          y: midY,
          z: minZ,
          message: `Rapid move #${i + 1} travels at Z${minZ.toFixed(1)}mm (below safe clearance ${minRapidClearZ.toFixed(1)}mm).`,
        });
      }
    }

    // 3. Clamp screw collision & near-miss check
    if (screwHoles.length > 0 && (m.kind === "cut" || m.kind === "plunge" || m.kind === "ramp" || (m.kind === "rapid" && minZ < 8))) {
      for (const hole of screwHoles) {
        const clampR = Math.max(2, (hole.diameter || 6) / 2);
        const { dist, cx, cy } = pointToSegmentDist2D(hole.x, hole.y, x1, y1, x2, y2);
        const hitDist = clampR + bitR;
        if (dist <= hitDist + 0.2 && minZ < 6) {
          pushFinding({
            severity: "error",
            kind: "clamp",
            moveIndex: i,
            x: cx,
            y: cy,
            z: minZ,
            message: `Toolpath hits clamp screw at (${hole.x.toFixed(0)}, ${hole.y.toFixed(0)}) on move #${i + 1}.`,
          });
        } else if (dist <= hitDist + nearMissClampTol && minZ < 4 && m.operationKind !== "hole") {
          pushFinding({
            severity: "warning",
            kind: "clamp",
            moveIndex: i,
            x: cx,
            y: cy,
            z: minZ,
            message: `Pass near clamp screw (${(dist - hitDist).toFixed(1)}mm gap) at (${hole.x.toFixed(0)}, ${hole.y.toFixed(0)}).`,
          });
        }
      }
    }

    // 4. Cutting inside sheet edge margin (ignore clamp hole ops themselves)
    if (margin > 1 && m.operationKind !== "hole" && (m.kind === "cut" || m.kind === "ramp")) {
      const insideMargin =
        x2 >= -tol && x2 <= sheetW + tol && y2 >= -tol && y2 <= sheetH + tol &&
        (x2 < margin - tol || x2 > sheetW - margin + tol || y2 < margin - tol || y2 > sheetH - margin + tol);
      if (insideMargin) {
        pushFinding({
          severity: "warning",
          kind: "margin",
          moveIndex: i,
          x: x2,
          y: y2,
          z: z2,
          message: `Cut move #${i + 1} enters ${margin}mm edge margin at X${x2.toFixed(0)} Y${y2.toFixed(0)}.`,
        });
      }
    }

    // 5. Excessive single-pass depth check
    if ((m.kind === "cut" || m.kind === "plunge") && m.operationKind !== "hole" && z1 >= -0.05 && z2 < -maxPassDepthMm) {
      pushFinding({
        severity: "warning",
        kind: "pass-depth",
        moveIndex: i,
        x: x2,
        y: y2,
        z: z2,
        message: `Single pass plunges ${Math.abs(z2).toFixed(1)}mm (exceeds ${maxPassDepthMm}mm limit) on move #${i + 1}.`,
      });
    }
  }

  const remainingStockMm = Math.max(0, Number((thickness - maxCutDepthMm).toFixed(2)));
  return {
    findings,
    errorCount,
    warningCount,
    clampHits,
    lowZRappids,
    outOfBounds,
    marginViolations,
    deepPasses,
    maxCutDepthMm: Number(maxCutDepthMm.toFixed(2)),
    remainingStockMm,
    throughCut: maxCutDepthMm >= thickness - 0.15,
  };
}
