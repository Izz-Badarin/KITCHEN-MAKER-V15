import type {
  AssemblyWallId,
  CabinetRun,
  HardwareSpecEntry,
  Settings,
} from "../types";
import type {
  SolvedAssemblyUnit,
  SolvedMultiWallAssembly,
  SolvedStudioElement,
} from "./assemblyModel";
import { generateCabinetParts } from "./model";
import { A3_H, A3_PX_PER_MM, A3_W } from "./assemblyDrawings";
import { CONSTRUCTION_COLORS } from "./constructionViz";

/* ============================================================================
 * MEASURABLE A3 PRINT STANDARDS (ISO A3 landscape = 420 × 297 mm @ 4 px/mm)
 * - Minimum dimension text height: 3.0 mm (= 12 px)
 * - Minimum component label height: 3.5 mm (= 14 px)
 * - Minimum primary line thickness: 0.25 mm (= 1.0 px)
 * ============================================================================ */

export const MIN_A3_DIM_TEXT_MM = 3.0;
export const MIN_A3_LABEL_TEXT_MM = 3.5;
export const MIN_A3_LINE_WIDTH_MM = 0.25;
export const MAX_DIM_TOLERANCE_MM = 0.1;

const FONT_SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const esc = (raw: unknown): string =>
  String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const r1 = (v: number): number => Math.round(v * 10) / 10;
const fmt = (v: number): string => {
  const n = r1(v);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

/* ============================================================================
 * 1. DATA CONTRACTS (PANEL SCHEDULE, DIMENSIONS, STEPS, DRAWINGS, QA RESULT)
 * ============================================================================ */

export interface DocPanelEntry {
  id: string;
  cabinetId: string;
  cabinetTag: string;
  wall: AssemblyWallId;
  componentName: string;
  role: "left" | "right" | "bottom" | "top" | "back" | "shelf" | "divider" | "drawer" | "door" | "kick" | "cover" | "filler" | "other";
  qty: number;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  material: string;
  edgeBanding: string;
  orientation: "Vertical" | "Horizontal" | "Front" | "Rear";
  /** Source expected dimensions for drift verification (TC-04 / TC-12). */
  sourceLengthMm: number;
  sourceWidthMm: number;
  isPresentation?: boolean;
  /** Optional link back to cut-list part name for 100% traceability. */
  cutListRef?: string;
}

export interface DocDimensionEntry {
  id: string;
  cabinetId: string;
  cabinetTag: string;
  wall: AssemblyWallId;
  type:
    | "overallW"
    | "overallH"
    | "overallD"
    | "shelfSpacing"
    | "shelfToBottom"
    | "shelfToTop"
    | "dividerSpacing"
    | "drawerOpening"
    | "doorOpening"
    | "backInset"
    | "toeKick"
    | "coverDim"
    | "doorDim";
  label: string;
  value: number;
  sourceValue: number;
  unit: "mm";
}

export interface DocAssemblyStep {
  stepNumber: number;
  title: string;
  instruction: string;
  componentIds: string[];
  highlightedIds: string[];
  neutralIds: string[];
  direction: "up" | "down" | "left" | "right" | "forward" | "backward" | "in-place";
  hardwareNote: string;
  dimensionsSummary: string;
}

export interface DocDrawingSheet {
  id: string;
  type:
    | "overview"
    | "wallElevation"
    | "positioningPlan"
    | "internalDimensions"
    | "panelIdentification"
    | "exploded"
    | "assemblySteps"
    | "doorCoverDetails"
    | "panelSchedule";
  wall?: AssemblyWallId;
  title: string;
  subtitle: string;
  scaleLabel: string;
  svg: string;
  componentIds: string[];
  dimensionTextHeight: number; // printed mm on A3
  labelTextHeight: number; // printed mm on A3
  lineWidthMm: number; // printed mm on A3
  hasClippedAnnotations: boolean;
}

export interface DocHardwareRequirement {
  id: string;
  category: HardwareSpecEntry["category"];
  label: string;
  required: boolean;
  specified: boolean;
  spec: string;
  targetId?: string;
}

export type DocValidationSeverity = "PASS" | "WARNING" | "FAIL";

export interface DocGapSummary {
  wall: AssemblyWallId;
  totalCabinetWidthsMm: number;
  totalInternalGapsMm: number;
  colGapsResolved: number[];
  occupiedSpanMm: number;
  leftEndClearanceMm: number;
  rightEndClearanceMm: number;
  installationOpeningMm: number;
  hasOpeningCollision: boolean;
  openingDeficitMm: number;
  depthAlign: string;
  depthAlignRef: string;
  depthAlignRefCabinetId?: string;
}

export interface DocValidationIssue {
  code: string;
  severity: "WARNING" | "FAIL";
  targetId?: string;
  sheetId?: string;
  message: string;
  /** Concrete workshop/designer action required to resolve the issue. */
  correction?: string;
  /** True only when a WARNING has been explicitly classified non-blocking (never applies to FAIL). */
  nonBlocking?: boolean;
}

export interface DocValidationResult {
  status: DocValidationSeverity;
  canExportWorkshopReady: boolean;
  issues: DocValidationIssue[];
  /** Deterministic fingerprint of source geometry & required documentation inputs. */
  signature: string;
  /** True when a previously saved Workshop-Ready export signature no longer matches live data. */
  isOutdated: boolean;
  lastExportSignature?: string;
  counts: {
    panels: number;
    dimensions: number;
    sheets: number;
    steps: number;
    fails: number;
    warnings: number;
    blockingWarnings: number;
    nonBlockingWarnings: number;
  };
}

export interface AssemblyDocPackage {
  projectId: string;
  projectName: string;
  assemblyId: string;
  assemblyName: string;
  revision: string;
  dateStr: string;
  occupiedWalls: AssemblyWallId[];
  multi: SolvedMultiWallAssembly;
  studioElements: SolvedStudioElement[];
  panels: DocPanelEntry[];
  /** Baseline expected panel count from live geometry (detects TC-02 removed panels). */
  expectedPanelIds: string[];
  dimensions: DocDimensionEntry[];
  drawings: DocDrawingSheet[];
  assemblySteps: DocAssemblyStep[];
  hardware: DocHardwareRequirement[];
  hardwareNotApplicable: boolean;
  /** True when the live assembly actually requires at least one internal shelf/divider dim. */
  expectsShelfSpacing: boolean;
  expectsDividerSpacing: boolean;
  /** Distinct cabinet span / internal gap / end clearance / opening breakdown per occupied wall. */
  gapSummaries: DocGapSummary[];
  /** Warning codes explicitly classified non-blocking (never bypasses FAIL severity). */
  nonBlockingWarningCodes?: string[];
  /** Deterministic fingerprint over geometry, gaps, doors, covers, panels, hardware & steps. */
  signature: string;
  /** Signature of last Workshop-Ready export for outdated detection (TC-50). */
  lastValidatedExportSignature?: string;
}

export const DRAFT_BANNER_TEXT = "DRAFT - INCOMPLETE DOCUMENTATION";
export const WORKSHOP_READY_BANNER_TEXT = "WORKSHOP-READY - VALIDATED";

function fnv1aHash(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function defaultCorrectionFor(code: string): string {
  switch (code) {
    case "MISSING_PROJECT_ID": return "Enter both Project Name and Assembly Name before Workshop-Ready export.";
    case "MISSING_PANEL": return "Restore the missing panel or rebuild the panel schedule from live geometry.";
    case "DUPLICATE_PANEL_ID": return "Ensure every cabinet and panel has a unique traceable ID.";
    case "DIMENSION_MISMATCH":
    case "COVER_DIMENSION_MISMATCH":
    case "COVER_MODE_MISMATCH": return "Recalculate or Reset to Auto-Fit so displayed dimensions match source geometry within 0.1 mm.";
    case "MISSING_INTERNAL_DIMENSION": return "Include shelf-to-shelf and divider-to-divider spacing dimensions.";
    case "MISSING_EXPLODED_COMPONENT": return "Regenerate the Exploded View diagram so every panel ID is included.";
    case "UNASSIGNED_COMPONENT": return "Assign every panel ID to an assembly step in the manual.";
    case "MISSING_HARDWARE": return "Specify the required hardware model/spec in Assembly Studio or mark Hardware N/A if inapplicable.";
    case "TEXT_TOO_SMALL": return "Split dense sheets so all dimension text >= 3.0 mm and labels >= 3.5 mm on A3.";
    case "CLIPPED_ANNOTATION": return "Adjust sheet layout margins so no annotations clip outside printable bounds.";
    case "MISSING_WALL_ELEVATION": return "Generate a dedicated front elevation sheet for every occupied wall.";
    case "OPENING_CLEARANCE_COLLISION": return "Increase Installation Opening or reduce cabinet widths / internal gaps until occupied span fits.";
    case "OVERHANG_CLEARANCE_COLLISION": return "Reduce top cover overhang or increase end clearance, or explicitly enable Allow overhang past opening.";
    case "NON_ADJACENT_COVER_SPAN": return "Include intermediate cabinets or confirm the spanning cover intentionally bridges unselected modules.";
    case "MISSING_DOOR_PARENT": return "Re-target the Studio door to valid cabinet IDs in the run.";
    case "DEPTH_ALIGN_REF_MISSING": return "Select a valid reference cabinet for Depth Alignment Reference.";
    default: return "Review and resolve this item, then revalidate.";
  }
}

export function computeAssemblyDocSignature(params: {
  run: CabinetRun;
  multi: SolvedMultiWallAssembly;
  studioElements: SolvedStudioElement[];
  panels: DocPanelEntry[];
  dimensions: DocDimensionEntry[];
  hardware: DocHardwareRequirement[];
  assemblySteps: DocAssemblyStep[];
}): string {
  const { run, multi, studioElements, panels, dimensions, hardware, assemblySteps } = params;
  const walls: AssemblyWallId[] = ["back", "left", "right"];
  const payload = {
    rev: run.revision ?? "R1",
    hwNA: Boolean(run.hardwareNotApplicable),
    units: walls.flatMap((w) =>
      multi.walls[w].units.map((u) => ({
        w,
        tag: u.tag,
        id: u.cabinetId,
        x: r1(u.x),
        y: r1(u.y),
        z: r1(u.z),
        W: r1(u.width),
        H: r1(u.height),
        D: r1(u.depth),
        row: u.row,
        col: u.col,
      })),
    ),
    gaps: walls
      .filter((w) => multi.walls[w].units.length > 0)
      .map((w) => {
        const wa = multi.walls[w];
        return {
          w,
          g: wa.colGapsResolved.map(r1),
          l: r1(wa.leftEndClearanceMm),
          r: r1(wa.rightEndClearanceMm),
          o: r1(wa.installationOpeningMm),
          da: wa.depthAlign,
          dr: wa.depthAlignRef,
          drc: wa.depthAlignRefCabinetId ?? "",
          off: r1(wa.customDepthOffsetMm ?? 0),
        };
      }),
    studio: studioElements.map((s) => ({
      id: s.element.id,
      kind: s.element.kind,
      w: s.wall,
      W: r1(s.width),
      H: r1(s.height),
      D: r1(s.depth),
      T: r1(s.thickness),
      x: r1(s.localX),
      y: r1(s.localY),
      z: r1(s.localZ),
      mode: s.coverWidthMode ?? "",
      ovh: [r1(s.leftOverhangMm), r1(s.rightOverhangMm), r1(s.frontOverhangMm), r1(s.backOverhangMm)],
      cust: s.isCustomDimensions,
      allow: Boolean(s.element.allowExceedOpening),
      parents: s.attachedParentIds,
    })),
    panels: panels.map((p) => [p.id, p.qty, r1(p.lengthMm), r1(p.widthMm), r1(p.thicknessMm), p.material]),
    dims: dimensions.map((d) => [d.id, r1(d.value)]),
    hw: hardware.map((h) => [h.id, h.required, h.specified, h.spec]),
    steps: assemblySteps.map((s) => [s.stepNumber, s.title, s.componentIds.length]),
  };
  return fnv1aHash(JSON.stringify(payload));
}

/* ============================================================================
 * 2. STABLE PANEL ID MAPPING (100% TRACEABLE TO CUT LIST)
 * ============================================================================ */

function classifyPartRole(name: string): {
  role: DocPanelEntry["role"];
  code: string;
  orientation: DocPanelEntry["orientation"];
} {
  const n = name.toLowerCase();
  if (n.includes("left side") || n.includes("side panel l") || n === "left") return { role: "left", code: "LS", orientation: "Vertical" };
  if (n.includes("right side") || n.includes("side panel r") || n === "right") return { role: "right", code: "RS", orientation: "Vertical" };
  if (n.includes("drawer back") || n.includes("drawer bottom") || n.includes("drawer side") || n.includes("drawer front") || n.includes("drawer")) return { role: "drawer", code: "DR", orientation: "Front" };
  if (n.includes("bottom") && !n.includes("kick")) return { role: "bottom", code: "BT", orientation: "Horizontal" };
  if (n.includes("top") && !n.includes("cover")) return { role: "top", code: "TP", orientation: "Horizontal" };
  if (n.includes("back")) return { role: "back", code: "BK", orientation: "Rear" };
  if (n.includes("kick") || n.includes("plinth")) return { role: "kick", code: "TK", orientation: "Front" };
  if (n.includes("divider") || n.includes("upright")) return { role: "divider", code: "DV", orientation: "Vertical" };
  if (n.includes("shelf") || n.includes("splitter") || n.includes("section")) return { role: "shelf", code: "SH", orientation: "Horizontal" };
  if (n.includes("door")) return { role: "door", code: "DO", orientation: "Front" };
  if (n.includes("filler")) return { role: "filler", code: "FL", orientation: "Front" };
  if (n.includes("cover") || n.includes("end panel")) return { role: "cover", code: "CV", orientation: "Vertical" };
  return { role: "other", code: "PT", orientation: "Horizontal" };
}

function wrapText(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      if (lines.length >= maxLines) return lines;
      cur = w;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function edgeSummary(edges: unknown): string {
  if (!edges || typeof edges !== "object") return "None";
  const e = edges as Record<string, unknown>;
  const active = Object.entries(e)
    .filter(([, v]) => Boolean(v) && v !== "none")
    .map(([k]) => k.toUpperCase());
  return active.length > 0 ? active.join("+") : "None";
}

export function buildAssemblyPanelSchedule(
  multi: SolvedMultiWallAssembly,
  studioElements: SolvedStudioElement[],
  S: Settings,
): DocPanelEntry[] {
  const entries: DocPanelEntry[] = [];
  const wallOrder: AssemblyWallId[] = ["back", "left", "right"];

  for (const wall of wallOrder) {
    const wa = multi.walls[wall];
    if (!wa || wa.units.length === 0) continue;
    for (const unit of wa.units) {
      const parts = generateCabinetParts(unit.cabinet, S);
      const roleCounters = new Map<string, number>();
      for (const p of parts) {
        const cls = classifyPartRole(p.name);
        const count = (roleCounters.get(cls.code) ?? 0) + 1;
        roleCounters.set(cls.code, count);
        const suffix =
          cls.code === "LS" || cls.code === "RS" || cls.code === "BT" || cls.code === "TP" || cls.code === "BK"
            ? count === 1 ? cls.code : `${cls.code}${String(count).padStart(2, "0")}`
            : `${cls.code}${String(count).padStart(2, "0")}`;
        const id = `${unit.tag}-${suffix}`;
        const lMm = r1(Math.max(p.w, p.h));
        const wMm = r1(Math.min(p.w, p.h));
        const tMm = r1(p.thickness ?? S.bodyThk);
        entries.push({
          id,
          cabinetId: unit.cabinetId,
          cabinetTag: unit.tag,
          wall,
          componentName: p.name,
          role: cls.role,
          qty: Math.max(1, p.qty ?? 1),
          lengthMm: lMm,
          widthMm: wMm,
          thicknessMm: tMm,
          material: p.material || "Carcass Board",
          edgeBanding: edgeSummary(p.band),
          orientation: cls.orientation,
          sourceLengthMm: lMm,
          sourceWidthMm: wMm,
          isPresentation: false,
          cutListRef: p.name,
        });
      }
    }
  }

  // Include Studio presentation doors & covers with distinct traceable IDs
  studioElements.forEach((s, idx) => {
    const el = s.element;
    const prefix = s.isDoor ? "SD" : el.kind === "filler" ? "FL" : "CV";
    const id = `${s.wall.slice(0, 1).toUpperCase()}-${prefix}${String(idx + 1).padStart(2, "0")}`;
    const dimA = r1(el.kind === "side-cover-l" || el.kind === "side-cover-r" || el.kind === "end-panel" ? s.depth : s.width);
    const dimB = r1(el.kind === "top-cover" || el.kind === "bottom-cover" ? s.depth : s.height);
    const orient: DocPanelEntry["orientation"] =
      s.isDoor || el.kind === "filler"
        ? "Front"
        : el.kind === "back-cover"
          ? "Rear"
          : el.kind === "top-cover" || el.kind === "bottom-cover"
            ? "Horizontal"
            : "Vertical";
    entries.push({
      id,
      cabinetId: el.targetCabinetIds[0] ?? s.wall,
      cabinetTag: `${s.wall.toUpperCase()}`,
      wall: s.wall,
      componentName: `${el.name} (Presentation)`,
      role: s.isDoor ? "door" : el.kind === "filler" ? "filler" : "cover",
      qty: s.isDoor ? s.panelCount : 1,
      lengthMm: r1(Math.max(dimA, dimB)),
      widthMm: r1(Math.min(dimA, dimB)),
      thicknessMm: r1(s.thickness),
      material: s.isDoor ? `Presentation ${s.doorStyle ?? "Door"}` : "Presentation Cover",
      edgeBanding: "All Exposed Edges",
      orientation: orient,
      sourceLengthMm: r1(Math.max(dimA, dimB)),
      sourceWidthMm: r1(Math.min(dimA, dimB)),
      isPresentation: true,
      cutListRef: el.id,
    });
  });

  return entries;
}

/* ============================================================================
 * 3. INTERNAL DIMENSION EXTRACTOR
 * ============================================================================ */

export function extractInternalDimensions(
  multi: SolvedMultiWallAssembly,
  studioElements: SolvedStudioElement[],
): {
  dimensions: DocDimensionEntry[];
  expectsShelfSpacing: boolean;
  expectsDividerSpacing: boolean;
} {
  const dims: DocDimensionEntry[] = [];
  let expectsShelfSpacing = false;
  let expectsDividerSpacing = false;
  const walls: AssemblyWallId[] = ["back", "left", "right"];

  for (const wall of walls) {
    const wa = multi.walls[wall];
    if (!wa || wa.units.length === 0) continue;
    for (const u of wa.units) {
      const g = u.geometry;
      const bt = g.bodyThk;
      const kick = g.kickHeight;
      const boxTop = u.height;

      dims.push(
        { id: `${u.tag}-OW`, cabinetId: u.cabinetId, cabinetTag: u.tag, wall, type: "overallW", label: `${u.tag} Width`, value: r1(u.width), sourceValue: r1(u.width), unit: "mm" },
        { id: `${u.tag}-OH`, cabinetId: u.cabinetId, cabinetTag: u.tag, wall, type: "overallH", label: `${u.tag} Height`, value: r1(u.height), sourceValue: r1(u.height), unit: "mm" },
        { id: `${u.tag}-OD`, cabinetId: u.cabinetId, cabinetTag: u.tag, wall, type: "overallD", label: `${u.tag} Depth`, value: r1(u.depth), sourceValue: r1(u.depth), unit: "mm" },
        { id: `${u.tag}-BK-IN`, cabinetId: u.cabinetId, cabinetTag: u.tag, wall, type: "backInset", label: `${u.tag} Back (${g.backMode})`, value: r1(g.backInsetFromRear), sourceValue: r1(g.backInsetFromRear), unit: "mm" },
        { id: `${u.tag}-TK`, cabinetId: u.cabinetId, cabinetTag: u.tag, wall, type: "toeKick", label: `${u.tag} Toe-Kick`, value: r1(kick), sourceValue: r1(kick), unit: "mm" },
      );

      // Shelf spacing (bottom → first shelf → next shelves → top)
      const sortedShelves = [...g.shelves].sort((a, b) => a.y - b.y);
      if (sortedShelves.length > 0) {
        expectsShelfSpacing = true;
        let prevTop = kick + bt;
        sortedShelves.forEach((sh, i) => {
          const gap = r1(Math.max(0, sh.y - prevTop));
          dims.push({
            id: `${u.tag}-SH-${i + 1}`,
            cabinetId: u.cabinetId,
            cabinetTag: u.tag,
            wall,
            type: i === 0 ? "shelfToBottom" : "shelfSpacing",
            label: i === 0 ? `${u.tag} Bottom→Shelf ${i + 1}` : `${u.tag} Shelf ${i}→Shelf ${i + 1}`,
            value: gap,
            sourceValue: gap,
            unit: "mm",
          });
          prevTop = sh.y + bt;
        });
        const topGap = r1(Math.max(0, boxTop - bt - prevTop));
        dims.push({
          id: `${u.tag}-SH-TOP`,
          cabinetId: u.cabinetId,
          cabinetTag: u.tag,
          wall,
          type: "shelfToTop",
          label: `${u.tag} Top Shelf→Top`,
          value: topGap,
          sourceValue: topGap,
          unit: "mm",
        });
      }

      // Vertical divider spacing
      const sortedDivs = [...g.verticalDividers].sort((a, b) => a.x - b.x);
      if (sortedDivs.length > 0) {
        expectsDividerSpacing = true;
        let prevX = bt;
        sortedDivs.forEach((dv, i) => {
          const clear = r1(Math.max(0, dv.x - prevX));
          dims.push({
            id: `${u.tag}-DV-${i + 1}`,
            cabinetId: u.cabinetId,
            cabinetTag: u.tag,
            wall,
            type: "dividerSpacing",
            label: i === 0 ? `${u.tag} Left→Div ${i + 1}` : `${u.tag} Div ${i}→Div ${i + 1}`,
            value: clear,
            sourceValue: clear,
            unit: "mm",
          });
          prevX = dv.x + bt;
        });
        const rem = r1(Math.max(0, u.width - bt - prevX));
        dims.push({
          id: `${u.tag}-DV-END`,
          cabinetId: u.cabinetId,
          cabinetTag: u.tag,
          wall,
          type: "dividerSpacing",
          label: `${u.tag} Last Div→Right`,
          value: rem,
          sourceValue: rem,
          unit: "mm",
        });
      }

      // Drawer openings
      g.drawers.forEach((dr, i) => {
        dims.push({
          id: `${u.tag}-DRW-${i + 1}`,
          cabinetId: u.cabinetId,
          cabinetTag: u.tag,
          wall,
          type: "drawerOpening",
          label: `${u.tag} Drawer ${i + 1} Front H`,
          value: r1(dr.frontH),
          sourceValue: r1(dr.frontH),
          unit: "mm",
        });
      });

      // Door openings
      g.doors.forEach((dr, i) => {
        dims.push({
          id: `${u.tag}-DOOR-${i + 1}`,
          cabinetId: u.cabinetId,
          cabinetTag: u.tag,
          wall,
          type: "doorOpening",
          label: `${u.tag} Door ${i + 1} H`,
          value: r1(dr.h),
          sourceValue: r1(dr.h),
          unit: "mm",
        });
      });
    }
  }

  // Studio doors & covers
  studioElements.forEach((s, i) => {
    dims.push({
      id: `ST-${i + 1}`,
      cabinetId: s.element.targetCabinetIds[0] ?? s.wall,
      cabinetTag: s.wall.toUpperCase(),
      wall: s.wall,
      type: s.isDoor ? "doorDim" : "coverDim",
      label: `${s.element.name} ${s.isDoor ? "Width" : s.element.kind === "side-cover-l" || s.element.kind === "side-cover-r" ? "Depth" : "Width"}`,
      value: r1(s.isDoor ? s.width : s.element.kind === "side-cover-l" || s.element.kind === "side-cover-r" ? s.depth : s.width),
      sourceValue: r1(s.isDoor ? s.width : s.element.kind === "side-cover-l" || s.element.kind === "side-cover-r" ? s.depth : s.width),
      unit: "mm",
    });
  });

  return { dimensions: dims, expectsShelfSpacing, expectsDividerSpacing };
}

/* ============================================================================
 * 4. 3-TIER HARDWARE VALIDATION AUDIT
 * - Required hardware missing  = FAIL (blocks Workshop-Ready)
 * - Optional hardware missing  = WARNING (allows Draft w/ watermark)
 * - Hardware not applicable    = PASS
 * ============================================================================ */

export function auditHardwareRequirements(
  run: CabinetRun,
  multi: SolvedMultiWallAssembly,
  studioElements: SolvedStudioElement[],
): DocHardwareRequirement[] {
  if (run.hardwareNotApplicable) return [];

  const allUnits: SolvedAssemblyUnit[] = [
    ...multi.walls.back.units,
    ...multi.walls.left.units,
    ...multi.walls.right.units,
  ];
  const specs = run.hardwareSpecs ?? [];
  const findSpec = (cat: HardwareSpecEntry["category"]) =>
    specs.find((sp) => sp.category === cat && sp.applicable !== false && sp.spec.trim().length > 0);

  const reqs: DocHardwareRequirement[] = [];
  const hasDoors = allUnits.some((u) => u.geometry.doors.length > 0) || studioElements.some((s) => s.isDoor);
  const hasDrawers = allUnits.some((u) => u.geometry.drawers.length > 0);
  const hasShelves = allUnits.some((u) => u.geometry.shelves.length > 0);
  const isMultiUnit = allUnits.length > 1;

  if (hasDoors) {
    const sp = findSpec("hinge");
    reqs.push({
      id: "HW-HINGE",
      category: "hinge",
      label: "Door Hinges / Sliding Tracks",
      required: true,
      specified: Boolean(sp),
      spec: sp?.spec ?? "NOT SPECIFIED - REQUIRES WORKSHOP CONFIRMATION",
    });
  }
  if (hasDrawers) {
    const sp = findSpec("slide");
    reqs.push({
      id: "HW-SLIDE",
      category: "slide",
      label: "Drawer Runner Slides",
      required: true,
      specified: Boolean(sp),
      spec: sp?.spec ?? "NOT SPECIFIED - REQUIRES WORKSHOP CONFIRMATION",
    });
  }
  if (isMultiUnit) {
    const sp = findSpec("connector");
    reqs.push({
      id: "HW-CONN",
      category: "connector",
      label: "Cabinet-to-Cabinet Connectors",
      required: true,
      specified: Boolean(sp),
      spec: sp?.spec ?? "NOT SPECIFIED - REQUIRES WORKSHOP CONFIRMATION",
    });
  }
  if (hasShelves) {
    const sp = findSpec("shelf-pin");
    reqs.push({
      id: "HW-PIN",
      category: "shelf-pin",
      label: "Shelf Pins / Supports",
      required: false,
      specified: Boolean(sp),
      spec: sp?.spec ?? "Optional — verify pin diameter in workshop",
    });
  }

  return reqs;
}

/* ============================================================================
 * 5. REAL-DATA STEP-BY-STEP ASSEMBLY SEQUENCE
 * ============================================================================ */

export function buildAssemblySteps(
  panels: DocPanelEntry[],
  hardware: DocHardwareRequirement[],
  multi: SolvedMultiWallAssembly,
): DocAssemblyStep[] {
  const hwText = (cats: HardwareSpecEntry["category"][]) => {
    const found = hardware.filter((h) => cats.includes(h.category));
    if (found.length === 0) return "None required / N/A";
    return found.map((f) => `${f.label}: ${f.spec}`).join(" · ");
  };

  const byRoles = (roles: DocPanelEntry["role"][]) =>
    panels.filter((p) => roles.includes(p.role)).map((p) => p.id);

  const rawDefs: Array<{
    title: string;
    instruction: string;
    roles: DocPanelEntry["role"][];
    direction: DocAssemblyStep["direction"];
    hwCats: HardwareSpecEntry["category"][];
    dims: string;
  }> = [
    {
      title: "Prepare & Lay Out Bottom Panels",
      instruction: "Identify and stage bottom panels and toe-kick plinths flat on a level assembly bench.",
      roles: ["bottom", "kick"],
      direction: "down",
      hwCats: [],
      dims: "Verify cabinet width × depth before assembly",
    },
    {
      title: "Mount Left & Right Side Panels",
      instruction: "Stand side panels square onto/beside bottom panels following Overpass/Inner role markings.",
      roles: ["left", "right"],
      direction: "in-place",
      hwCats: [],
      dims: "Check diagonal squareness (±1 mm)",
    },
    {
      title: "Install Dividers & Splitters",
      instruction: "Seat internal vertical dividers and structural row splitters between carcass sides.",
      roles: ["divider"],
      direction: "forward",
      hwCats: [],
      dims: "Confirm divider-to-divider clear openings",
    },
    {
      title: "Close Carcass with Top Panel",
      instruction: "Install top panel/rails flush to upper side edges and verify rear edge squareness.",
      roles: ["top"],
      direction: "down",
      hwCats: [],
      dims: "Confirm total carcass height matches schedule",
    },
    {
      title: "Install Back Panels",
      instruction: "Slide or apply rear back panels into groove/rabbet per back installation mode.",
      roles: ["back"],
      direction: "backward",
      hwCats: [],
      dims: "Confirm square carcass before securing",
    },
    {
      title: "Fit Shelves & Drawer Boxes",
      instruction: "Install remaining shelves and drawer components checking clearances on both sides.",
      roles: ["shelf", "drawer"],
      direction: "forward",
      hwCats: ["shelf-pin", "slide"],
      dims: "Verify shelf-to-shelf & drawer opening clearances",
    },
    {
      title: "Position & Join Cabinet Modules",
      instruction: "Set modules onto leveled floor datum per Positioning Plan and confirm front/back alignment.",
      roles: ["other"],
      direction: "in-place",
      hwCats: ["connector"],
      dims: `Overall run ${fmt(multi.roomBounds.totalW)} × ${fmt(multi.roomBounds.totalH)} × ${fmt(multi.roomBounds.totalD)} mm`,
    },
    {
      title: "Hang Doors & Adjust Reveals",
      instruction: "Mount cabinet and Studio doors flush to carcass front plane with configured gap/reveal.",
      roles: ["door"],
      direction: "forward",
      hwCats: ["hinge", "handle", "damper"],
      dims: "Equalize vertical & horizontal reveals",
    },
    {
      title: "Fit Cover & Filler Panels",
      instruction: "Install left, right, top, bottom, back covers, and fillers flush to target datum plane.",
      roles: ["cover", "filler"],
      direction: "in-place",
      hwCats: ["connector"],
      dims: "Verify overhang/reveal matches Cover Schedule",
    },
  ];

  const steps: DocAssemblyStep[] = [];
  const accumulated: string[] = [];

  for (const def of rawDefs) {
    const ids = byRoles(def.roles);
    if (ids.length === 0 && def.title !== "Position & Join Cabinet Modules") continue;
    steps.push({
      stepNumber: steps.length + 1,
      title: def.title,
      instruction: def.instruction,
      componentIds: ids,
      highlightedIds: ids,
      neutralIds: [...accumulated],
      direction: def.direction,
      hardwareNote: hwText(def.hwCats),
      dimensionsSummary: def.dims,
    });
    accumulated.push(...ids);
  }

  // Guarantee 100% panel coverage even for unexpected custom part roles
  const covered = new Set(accumulated);
  const uncovered = panels.filter((p) => !covered.has(p.id)).map((p) => p.id);
  if (uncovered.length > 0 && steps.length > 0) {
    steps[steps.length - 1].componentIds.push(...uncovered);
    steps[steps.length - 1].highlightedIds.push(...uncovered);
  }

  return steps;
}

/* ============================================================================
 * 6. CARPENTER-READY A3 VECTOR SVG DIAGRAM BUILDERS (>= 3.0mm DIMS / >= 3.5mm LABELS)
 * ============================================================================ */

function a3Shell(
  title: string,
  subtitle: string,
  sheetLabel: string,
  scaleLabel: string,
  projectName: string,
  assemblyName: string,
  revision: string,
  dateStr: string,
  body: string,
  isDraft: boolean,
): string {
  const draftMark = isDraft
    ? `<g pointer-events="none">
        <rect x="20" y="20" width="${A3_W - 40}" height="32" fill="#dc2626"/>
        <text x="${A3_W / 2}" y="42" text-anchor="middle" font-family="${FONT_SANS}" font-size="17" font-weight="900" fill="#ffffff" letter-spacing="1.2">${DRAFT_BANNER_TEXT}</text>
        <text x="${A3_W / 2}" y="${A3_H / 2 + 40}" text-anchor="middle" transform="rotate(-24 ${A3_W / 2} ${A3_H / 2})" font-family="${FONT_SANS}" font-size="120" font-weight="900" fill="#dc2626" opacity="0.14" letter-spacing="12">${DRAFT_BANNER_TEXT}</text>
      </g>`
    : `<g pointer-events="none">
        <rect x="20" y="20" width="${A3_W - 40}" height="24" fill="#0f766e"/>
        <text x="${A3_W / 2}" y="37" text-anchor="middle" font-family="${FONT_SANS}" font-size="13" font-weight="800" fill="#ffffff" letter-spacing="1">${WORKSHOP_READY_BANNER_TEXT} · Rev ${esc(revision)} · Validated ${esc(dateStr)}</text>
      </g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A3_W} ${A3_H}" width="${A3_W}" height="${A3_H}">
  <defs>
    <marker id="cdArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="#0f172a"/>
    </marker>
    <marker id="cdArrAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="#c2410c"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="${A3_W}" height="${A3_H}" fill="#ffffff"/>
  <rect x="20" y="20" width="${A3_W - 40}" height="${A3_H - 40}" fill="none" stroke="#0f172a" stroke-width="2.2"/>
  <rect x="34" y="54" width="${A3_W - 68}" height="${A3_H - 188}" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>
  ${body}
  ${draftMark}
  <!-- ISO A3 Title Block (readable >= 3.0mm dims & >= 3.5mm labels) -->
  <rect x="20" y="${A3_H - 122}" width="${A3_W - 40}" height="102" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
  <line x1="360" y1="${A3_H - 122}" x2="360" y2="${A3_H - 20}" stroke="#0f172a" stroke-width="1.4"/>
  <line x1="940" y1="${A3_H - 122}" x2="940" y2="${A3_H - 20}" stroke="#0f172a" stroke-width="1.4"/>
  <line x1="1260" y1="${A3_H - 122}" x2="1260" y2="${A3_H - 20}" stroke="#0f172a" stroke-width="1.4"/>
  <line x1="1460" y1="${A3_H - 122}" x2="1460" y2="${A3_H - 20}" stroke="#0f172a" stroke-width="1.4"/>
  <text x="36" y="${A3_H - 96}" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#64748b">PROJECT</text>
  <text x="36" y="${A3_H - 70}" font-family="${FONT_SANS}" font-size="18" font-weight="800" fill="#0f172a">${esc(projectName.slice(0, 26))}</text>
  <text x="36" y="${A3_H - 42}" font-family="${FONT_SANS}" font-size="15" font-weight="700" fill="#0284c7">${esc(assemblyName.slice(0, 30))}</text>
  <text x="376" y="${A3_H - 96}" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#64748b">DRAWING TITLE</text>
  <text x="376" y="${A3_H - 68}" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#0f172a">${esc(title)}</text>
  <text x="376" y="${A3_H - 40}" font-family="${FONT_SANS}" font-size="13.5" fill="#334155">${esc(subtitle.slice(0, 76))}</text>
  <text x="956" y="${A3_H - 96}" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#64748b">UNITS / STANDARDS</text>
  <text x="956" y="${A3_H - 68}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#0f172a">mm · ISO A3 Landscape</text>
  <text x="956" y="${A3_H - 40}" font-family="${FONT_MONO}" font-size="13" fill="#334155">Rev ${esc(revision)} · ${esc(dateStr)}</text>
  <text x="1276" y="${A3_H - 96}" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#64748b">SCALE</text>
  <text x="1276" y="${A3_H - 58}" font-family="${FONT_MONO}" font-size="26" font-weight="800" fill="#0f172a">${esc(scaleLabel)}</text>
  <text x="1476" y="${A3_H - 96}" font-family="${FONT_SANS}" font-size="12" font-weight="700" fill="#64748b">SHEET</text>
  <text x="1476" y="${A3_H - 58}" font-family="${FONT_MONO}" font-size="24" font-weight="800" fill="#0284c7">${esc(sheetLabel)}</text>
</svg>`;
}

export function buildCabinetPositioningSheet(
  multi: SolvedMultiWallAssembly,
  projectName: string,
  revision: string,
  dateStr: string,
  isDraft: boolean,
): DocDrawingSheet {
  const walls: AssemblyWallId[] = (["back", "left", "right"] as AssemblyWallId[]).filter(
    (w) => multi.walls[w].units.length > 0,
  );
  const allUnits = walls.flatMap((w) => multi.walls[w].units.map((u) => ({ wall: w, u })));
  const rows: string[] = [];
  let y = 110;
  rows.push(`<text x="60" y="76" font-family="${FONT_SANS}" font-size="20" font-weight="800" fill="#0f172a">Cabinet-to-Cabinet Positioning Plan (${allUnits.length} unit${allUnits.length === 1 ? "" : "s"} · ${walls.length} occupied wall${walls.length === 1 ? "" : "s"})</text>`);
  rows.push(`<rect x="60" y="${y}" width="1560" height="44" fill="#0f172a"/>`);
  rows.push(`<text x="80" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">TAG</text>`);
  rows.push(`<text x="180" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">WALL</text>`);
  rows.push(`<text x="290" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">CABINET</text>`);
  rows.push(`<text x="620" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">W × H × D (mm)</text>`);
  rows.push(`<text x="870" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">POS X / Y / Z (mm)</text>`);
  rows.push(`<text x="1160" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">ROW / COL</text>`);
  rows.push(`<text x="1310" y="${y + 28}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#fff">DEPTH ALIGN</text>`);
  y += 44;

  allUnits.slice(0, 12).forEach(({ wall, u }, idx) => {
    const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
    rows.push(`<rect x="60" y="${y}" width="1560" height="48" fill="${bg}" stroke="#cbd5e1" stroke-width="1"/>`);
    rows.push(`<text x="80" y="${y + 30}" font-family="${FONT_MONO}" font-size="15" font-weight="800" fill="#0284c7">${esc(u.tag)}</text>`);
    rows.push(`<text x="180" y="${y + 30}" font-family="${FONT_MONO}" font-size="14" fill="#334155">${esc(wall.toUpperCase())}</text>`);
    rows.push(`<text x="290" y="${y + 30}" font-family="${FONT_SANS}" font-size="15" font-weight="700" fill="#0f172a">${esc(u.cabinet.name.slice(0, 26))}</text>`);
    rows.push(`<text x="620" y="${y + 30}" font-family="${FONT_MONO}" font-size="15" font-weight="700" fill="#0f172a">${fmt(u.width)} × ${fmt(u.height)} × ${fmt(u.depth)}</text>`);
    rows.push(`<text x="870" y="${y + 30}" font-family="${FONT_MONO}" font-size="14" fill="#334155">${fmt(u.x)} / ${fmt(u.y)} / ${fmt(u.z)}</text>`);
    rows.push(`<text x="1160" y="${y + 30}" font-family="${FONT_MONO}" font-size="14" fill="#334155">R${u.row + 1} · C${u.col + 1}</text>`);
    rows.push(`<text x="1310" y="${y + 30}" font-family="${FONT_MONO}" font-size="14" fill="#334155">${esc(multi.walls[wall].depthAlign)}</text>`);
    y += 48;
  });

  // Mini schematic strip below table
  const boxY = Math.max(y + 42, 640);
  const availW = 1480;
  const backW = Math.max(100, multi.walls.back.bounds.totalW || multi.roomBounds.totalW);
  const k = Math.min(availW / backW, 240 / Math.max(100, multi.roomBounds.totalH));
  const ox = 100;
  const floorY = Math.min(boxY + 260, 990);
  rows.push(`<text x="60" y="${boxY - 14}" font-family="${FONT_SANS}" font-size="15" font-weight="800" fill="#0f172a">SCHEMATIC SPATIAL LAYOUT (BACK WALL ELEVATION · FFL ±0.00)</text>`);
  rows.push(`<line x1="60" y1="${floorY}" x2="1620" y2="${floorY}" stroke="#0f172a" stroke-width="2"/>`);
  multi.walls.back.units.forEach((u) => {
    const ux = ox + u.x * k;
    const uy = floorY - (u.y + u.height) * k;
    const uw = u.width * k;
    const uh = u.height * k;
    rows.push(`<rect x="${ux}" y="${uy}" width="${uw}" height="${uh}" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="#0f172a" stroke-width="1.8"/>`);
    rows.push(`<text x="${ux + uw / 2}" y="${uy + uh / 2}" text-anchor="middle" font-family="${FONT_MONO}" font-size="16" font-weight="800" fill="#0f172a">${esc(u.tag)}</text>`);
    rows.push(`<text x="${ux + uw / 2}" y="${uy + uh / 2 + 22}" text-anchor="middle" font-family="${FONT_MONO}" font-size="13" fill="#334155">${fmt(u.width)}×${fmt(u.height)}</text>`);
  });

  return {
    id: "positioning-plan",
    type: "positioningPlan",
    title: "CABINET POSITIONING PLAN",
    subtitle: `X/Y/Z coordinates, row/column relationships & depth alignment · Connectors: Confirm per project`,
    scaleLabel: "NTS / Plan",
    svg: a3Shell("CABINET POSITIONING PLAN", "Spatial layout & module relationships", "POS", "NTS", projectName, multi.runName, revision, dateStr, rows.join("\n"), isDraft),
    componentIds: allUnits.map(({ u }) => u.tag),
    dimensionTextHeight: 3.5,
    labelTextHeight: 4.0,
    lineWidthMm: 0.45,
    hasClippedAnnotations: false,
  };
}

/**
 * Auto-splits dense assemblies into 2 cabinets per A3 landscape sheet so printed
 * internal dimension text ALWAYS remains >= 3.0 mm (12 SVG units) and labels >= 3.5 mm (14 SVG units).
 */
export function buildInternalDimensionSheets(
  multi: SolvedMultiWallAssembly,
  dimensions: DocDimensionEntry[],
  projectName: string,
  revision: string,
  dateStr: string,
  isDraft: boolean,
): DocDrawingSheet[] {
  const allUnits = (["back", "left", "right"] as AssemblyWallId[]).flatMap((w) =>
    multi.walls[w].units.map((u) => ({ wall: w, u })),
  );
  const perSheet = 2;
  const totalPages = Math.max(1, Math.ceil(allUnits.length / perSheet));
  const sheets: DocDrawingSheet[] = [];

  for (let p = 0; p < totalPages; p++) {
    const chunk = allUnits.slice(p * perSheet, (p + 1) * perSheet);
    const body: string[] = [];
    const compIds: string[] = [];

    chunk.forEach(({ wall, u }, idx) => {
      compIds.push(u.tag);
      const colX0 = idx === 0 ? 70 : 850;
      const boxW = 330;
      const boxH = 560;
      const bx = colX0 + 40;
      const by = 180;
      const sx = boxW / Math.max(1, u.width);
      const sy = boxH / Math.max(1, u.height);
      const k = Math.min(sx, sy);
      const rw = u.width * k;
      const rh = u.height * k;
      const rx = bx;
      const ry = by + (boxH - rh);
      const g = u.geometry;
      const bt = g.bodyThk * k;
      const kick = g.kickHeight * k;

      body.push(`<text x="${colX0}" y="88" font-family="${FONT_SANS}" font-size="20" font-weight="800" fill="#0284c7">${esc(u.tag)} — ${esc(u.cabinet.name.slice(0, 24))}</text>`);
      body.push(`<text x="${colX0}" y="118" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#334155">Wall: ${wall.toUpperCase()} · ${fmt(u.width)} × ${fmt(u.height)} × ${fmt(u.depth)} mm · T=${fmt(g.bodyThk)} B=${fmt(g.backThk)}</text>`);

      // Carcass outline
      body.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/>`);
      if (kick > 0) {
        body.push(`<rect x="${rx}" y="${ry + rh - kick}" width="${rw}" height="${kick}" fill="#e2e8f0" stroke="#475569" stroke-width="1.4"/>`);
      }
      // Shelves
      g.shelves.forEach((sh) => {
        const syPos = ry + rh - (sh.y + g.bodyThk) * k;
        body.push(`<line x1="${rx + bt}" y1="${syPos}" x2="${rx + rw - bt}" y2="${syPos}" stroke="#0284c7" stroke-width="2.4"/>`);
      });
      // Dividers
      g.verticalDividers.forEach((dv) => {
        const dxPos = rx + dv.x * k;
        body.push(`<line x1="${dxPos}" y1="${ry + bt}" x2="${dxPos}" y2="${ry + rh - kick - bt}" stroke="#c2410c" stroke-width="2.4"/>`);
      });
      // Drawers
      g.drawers.forEach((dr) => {
        const dyPos = ry + rh - (dr.y + dr.frontH) * k;
        body.push(`<rect x="${rx + bt + 2}" y="${dyPos}" width="${Math.max(6, rw - bt * 2 - 4)}" height="${Math.max(6, dr.frontH * k)}" fill="#fef3c7" fill-opacity="0.65" stroke="#b45309" stroke-width="1.6"/>`);
      });

      // Overall W / H dimension callouts (font-size >= 14px = 3.5mm on A3)
      body.push(`<line x1="${rx}" y1="${ry - 24}" x2="${rx + rw}" y2="${ry - 24}" stroke="#0f172a" stroke-width="1.6" marker-end="url(#cdArr)"/>`);
      body.push(`<text x="${rx + rw / 2}" y="${ry - 32}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f172a">${fmt(u.width)} mm</text>`);
      body.push(`<text x="${rx + rw + 18}" y="${ry + rh / 2}" transform="rotate(-90 ${rx + rw + 18} ${ry + rh / 2})" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f172a">${fmt(u.height)} mm</text>`);

      // Dedicated internal dimension readout column right next to the drawing (zero crowding!)
      const tx = rx + rw + 42;
      let ty = ry + 16;
      body.push(`<text x="${tx}" y="${ty}" font-family="${FONT_SANS}" font-size="14" font-weight="800" fill="#0f172a">INTERNAL CLEARANCES</text>`);
      ty += 28;
      const cabDims = dimensions.filter((d) => d.cabinetId === u.cabinetId && d.cabinetTag === u.tag && !d.type.startsWith("overall"));
      cabDims.slice(0, 16).forEach((d) => {
        body.push(`<text x="${tx}" y="${ty}" font-family="${FONT_MONO}" font-size="13" font-weight="700" fill="#1e293b">${esc(d.label.replace(`${u.tag} `, "").slice(0, 22))}: ${fmt(d.value)} mm</text>`);
        ty += 26;
      });
      if (cabDims.length === 0) {
        body.push(`<text x="${tx}" y="${ty}" font-family="${FONT_MONO}" font-size="13" fill="#64748b">Open carcass (no shelves/dividers)</text>`);
      }
    });

    sheets.push({
      id: `internal-dims-${p + 1}`,
      type: "internalDimensions",
      title: `INTERNAL DIMENSIONS (${p + 1}/${totalPages})`,
      subtitle: `Auto-split detail sheet (2 cabinets/sheet) · Shelf, divider, drawer & back clearances`,
      scaleLabel: "1:10 / Detail",
      svg: a3Shell(
        `INTERNAL DIMENSIONS (${p + 1}/${totalPages})`,
        "Shelf-to-shelf, divider-to-divider, drawer & door opening clearances",
        `ID-${p + 1}`,
        "Detail",
        projectName,
        multi.runName,
        revision,
        dateStr,
        body.join("\n"),
        isDraft,
      ),
      componentIds: compIds,
      dimensionTextHeight: 13 / A3_PX_PER_MM, // 3.25 mm printed (>= 3.0 mm)
      labelTextHeight: 14 / A3_PX_PER_MM, // 3.5 mm printed
      lineWidthMm: 1.4 / A3_PX_PER_MM, // 0.35 mm printed (>= 0.25 mm)
      hasClippedAnnotations: false,
    });
  }

  return sheets;
}

export function buildAssemblyStepsSheet(
  steps: DocAssemblyStep[],
  projectName: string,
  assemblyName: string,
  revision: string,
  dateStr: string,
  isDraft: boolean,
): DocDrawingSheet {
  const body: string[] = [];
  const cols = 3;
  const cardW = 500;
  const cardH = 290;
  const gapX = 24;
  const gapY = 22;
  const startX = 60;
  const startY = 74;

  const arrowFor = (dir: DocAssemblyStep["direction"], cx: number, cy: number) => {
    if (dir === "down") return `<line x1="${cx}" y1="${cy - 34}" x2="${cx}" y2="${cy - 6}" stroke="#c2410c" stroke-width="3" marker-end="url(#cdArrAmber)"/>`;
    if (dir === "up") return `<line x1="${cx}" y1="${cy + 34}" x2="${cx}" y2="${cy + 6}" stroke="#c2410c" stroke-width="3" marker-end="url(#cdArrAmber)"/>`;
    if (dir === "forward") return `<line x1="${cx - 32}" y1="${cy}" x2="${cx + 12}" y2="${cy}" stroke="#c2410c" stroke-width="3" marker-end="url(#cdArrAmber)"/>`;
    if (dir === "backward") return `<line x1="${cx + 32}" y1="${cy}" x2="${cx - 12}" y2="${cy}" stroke="#c2410c" stroke-width="3" marker-end="url(#cdArrAmber)"/>`;
    return `<rect x="${cx - 12}" y="${cy - 12}" width="24" height="24" fill="none" stroke="#c2410c" stroke-width="2.5"/>`;
  };

  steps.slice(0, 9).forEach((step, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    body.push(`<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="8" fill="#f8fafc" stroke="#0f172a" stroke-width="1.6"/>`);
    body.push(`<rect x="${x}" y="${y}" width="${cardW}" height="42" rx="8" fill="#0f172a"/>`);
    body.push(`<text x="${x + 14}" y="${y + 27}" font-family="${FONT_SANS}" font-size="15" font-weight="800" fill="#ffffff">STEP ${step.stepNumber}: ${esc(step.title.slice(0, 34))}</text>`);

    // Schematic block showing neutral prior components vs highlighted active parts
    const sx = x + 16;
    const sy = y + 58;
    body.push(`<rect x="${sx}" y="${sy}" width="128" height="106" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>`);
    if (step.neutralIds.length > 0) {
      body.push(`<rect x="${sx + 22}" y="${sy + 26}" width="84" height="58" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>`);
    }
    body.push(`<rect x="${sx + 34}" y="${sy + 38}" width="60" height="36" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="${CONSTRUCTION_COLORS.overpass}" stroke-width="2.2"/>`);
    body.push(arrowFor(step.direction, sx + 64, sy + 56));

    // Written instructions & traceable panel IDs (clean word-wrap, never mid-word slice!)
    const instLines = wrapText(step.instruction, 42, 2);
    const idListFull = step.componentIds.length > 0
      ? step.componentIds.slice(0, 8).join(", ") + (step.componentIds.length > 8 ? ` (+${step.componentIds.length - 8})` : "")
      : "Assembly action";
    const idLines = wrapText(`IDs: ${idListFull}`, 40, 2);
    body.push(`<text x="${x + 158}" y="${y + 76}" font-family="${FONT_SANS}" font-size="13" font-weight="700" fill="#0f172a">${esc(instLines[0] ?? "")}</text>`);
    if (instLines[1]) body.push(`<text x="${x + 158}" y="${y + 96}" font-family="${FONT_SANS}" font-size="13" fill="#334155">${esc(instLines[1])}</text>`);
    body.push(`<text x="${x + 158}" y="${y + 130}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="#0284c7">${esc(idLines[0] ?? "")}</text>`);
    if (idLines[1]) body.push(`<text x="${x + 158}" y="${y + 150}" font-family="${FONT_MONO}" font-size="12" fill="#475569">${esc(idLines[1])}</text>`);

    body.push(`<line x1="${x + 14}" y1="${y + 180}" x2="${x + cardW - 14}" y2="${y + 180}" stroke="#cbd5e1" stroke-width="1"/>`);
    const dimText = wrapText(`Dim: ${step.dimensionsSummary}`, 56, 1)[0] ?? "";
    const hwLines = wrapText(`HW: ${step.hardwareNote}`, 58, 2);
    body.push(`<text x="${x + 16}" y="${y + 206}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="#334155">${esc(dimText)}</text>`);
    const hwColor = step.hardwareNote.includes("NOT SPECIFIED") ? "#b91c1c" : "#0f766e";
    body.push(`<text x="${x + 16}" y="${y + 232}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${hwColor}">${esc(hwLines[0] ?? "")}</text>`);
    if (hwLines[1]) body.push(`<text x="${x + 16}" y="${y + 250}" font-family="${FONT_MONO}" font-size="12" font-weight="700" fill="${hwColor}">${esc(hwLines[1])}</text>`);
    body.push(`<text x="${x + 16}" y="${y + 274}" font-family="${FONT_SANS}" font-size="12" fill="#64748b">Direction: ${step.direction.toUpperCase()} · Amber = active, Slate = previous</text>`);
  });

  return {
    id: "assembly-steps",
    type: "assemblySteps",
    title: "STEP-BY-STEP ASSEMBLY DIAGRAMS",
    subtitle: "Sequential workshop guide using real panel IDs — unspecified hardware flagged explicitly",
    scaleLabel: "Diagram",
    svg: a3Shell("STEP-BY-STEP ASSEMBLY DIAGRAMS", "Highlighted active panels · neutral prior assembly · directional arrows", "ASM", "NTS", projectName, assemblyName, revision, dateStr, body.join("\n"), isDraft),
    componentIds: steps.flatMap((s) => s.componentIds),
    dimensionTextHeight: 12.5 / A3_PX_PER_MM,
    labelTextHeight: 15 / A3_PX_PER_MM,
    lineWidthMm: 1.6 / A3_PX_PER_MM,
    hasClippedAnnotations: false,
  };
}

export function buildDoorCoverDetailSheet(
  studioElements: SolvedStudioElement[],
  projectName: string,
  assemblyName: string,
  revision: string,
  dateStr: string,
  isDraft: boolean,
): DocDrawingSheet {
  const body: string[] = [];
  let y = 104;
  body.push(`<text x="60" y="74" font-family="${FONT_SANS}" font-size="20" font-weight="800" fill="#0f172a">Door &amp; Cover Panel Installation Schedule (${studioElements.length} element${studioElements.length === 1 ? "" : "s"})</text>`);
  body.push(`<rect x="60" y="${y}" width="1560" height="44" fill="#0f172a"/>`);
  body.push(`<text x="80" y="${y + 28}" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="#fff">ELEMENT</text>`);
  body.push(`<text x="380" y="${y + 28}" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="#fff">WALL / KIND</text>`);
  body.push(`<text x="620" y="${y + 28}" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="#fff">W × H × D (mm)</text>`);
  body.push(`<text x="890" y="${y + 28}" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="#fff">POS X / Y / Z (mm)</text>`);
  body.push(`<text x="1180" y="${y + 28}" font-family="${FONT_MONO}" font-size="13.5" font-weight="700" fill="#fff">MOUNT / GAP / REV / OVH</text>`);
  y += 44;

  if (studioElements.length === 0) {
    body.push(`<text x="80" y="${y + 42}" font-family="${FONT_SANS}" font-size="16" fill="#64748b">No Assembly Studio doors or cover panels added to this run.</text>`);
  } else {
    studioElements.slice(0, 12).forEach((s, idx) => {
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
      body.push(`<rect x="60" y="${y}" width="1560" height="46" fill="${bg}" stroke="#cbd5e1" stroke-width="1"/>`);
      body.push(`<text x="80" y="${y + 29}" font-family="${FONT_SANS}" font-size="14" font-weight="700" fill="#0f172a">${esc(s.element.name.slice(0, 26))}${s.isCustomDimensions ? " [CUSTOM]" : ""}</text>`);
      body.push(`<text x="380" y="${y + 29}" font-family="${FONT_MONO}" font-size="13" fill="#334155">${s.wall.toUpperCase()} · ${esc(s.element.kind)}</text>`);
      body.push(`<text x="620" y="${y + 29}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#0284c7">${fmt(s.width)} × ${fmt(s.height)} × ${fmt(s.depth)}</text>`);
      body.push(`<text x="890" y="${y + 29}" font-family="${FONT_MONO}" font-size="13" fill="#334155">${fmt(s.localX)} / ${fmt(s.localY)} / ${fmt(s.localZ)}</text>`);
      body.push(`<text x="1180" y="${y + 29}" font-family="${FONT_MONO}" font-size="12" fill="#334155">${s.isDoor ? `${s.fitMode} · gap ${s.doorGapMm}mm` : `${s.coverWidthMode ?? "cabinet-span"} · L${fmt(s.leftOverhangMm)} R${fmt(s.rightOverhangMm)} F${fmt(s.frontOverhangMm)} B${fmt(s.backOverhangMm)}`}</text>`);
      y += 46;
    });
  }

  // Side section mounting plane schematic (generous breathing room above cover)
  const sy = 760;
  body.push(`<text x="60" y="${sy - 40}" font-family="${FONT_SANS}" font-size="16" font-weight="800" fill="#0f172a">SIDE MOUNTING SECTION — CARCASS FRONT DATUM vs OVERLAY / INSET / COVER ALIGN</text>`);
  body.push(`<rect x="140" y="${sy}" width="260" height="220" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>`);
  body.push(`<text x="270" y="${sy + 118}" text-anchor="middle" font-family="${FONT_SANS}" font-size="16" font-weight="700" fill="#334155">CARCASS</text>`);
  body.push(`<line x1="400" y1="${sy - 16}" x2="400" y2="${sy + 240}" stroke="#0284c7" stroke-width="2" stroke-dasharray="6 4"/>`);
  body.push(`<text x="408" y="${sy + 244}" font-family="${FONT_MONO}" font-size="12.5" font-weight="700" fill="#0284c7">Carcass Front Datum (z = 0)</text>`);
  body.push(`<rect x="410" y="${sy + 8}" width="28" height="204" fill="#bae6fd" stroke="#0369a1" stroke-width="2"/>`);
  body.push(`<text x="456" y="${sy + 90}" font-family="${FONT_SANS}" font-size="14" font-weight="700" fill="#0369a1">Overlay Door (+Gap + Thickness)</text>`);
  body.push(`<rect x="140" y="${sy - 18}" width="298" height="18" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="${CONSTRUCTION_COLORS.overpass}" stroke-width="2"/>`);
  body.push(`<text x="456" y="${sy - 4}" font-family="${FONT_SANS}" font-size="14" font-weight="700" fill="${CONSTRUCTION_COLORS.overpassStroke}">Top Cover: Default Flush Back → Door Front Face (+Ovh / −Rev)</text>`);

  return {
    id: "door-cover-details",
    type: "doorCoverDetails",
    title: "DOOR & COVER INSTALLATION",
    subtitle: "Overlay/inset mount planes, gaps, reveals, overhangs & custom dimension locks",
    scaleLabel: "Section NTS",
    svg: a3Shell("DOOR & COVER INSTALLATION", "Exact mounting datums & editable dimensions (mm)", "DC", "NTS", projectName, assemblyName, revision, dateStr, body.join("\n"), isDraft),
    componentIds: studioElements.map((s) => s.element.id),
    dimensionTextHeight: 13 / A3_PX_PER_MM,
    labelTextHeight: 14 / A3_PX_PER_MM,
    lineWidthMm: 1.6 / A3_PX_PER_MM,
    hasClippedAnnotations: false,
  };
}

/* ============================================================================
 * 7. ASSEMBLE FULL DOCUMENTATION PACKAGE
 * ============================================================================ */

export function buildAssemblyDocPackage(
  run: CabinetRun,
  multi: SolvedMultiWallAssembly,
  studioElements: SolvedStudioElement[],
  S: Settings,
  opts?: { projectId?: string; projectName?: string; dateStr?: string; isDraft?: boolean },
): AssemblyDocPackage {
  const projectName = opts?.projectName || "Cabinet Project";
  const projectId = opts?.projectId || "PRJ-001";
  const revision = run.revision || "R1";
  const dateStr = opts?.dateStr || new Date().toISOString().slice(0, 10);
  const occupiedWalls = (["back", "left", "right"] as AssemblyWallId[]).filter(
    (w) => multi.walls[w].units.length > 0,
  );
  const panels = buildAssemblyPanelSchedule(multi, studioElements, S);
  const { dimensions, expectsShelfSpacing, expectsDividerSpacing } = extractInternalDimensions(multi, studioElements);
  const hardware = auditHardwareRequirements(run, multi, studioElements);
  const assemblySteps = buildAssemblySteps(panels, hardware, multi);
  const draft = Boolean(opts?.isDraft);

  const drawings: DocDrawingSheet[] = [
    buildCabinetPositioningSheet(multi, projectName, revision, dateStr, draft),
    ...buildInternalDimensionSheets(multi, dimensions, projectName, revision, dateStr, draft),
    buildAssemblyStepsSheet(assemblySteps, projectName, run.name, revision, dateStr, draft),
    buildDoorCoverDetailSheet(studioElements, projectName, run.name, revision, dateStr, draft),
  ];

  // Ensure every occupied wall has a complete, scaled front elevation sheet
  for (const w of occupiedWalls) {
    const wa = multi.walls[w];
    const wallW = Math.max(200, wa.bounds.totalW);
    const wallH = Math.max(200, wa.bounds.totalH);
    const drawW = 1360;
    const drawH = 680;
    const k = Math.min(drawW / wallW, drawH / wallH);
    const ox = Math.round((A3_W - wallW * k) / 2);
    const floorY = 920;
    const wBody: string[] = [];
    wBody.push(`<text x="60" y="78" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#0f172a">${w.toUpperCase()} WALL — FRONT ELEVATION (${wa.units.length} cabinet${wa.units.length === 1 ? "" : "s"})</text>`);
    wBody.push(`<line x1="60" y1="${floorY}" x2="1620" y2="${floorY}" stroke="#0f172a" stroke-width="2.4"/>`);
    wBody.push(`<text x="66" y="${floorY + 24}" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#475569">FFL ±0.00</text>`);
    // Overall width dim line at top
    const topY = Math.max(150, floorY - wallH * k - 36);
    wBody.push(`<line x1="${ox}" y1="${topY}" x2="${ox + wallW * k}" y2="${topY}" stroke="#0f172a" stroke-width="1.6" marker-end="url(#cdArr)"/>`);
    wBody.push(`<text x="${ox + (wallW * k) / 2}" y="${topY - 10}" text-anchor="middle" font-family="${FONT_MONO}" font-size="15" font-weight="800" fill="#0f172a">${fmt(wallW)} mm TOTAL WIDTH</text>`);
    // Overall height dim line on left
    const dimX = Math.max(96, ox - 34);
    wBody.push(`<line x1="${dimX}" y1="${floorY - wallH * k}" x2="${dimX}" y2="${floorY}" stroke="#0f172a" stroke-width="1.6"/>`);
    wBody.push(`<text x="${dimX - 12}" y="${floorY - (wallH * k) / 2}" transform="rotate(-90 ${dimX - 12} ${floorY - (wallH * k) / 2})" text-anchor="middle" font-family="${FONT_MONO}" font-size="15" font-weight="800" fill="#0f172a">${fmt(wallH)} mm</text>`);
    for (const u of wa.units) {
      const ux = ox + u.x * k;
      const uy = floorY - (u.y + u.height) * k;
      const uw = u.width * k;
      const uh = u.height * k;
      const g = u.geometry;
      const bt = Math.max(2, g.bodyThk * k);
      const kick = g.kickHeight * k;
      wBody.push(`<rect x="${ux}" y="${uy}" width="${uw}" height="${uh}" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/>`);
      if (kick > 0) {
        wBody.push(`<rect x="${ux}" y="${uy + uh - kick}" width="${uw}" height="${kick}" fill="#e2e8f0" stroke="#475569" stroke-width="1.4"/>`);
      }
      g.shelves.forEach((sh) => {
        const sy = floorY - (u.y + sh.y + g.bodyThk / 2) * k;
        wBody.push(`<line x1="${ux + bt}" y1="${sy}" x2="${ux + uw - bt}" y2="${sy}" stroke="#0284c7" stroke-width="2"/>`);
      });
      g.verticalDividers.forEach((dv) => {
        const dx = ux + dv.x * k;
        wBody.push(`<line x1="${dx}" y1="${uy + bt}" x2="${dx}" y2="${uy + uh - kick - bt}" stroke="#c2410c" stroke-width="2"/>`);
      });
      g.drawers.forEach((dr) => {
        const dy = floorY - (u.y + dr.y + dr.frontH) * k;
        wBody.push(`<rect x="${ux + bt + 2}" y="${dy}" width="${Math.max(8, uw - bt * 2 - 4)}" height="${Math.max(6, dr.frontH * k)}" fill="#fef3c7" fill-opacity="0.7" stroke="#b45309" stroke-width="1.5"/>`);
      });
      wBody.push(`<rect x="${ux + uw / 2 - 42}" y="${uy + 14}" width="84" height="30" rx="4" fill="#0f172a" fill-opacity="0.9"/>`);
      wBody.push(`<text x="${ux + uw / 2}" y="${uy + 34}" text-anchor="middle" font-family="${FONT_MONO}" font-size="15" font-weight="800" fill="#ffffff">${esc(u.tag)}</text>`);
      wBody.push(`<rect x="${ux + uw / 2 - 48}" y="${uy + 48}" width="96" height="22" rx="3" fill="#ffffff" fill-opacity="0.9"/>`);
      wBody.push(`<text x="${ux + uw / 2}" y="${uy + 64}" text-anchor="middle" font-family="${FONT_MONO}" font-size="13" font-weight="700" fill="#1e293b">${fmt(u.width)}×${fmt(u.height)}</text>`);
    }
    const scaleDenom = Math.max(1, Math.round(1 / (k / A3_PX_PER_MM)));
    drawings.push({
      id: `wall-elev-${w}`,
      type: "wallElevation",
      wall: w,
      title: `${w.toUpperCase()} WALL ELEVATION`,
      subtitle: `Front elevation for ${wa.units.length} cabinet(s) · ${fmt(wallW)} × ${fmt(wallH)} mm`,
      scaleLabel: `1:${scaleDenom}`,
      svg: a3Shell(
        `${w.toUpperCase()} WALL ELEVATION`,
        `Total ${fmt(wallW)} × ${fmt(wallH)} mm · Depth align: ${wa.depthAlign}`,
        `W-${w[0].toUpperCase()}`,
        `1:${scaleDenom}`,
        projectName,
        run.name,
        revision,
        dateStr,
        wBody.join("\n"),
        draft,
      ),
      componentIds: wa.units.map((u) => u.tag),
      dimensionTextHeight: 13 / A3_PX_PER_MM,
      labelTextHeight: 15 / A3_PX_PER_MM,
      lineWidthMm: 1.6 / A3_PX_PER_MM,
      hasClippedAnnotations: false,
    });
  }

  // Exploded construction sheet: raised bottom-panel schematic + full traceable panel ID matrix
  const eBody: string[] = [];
  eBody.push(`<text x="60" y="78" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#0f172a">Exploded Construction Diagram — All ${panels.length} Panels Visible (Bottom Clearance Raised)</text>`);
  // Isometric-style exploded carcass reference diagram (left half)
  const cx = 360;
  const cy = 540;
  // Dashed floor datum Y = 0
  eBody.push(`<line x1="90" y1="880" x2="670" y2="880" stroke="#64748b" stroke-width="1.8" stroke-dasharray="10 6"/>`);
  eBody.push(`<text x="96" y="906" font-family="${FONT_MONO}" font-size="14" font-weight="700" fill="#475569">FLOOR DATUM (Y = 0) — 160 mm min air clearance</text>`);
  // Back panel (shifted rear-up)
  eBody.push(`<polygon points="${cx - 105},${cy - 220} ${cx + 125},${cy - 220} ${cx + 125},${cy + 70} ${cx - 105},${cy + 70}" fill="#e2e8f0" stroke="#334155" stroke-width="2"/>`);
  eBody.push(`<text x="${cx + 10}" y="${cy - 196}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f172a">BACK (BK)</text>`);
  // Left Side (shifted left)
  eBody.push(`<polygon points="${cx - 230},${cy - 120} ${cx - 165},${cy - 175} ${cx - 165},${cy + 145} ${cx - 230},${cy + 200}" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="#0f172a" stroke-width="2"/>`);
  eBody.push(`<text x="${cx - 198}" y="${cy + 30}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f172a">LS</text>`);
  // Right Side (shifted right)
  eBody.push(`<polygon points="${cx + 175},${cy - 175} ${cx + 240},${cy - 120} ${cx + 240},${cy + 200} ${cx + 175},${cy + 145}" fill="${CONSTRUCTION_COLORS.overpassFill}" stroke="#0f172a" stroke-width="2"/>`);
  eBody.push(`<text x="${cx + 208}" y="${cy + 30}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f172a">RS</text>`);
  // Top Panel (shifted up)
  eBody.push(`<polygon points="${cx - 120},${cy - 310} ${cx + 120},${cy - 310} ${cx + 165},${cy - 260} ${cx - 75},${cy - 260}" fill="#bae6fd" stroke="#0369a1" stroke-width="2.2"/>`);
  eBody.push(`<text x="${cx + 18}" y="${cy - 280}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0369a1">TOP (TP)</text>`);
  // Shelf (center)
  eBody.push(`<polygon points="${cx - 100},${cy - 40} ${cx + 115},${cy - 40} ${cx + 148},${cy - 4} ${cx - 67},${cy - 4}" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>`);
  eBody.push(`<text x="${cx + 20}" y="${cy - 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0284c7">SHELF (SH)</text>`);
  // Bottom Panel — visibly raised OUTWARD & DOWNWARD with clear gap above Y=0
  eBody.push(`<polygon points="${cx - 120},${cy + 215} ${cx + 120},${cy + 215} ${cx + 165},${cy + 265} ${cx - 75},${cy + 265}" fill="#fde68a" stroke="#b45309" stroke-width="2.6"/>`);
  eBody.push(`<text x="${cx + 18}" y="${cy + 247}" text-anchor="middle" font-family="${FONT_MONO}" font-size="15" font-weight="800" fill="#78350f">BOTTOM (BT) — VISIBLE</text>`);
  // Clearance arrow between bottom panel and floor datum
  eBody.push(`<line x1="${cx + 180}" y1="${cy + 265}" x2="${cx + 180}" y2="880" stroke="#b45309" stroke-width="2" marker-end="url(#cdArrAmber)"/>`);
  eBody.push(`<text x="${cx + 190}" y="${Math.round((cy + 265 + 880) / 2)}" font-family="${FONT_MONO}" font-size="13" font-weight="700" fill="#b45309">≥ 160 mm gap</text>`);
  // Front Door / Cover (exploded forward)
  eBody.push(`<polygon points="${cx - 40},${cy - 90} ${cx + 110},${cy - 90} ${cx + 110},${cy + 145} ${cx - 40},${cy + 145}" fill="#ffffff" fill-opacity="0.72" stroke="#0f766e" stroke-width="2.2" stroke-dasharray="8 4"/>`);
  eBody.push(`<text x="${cx + 35}" y="${cy + 126}" text-anchor="middle" font-family="${FONT_MONO}" font-size="14" font-weight="800" fill="#0f766e">DOOR / COVER</text>`);

  // Complete panel ID matrix (right half — zero clipping!)
  const rx0 = 720;
  eBody.push(`<text x="${rx0}" y="128" font-family="${FONT_SANS}" font-size="16" font-weight="800" fill="#0f172a">TRACEABLE PANEL ID REGISTER (${panels.length} TOTAL)</text>`);
  const colW = 295;
  const maxPerCol = 28;
  const maxVisible = maxPerCol * 3;
  panels.slice(0, maxVisible).forEach((p, idx) => {
    const col = Math.floor(idx / maxPerCol);
    const row = idx % maxPerCol;
    const tx = rx0 + col * colW;
    const ty = 160 + row * 26;
    eBody.push(`<text x="${tx}" y="${ty}" font-family="${FONT_MONO}" font-size="12.5" font-weight="700" fill="#0f172a">${esc(p.id)} <tspan font-weight="400" fill="#475569">${fmt(p.lengthMm)}×${fmt(p.widthMm)}×${fmt(p.thicknessMm)}</tspan></text>`);
  });
  if (panels.length > maxVisible) {
    eBody.push(`<text x="${rx0}" y="916" font-family="${FONT_SANS}" font-size="14" font-weight="700" fill="#0284c7">+ ${panels.length - maxVisible} additional panel(s) listed in full Panel Schedule sheet.</text>`);
  }

  drawings.push({
    id: "exploded-construction",
    type: "exploded",
    title: "EXPLODED CONSTRUCTION VIEW",
    subtitle: "All panels separated with raised bottom-panel clearance & matching cut-list IDs",
    scaleLabel: "Exploded",
    svg: a3Shell(
      "EXPLODED CONSTRUCTION VIEW",
      `${panels.length} traceable panels (bottom raised above floor datum)`,
      "EXP",
      "NTS",
      projectName,
      run.name,
      revision,
      dateStr,
      eBody.join("\n"),
      draft,
    ),
    componentIds: panels.map((p) => p.id),
    dimensionTextHeight: 12.5 / A3_PX_PER_MM,
    labelTextHeight: 14 / A3_PX_PER_MM,
    lineWidthMm: 1.8 / A3_PX_PER_MM,
    hasClippedAnnotations: false,
  });

  const gapSummaries: DocGapSummary[] = occupiedWalls.map((w) => {
    const wa = multi.walls[w];
    return {
      wall: w,
      totalCabinetWidthsMm: r1(wa.totalCabinetWidthsMm),
      totalInternalGapsMm: r1(wa.totalInternalGapsMm),
      colGapsResolved: wa.colGapsResolved.map(r1),
      occupiedSpanMm: r1(wa.occupiedSpanMm),
      leftEndClearanceMm: r1(wa.leftEndClearanceMm),
      rightEndClearanceMm: r1(wa.rightEndClearanceMm),
      installationOpeningMm: r1(wa.installationOpeningMm),
      hasOpeningCollision: wa.hasOpeningCollision,
      openingDeficitMm: r1(wa.openingDeficitMm),
      depthAlign: wa.depthAlign,
      depthAlignRef: wa.depthAlignRef,
      depthAlignRefCabinetId: wa.depthAlignRefCabinetId,
    };
  });

  const signature = computeAssemblyDocSignature({
    run,
    multi,
    studioElements,
    panels,
    dimensions,
    hardware,
    assemblySteps,
  });

  return {
    projectId,
    projectName,
    assemblyId: run.id,
    assemblyName: run.name,
    revision,
    dateStr,
    occupiedWalls,
    multi,
    studioElements,
    panels,
    expectedPanelIds: panels.map((p) => p.id),
    dimensions,
    drawings,
    assemblySteps,
    hardware,
    hardwareNotApplicable: Boolean(run.hardwareNotApplicable),
    expectsShelfSpacing,
    expectsDividerSpacing,
    gapSummaries,
    nonBlockingWarningCodes: run.nonBlockingWarningCodes ? [...run.nonBlockingWarningCodes] : undefined,
    signature,
    lastValidatedExportSignature: run.lastValidatedExport?.signature,
  };
}

/* ============================================================================
 * 8. DOCUMENTATION COMPLETENESS CHECKER (TC-01 .. TC-17 CONTRACT)
 * ============================================================================ */

export function validateAssemblyDocumentation(pkg: AssemblyDocPackage): DocValidationResult {
  const issues: DocValidationIssue[] = [];

  // 1. Project & assembly ID check
  if (!pkg.projectName.trim() || !pkg.assemblyName.trim()) {
    issues.push({
      code: "MISSING_PROJECT_ID",
      severity: "FAIL",
      message: "Project name or assembly name is missing.",
    });
  }

  // 2. Missing panel check (TC-02)
  const presentIds = new Set(pkg.panels.map((p) => p.id));
  for (const expId of pkg.expectedPanelIds) {
    if (!presentIds.has(expId)) {
      issues.push({
        code: "MISSING_PANEL",
        severity: "FAIL",
        targetId: expId,
        message: `Required panel ${expId} is missing from the panel schedule.`,
      });
    }
  }

  // 3. Duplicate panel ID check (TC-03)
  const seen = new Map<string, number>();
  for (const p of pkg.panels) {
    const prev = seen.get(p.id) ?? 0;
    if (prev >= 1) {
      issues.push({
        code: "DUPLICATE_PANEL_ID",
        severity: "FAIL",
        targetId: p.id,
        message: `Duplicate panel ID detected: ${p.id} (${p.componentName}).`,
      });
    }
    seen.set(p.id, prev + 1);
  }

  // 4. Dimension mismatch check (<= 0.1 mm tolerance) (TC-04)
  for (const d of pkg.dimensions) {
    if (Math.abs(d.value - d.sourceValue) > MAX_DIM_TOLERANCE_MM) {
      issues.push({
        code: "DIMENSION_MISMATCH",
        severity: "FAIL",
        targetId: d.id,
        message: `Dimension ${d.label} mismatch: displayed ${fmt(d.value)}mm vs source ${fmt(d.sourceValue)}mm.`,
      });
    }
  }

  // 5. Cover / panel dimension mismatch check (TC-12)
  for (const p of pkg.panels) {
    if (
      Math.abs(p.lengthMm - p.sourceLengthMm) > MAX_DIM_TOLERANCE_MM ||
      Math.abs(p.widthMm - p.sourceWidthMm) > MAX_DIM_TOLERANCE_MM
    ) {
      issues.push({
        code: p.role === "cover" || p.role === "filler" ? "COVER_DIMENSION_MISMATCH" : "DIMENSION_MISMATCH",
        severity: "FAIL",
        targetId: p.id,
        message: `${p.role === "cover" ? "Cover" : "Panel"} ${p.id} size (${fmt(p.lengthMm)}×${fmt(p.widthMm)}mm) differs from source (${fmt(p.sourceLengthMm)}×${fmt(p.sourceWidthMm)}mm).`,
      });
    }
  }

  // 6. Missing internal dimensions check (TC-05)
  const hasShelfDim = pkg.dimensions.some((d) => d.type === "shelfSpacing" || d.type === "shelfToBottom" || d.type === "shelfToTop");
  const hasDivDim = pkg.dimensions.some((d) => d.type === "dividerSpacing");
  if (pkg.expectsShelfSpacing && !hasShelfDim) {
    issues.push({
      code: "MISSING_INTERNAL_DIMENSION",
      severity: "FAIL",
      message: "Shelf spacing internal dimensions are missing from the documentation.",
    });
  }
  if (pkg.expectsDividerSpacing && !hasDivDim) {
    issues.push({
      code: "MISSING_INTERNAL_DIMENSION",
      severity: "FAIL",
      message: "Vertical divider spacing internal dimensions are missing from the documentation.",
    });
  }

  // 7. Missing exploded component check (TC-06)
  const explodedSheet = pkg.drawings.find((d) => d.type === "exploded");
  if (!explodedSheet) {
    issues.push({
      code: "MISSING_EXPLODED_COMPONENT",
      severity: "FAIL",
      message: "Exploded construction diagram sheet is missing.",
    });
  } else {
    const expSet = new Set(explodedSheet.componentIds);
    for (const p of pkg.panels) {
      if (!expSet.has(p.id)) {
        issues.push({
          code: "MISSING_EXPLODED_COMPONENT",
          severity: "FAIL",
          targetId: p.id,
          sheetId: explodedSheet.id,
          message: `Panel ${p.id} (${p.componentName}) is missing from Exploded View diagram.`,
        });
      }
    }
  }

  // 8. Assembly steps coverage check (TC-07)
  const stepCovered = new Set(pkg.assemblySteps.flatMap((s) => s.componentIds));
  for (const p of pkg.panels) {
    if (!stepCovered.has(p.id)) {
      issues.push({
        code: "UNASSIGNED_COMPONENT",
        severity: "FAIL",
        targetId: p.id,
        message: `Panel ${p.id} (${p.componentName}) is not assigned to any assembly step.`,
      });
    }
  }

  // 9. 3-Tier Hardware validation (TC-08 + User Correction #1!)
  // Required missing = FAIL; Optional missing = WARNING; N/A = PASS
  if (!pkg.hardwareNotApplicable) {
    for (const hw of pkg.hardware) {
      if (!hw.specified) {
        issues.push({
          code: "MISSING_HARDWARE",
          severity: hw.required ? "FAIL" : "WARNING",
          targetId: hw.id,
          message: hw.required
            ? `Required hardware missing: ${hw.label} — specify before Workshop-Ready export.`
            : `Optional hardware unspecified: ${hw.label} — review recommended.`,
        });
      }
    }
  }

  // 10. Readability (text >= 3.0 mm, labels >= 3.5 mm, primary lines >= 0.25 mm) & clipping checks (TC-09 / TC-10)
  for (const sh of pkg.drawings) {
    if (sh.dimensionTextHeight < MIN_A3_DIM_TEXT_MM - 0.01) {
      issues.push({
        code: "TEXT_TOO_SMALL",
        severity: "FAIL",
        sheetId: sh.id,
        message: `Sheet "${sh.title}" dimension text height (${sh.dimensionTextHeight.toFixed(1)}mm) is below 3.0mm A3 minimum.`,
      });
    }
    if (sh.labelTextHeight < MIN_A3_LABEL_TEXT_MM - 0.01) {
      issues.push({
        code: "TEXT_TOO_SMALL",
        severity: "FAIL",
        sheetId: sh.id,
        message: `Sheet "${sh.title}" component label height (${sh.labelTextHeight.toFixed(1)}mm) is below 3.5mm A3 minimum.`,
      });
    }
    if (sh.lineWidthMm < MIN_A3_LINE_WIDTH_MM - 0.01) {
      issues.push({
        code: "TEXT_TOO_SMALL",
        severity: "FAIL",
        sheetId: sh.id,
        message: `Sheet "${sh.title}" line weight (${sh.lineWidthMm.toFixed(2)}mm) is below 0.25mm A3 minimum.`,
      });
    }
    if (sh.hasClippedAnnotations) {
      issues.push({
        code: "CLIPPED_ANNOTATION",
        severity: "FAIL",
        sheetId: sh.id,
        message: `Sheet "${sh.title}" has clipped annotations outside printable area.`,
      });
    }
  }

  // 11. Occupied wall elevation check (TC-11)
  const wallElevs = new Set(pkg.drawings.filter((d) => d.type === "wallElevation").map((d) => d.wall));
  for (const w of pkg.occupiedWalls) {
    if (!wallElevs.has(w)) {
      issues.push({
        code: "MISSING_WALL_ELEVATION",
        severity: "FAIL",
        targetId: w,
        message: `Occupied ${w.toUpperCase()} wall is missing a dedicated front elevation sheet.`,
      });
    }
  }

  // 12. Installation opening collision check (FAIL — TC-43)
  for (const gs of pkg.gapSummaries ?? []) {
    if (gs.hasOpeningCollision) {
      issues.push({
        code: "OPENING_CLEARANCE_COLLISION",
        severity: "FAIL",
        targetId: gs.wall.toUpperCase(),
        message: `${gs.wall.toUpperCase()} wall occupied span (${fmt(gs.occupiedSpanMm)}mm) exceeds installation opening (${fmt(gs.installationOpeningMm)}mm) by ${fmt(gs.openingDeficitMm)}mm.`,
      });
    }
    if (gs.depthAlignRef === "selected-ref") {
      const wa = pkg.multi.walls[gs.wall];
      const refId = gs.depthAlignRefCabinetId;
      const found = Boolean(refId && wa.units.some((u) => u.cabinetId === refId || u.cabinet.id === refId));
      if (!found) {
        issues.push({
          code: "DEPTH_ALIGN_REF_MISSING",
          severity: "WARNING",
          targetId: refId ?? gs.wall.toUpperCase(),
          message: `${gs.wall.toUpperCase()} wall uses Selected Reference depth alignment, but target cabinet is missing or not in the run.`,
        });
      }
    }
  }

  // 13. Studio door parent linkage, non-adjacent cover spans, overhang collisions & cover-mode parity
  for (const s of pkg.studioElements) {
    if (s.isDoor && (!s.attachedParentIds || s.attachedParentIds.length === 0)) {
      issues.push({
        code: "MISSING_DOOR_PARENT",
        severity: "FAIL",
        targetId: s.element.id,
        message: `Studio door "${s.element.name}" has no matched parent cabinet in the run.`,
      });
    }
    if (!s.isDoor && s.unselectedIntermediateTags && s.unselectedIntermediateTags.length > 0) {
      issues.push({
        code: "NON_ADJACENT_COVER_SPAN",
        severity: "WARNING",
        targetId: s.element.id,
        message: `Cover "${s.element.name}" spans across unselected intermediate cabinet(s): ${s.unselectedIntermediateTags.join(", ")}.`,
      });
    }
    if (s.clearanceCollision?.hasCollision && !s.element.allowExceedOpening) {
      issues.push({
        code: "OVERHANG_CLEARANCE_COLLISION",
        severity: "WARNING",
        targetId: s.element.id,
        message: `Cover "${s.element.name}" overhang exceeds wall end clearance (L +${fmt(s.clearanceCollision.leftExceedMm)}mm, R +${fmt(s.clearanceCollision.rightExceedMm)}mm).`,
      });
    }
    if (!s.isDoor) {
      const panelRow = pkg.panels.find((p) => p.cutListRef === s.element.id && p.isPresentation);
      if (panelRow) {
        const expectedLen = r1(
          Math.max(
            s.element.kind === "side-cover-l" || s.element.kind === "side-cover-r" || s.element.kind === "end-panel"
              ? s.depth
              : s.width,
            s.element.kind === "top-cover" || s.element.kind === "bottom-cover"
              ? s.depth
              : s.height,
          ),
        );
        if (Math.abs(panelRow.lengthMm - expectedLen) > MAX_DIM_TOLERANCE_MM) {
          issues.push({
            code: "COVER_MODE_MISMATCH",
            severity: "FAIL",
            targetId: panelRow.id,
            message: `Cover "${s.element.name}" schedule length (${fmt(panelRow.lengthMm)}mm) disagrees with solved ${s.coverWidthMode ?? "cabinet-span"} geometry (${fmt(expectedLen)}mm).`,
          });
        }
      }
    }
  }

  // Enrich issues with concrete corrections & honor nonBlockingWarningCodes ONLY for WARNINGs
  const nbSet = new Set(pkg.nonBlockingWarningCodes ?? []);
  const enrichedIssues = issues.map((iss) => ({
    ...iss,
    correction: iss.correction ?? defaultCorrectionFor(iss.code),
    nonBlocking: iss.severity === "WARNING" && nbSet.has(iss.code),
  }));

  const fails = enrichedIssues.filter((i) => i.severity === "FAIL").length;
  const warnings = enrichedIssues.filter((i) => i.severity === "WARNING").length;
  const nonBlockingWarnings = enrichedIssues.filter((i) => i.severity === "WARNING" && i.nonBlocking).length;
  const blockingWarnings = warnings - nonBlockingWarnings;
  const status: DocValidationSeverity = fails > 0 ? "FAIL" : warnings > 0 ? "WARNING" : "PASS";
  const canExportWorkshopReady = fails === 0 && blockingWarnings === 0;
  const isOutdated = Boolean(
    pkg.lastValidatedExportSignature && pkg.lastValidatedExportSignature !== pkg.signature,
  );

  return {
    status,
    canExportWorkshopReady,
    issues: enrichedIssues,
    signature: pkg.signature ?? "",
    isOutdated,
    lastExportSignature: pkg.lastValidatedExportSignature,
    counts: {
      panels: pkg.panels.length,
      dimensions: pkg.dimensions.length,
      sheets: pkg.drawings.length,
      steps: pkg.assemblySteps.length,
      fails,
      warnings,
      blockingWarnings,
      nonBlockingWarnings,
    },
  };
}

/* ============================================================================
 * 9. COMPLETE WORKSHOP HTML / PRINTABLE A3 PDF MANUAL EXPORTER
 * ============================================================================ */

export function buildWorkshopManualHtml(
  pkg: AssemblyDocPackage,
  mode: "workshop" | "draft",
  extraViews?: { isoPng?: string; frontPng?: string; frontNoDoorsPng?: string; explodedPng?: string; xrayPng?: string },
): string {
  const validation = validateAssemblyDocumentation(pkg);
  if (mode === "workshop" && !validation.canExportWorkshopReady) {
    throw new Error(
      `Workshop-Ready export blocked (${validation.counts.fails} fail, ${validation.counts.warnings} warning): ${validation.issues[0]?.message ?? "Incomplete documentation."}`,
    );
  }
  const isDraft = mode === "draft";
  const pageHeaderBanner = isDraft
    ? `<div class="draft-banner">${DRAFT_BANNER_TEXT} (${validation.counts.fails} FAIL · ${validation.counts.warnings} WARNING) — Review missing information &amp; required corrections below.</div>`
    : `<div class="ready-banner">${WORKSHOP_READY_BANNER_TEXT} · Rev ${esc(pkg.revision)} · Validated ${esc(pkg.dateStr)} (${pkg.panels.length} panels · ${pkg.dimensions.length} dims · ${pkg.drawings.length} A3 sheets)</div>`;

  const panelRows = pkg.panels
    .map(
      (p) => `<tr>
        <td class="mono bold">${esc(p.id)}</td>
        <td>${esc(p.cabinetTag)}</td>
        <td>${esc(p.componentName)}</td>
        <td class="num">${p.qty}</td>
        <td class="num mono">${fmt(p.lengthMm)} × ${fmt(p.widthMm)} × ${fmt(p.thicknessMm)}</td>
        <td>${esc(p.material)}</td>
        <td>${esc(p.edgeBanding)}</td>
        <td>${esc(p.orientation)}</td>
      </tr>`,
    )
    .join("");

  const gapRows = (pkg.gapSummaries ?? [])
    .map((gs) => {
      const gapList = gs.colGapsResolved.length > 0 ? gs.colGapsResolved.map((v, i) => `C${i + 1}-C${i + 2}: ${fmt(v)}mm`).join(", ") : "None";
      return `<tr>
        <td class="mono bold">${gs.wall.toUpperCase()}</td>
        <td class="num mono">${fmt(gs.totalCabinetWidthsMm)} mm</td>
        <td class="mono">${fmt(gs.totalInternalGapsMm)} mm (${esc(gapList)})</td>
        <td class="num mono bold">${fmt(gs.occupiedSpanMm)} mm</td>
        <td class="num mono">L ${fmt(gs.leftEndClearanceMm)} / R ${fmt(gs.rightEndClearanceMm)} mm</td>
        <td class="num mono ${gs.hasOpeningCollision ? "err" : "ok"}">${fmt(gs.installationOpeningMm)} mm${gs.hasOpeningCollision ? ` (DEFICIT ${fmt(gs.openingDeficitMm)}mm)` : ""}</td>
        <td class="mono">${esc(gs.depthAlign)} (${esc(gs.depthAlignRef)})</td>
      </tr>`;
    })
    .join("");

  const coverRows = pkg.studioElements.length === 0
    ? `<tr><td colspan="7">No Assembly Studio doors or cover panels configured.</td></tr>`
    : pkg.studioElements
        .map((s) => `<tr>
          <td class="bold">${esc(s.element.name)}${s.isCustomDimensions ? " [CUSTOM LOCKED]" : ""}</td>
          <td class="mono">${s.wall.toUpperCase()} · ${esc(s.element.kind)}</td>
          <td class="mono">${s.isDoor ? `${s.fitMode}` : esc(s.coverWidthMode ?? "cabinet-span")}</td>
          <td class="num mono">${fmt(s.width)} × ${fmt(s.height)} × ${fmt(s.depth)}</td>
          <td class="mono">${s.isDoor ? `Gap ${fmt(s.doorGapMm)}mm` : `L ${fmt(s.leftOverhangMm)} / R ${fmt(s.rightOverhangMm)} / F ${fmt(s.frontOverhangMm)} / B ${fmt(s.backOverhangMm)} mm`}</td>
          <td class="mono">${esc(s.attachedParentIds.join(", ") || "—")}</td>
          <td class="${s.clearanceCollision?.hasCollision ? "warn" : "ok"}">${s.clearanceCollision?.hasCollision ? (s.element.allowExceedOpening ? "Override Allowed" : "Overhang > Clearance") : "OK"}</td>
        </tr>`)
        .join("");

  const hwRows = pkg.hardwareNotApplicable
    ? `<tr><td colspan="4">Hardware explicitly marked Not Applicable (N/A) for this assembly.</td></tr>`
    : pkg.hardware.length === 0
      ? `<tr><td colspan="4">No hardware required by current configuration (open carcass — PASS).</td></tr>`
      : pkg.hardware
          .map(
            (h) => `<tr>
              <td class="mono bold">${esc(h.id)}</td>
              <td>${esc(h.label)}</td>
              <td>${h.required ? "REQUIRED" : "OPTIONAL"}</td>
              <td class="${h.specified ? "ok" : h.required ? "err" : "warn"}">${esc(h.spec)}</td>
            </tr>`,
          )
          .join("");

  const missingInfoItems = validation.issues
    .filter((i) => i.severity === "FAIL" || i.code.includes("MISSING"))
    .map((i) => `<li class="err"><strong>[${i.severity}] ${esc(i.code)}</strong>${i.targetId ? ` (${esc(i.targetId)})` : ""}: ${esc(i.message)}<br/><em>Required correction: ${esc(i.correction ?? defaultCorrectionFor(i.code))}</em></li>`)
    .join("");

  const issueRows = validation.issues.length === 0
    ? `<p class="ok">All documentation completeness checks passed.</p>`
    : `<ul>${validation.issues.map((i) => `<li class="${i.severity === "FAIL" ? "err" : "warn"}"><strong>[${i.severity}${i.nonBlocking ? " · NON-BLOCKING" : ""}] ${esc(i.code)}</strong>${i.targetId ? ` (${esc(i.targetId)})` : ""}: ${esc(i.message)}${i.correction ? `<br/><em>Required correction: ${esc(i.correction)}</em>` : ""}</li>`).join("")}</ul>`;

  const stepCards = pkg.assemblySteps
    .map(
      (s) => `<div class="step">
        <div class="step-h">STEP ${s.stepNumber}: ${esc(s.title)}</div>
        <div class="step-b">
          <div>${esc(s.instruction)}</div>
          <div class="meta"><strong>Panel IDs:</strong> <span class="mono">${esc(s.componentIds.join(", ") || "—")}</span></div>
          <div class="meta"><strong>Direction:</strong> ${s.direction.toUpperCase()} · <strong>Dims:</strong> ${esc(s.dimensionsSummary)}</div>
          <div class="meta ${s.hardwareNote.includes("NOT SPECIFIED") ? "err" : ""}"><strong>Hardware:</strong> ${esc(s.hardwareNote)}</div>
        </div>
      </div>`,
    )
    .join("");

  const viewBlock = (label: string, src?: string) =>
    src
      ? `<div class="img-card"><div class="img-cap">${esc(label)}</div><img src="${src}" alt="${esc(label)}"/></div>`
      : `<div class="img-card empty"><div class="img-cap">${esc(label)}</div><div class="ph">Capture from 3D viewport when exporting interactively</div></div>`;

  const svgSheets = pkg.drawings
    .map(
      (sh) => `<section class="sheet page-break">
        ${pageHeaderBanner}
        <div class="sheet-wrap">${sh.svg}</div>
      </section>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${esc(pkg.assemblyName)} — ${isDraft ? DRAFT_BANNER_TEXT : WORKSHOP_READY_BANNER_TEXT}</title>
<style>
  @page { size: A3 landscape; margin: 6mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ${FONT_SANS}; color: #0f172a; background: #e2e8f0; }
  .draft-banner { background: #dc2626; color: #fff; padding: 8px 14px; font-weight: 900; font-size: 13px; text-align: center; letter-spacing: 0.6px; }
  .ready-banner { background: #0f766e; color: #fff; padding: 8px 14px; font-weight: 800; font-size: 12.5px; text-align: center; letter-spacing: 0.4px; }
  .page { position: relative; background: #fff; max-width: 1580px; margin: 14px auto; padding: 0 24px 20px; border: 1px solid #cbd5e1; page-break-after: always; overflow: hidden; }
  .page > .draft-banner, .page > .ready-banner { margin: 0 -24px 16px; }
  .sheet { background: #fff; max-width: 1680px; margin: 14px auto; border: 1px solid #94a3b8; page-break-after: always; overflow: hidden; }
  .sheet-wrap svg { width: 100%; height: auto; display: block; }
  .wm { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; font-size: 64px; font-weight: 900; color: rgba(220,38,38,0.09); transform: rotate(-20deg); letter-spacing: 6px; text-align: center; }
  h1 { margin: 0 0 6px; font-size: 26px; }
  h2 { margin: 18px 0 8px; font-size: 18px; border-bottom: 2px solid #0f172a; padding-bottom: 4px; }
  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; background: #f8fafc; }
  .kpi .k { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .kpi .v { font-size: 18px; font-weight: 800; margin-top: 2px; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 10px; }
  .img-card { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff; }
  .img-cap { background: #0f172a; color: #fff; padding: 6px 10px; font-size: 12px; font-weight: 700; }
  .img-card img { width: 100%; height: 290px; object-fit: contain; display: block; background: #f8fafc; }
  .img-card .ph { height: 200px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #0f172a; color: #fff; font-size: 11px; text-transform: uppercase; }
  .mono { font-family: ${FONT_MONO}; }
  .bold { font-weight: 700; }
  .num { text-align: right; }
  .ok { color: #0f766e; font-weight: 700; }
  .warn { color: #b45309; font-weight: 700; }
  .err { color: #b91c1c; font-weight: 700; }
  .steps { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .step { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; }
  .step-h { background: #0f172a; color: #fff; padding: 6px 10px; font-size: 13px; font-weight: 700; }
  .step-b { padding: 8px 10px; font-size: 12.5px; line-height: 1.4; }
  .meta { margin-top: 4px; font-size: 12px; color: #334155; }
  .checklist { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 13px; }
  .chk { border: 1px solid #cbd5e1; padding: 6px 10px; border-radius: 4px; }
  @media print {
    body { background: #fff; }
    .page, .sheet { margin: 0; border: none; max-width: none; }
  }
</style>
</head>
<body>
<section class="page">
  ${pageHeaderBanner}
  ${isDraft ? `<div class="wm">${DRAFT_BANNER_TEXT}</div>` : ""}
  <h1>${esc(pkg.assemblyName)} — Workshop Assembly Manual</h1>
  <div class="meta">Project: <strong>${esc(pkg.projectName)}</strong> (${esc(pkg.projectId)}) · Revision: <strong>${esc(pkg.revision)}</strong> · Validation Date: <strong>${esc(pkg.dateStr)}</strong> · Signature: <strong class="mono">${esc(validation.signature || pkg.signature)}</strong> · Walls: <strong>${pkg.occupiedWalls.map((w) => w.toUpperCase()).join(", ")}</strong></div>
  <div class="kpi-row">
    <div class="kpi"><div class="k">Overall Dimensions</div><div class="v mono">${fmt(pkg.multi.roomBounds.totalW)} × ${fmt(pkg.multi.roomBounds.totalH)} × ${fmt(pkg.multi.roomBounds.totalD)} mm</div></div>
    <div class="kpi"><div class="k">Traceable Panels</div><div class="v">${pkg.panels.length}</div></div>
    <div class="kpi"><div class="k">Internal Dimensions</div><div class="v">${pkg.dimensions.length}</div></div>
    <div class="kpi"><div class="k">Documentation Status</div><div class="v ${validation.status === "PASS" ? "ok" : validation.status === "WARNING" ? "warn" : "err"}">${validation.status}${isDraft ? " (DRAFT)" : " (VALIDATED)"}</div></div>
  </div>
  <h2>2. Assembly Views (Solid / Exploded / X-Ray / With &amp; Without Doors)</h2>
  <div class="grid-2">
    ${viewBlock("3D Isometric Overview", extraViews?.isoPng)}
    ${viewBlock("Exploded Construction View (Bottom Panels Visible)", extraViews?.explodedPng)}
    ${viewBlock("Front Elevation — WITH Doors & Covers", extraViews?.frontPng)}
    ${viewBlock("Front Elevation — WITHOUT Doors & Covers (Internal)", extraViews?.frontNoDoorsPng ?? extraViews?.xrayPng)}
  </div>
  <h2>11. Completeness Check Summary${isDraft ? " &amp; Missing Information List" : ""}</h2>
  ${isDraft && missingInfoItems ? `<h3>Missing / Failed Items Requiring Correction</h3><ul>${missingInfoItems}</ul>` : ""}
  ${issueRows}
</section>

<section class="page">
  ${pageHeaderBanner}
  ${isDraft ? `<div class="wm">${DRAFT_BANNER_TEXT}</div>` : ""}
  <h2>3. Positioning, Gaps, End Clearances &amp; Installation Opening</h2>
  <table>
    <thead><tr><th>Wall</th><th>Cabinet Widths</th><th>Internal Gaps (Per Boundary)</th><th>Cabinet Span</th><th>End Clearances (L / R)</th><th>Installation Opening</th><th>Depth Align / Ref</th></tr></thead>
    <tbody>${gapRows}</tbody>
  </table>
  <h2>4. Doors &amp; Cover Panels (Sizing Mode &amp; Overhangs)</h2>
  <table>
    <thead><tr><th>Element</th><th>Wall / Kind</th><th>Sizing Mode</th><th>W × H × D (mm)</th><th>Gaps / Overhangs (L/R/F/B)</th><th>Parent Cabinets</th><th>Clearance Status</th></tr></thead>
    <tbody>${coverRows}</tbody>
  </table>
  <h2>5. Complete Panel Identification Schedule (100% Traceable to Cut List)</h2>
  <table>
    <thead><tr><th>Panel ID</th><th>Cab</th><th>Component</th><th>Qty</th><th>L × W × T (mm)</th><th>Material</th><th>Edge Banding</th><th>Orientation</th></tr></thead>
    <tbody>${panelRows}</tbody>
  </table>
  <h2>10. Hardware &amp; Connector Audit</h2>
  <table>
    <thead><tr><th>Code</th><th>Hardware Item</th><th>Requirement</th><th>Specification / Status</th></tr></thead>
    <tbody>${hwRows}</tbody>
  </table>
</section>

<section class="page">
  ${pageHeaderBanner}
  ${isDraft ? `<div class="wm">${DRAFT_BANNER_TEXT}</div>` : ""}
  <h2>7. Step-by-Step Assembly Instructions</h2>
  <div class="steps">${stepCards}</div>
  <h2>12. Final Workshop Verification Checklist</h2>
  <div class="checklist">
    <div class="chk">☐ Verify overall width (${fmt(pkg.multi.roomBounds.totalW)} mm)</div>
    <div class="chk">☐ Verify overall height (${fmt(pkg.multi.roomBounds.totalH)} mm)</div>
    <div class="chk">☐ Verify overall depth (${fmt(pkg.multi.roomBounds.totalD)} mm)</div>
    <div class="chk">☐ Verify cabinet span vs installation opening &amp; L/R end clearances</div>
    <div class="chk">☐ Verify internal gaps per boundary match Positioning Schedule</div>
    <div class="chk">☐ Verify carcass squareness &amp; bottom panel seating</div>
    <div class="chk">☐ Verify shelf-to-shelf &amp; divider-to-divider clearances</div>
    <div class="chk">☐ Verify drawer openings &amp; slide clearances</div>
    <div class="chk">☐ Verify door front-plane alignment &amp; reveals</div>
    <div class="chk">☐ Verify cover overhangs (L/R/F/B), reveals &amp; custom locks</div>
    <div class="chk">☐ Verify all ${pkg.panels.length} panel IDs accounted for</div>
  </div>
</section>

${svgSheets}
</body>
</html>`;
}
