import type { RoutedDoorConfig } from "./lib/routedDoors";

export type CabinetType =
  | "custom"
  | "base"
  | "wall"
  | "tall"
  | "cornerBase"
  | "cornerWall"
  | "baseDoorFixed"
  | "doorBase"
  | "sinkBase"
  | "cooktopBase"
  | "openWall"
  | "fridgeHousing"
  | "L"
  | "C";



/* ---------- per-row / per-column specs ---------- */

export interface DrawerSpec {
  id: string;
  frontHeight: number;
  hidden: boolean;
  /** Hidden drawer deduction mode: "full" (−50mm, default) or "half" (−25mm). */
  hiddenDeductMode?: "full" | "half";
  slideDepthCm: number;
  /** Kitchen drawer hole rule: true/false overrides the automatic last-drawer selection. */
  isLastDrawer?: boolean;
  /** generate the MDF front for this drawer — OFF by default for hidden and normal drawers */
  frontMdf?: boolean;
  /**
   * Manual slide-hole Y offset (mm from the bottom of the drawer bank).
   * When set it replaces the automatically computed Y (first 60mm, then +55mm
   * per drawer). Leave undefined to keep the automatic rule.
   */
  yOffset?: number;
  /**
   * Custom slide-hole X pattern (mm from the FRONT edge of the side panel) for
   * THIS drawer only — for different slide hardware that drills differently at
   * the same nominal slide depth. Leave undefined to follow the per-depth
   * pattern from Settings → Drilling (or the selected hardware profile).
   */
  holePatternX?: number[];
  /** Per-drawer box deductions (mm); undefined inherits from the slide profile/settings. */
  boxBackDeductOverride?: number;
  boxDepthFixOverride?: number;
  /**
   * Drawer-slide HARDWARE profile id (Settings → Drawer hardware). When set, the
   * profile supplies the live slide-hole X pattern for this drawer's length and
   * its drawer-box deductions. When unset, hole positions use Settings → Drilling.
   */
  profileId?: string;
  /** Profile id this drawer was assigned to. */
  pinnedProfileId?: string;
  /**
   * Content signature when assigned. Kept for compatibility and to warn when
   * the live profile has changed since assignment.
   */
  pinnedProfileSig?: string;
  /** Recovery copy used only if the assigned profile is later removed from the library. */
  profileSnapshot?: DrawerSlideProfile;
}

/**
 * A drawer-slide HARDWARE profile — one brand + model of slide, with the hole
 * pattern for every length that model is offered in.
 *
 * `verified` is deliberately explicit: a profile is only `true` when its numbers
 * came from the manufacturer's own technical documentation (the `source` field
 * then records where). Local / reseller slides stay `false` until measured.
 */
export interface DrawerSlideProfile {
  id: string;
  /** manufacturer or local brand — e.g. "DOMICILE" */
  brand: string;
  /** model / series name — e.g. "DOMICILE Local Ball-Bearing" */
  model: string;
  /** slide lengths this profile is offered in, cm (e.g. [25, 30, 35, 40, 45, 50]) */
  lengthsCm: number[];
  /**
   * Slide-hole X positions (mm from the FRONT edge of the side panel) keyed by
   * slide length in cm. A missing key falls back to the project per-depth table.
   */
  holePatterns: Record<string, number[]>;
  /** true only when the numbers come from official manufacturer documentation */
  verified: boolean;
  /** document reference when verified — URL, manual title + page/revision */
  source?: string;
  /** optional per-profile drawer-box overrides (mm) — undefined = Settings value */
  boxBackDeduct?: number;
  /** drawer box depth = slide length − this (mm) — undefined = Settings value */
  boxDepthFix?: number;
  /** Per-length box width back deduction (mm); overrides boxBackDeduct for that slide length. */
  boxBackDeductByLength?: Record<string, number>;
  /** Per-length drawer depth offset (mm); overrides boxDepthFix for that slide length. */
  boxDepthFixByLength?: Record<string, number>;
  /** Manufacturing and drilling settings keyed by slide length in cm. */
  parametersByLength?: Record<string, DrawerLengthParameters>;
  /** free-text engineering note shown in the profile editor */
  notes?: string;
  /** archived profiles stay on cabinets already using them but leave the pickers */
  archived?: boolean;
}

export interface DrawerLengthParameters {
  drawerThk?: number;
  drawerBottomThk?: number;
  drawerSideHeightDeduct?: number;
  drawerFrontBackHeightDeduct?: number;
  drawerSideMinHeight?: number;
  drawerFrontBackMinHeight?: number;
  drawerBoxMinWidth?: number;
  drawerBoxMinDepth?: number;
  drawerGrooveMinLength?: number;
  drawerBottomWidthExtra?: number;
  drawerCornerHoleOffset?: number;
  drawerCornerHoleDiameter?: number;
  hiddenFrontDeduct?: number;
  hiddenFrontInset?: number;
  slideHoleDiameter?: number;
  grooveWidth?: number;
  grooveFromBottom?: number;
  grooveShorter?: number;
  drawerHoleYStart?: number;
  drawerHoleYStep?: number;
  kitchenHoleYStart?: number;
  kitchenHoleLastOffset?: number;
  drawerBoxFrontDeduct?: number;
  drawerBoxBackDeduct?: number;
  drawerBoxHiddenExtra?: number;
  drawerBoxDepthFix?: number;
  kitchenDrawerBottomWidthDeduct?: number;
  kitchenDrawerBackWidthDeduct?: number;
  kitchenDrawerHiddenExtra?: number;
  kitchenDrawerBottomDepthDeduct?: number;
  kitchenDrawerMinWidth?: number;
  kitchenDrawerMinDepth?: number;
  kitchenDrawerBottomThicknessRatio?: number;
  kitchenDrawerBoxThk?: number;
  kitchenDrawerBottomYOffset?: number;
  kitchenDrawerBackMaxHeight?: number;
  kitchenDrawerBackYOffset?: number;
  kitchenDrawerBackInset?: number;
  kitchenDrawerBackHeightThreshold?: number;
  kitchenDrawerBackHeightShort?: number;
  kitchenDrawerBackHeightTall?: number;
  holePatternX?: number[];
}

export type DoorType = "single" | "double" | "sliding";
export type DoorStyle = "overlay" | "inset";
export type SwingDir = "left" | "right";
export type DoorMaterial = "poly" | "mdf" | "glass";
/** MDF surface finish — "white" (matt laminated, NO edge banding) or "oak" (oak-veneer, banded like plywood) */
export type MdfFinish = "white" | "oak";

export interface DoorSpec {
  type: DoorType;
  style: DoorStyle;
  swing: SwingDir;
  material: DoorMaterial;
  /** MDF finish — "oak" gets edge banding + oak grain in 3D, "white" gets none (default follows Settings.mdfFinish) */
  finish?: MdfFinish;
  mdfThk: number;
  hingeBrand: string;
  hasHandle: boolean;
  handlePos: "top" | "center" | "bottom";
  /**
   * Full-height door: instead of covering just its own row, the door spans the
   * WHOLE carcass height (all rows / all stacked boxes) — one long door part.
   */
  full?: boolean;
  /**
   * Hinge count override for this door (universal 35mm hinges). undefined =
   * auto by leaf height (<900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 ·
   * ≥3000→6), first/last cup 140mm from the ends. The
   * hinge-cup hole (Ø35mm) is drilled in the DOOR at each hinge position —
   * never in the side panels, and never exported to DXF.
   */
  hingeCount?: number;
  /**
   * Manual door HEIGHT override (mm, rule F). 0/undefined = auto from the
   * section height. Width is always computed from the column opening.
   */
  hOverride?: number;
  /**
   * Manual door WIDTH override (mm). 0/undefined = auto from column opening.
   * For section doors, lets user override width as well.
   */
  wOverride?: number;
  /** Parametric CNC routed face profile (Shaker, J-Pull, V-Groove, Cathedral, Raised Panel, Custom). */
  routedProfile?: RoutedDoorConfig;
  /**
   * VISUALIZATION-ONLY door handle override (recessed integrated handle or
   * CNC-style engraved groove). NEVER enters CNC toolpaths, DXF, drilling,
   * nesting, cut lists, or door manufacturing geometry.
   */
  visualHandle?: Partial<VisualDoorHandleConfig>;
  /**
   * VISUALIZATION-ONLY "Black Frame Glass Door" appearance (anodized black aluminum
   * perimeter frame + tinted translucent glass). Never modifies CNC operations.
   */
  blackFrameGlass?: Partial<BlackFrameGlassConfig>;
  /**
   * VISUALIZATION-ONLY decorative engraved linear/fluted/mitered groove pattern.
   * NEVER silently generates CNC toolpaths or alters cut lists.
   */
  decorativeEngraving?: Partial<DecorativeEngravingConfig>;
}

/**
 * Presentation-only handle visualization for MDF doors (reference-matched
 * edge-recessed concealed pull or CNC-style engraved groove).
 * Strictly isolated from CNC, drilling, nesting, DXF, and cut lists.
 */
export type VisualHandleStyle = "recessed" | "engraved";
export type VisualHandleOrientation = "vertical" | "horizontal";
export type VisualHandleGrooveProfile = "ball-nose" | "u-channel";
export type VisualHandleEdge = "auto" | "left" | "right" | "top" | "bottom";
export type IntegratedHandleFinish = "match" | "white" | "beige" | "grey" | "black" | "green";

export interface VisualDoorHandleConfig {
  enabled: boolean;
  style: VisualHandleStyle;
  /** Handle or groove length in mm (default 400mm). */
  lengthMm: number;
  /** Bottom elevation from cabinet floor datum in mm (default 900mm → spans 900–1300mm). */
  bottomFromFloorMm: number;
  /** Inset distance from the door edge in mm (default 60mm for engraved, 0mm edge pull for recessed). */
  edgeOffsetMm: number;
  /** Ball-nose bit appearance diameter in mm (default 12mm). */
  bitDiaMm: number;
  orientation: VisualHandleOrientation;
  grooveProfile: VisualHandleGrooveProfile;
  placementEdge: VisualHandleEdge;
  /** Solid finish color for the integrated concealed edge handle (default matches door or solid color). */
  finish?: IntegratedHandleFinish;
}

export interface BlackFrameGlassConfig {
  enabled: boolean;
  /** Perimeter black aluminum frame width in mm (default 32mm). */
  frameWidthMm: number;
  /** Glass tint hex color (default "#1e293b" smoked dark). */
  glassTint: string;
  /** Glass opacity 0.1..0.95 (default 0.34). */
  glassOpacity: number;
}

export type DecorativeEngravingPattern = "lines" | "fluted" | "miter-frame";

export interface DecorativeEngravingConfig {
  enabled: boolean;
  pattern: DecorativeEngravingPattern;
  orientation: "vertical" | "horizontal";
  /** Center-to-center spacing between repeated linear grooves (mm, default 45mm). */
  spacingMm: number;
  /** Groove width appearance (mm, default 6mm or 12mm ball-nose). */
  grooveWidthMm: number;
  /** Simulated recessed groove depth appearance (mm, default 4mm). */
  grooveDepthMm: number;
  /** Edge margin / border offset from door perimeter (mm, default 60mm). */
  edgeOffsetMm: number;
  /** Simulated tool bit diameter (mm, default 12mm ball-nose). */
  bitDiaMm: number;
}

export interface DimensionVisibilityConfig {
  overall: boolean;
  panels: boolean;
  shelves: boolean;
  dividers: boolean;
  compartments: boolean;
  drawers: boolean;
  doors: boolean;
  thicknesses: boolean;
  toeKick: boolean;
  assemblyOffsets: boolean;
}

/**
 * A decorative / functional cover panel attached to one side of a cabinet.
 * The panel runs the FULL cabinet height (floor → top) and FULL depth (front → back)
 * by default, but every dimension is editable. It is a real MDF (or plywood) part
 * — it appears in the cut list, nesting and DXF, and is drawn in 2D + 3D.
 */
export type CoverSide = "L" | "R" | "T" | "B";
export interface CoverPanel {
  id: string;
  side: CoverSide;
  /** panel width (mm) — for L/R this is the depth-wise size, for T/B the cabinet-wise size */
  w: number;
  /** panel height (mm) — full cabinet height by default (floor → top) */
  h: number;
  /** panel thickness (mm) */
  thk: number;
  /** material — "mdf" (default) or "plywood" */
  mat: "mdf" | "plywood";
  /** MDF finish for mdf covers — "white" (no banding) or "oak" (banded) */
  finish?: MdfFinish;
  /** plywood material id when mat === "plywood" (matches Settings.plyMaterials[].id) — null = project default */
  matId?: string | null;
  /**
   * Corner cabinet cover panel edge extension (+20mm / 2cm) — OFF by default.
   * Chamfer/diagonal: e3 is the front diagonal door edge.
   * Magic L / Lazy Susan: e3 and e4 are the two inner door edges.
   */
  extendE3?: boolean;
  extendE4?: boolean;
}

/**
 * A vertical section inside a row. A column can itself be split back into rows
 * (`rows`), which can each be split into columns again — so the cabinet supports
 * row→column and column→row nesting to any depth.
 */
export interface ColumnSpec {
  id: string;
  width: number; // mm, 0 = flexible (shares remaining width)
  shelves: number; // ignored when drawers exist
  door: DoorSpec | null;
  drawers: DrawerSpec[];
  fixed?: boolean;
  /** split this column into stacked rows (column → row split) */
  rows?: RowSpec[];
  /** sub-sections — drawers / shelves / fixed panels (never doors) */
  sub?: ColumnSpec[];
  /**
   * Hidden-drawer splitter: adds a horizontal panel above the drawer bank.
   * The space above it is either left empty or filled with shelves.
   */
  splitter?: boolean;
  splitterShelves?: number;
  /**
   * Where the drawer bank sits inside its section:
   * "bottom" (default) — flush against the section bottom;
   * "top" — flush against the section top;
   * "custom" — lifted `drawerOffsetY` mm above the section bottom.
   */
  drawerAlign?: "bottom" | "top" | "custom";
  /** used when drawerAlign === "custom": mm from the section bottom to the bank's bottom edge */
  drawerOffsetY?: number;
  /**
   * Inner open-top/open-bottom hidden-drawer box inside the column:
   * "off" (default), "2" (500mm tall × 470mm deep), "3" (750mm tall × 470mm deep),
   * "4" (1000mm tall × 470mm deep), "5" (1250mm tall × 470mm deep),
   * or "custom" (any count, height, and depth).
   * Outer box width = cabW - dividerDeduct - 100 (e.g. 800 → 667mm).
   */
  hiddenDrawerBox?: "off" | "2" | "3" | "4" | "5" | "custom";
  /** custom number of hidden drawers inside the inner box (≥ 1) */
  hiddenDrawerBoxCount?: number;
  /** custom hidden drawer inner box vertical height (mm) */
  hiddenDrawerBoxHeight?: number;
  /** custom hidden drawer inner box depth (mm) */
  hiddenDrawerBoxDepth?: number;
  /** when true, drawers inside this hidden drawer box use kitchen drawer rules independent of cab.isKitchen */
  hiddenDrawerBoxKitchen?: boolean;
  /** optional slide depth override (cm) for drawers inside this hidden drawer box (e.g. 30, 35, 40, 45, 50) */
  hiddenDrawerBoxSlideDepthCm?: number;
  /** optional start Y-offset override (mm) for kitchen drawers inside this hidden drawer box */
  hiddenDrawerBoxYOffset?: number;
  /** optional last-drawer Y-offset override (mm) for kitchen drawers inside this hidden drawer box */
  hiddenDrawerBoxLastOffset?: number;
  /** optional per-drawer Last Drawer override flags for auto-generated drawers inside this hidden drawer box */
  hiddenDrawerBoxLastFlags?: boolean[];
  /**
   * Shelf placement mode:
   * "auto" (default) — shelves are evenly distributed in the shelf zone;
   * "manual" — shelves are placed at exact Y positions from the section bottom
   *   (mm), one entry per shelf in `shelfPositions`.
   */
  shelfMode?: "auto" | "manual";
  /** manual shelf positions (mm from the section bottom) — used when shelfMode === "manual" */
  shelfPositions?: number[];
  /**
   * Hanging rail in this column (suits / dresses). The rail is hardware — no cut
   * part is generated; it is drawn in the 2D front view and 3D scene.
   * "off" (default) / "suits" / "dresses" / "double" (two rails).
   */
  rail?: "off" | "suits" | "dresses" | "double";
  /**
   * Per-column rail height override (mm from the section bottom). null/undefined =
   * use the global Settings value (railSuitsH / railDressesH / railDouble1).
   */
  railHeight?: number | null;
  /** when a rail is on, add shelves directly above it (auto = max count with gaps ≥ Settings.railShelfMinGap; manual = shelfPositions Ys) */
  railShelf?: boolean;
  /** number of shelves placed above the hanging rail (used in manual mode) */
  railShelfCount?: number;
  /**
   * Placement mode for shelves above the rail:
   * "auto" (default) — the nester picks the max shelf count so every gap
   * (rail → shelf, shelf → shelf, shelf → top) is ≥ Settings.railShelfMinGap,
   * then spaces them evenly;
   * "manual" — exact Y positions from the section bottom via `shelfPositions`
   * (one per shelf, like the regular manual shelves).
   */
  railShelfMode?: "auto" | "manual";
  /**
   * Decorative MDF back panel for this column (e.g. a slat/feature panel behind an
   * open vanity niche). Generated as a real MDF part sized to the column opening ×
   * the row height, mounted INSIDE the carcass just in front of the back panel.
   */
  mdfBack?: boolean;
  /** MDF back panel thickness override (mm) — defaults to the global MDF thickness */
  mdfBackThk?: number;
  /**
   * Optional per-division structural back panel flag when cabinet `hasBack` is ON.
   * `undefined` or `true` = back ON (default).
   * Setting `false` on one or more divisions leaves those bays open and
   * automatically generates sized back panels only for the remaining ON divisions.
   */
  hasBack?: boolean;
}

/** A horizontal row inside the cabinet, split into one or more columns. */
export interface RowSpec {
  id: string;
  h: number;
  columns: ColumnSpec[];
  /** when the cabinet is built as stacked boxes: which box (0-based) this row belongs to */
  box?: number;
}

export type CornerCabinetStyle =
  | "diagonal"
  | "lazySusan"
  | "magic"
  | "blindBase"
  | "leMans"
  | "custom";

export type CornerSyncScope = "full" | "top-bottom-only";

export type CornerHardwareOverlay =
  | "none"
  | "lazySusanPie"
  | "leMansKidney"
  | "magicBasket";

/** Optional parametric + free-draw configuration for cornerBase / cornerWall cabinets.
 *  When absent on legacy saved projects, model.ts uses the exact original 5-sided pentagon formula. */
export interface CornerCabinetSpec {
  style: CornerCabinetStyle;
  /** Which side the corner return sits on (mirrors footprint horizontally when "right"). */
  hand: "left" | "right";
  /** Wall leg along the left edge — total length before chamfer (mm). */
  backLeftMm: number;
  /** Wall leg along the top/back edge — total length before chamfer (mm). */
  backRightMm: number;
  /** Straight part of Back L before back-corner chamfer starts (mm). Cutback = backLeftMm - backLeftStraightMm. */
  backLeftStraightMm?: number;
  /** Straight part of Back R before back-corner chamfer starts (mm). Cutback = backRightMm - backRightStraightMm. */
  backRightStraightMm?: number;
  /** Front return / cabinet run depth (mm) — shared fallback when per-side returns aren't specified. */
  returnDepthMm: number;
  /** Optional independent left return side depth (mm). */
  returnDepthLeftMm?: number;
  /** Optional independent right return side depth (mm). */
  returnDepthRightMm?: number;
  /** Optional 45° back-corner chamfer (mm) — legacy/shared fallback when per-side straight lengths aren't specified. */
  backChamferMm: number;
  /** Optional manual override for e3 (front diagonal length, mm). When set, Total adjusts to match. */
  manualSide3Mm?: number;
  /** Optional manual override for e6 (back chamfer length, mm). When set, Total adjusts to match. */
  manualSide6Mm?: number;
  /** Blind Base / LeMans hinged door opening width (mm). Standard refs: 12"=305, 15"=381, 18"=457. */
  doorOpeningMm?: number;
  /** Blind Base / LeMans fixed blind panel width (mm). */
  blindPanelMm?: number;
  /** Optional corner filler strip width (mm) for Blind Base / LeMans. */
  fillerMm?: number;
  /** Visual clearance overlay (never alters CNC outer cuts unless center spindle bore is toggled). */
  hardwareOverlay?: CornerHardwareOverlay;
  /** Optional Lazy Susan center pivot hole (CNC drill mark on bottom/shelves). */
  lazySusanSpindleHole?: boolean;
  /** Normalized custom polygon vertices [x, y][] (3 to 12 sides, origin at 0,0) when style === "custom" or edited. */
  customOutline?: [number, number][];
  /** Whether internal shelves and wall back panels follow the custom corner shape automatically. */
  syncScope?: CornerSyncScope;
  /** Optional label for the last preset before switching to custom free-draw (used by Reset to Preset). */
  basePreset?: Exclude<CornerCabinetStyle, "custom">;
  /** When true, corner template starts open-front (no doors) so internal panels are clearly visible. */
  openFront?: boolean;
  /** Corner carcass construction method: "w-minus-33" (sides full height, top/bottom inset) or "h-minus-33" (top/bottom full outer polygon, structural sides & wall panels BH - 2×T). */
  constructionMethod?: "w-minus-33" | "h-minus-33";
}

export interface Cabinet {
  id: string;
  name: string;
  type: CabinetType;
  width: number;
  height: number;
  depth: number;
  qty: number;
  isKitchen: boolean;
  hasToeKick: boolean;
  /** Per-cabinet toe kick height (mm); overrides Settings.kickHeight when > 0, 0 disables toe kick. */
  kickHeight?: number;
  hasFronts: boolean;
  hasBack: boolean;
  /**
   * Back panel material for THIS cabinet — "veneer" (default / undefined: the thin
   * veneer back sheet, Settings.backThk) or "plywood": the back is cut from the
   * cabinet's OWN plywood board at full carcass thickness (Settings.bodyThk) and
   * nests together with the carcass parts of the same board.
   */
  backMaterial?: "veneer" | "plywood";
  rows: RowSpec[];
  lCutW: number;
  lCutH: number;
  cCutW: number;
  cCutTopH: number;
  cCutMidH: number;
  cCutOffsetFromBottom: number;
  /**
   * Which plywood material this cabinet is cut from (matches
   * `Settings.plyMaterials[].id`). null = use the project default plywood.
   */
  matId?: string | null;
  /**
   * Manual position on the 2D front view (mm). x = along the wall, y = lift
   * above the floor. null = auto-layout (side-by-side row). Display-only —
   * cut list / nesting / DXF are unaffected.
   */
  layout?: { x: number; y: number } | null;
  /**
   * Manual position on the top-down Plan view (mm). x = along the wall,
   * z = depth offset (how far back the cabinet sits from the front reference
   * line). null = derived from the 2D layout x, or auto side-by-side.
   * Display-only — cut list / nesting / DXF are unaffected.
   */
  plan?: { x: number; z: number; rotDeg?: number; wallId?: string; finishColor?: string } | null;
  /** Visual-only room-planner finish; does not affect manufacturing material IDs. */
  roomFinishColor?: string;
  /** Whether roomFinishColor styles only fronts/doors/covers ("fronts") or the whole cabinet ("all", default). */
  roomFinishScope?: "all" | "fronts";
  /** Optional 3D showroom handle style & metallic finish override (display-only). */
  handleStyle?: CabinetHandleStyle;
  handleFinish?: CabinetHandleFinish;
  /**
   * Linear slot cut into the side panels (e.g. for a glass panel / track):
   * `cab.slotWidth ?? Settings.slotWidth` mm wide (default 18 mm) × full carcass height + 6 mm (+3 mm/end),
   * `cab.slotFromFront ?? Settings.slotFromFront` mm back from the front edge.
   */
  slot?: "none" | "left" | "right" | "both";
  /** per-cabinet slot distance from front override (mm) — null/undefined = global Settings.slotFromFront */
  slotFromFront?: number | null;
  /** per-cabinet slot width override (mm) — null/undefined = global Settings.slotWidth */
  slotWidth?: number | null;
  /** Auto-split backs larger than the usable sheet into two halves across the short axis (default true). */
  splitBack?: boolean;
  /** CNC openings attached to matching generated panels; coordinates use each panel's pre-rotation lower-left origin. */
  cutouts?: CabinetCutout[];
  /**
   * Stacked boxes: when set (array of box heights, bottom → top), the cabinet is
   * built as SEPARATE boxes bolted on top of each other — each box with its own
   * 2 side panels + top + bottom (+ back). Rows carry `box` = index (0-based).
   * null/undefined = one normal carcass.
   */
  stack?: number[] | null;
  /**
   * Cover panels attached to the cabinet (left / right / top / bottom). Each panel
   * is a real MDF or plywood part — full height (floor → top) and full depth
   * (front → back) by default, fully editable. Rendered in 2D + 3D, included in
   * cut list / nesting / DXF.
   */
  covers?: CoverPanel[];
  /**
   * Cabinet-level full-height door for STACKED cabinets: one door spanning all
   * boxes, chosen here instead of inside a section. "off" (default) = use the
   * per-section doors. Glass = no cut part (purchased), MDF = one long part.
   */
  fullDoor?: "off" | "mdf" | "glass" | "mdf-left" | "mdf-right" | "mdf-double" | "glass-left" | "glass-right" | "glass-double" | null;
  /** hinge count override for the cabinet-level full door (undefined = auto by height) */
  fullDoorHinges?: number;
  /** manual override for full-door height (mm) — for stacked full doors */
  fullDoorHOverride?: number | null;
  /** manual override for full-door width (mm) — rare, but editable */
  fullDoorWOverride?: number | null;
  /** Polyboard: optional Manufacturing Method id overriding project default */
  methodId?: string | null;
  /** Polyboard: per-cabinet structural priority / back / plinth overrides */
  structureOverride?: Partial<ManufacturingMethod["structure"]>;
  /** Cabinet construction shortcut: Bottom Kitchen (H−33), Top Kitchen (W−33), or Kitchen Sink (Bot W, Sides H−16.5, Top 3× W−33×80). */
  boxType?: "bottom" | "top" | "sink";
  /** Top panel mode: full sheet (default) or 2 front/rear stretcher rails. */
  topPanelMode?: "full" | "rails";
  /** Editable stretcher rail depth (mm) for Top rails (default 100mm, or 80mm for Kitchen Sink). */
  topRailDepth?: number;
  /** Bottom panel mode: full sheet (default) or 2 front/rear stretcher rails. */
  bottomPanelMode?: "full" | "rails";
  /** Editable stretcher rail depth (mm) for Bottom rails (default 100mm). */
  bottomRailDepth?: number;
  /** Polyboard: per-panel overrides (edge banding, priority, insets, material, grain) keyed by panelKey */
  panelOverrides?: Record<string, PanelOverride>;
  /** Optional custom/preset corner cabinet geometry & hardware spec (Diagonal, Lazy Susan, Magic, Blind Base, LeMans, Custom). */
  cornerSpec?: CornerCabinetSpec;
  /** Optional project group id for organizing large multi-wardrobe projects (separate from CabinetRun alignment runs). */
  groupId?: string | null;
  /** Optional traceability link back to an AI Drawing Import cabinet entry (prevents duplicate generation). */
  drawingRef?: CabinetDrawingRef | null;
}

/* ---------- project / business ---------- */

export type ProjectStatus = "draft" | "quoted" | "production" | "done";

/** a raw panel added directly to the project (not inside a cabinet) — e.g. an
 *  oak MDF panel, a plyboard panel, or any user-defined rectangular part. It is a
 *  real cut part and participates in the cut list, nesting, DXF and BOM just like
 *  a cabinet part, but it has no rows/columns/drawers/doors — just one piece. */
export interface PanelItem {
  id: string;
  name: string;
  w: number; // mm
  h: number; // mm
  thk: number; // mm
  material: PartMaterial; // "plywood" | "mdf" | "back"
  /** MDF finish — "white" (no banding) or "oak" (banded + grain). Ignored for plywood/back. */
  finish?: MdfFinish;
  /** plywood material id when material === "plywood" — null = project default */
  matId?: string | null;
  /** true = grain locked (no rotation in nesting). For MDF, only oak gets grain. */
  grain?: boolean;
  /** optional cut-list part number — shown as "P<n> · name". Duplicate numbers
   *  across panels are auto-suffixed (P5, P5-A, P5-B …). null/0 = unnumbered. */
  number?: number | null;
  /** how many identical pieces to cut (default 1) — flows into the part qty */
  pack?: number;
  /** manual position on the 2D front view (mm). x = along the wall, y = lift above floor.
   *  null = auto-placed below all cabinets (display only — not used for cut list / nesting / DXF). */
  layout?: { x: number; y: number } | null;
  /** Plan-view position (mm). x = along the wall, z = depth offset from the front
   *  reference line. null = z 0 (front wall). Display-only. */
  plan?: { x: number; z: number } | null;
  /** Shape of standalone custom part. Defaults to "rect" when omitted. */
  shape?: "rect" | "poly";
  /** Closed normalized polygon vertices [x, y][] (mm, origin at 0,0) when shape === "poly". */
  outline?: [number, number][];
}

export interface FrozenCutPartEntry {
  /** Deterministic key matching a specific part occurrence on the frozen sheet */
  instanceKey: string;
  cabId: string;
  cabName: string;
  partName: string;
  material: PartMaterial;
  matId: string | null;
  thickness: number;
  w: number;
  h: number;
  /** Geometry + machining signature so edits to dimensions/holes/grooves are detected */
  signature: string;
  /** Original placement coordinates inside the sheet (mm) */
  x: number;
  y: number;
  placedW: number;
  placedH: number;
  rotated: boolean;
  /** Exact orthogonal rotation (0/90/180/270°) when available; falls back to rotated?90:0. */
  rotDeg?: 0 | 90 | 180 | 270;
  mirrorX?: boolean;
  mirrorY?: boolean;
  partSnapshot: Part;
}

export interface FrozenCutSheet {
  /** Stable sheet key e.g. `${groupKey}#${sheetIndex}` */
  sheetKey: string;
  groupKey: string;
  sheetIndex: number;
  label: string;
  material: PartMaterial;
  matId: string | null;
  thickness: number;
  sheetW: number;
  sheetH: number;
  util: number;
  cutAt: number;
  parts: FrozenCutPartEntry[];
}

export interface CutPartImpactWarning {
  id: string;
  kind: "modified" | "deleted";
  cabId: string;
  cabName: string;
  partName: string;
  sheetKey: string;
  sheetLabel: string;
  oldSize: string;
  newSize?: string;
  /** True when the revised part is queued onto uncut sheets */
  replacementQueued: boolean;
}

export interface CutSheetState {
  /** Frozen snapshots of sheets confirmed cut during a Re-nest Uncut Parts run */
  frozenSheets: FrozenCutSheet[];
  /** Currently toggled cut sheet keys awaiting the user's explicit Re-nest Uncut Parts click */
  stagedCutKeys: string[];
  /** Impact warnings computed from comparing current parts vs frozenSheets */
  impactWarnings?: CutPartImpactWarning[];
  /** Part occurrence signatures queued as replacements after a cut part was modified */
  replacementKeys?: string[];
  /** Last time Re-nest Uncut Parts ran */
  lastRenestAt?: number;
}

export interface ProjectInfo {
  /** Stable identifier surviving project renames (used for shop-floor tracking and cloud sync). */
  id?: string;
  name: string;
  type: string;
  customerId: string | null;
  status: ProjectStatus;
  notes: string;
  /** Currency code and per-line unit prices for the project BOM estimate. */
  bomCurrency?: string;
  bomUnitCosts?: Record<string, number>;
  /** raw panels added to the project (independent of any cabinet) */
  panels?: PanelItem[];
  /** Multi-wall Room Mode configuration (walls, fillers, continuous countertops, plinths) */
  room?: RoomConfig;
  /** Persisted CNC manufacturing setup, operation overrides, locked nest positions & workflow mode */
  cncState?: CncProjectState;
  /** Persisted frozen cut sheets, staged cut toggles, and cut-part change warnings */
  cutSheets?: CutSheetState;
  /** Named side-by-side cabinet run groups used for shared floor-datum shelf alignment */
  cabinetRuns?: CabinetRun[];
  /** Named collapsible project groups for organizing large multi-wardrobe jobs (separate from cabinetRuns). */
  cabinetGroups?: CabinetGroup[];
  /** MDF Miter Designer assemblies integrated into Cut List, Nesting & Syntec E60 export */
  miterAssemblies?: MiterAssembly[];
  /** Persisted AI Drawing-to-Cabinet Studio state (heavy page images stored separately in IndexedDB). */
  drawingImport?: DrawingImportState;
}

/* ---------- AI Drawing-to-Cabinet Studio ---------- */

export type DrawingFieldStatus = "confirmed" | "inferred" | "missing" | "conflicting";
export type DrawingCabinetStatus =
  | "detected"
  | "needs-review"
  | "approved"
  | "generated"
  | "verified"
  | "error";
export type DrawingViewKind = "elevation" | "plan" | "section" | "detail" | "unknown";
export type DrawingDoorKind = "none" | "single" | "double" | "sliding" | "glass" | "lift-up";

export interface CabinetDrawingRef {
  importId: string;
  drawingCabId: string;
  pageIds: string[];
  originalLabel?: string;
  translatedNotes?: string;
  generatedAt: number;
}

export interface DrawingBoundingBox {
  /** Normalized 0..1 coordinates relative to the page image */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawingSourceRef {
  pageId: string;
  pageIndex: number;
  viewKind: DrawingViewKind;
  wallLabel: string;
  box: DrawingBoundingBox;
  originalText?: string;
}

export interface DrawingDimensionChain {
  id: string;
  pageId: string;
  wallLabel: string;
  label: string;
  /** Total wall/run measurement printed on the drawing (mm, null if unreadable) */
  overallWidthMm: number | null;
  /** Sum of individual cabinet widths + fillers + gaps belonging to this chain (mm) */
  computedSumMm: number;
  /** Difference (computedSumMm - overallWidthMm), null when overallWidthMm is missing */
  deltaMm: number | null;
  /** Declared filler/closing-panel widths included in the sum (mm) */
  fillerWidthsMm: number[];
  /** Declared appliance opening widths / gaps included in the sum (mm) */
  gapWidthsMm: number[];
  unitDetected: "mm" | "cm" | "m" | "unknown";
  status: "ok" | "conflict" | "incomplete";
  note?: string;
  cabinetIds: string[];
}

export interface DrawingCabinetFieldStatus {
  type?: DrawingFieldStatus;
  widthMm?: DrawingFieldStatus;
  heightMm?: DrawingFieldStatus;
  depthMm?: DrawingFieldStatus;
  drawers?: DrawingFieldStatus;
  shelves?: DrawingFieldStatus;
  doors?: DrawingFieldStatus;
  material?: DrawingFieldStatus;
  unit?: DrawingFieldStatus;
}

export interface DrawingExtractedCabinet {
  id: string;
  /** Unique drawing callout label, e.g. "C01", "W02", "T01" */
  drawingId: string;
  /** Clean English display name (Hebrew/Arabic labels translated) */
  name: string;
  /** Raw source label preserved strictly as a traceability note */
  originalLabel?: string;
  cabinetType: CabinetType;
  /** Null whenever missing/unreadable — NEVER invented */
  widthMm: number | null;
  heightMm: number | null;
  depthMm: number | null;
  /** Original raw unit printed on the drawing before conversion */
  sourceUnit: "mm" | "cm" | "m" | "unknown";
  /** True when numeric values look ambiguous between cm and mm */
  unitAmbiguous?: boolean;
  qty: number;
  wallLabel: string;
  /** Horizontal ordering index along the wall (left-to-right) */
  orderIndex: number;
  /** Horizontal gap/filler before this cabinet on the wall (mm) */
  gapBeforeMm?: number;
  /** Elevation height above floor (mm) — e.g. 1420 for wall cabinets, 0 for base/tall */
  elevationMm?: number | null;
  isUpper: boolean;
  hasToeKick: boolean;
  toeKickHeightMm: number | null;
  drawerCount: number;
  /** Explicit drawer front heights in mm if annotated on the drawing */
  drawerHeightsMm?: number[];
  shelfCount: number;
  fixedShelfCount?: number;
  /** Explicit shelf positions from section bottom in mm if annotated */
  shelfPositionsMm?: number[];
  /** Number of vertical internal dividers inside the cabinet */
  dividerCount: number;
  doorKind: DrawingDoorKind;
  doorSwing: SwingDir;
  /** Appliance opening annotation (e.g., "Built-in Oven", "Microwave", "Sink Plumbing", "Fridge") */
  applianceNote?: string;
  /** Material name translated to English */
  materialName?: string;
  /** Matched project Settings.plyMaterials[].id if known */
  matId?: string | null;
  thicknessMm?: number | null;
  /** Confidence 0..1 reported by vision analysis */
  confidence: number;
  fieldStatus: DrawingCabinetFieldStatus;
  /** Validation warnings in plain English */
  warnings: string[];
  /** Translated notes / construction details */
  notes?: string;
  /** Multi-view source references (elevation + floor plan merged into one record) */
  sourceRefs: DrawingSourceRef[];
  status: DrawingCabinetStatus;
  /** Checked in UI for batch actions ("Generate Selected Cabinets") */
  selected: boolean;
  /** Linked parametric Cabinet.id once generated */
  generatedCabinetId?: string | null;
  /** Timestamp when marked verified in the 3D side-by-side review */
  verifiedAt?: number | null;
  /** Error message when generation or validation fails */
  errorMessage?: string | null;
}

export interface DrawingPageMeta {
  id: string;
  fileName: string;
  pageIndex: number;
  pageCount: number;
  mimeType: string;
  widthPx: number;
  heightPx: number;
  viewKind: DrawingViewKind;
  wallLabel: string;
  /** IndexedDB storage key holding the rasterized data URL */
  imageKey: string;
  analyzed: boolean;
  analyzedAt?: number | null;
  detectedUnit?: "mm" | "cm" | "m" | "unknown";
  pageSummary?: string;
  error?: string | null;
}

export interface DrawingImportState {
  importId: string;
  pages: DrawingPageMeta[];
  cabinets: DrawingExtractedCabinet[];
  dimensionChains: DrawingDimensionChain[];
  lastRunAt?: number | null;
  lastAssemblyRunId?: string | null;
  activePageId?: string | null;
  activeCabinetId?: string | null;
  /** Optional explicit user-approved default depth when drawing elevation omits depth */
  approvedDefaultDepths?: {
    base?: number;
    wall?: number;
    tall?: number;
  };
}

export type MiterEdgeSide = "top" | "right" | "bottom" | "left";
export type MiterEdgeMode = "miter-45" | "straight" | "none";
export type MiterPresetKind =
  | "tabletop-4"
  | "tabletop-3"
  | "tabletop-2"
  | "tabletop-1"
  | "box"
  | "custom";
export type MiterPanelRole =
  | "main-face"
  | "edge-front"
  | "edge-back"
  | "edge-left"
  | "edge-right"
  | "top"
  | "bottom"
  | "side-left"
  | "side-right"
  | "front"
  | "back"
  | "custom";

export interface MiterEdge {
  id: string;
  side: MiterEdgeSide;
  mode: MiterEdgeMode;
  matingEdgeId?: string;
  miterAngleDeg: number;
  bevelFace: "back" | "front";
  toolNumber: number;
}

export interface MiterJoint {
  id: string;
  edgeAId: string;
  edgeBId: string;
  status: "accepted" | "suggested";
  angleDeg: number;
  lengthMatchOk: boolean;
  thicknessMatchOk: boolean;
}

export interface MiterPanel {
  id: string;
  label: string;
  role: MiterPanelRole;
  finishedW: number;
  finishedH: number;
  blankW: number;
  blankH: number;
  thickness: number;
  grainLock: boolean;
  edges: Record<MiterEdgeSide, MiterEdge>;
  pos3d?: { x: number; y: number; z: number; rxDeg: number; ryDeg: number; rzDeg: number };
}

export interface MiterCalibrationRecord {
  verified: boolean;
  bevelAngleOk: boolean;
  jointFitOk: boolean;
  remainingSkinOk: boolean;
  surfaceQualityOk: boolean;
  measuredOffsetMm: number;
  operatorName: string;
  verifiedAt?: string;
  notes?: string;
}

export interface MiterAssembly {
  id: string;
  name: string;
  preset: MiterPresetKind;
  finishedWidth: number;
  finishedDepth: number;
  edgeHeight: number;
  thickness: number;
  materialId?: string;
  skinThicknessMm: number;
  includeInProject: boolean;
  panels: MiterPanel[];
  joints: MiterJoint[];
  dismissedSuggestionKeys?: string[];
  calibration: MiterCalibrationRecord;
}

export interface MiterPartEdgeMeta {
  edgeId: string;
  side: MiterEdgeSide;
  mode: MiterEdgeMode;
  matingEdgeId?: string;
  miterAngleDeg: number;
  bevelFace: "back" | "front";
  toolNumber: number;
  cutDepthMm: number;
  skinThicknessMm: number;
  centerlineOffsetMm: number;
}

export type ToolPresetVerificationStatus = "verified" | "unverified" | "blocked";

export interface CabinetGroup {
  id: string;
  name: string;
  /** Collapsed state of the group header arrow in Project Explorer */
  collapsed?: boolean;
  /** Visibility in 2D and 3D views (default true) */
  visible?: boolean;
  /** Optional sort order */
  order?: number;
}

export type AssemblyWallId = "back" | "left" | "right";
export type AssemblyShape = "straight" | "l-left" | "l-right" | "u-shape";
export type AssemblyDrawingStyle = "cad";

export interface CabinetGridCell {
  cabinetId: string;
  /** Row index: 0 = floor row, higher rows stack upward */
  row: number;
  /** Column index: 0 = leftmost, higher columns move right */
  col: number;
  /** Optional vertical span in grid rows (default 1) */
  rowSpan?: number;
  /** Optional horizontal span in grid columns (default 1) */
  colSpan?: number;
  /** Optional wall leg for L-shape / U-shape kitchens (default "back") */
  wall?: AssemblyWallId;
}

export type GridColumnAlign = "left" | "center" | "right";
export type AssemblyDepthAlign = "back" | "front" | "door-front" | "offset";
export type DepthAlignReference =
  | "assembly-back"
  | "assembly-front"
  | "column-bottom"
  | "adjacent"
  | "selected-ref";

export type StudioPresentationElementKind =
  | "hinged-door"
  | "sliding-door"
  | "black-frame-glass"
  | "side-cover-l"
  | "side-cover-r"
  | "top-cover"
  | "bottom-cover"
  | "back-cover"
  | "filler"
  | "end-panel";

export type StudioDoorStyle = "standard-mdf" | "black-frame-glass" | "engraved-mdf" | "finger-pull-mdf";
export type StudioDoorFitMode = "overlay" | "inset";
export type StudioCoverAlign = "flush-back-to-door" | "flush-back-to-carcass" | "flush-front" | "flush-back";
export type StudioCoverSide = "left" | "right";
export type StudioCoverWidthMode = "cabinet-span" | "installation-opening" | "custom";

/**
 * Assembly-level presentation-only door / cover / filler panel.
 * Strictly separate from cabinet manufacturing definitions and CNC output.
 */
export interface StudioPresentationElement {
  id: string;
  name: string;
  kind: StudioPresentationElementKind;
  /** Wall this element belongs to (default "back"). */
  wall?: AssemblyWallId;
  /** Cabinets spanned/covered by this presentation element. */
  targetCabinetIds: string[];
  /** Explicit parent cabinet ID(s) / instance keys for transform attachment & validation. */
  attachedParentIds?: string[];
  /** Panel thickness (mm, default 18mm). */
  thicknessMm?: number;
  /** Optional door leaf count for spanning hinged/sliding doors (default auto). */
  doorCount?: number;
  /** Unified presentation door style (used for Studio hinged/sliding/glass doors). */
  doorStyle?: StudioDoorStyle;
  /** Door mounting mode: overlay on carcass front plane or inset inside carcass opening. */
  fitMode?: StudioDoorFitMode;
  /** Reveal / perimeter gap around fitted Studio doors (mm, default settings.doorGap or 2). */
  doorGapMm?: number;
  /** When true (default for Studio doors), visually replace/hide original doors on targeted cabinets without modifying CNC data. */
  replaceExistingDoors?: boolean;
  /** Cover panel depth alignment rule (default "flush-back-to-door" for mixed depths). */
  coverAlign?: StudioCoverAlign;
  /** Smart width sizing mode for top/bottom/back covers (default "cabinet-span"). */
  coverWidthMode?: StudioCoverWidthMode;
  /** Optional setback/reveal from the front datum plane (mm, default 0). */
  revealMm?: number;
  /** Legacy front overhang past the front datum plane (mm, default 0). */
  overhangMm?: number;
  /** Independent front overhang past max front extent (mm, falls back to overhangMm). */
  frontOverhangMm?: number;
  /** Independent back overhang past min rear extent (mm, default 0). */
  backOverhangMm?: number;
  /** Independent left overhang past selected left edge (mm, default 0). */
  leftOverhangMm?: number;
  /** Independent right overhang past selected right edge (mm, default 0). */
  rightOverhangMm?: number;
  /** Explicit override allowing cover overhangs to extend past available wall end clearances. */
  allowExceedOpening?: boolean;
  /** Side selection for filler strips (default "right"). */
  fillerSide?: StudioCoverSide;
  /** Optional explicit fit scope (cabinet, group, or assembly). */
  fitScope?: "cabinet" | "group" | "assembly";
  /** Optional alignment edge for cover/filler positioning. */
  alignEdge?: "left" | "right" | "top" | "bottom";
  /** When true, manual dimension overrides stay locked even when targeted cabinets resize. */
  customDimensions?: boolean;
  /** Optional width/height/depth overrides (mm). Honored across all door & cover kinds. */
  widthOverrideMm?: number;
  heightOverrideMm?: number;
  depthOverrideMm?: number;
  /** Finish color hex (default "#e5e7eb" matte light or "#14171c" black frame). */
  color?: string;
  /** Optional black-frame glass appearance overrides. */
  frameWidthMm?: number;
  glassOpacity?: number;
  /** Optional decorative engraving overrides (presentation only). */
  engravingPattern?: DecorativeEngravingPattern;
  engravingOrientation?: "vertical" | "horizontal";
  engravingSpacingMm?: number;
  engravingGrooveWidthMm?: number;
  engravingGrooveDepthMm?: number;
  engravingEdgeOffsetMm?: number;
  /** Optional vertical C-channel finger-pull handle overrides. */
  handleFinish?: IntegratedHandleFinish;
  handleLengthMm?: number;
  handleBottomFromFloorMm?: number;
  /** Manual fine-tuning offsets (mm), resettable via Reset Door Position. */
  offsetXMm?: number;
  offsetYMm?: number;
  offsetZMm?: number;
  /** Presentation flag: always true unless user explicitly moves to manufacturing. */
  presentationOnly: true;
  visible?: boolean;
}

export interface CabinetRun {
  id: string;
  name: string;
  /** Ordered cabinet IDs standing in the run (auto-synced row-major when gridCells are used) */
  cabinetIds: string[];
  /** Optional 2D wall grid placements; if omitted, legacy cabinetIds load into row 0 left-to-right */
  gridCells?: CabinetGridCell[];
  /** Cabinet Group IDs assigned to this assembly (prevents accidental duplicate assignment across assemblies). */
  assignedGroupIds?: string[];
  /** Default horizontal gap between grid columns (mm), default 0 (flush) */
  colGapMm?: number;
  /** Per-boundary horizontal gap override keyed by left column index c (gap between col c and c+1). */
  colGapsMm?: Record<number, number>;
  /** Independent left wall end clearance outside the outer-left cabinet (mm, default 0). */
  leftEndClearanceMm?: number;
  /** Independent right wall end clearance outside the outer-right cabinet (mm, default 0). */
  rightEndClearanceMm?: number;
  /** Optional explicit installation opening width (mm). Triggers collision error when smaller than occupied cabinet span. */
  installationOpeningMm?: number;
  /** Default vertical gap when stacking a row above another (mm), default 0 (flush) */
  defaultRowGapMm?: number;
  /** Per-row vertical gap override keyed by row index (e.g. row 1 = 500mm backsplash gap) */
  rowGapsMm?: Record<number, number>;
  /** Edge alignment when stacking different-width cabinets in the same column (default "left") */
  columnAlign?: GridColumnAlign;
  /** Depth alignment across mixed-depth cabinets: "back", "front", "door-front", or "offset" (manual mm) */
  depthAlign?: AssemblyDepthAlign;
  /** Alignment reference plane: assembly back/front, bottom cabinet in same column, adjacent cabinet, or selected ref cabinet. */
  depthAlignRef?: DepthAlignReference;
  /** Specific cabinet ID used when depthAlignRef === "adjacent" or "selected-ref". */
  depthAlignRefCabinetId?: string;
  /** Global depth offset (mm) from reference datum when depthAlign === "offset" (default 0) */
  customDepthOffsetMm?: number;
  /** Per-cabinet depth offset override (mm) from reference datum when depthAlign === "offset" */
  depthOffsetsByCabinetId?: Record<string, number>;
  /** Construction-rule color coding mode (default ON — H-33 / overpass amber vs inner slate) */
  constructionColorMode?: boolean;
  /** Dimension category visibility flags for CAD drawings */
  dimVisibility?: Partial<DimensionVisibilityConfig>;
  /** Expand cabinets with qty > 1 into adjacent visual instances [A1][A2][A3] without duplicating CNC qty. */
  expandQuantities?: boolean;
  /** Spacing gap (mm) between expanded quantity instances (default = colGapMm). */
  quantitySpacingMm?: number;
  /** Assembly-level presentation-only doors & decorative cover panels (never exported to CNC). */
  studioElements?: StudioPresentationElement[];
  /** Temporary viewport toggle to hide studio presentation doors and inspect internal construction. */
  hideStudioDoors?: boolean;
  /** Layout shape for Assembly Studio (default "straight") */
  shape?: AssemblyShape;
  /** Extra filler clearance (mm) at 90° L/U inside corners beyond adjacent wall max depth */
  cornerGapMm?: number;
  /** CAD drafting style (hand-sketch mode removed) */
  drawingStyle?: AssemblyDrawingStyle;
  /** Keep intentionally empty columns/rows as open alcoves instead of collapsing them */
  preserveEmptyCells?: boolean;
  /** Reserved width (mm) for completely empty columns when preserveEmptyCells is true (default 600) */
  emptyColWidthMm?: number;
  /** Reserved height (mm) for completely empty rows when preserveEmptyCells is true (default 600) */
  emptyRowHeightMm?: number;
  /** Optional custom callout tags per cabinetId (default auto-numbered #1..#N) */
  labelsByCabinetId?: Record<string, string>;
  /** Optional notes printed in the Assembly Studio A3 drawing title block */
  drawingNotes?: string;
  /** Optional separation factor (0..1) for the 3D Exploded Assembly view */
  explodeSpread?: number;
  /** Persisted Exploded View preferences for Assembly Studio. */
  explodedSettings?: {
    distance?: number;
    showLabels?: boolean;
    mode?: "parts" | "cabinets";
  };
  /** Explicit hardware / connector specifications for workshop documentation validation. */
  hardwareSpecs?: HardwareSpecEntry[];
  /** True when the user explicitly confirms this assembly genuinely requires no hardware. */
  hardwareNotApplicable?: boolean;
  /** Optional revision tag printed on A3 drawing title blocks and HTML manuals. */
  revision?: string;
  /** Last generated Workshop-Ready export signature used to detect outdated reports after edits. */
  lastValidatedExport?: {
    signature: string;
    revision: string;
    validatedAtIso: string;
    status: "PASS" | "WARNING" | "FAIL";
  };
  /** Optional warning codes explicitly acknowledged as non-blocking (never applies to FAIL checks). */
  nonBlockingWarningCodes?: string[];
  /** Merge candidate floor-datum lines within this tolerance (mm), default 40 */
  toleranceMm?: number;
  /** Keep drawer-bank tops and rail-above-shelf heights as hard anchors */
  lockAnchors?: boolean;
}

export interface HardwareSpecEntry {
  id: string;
  category: "hinge" | "slide" | "connector" | "shelf-pin" | "handle" | "damper" | "other";
  label: string;
  spec: string;
  required: boolean;
  applicable?: boolean;
  cabinetId?: string;
  qty?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
}

/**
 * An app user profile — no passwords, everything lives in this browser.
 * Every user owns a separate settings/project blob: switching users loads that
 * user's settings, cabinets, project, customers and library, and any change
 * (including Settings) saves back to the ACTIVE user.
 */
export interface User {
  id: string;
  name: string;
  createdAt: number;
  /** epoch ms — orders the picker by most-recently-used */
  lastActive: number;
  /** linked ManufacturingMethod id activated when this user starts/switches */
  defaultMethodId?: string;
  /** linked CNC MachineToolProfile id activated when this user starts/switches */
  defaultMachineProfileId?: string;
}

export interface NewUserSetupParams {
  name: string;
  /** "clean" for factory defaults or an existing User.id to clone workshop settings from */
  templateUserId?: string;
  /** Selected CNC MachineToolProfile id/preset */
  machineProfileId?: string;
  /** Active ATC cut tool slot number (1..20) on the Syntec controller */
  activeCutToolNumber?: number;
  /** Stock sheet dimensions (mm) */
  sheetW?: number;
  sheetH?: number;
  /** Board thicknesses (mm): carcass body, door/MDF, and back panel */
  bodyThk?: number;
  mdfThk?: number;
  backThk?: number;
  /** Optional linked ManufacturingMethod id */
  defaultMethodId?: string;
}

/* ---------- settings ---------- */

/** a user-defined plywood material — same thickness as every other ply, but a distinct name / color */
export interface PlywoodMaterial {
  id: string;
  name: string;
  color: string;
  opacity: number; // 0..1
  /** true = flat solid color (laminated/melamine look) · false/undefined = wood-grain texture */
  solid?: boolean;
  /** wood-grain texture direction in the 3D view: 0° = horizontal, 90° = vertical */
  grainRot?: 0 | 90;
  /** Optional custom sheet width/height override (mm) for this plywood material */
  sheetW?: number;
  sheetH?: number;
}

export interface SheetSizeMm {
  w: number;
  h: number;
}

export interface MaterialSheetConfig {
  plywood: SheetSizeMm;
  back: SheetSizeMm;
  mdf: SheetSizeMm;
}

export interface OffcutStockItem {
  id: string;
  material: PartMaterial;
  matId: string | null;
  thickness: number;
  w: number;
  h: number;
  label?: string;
  /** How many identical remnants of this size are in stock (defaults to 1). */
  qty?: number;
  /** Shop rack / shelf bin location (e.g. "Rack A2"). */
  location?: string;
  /** Optional operator note. */
  note?: string;
  createdAt?: string;
  usedAt?: string;
}

export type MachineCategory = "nesting" | "point-to-point" | "3-axis-router" | "drilling";

export interface ExtensionDrillSpindle {
  id: string;
  label: string;
  orientation: "vertical" | "horizontal-x+" | "horizontal-x-" | "horizontal-y+" | "horizontal-y-";
  diameter: number;
  offsetX: number;
  offsetY: number;
  maxDepth: number;
  spindleCode: string;
  enabled: boolean;
}

export type DustHoseSwitchMode = "auto-plc" | "custom-mcodes";

export interface DustHosePistonConfig {
  /** "auto-plc" emits NO dust-hose M-codes (machine PLC switches piston automatically on drill/spindle change). */
  mode: DustHoseSwitchMode;
  spindleOpenMCode: string;
  spindleCloseMCode: string;
  drillOpenMCode: string;
  drillCloseMCode: string;
  /** Optional G04 dwell in seconds after piston switch (0 = omit G04). */
  dwellSeconds: number;
}

export interface ExtensionDrillUnitConfig {
  enabled: boolean;
  unitName: string;
  /** Optional Syntec tool code for the drill bank (e.g. "T21" observed in 排钻偏移1.txt). */
  drillToolCode?: string;
  rpm: number;
  plungeRate: number;
  safeRetractMm: number;
  dustHose?: DustHosePistonConfig;
  verticalSpindles: ExtensionDrillSpindle[];
  horizontalSpindles: ExtensionDrillSpindle[];
}

export type SyntecVerificationLevel = "confirmed" | "configured" | "unverified";

export interface SyntecVerificationMap {
  controllerFormat?: SyntecVerificationLevel;
  workAreaTravel?: SyntecVerificationLevel;
  spindleRpm?: SyntecVerificationLevel;
  toolChangerSlots?: SyntecVerificationLevel;
  toolChangeParkCoords?: SyntecVerificationLevel;
  multiToolSequence?: SyntecVerificationLevel;
  safeZHeight?: SyntecVerificationLevel;
}

export interface MachineToolProfile {
  id: string;
  name: string;
  manufacturer?: string;
  controllerModel?: string;
  machineCategory?: MachineCategory;
  axisConfig?: string;
  workAreaX?: number;
  workAreaY?: number;
  workAreaZ?: number;
  maxSpindleRpm?: number;
  toolChangerSlots?: number;
  homeX?: number;
  homeY?: number;
  parkZ?: number;
  defaultSafeZ?: number;
  defaultWorkOffset?: CncWorkOffset;
  verificationMap?: SyntecVerificationMap;
  machineNotes?: string;
  extensionDrillUnit?: ExtensionDrillUnitConfig;
  supportedOperations?: CncOperationType[];
  postDialectId?: string;
  /** True once user creates or edits this machine profile so legacy TDB migration preserves custom tooling. */
  customConfigured?: boolean;
  controller: CncController;
  toolLibraryId?: string;
  operationToolingId?: string;
  spindleSpeed: number;
  spindleSpeedConfigured: boolean;
  toolDiameter: number;
  maxStepDown: number;
  feedRate: number;
  plungeRate: number;
  rapidRate: number;
  tools: MachineToolSlot[];
  activeCutToolNumber: number;
  sourceTdbGroup?: string;
  sourceTdbWarnings?: string[];
  /** 0 means no dedicated drill is assigned; holes are routed with the active cutter. */
  activeDrillToolNumber: number;
  /** Tracks one-time migration that standardizes router tool plunge rates to 4500 mm/min. */
  routerPlunge4500MigratedV1?: boolean;
  /** Tracks one-time migration enforcing >= 9000 mm/min feed and >= 5000 mm/min plunge across all active bits. */
  minFeed9000Plunge5000MigratedV1?: boolean;
  /** Tracks one-time migration setting all 6mm bits to 12000 feed and all active bits to 9000 plunge. */
  feed6mm12000PlungeAll9000MigratedV1?: boolean;
  hingeT15MigratedV1?: boolean;
  /** Tracks one-time migration updating Izzat's placeholder T1 Ø6mm slot to Ø3mm tight-back cutter (F6000 / F9000). */
  izzatT1Back3mmMigratedV1?: boolean;
  /** Tracks one-time migration updating Mohammad's (Qarnawi) ATC slots T1/T2/T4/T6/T11/T12/T13/T14 and setting T4 Ø4mm default. */
  qarnawiRack2026MigratedV1?: boolean;
  /** Optional CAM-only kerf/profile offset (mm, clamped -0.5..+0.5). Positive widens part cut slightly; negative trims tighter. */
  kerfOffsetMm?: number;
  /** Optional CAM-only hole diameter offset (mm, clamped -0.5..+0.5). Positive enlarges milled bores slightly; negative tightens fit. */
  holeDiameterOffsetMm?: number;
}

export type CncController = "grbl" | "mach3" | "linuxcnc" | "syntec-atc" | "artcam-atc" | "iso-tap";

export type ExtendedToolType =
  | "end-mill"
  | "compression"
  | "downcut"
  | "upcut"
  | "slot-drill"
  | "ball-nose"
  | "roundover"
  | "v-bit"
  | "hand"
  | "conical"
  | "moulding"
  | "drill"
  | "hinge-boring"
  | "grooving-cutter"
  | "unknown";

export interface MachineToolSlot {
  toolNumber: number;
  toolId?: string;
  name: string;
  kind: "router" | "drill";
  toolShape?: ExtendedToolType;
  holderInfo?: string;
  enabled: boolean;
  diameter: number;
  cuttingLength?: number;
  overallLength?: number;
  rotationDir?: "CW" | "CCW";
  compatibleMaterials?: PartMaterial[];
  /** Original tool-library prose, retained for imported TDB entries. */
  sourceDescription?: string;
  sourceRecordType?: string;
  sourceFluteCount?: number;
  /** Legacy library-specific numeric metadata; not assumed to be a maximum step-down. */
  sourceValue?: number;
  sourceStepOverMm?: number;
  sourceSpindleSpeedRpm?: number;
  sourceFeedRateMmPerSec?: number;
  sourcePlungeRateMmPerSec?: number;
  maxStepDown: number;
  stepOverPercent: number;
  spindleSpeed: number;
  feedRate: number;
  plungeRate: number;
  passDepth?: number;
  /** When true, emit exact configured feedRate / plungeRate without silent upward clamping. */
  preserveExactRates?: boolean;
  /** Verified flute count used for chip-load safety calculation (f_z = feed / (rpm * flutes)). */
  fluteCount?: number;
  /** Tool manufacturer's maximum recommended cutting feed rate (mm/min). */
  maxRecommendedFeedMmMin?: number;
  /** Permitted spindle RPM range for this cutter. */
  minRpm?: number;
  maxRpm?: number;
  /** Recommended chip load per tooth window (mm/tooth). */
  chipLoadMinMm?: number;
  chipLoadMaxMm?: number;
  /** Physical verification metadata for 10-point feed-rate safety gating. */
  measuredRunoutMm?: number;
  toolLengthVerified?: boolean;
  vacuumHoldVerified?: boolean;
  testCutVerifiedAt?: string;
  testCutNotes?: string;
  presetStatus?: ToolPresetVerificationStatus;
  /** Optional V-bit geometry extensions (e.g., T11 90° miter V-bit). */
  includedAngleDeg?: number;
  tipFlatWidthMm?: number;
  tipRadiusMm?: number;
  calibratedOffsetMm?: number;
  calibrationVerifiedAt?: string;
  /** Optional reference photo URL shown in the Tool Library for specialty profile cutters (e.g., T12 double-curve finger bit). */
  imageUrl?: string;
}

export type CncWorkflowMode = "nesting" | "point-to-point";

export type CncOperationType =
  | "profile"
  | "pocket"
  | "drill-through"
  | "drill-blind"
  | "drill-hinge"
  | "drill-shelf"
  | "drill-edge"
  | "groove"
  | "rabbet"
  | "cutout"
  | "engrave";

export type CncPanelFace = "top" | "bottom" | "edge-front" | "edge-back" | "edge-left" | "edge-right";
export type CncEntryStrategy = "plunge" | "ramp" | "helix" | "lead-in";
export type CncExitStrategy = "retract" | "lead-out";
export type CncCutDirection = "climb" | "conventional";
export type CncCompensationMode = "center" | "computer-left" | "computer-right" | "controller-g41" | "controller-g42";

export interface CncOperationSpec {
  id: string;
  featureId: string;
  partKey: string;
  partName: string;
  cabId: string;
  cabName: string;
  partGeometrySignature: string;
  label: string;
  type: CncOperationType;
  face: CncPanelFace;
  toolNumber: number;
  drillSpindleId?: string;
  diameter: number;
  depth: number;
  stepDown: number;
  stepOverPercent: number;
  feedRate: number;
  plungeRate: number;
  spindleRpm: number;
  entryStrategy: CncEntryStrategy;
  exitStrategy: CncExitStrategy;
  cutDirection: CncCutDirection;
  compensation: CncCompensationMode;
  enabled: boolean;
  locked: boolean;
  sourceOrigin: "auto" | "manual";
  outdated?: boolean;
  center?: [number, number];
  points?: [number, number][];
  closed?: boolean;
  rect?: { x: number; y: number; width: number; height: number };
  grooveWidth?: number;
  edgePositionMm?: number;
  engraveText?: string;
}

export interface CncLockedPlacement {
  partKey: string;
  instanceKey?: string;
  sheetIndex: number;
  x: number;
  y: number;
  rotated?: boolean;
  locked?: boolean;
}

export interface CncProjectState {
  workflowMode?: CncWorkflowMode;
  selectedPartKeys?: string[];
  operationOverrides?: Record<string, Partial<CncOperationSpec>>;
  customOperations?: Record<string, CncOperationSpec[]>;
  partGeometrySignatures?: Record<string, string>;
  lockedPlacements?: Record<string, CncLockedPlacement>;
  partOrderBySheet?: Record<string, number[]>;
  startNodesByKey?: Record<string, number>;
  basicMode?: boolean;
  postDialectId?: string;
}

export interface ToolpathValidationRecord {
  id: string;
  jobName: string;
  partKey: string;
  geometrySignature: string;
  profileId: string;
  appCutDistanceMm: number;
  appEstimatedSeconds: number;
  referenceCutDistanceMm: number;
  referenceSeconds: number;
  recordedAt: string;
}

export interface Settings {
  bodyThk: number;
  mdfThk: number;
  backThk: number;
  /** glass / aluminum door front thickness — deducted from the carcass depth like every front */
  glassThk: number;
  drawerThk: number;
  bitDiameter: number;
  holeDiameter: number; // shelf pin holes
  slideHoleDiameter: number; // drawer slide holes
  railHoleDiameter?: number; // hanging rail bracket pilot holes on Side L/R (default 4mm)
  railHoleTopOffset1?: number; // first hanging rail hole offset from outer cabinet top / divider top (default 70mm)
  railHoleTopOffset2?: number; // second hanging rail hole offset from outer cabinet top / divider top (default 102mm)
  railHoleDepth?: number; // hanging rail bracket hole depth (default 1mm marking pilot)
  handleHolesEnabled?: boolean; // opt-in 2x handle holes on doors & drawer fronts (default false)
  handleHoleSpacingMm?: number; // center-to-center spacing (default 128mm)
  handleHoleEdgeOffsetMm?: number; // inset from door edge opposite hinges (default 45mm)
  handleHoleDiameterMm?: number; // drill diameter (default 5mm)
  handleHoleDepthMm?: number; // hole depth (default through MDF thickness)
  shelfGapMin: number;
  shelfGapMax: number;
  shelfGapTarget: number;
  shelfIncrease: number;
  shelfFrontSetback: number;
  shelfHoleCenter: number;
  shelfHoleSpacing: number;
  shelfHolesPerSide: number;
  /* ---- MDF finish (white = no banding · oak = banded) ---- */
  mdfFinish: MdfFinish;
  kickHeight: number;
  kickDepth: number;
  doorGap: number;
  dividerDeduct: number;
  grooveWidth: number;
  grooveFromBottom: number;
  /** the groove is this much shorter than the slider (500 → 480) */
  grooveShorter: number;
  /** width of the linear slot cut into the side panels (glass panel / track) */
  slotWidth: number;
  /** distance of the linear slot center from the FRONT edge of the side panel */
  slotFromFront: number;
  /** real sheet size (default 1220×2440 — 1220 on X, 2440 on Y) */
  sheetW: number;
  sheetH: number;
  /** MDF sheet size — "auto" nests MDF groups with tall parts (>2420mm) on 1220×3050
   *  and everything else on 1220×2440; "1220x3050"/"1220x2440" (or legacy "3050x1220"/"2440x1220") force one size for all. */
  mdfSheet: "auto" | "1220x3050" | "1220x2440" | "3050x1220" | "2440x1220";
  /** draw edge-banding marker lines on a BANDING layer in the exported DXF */
  bandMarkers: boolean;
  /* ---- hanging rail (suits / dresses) — center height from the section bottom ---- */
  railSuitsH: number;
  railDressesH: number;
  railDouble1: number;
  railDouble2: number;
  /** gap (mm) between the hanging rail and a shelf placed directly above it (legacy fixed-gap placement) */
  railShelfGap: number;
  /** minimum gap (mm) for AUTO shelf-above-rail mode — all gaps must stay ≥ this */
  railShelfMinGap: number;
  /* ---- hinge boring (universal 35mm hinge — cups bored in the DOOR) ---- */
  /** hinge cup hole diameter (universal 35mm hinge cup) */
  hingeCupDiameter: number;
  /** hinge cup boring depth (standard = 12.5mm) */
  hingeCupDepth: number;
  /** cup CENTER distance from the hinge-side door edge (standard = 21.5mm) */
  hingeCupEdge: number;
  /* ---- glass door appearance ---- */
  glassColor: string;
  glassOpacity: number;
  frameColor: string;
  sheetMargin: number;
  partClearance: number;
  maxSheets: number;
  timeBudget: number;
  sheetFullThreshold: number;
  grainLock: boolean;
  nestFrom: "top left" | "top right" | "bottom left" | "bottom right";
  nestDirection: "X" | "Y";
  /** Automatically mirror each sheet X/Y after nesting so the largest part lands closest to visual bottom-left (keeping every part un-mirrored). Defaults to true. */
  autoPlaceLargestBottomLeft?: boolean;
  minOffcut: number;

  colorPlywood: string;
  colorMdf: string;
  colorBack: string;
  colorKick: string;
  colorEdge: string;
  /** 0..1 opacity per material type — lets you see inside the cabinet */
  opacityPlywood: number;
  opacityMdf: number;
  opacityBack: number;
  opacityKick: number;
  /** hidden drawer front MDF = section width − this (57 new rule, 90 legacy) */
  hiddenFrontDeduct: number;
  /** hidden drawer front MDF is inlaid this far inside the cabinet */
  hiddenFrontInset: number;
  /** include the toe kick parts in nesting / cut list */
  kickInNesting: boolean;
  /** cap nesting to main-part sheet count by fitting the best subset of toe kicks & continuous plinths into existing sheets */
  kickFitExistingSheets?: boolean;
  /** Auto-fill leftover space on existing plywood sheets with spare toe-kick strips (default ON for all methods, never adds extra sheets). */
  spareKickFillEnabled?: boolean;
  /** Editable width (mm) of spare toe-kick strips. When unset, resolves to 115mm for محمد القرناوي and 100mm for عزات ابو رياش and all other methods. */
  spareKickWidthMm?: number;
  /** Legacy Mohammad Qarnawi toggle retained for backward compatibility when explicitly false in saved projects. */
  qarnawiSpareKick115Fill?: boolean;
  /** Optional nesting optimization goal (defaults to balanced max_util with minimum sheets). */
  nestObjective?: "min_sheets" | "max_util" | "max_offcut";
  /** Materials eligible for auto spare toe-kick strips (defaults strictly to ["plywood"]). */
  spareKickMaterials?: PartMaterial[];
  /** add 10mm CNC vacuum-table clamping holes in free areas of the sheet when exporting DXF */
  clampHoles: boolean;
  /** Mohammad (syntec-qarnawi-20): add 2–3 Ø10mm clamp markers below/left of the last-cut part, plunging only Ø4mm × 2/5mm with T2 first (default OFF). */
  qarnawiBottomClampHolesEnabled?: boolean;
  /** Manual clamp-hole overrides keyed by `${groupKey}::${sheetIndex}` (shared & synced between Nesting and CNC). */
  qarnawiManualClampHolesBySheet?: Record<string, Array<{ x: number; y: number; side?: "bottom" | "left" }>>;
  /** All profiles: cut the entire outer profile (all passes) of the last-cut part at 1/3 XY cutting feed rate using the same bit; plunge rate unchanged (default ON). */
  slowLastPartCutEnabled?: boolean;

  /* ---- plywood material library (same thickness, different colors/names) ---- */
  /** every plywood material available in this project */
  plyMaterials: PlywoodMaterial[];
  /** which library entry new/unspecified cabinets use */
  defaultPlyId: string;

  /* ---- drawer drilling & box (formerly hardcoded) ---- */
  /** drawer slide-hole X pattern per slide depth (key = cm, values = mm from the FRONT edge) */
  slideHolePatterns: Record<string, number[]>;
  /** Y of the first drawer's slide holes, measured from the panel bottom */
  drawerHoleYStart: number;
  /** Y step added to each subsequent drawer's slide holes */
  drawerHoleYStep: number;
  /** kitchen drawer: Y of the FIRST kitchen drawer's slide holes, measured from the panel bottom (kitchen banks use their own rule) */
  kitchenHoleYStart: number;
  /** kitchen drawer: Y offset of the LAST drawer in a kitchen bank */
  kitchenHoleLastOffset: number;
  /** drawer box width deduction (front divider) — "outer W − 33" */
  drawerBoxFrontDeduct: number;
  /** drawer box width deduction (back) — "outer W − 49" */
  drawerBoxBackDeduct: number;
  /** extra drawer box width deduction when the drawer is hidden — "− 50" */
  drawerBoxHiddenExtra: number;
  /** drawer box depth = slide length − this offset */
  drawerBoxDepthFix: number;
  drawerBottomThk: number;
  drawerSideHeightDeduct: number;
  drawerFrontBackHeightDeduct: number;
  drawerSideMinHeight: number;
  drawerFrontBackMinHeight: number;
  drawerBoxMinWidth: number;
  drawerBoxMinDepth: number;
  drawerGrooveMinLength: number;
  drawerBottomWidthExtra: number;
  drawerCornerHoleOffset: number;
  drawerCornerHoleDiameter: number;
  kitchenDrawerBottomWidthDeduct: number;
  kitchenDrawerBackWidthDeduct: number;
  kitchenDrawerHiddenExtra: number;
  kitchenDrawerBottomDepthDeduct: number;
  kitchenDrawerMinWidth: number;
  kitchenDrawerMinDepth: number;
  kitchenDrawerBottomThicknessRatio: number;
  kitchenDrawerBoxThk: number;
  kitchenDrawerBottomYOffset: number;
  kitchenDrawerBackMaxHeight: number;
  kitchenDrawerBackYOffset: number;
  kitchenDrawerBackInset: number;
  kitchenDrawerBackHeightThreshold: number;
  kitchenDrawerBackHeightShort: number;
  kitchenDrawerBackHeightTall: number;
  /* ---- drawer slide HARDWARE profiles (local brands + documented models) ---- */
  /** every slide profile available in this project (DOMICILE ships built in) */
  drawerProfiles: DrawerSlideProfile[];
  /** profile used by drawers with no explicit `profileId` */
  defaultDrawerProfileId: string;
  /* ---- BOM waste / loss allowance ---- */
  /** waste % added on the "Order" qty — applied ONLY to edge banding, shelf pins and universal hinges; every other BOM line is ordered at exact net */
  bomWastePct: number;
  /** Local machine presets for preview-only toolpath and cycle-time estimates. */
  machineProfiles: MachineToolProfile[];
  activeMachineProfileId: string;
  cncSimulation: CncSimulationSettings;
  /** User-entered comparison results from trusted CAM/simulated real jobs. */
  toolpathValidationRecords: ToolpathValidationRecord[];
  /** Polyboard Quick Design Manufacturing Methods (joint priorities, back rules, edge rules, fittings) */
  manufacturingMethods?: ManufacturingMethod[];
  /** Active project-wide Manufacturing Method id */
  activeMethodId?: string;
  /** Custom per-material stock sheet dimensions in mm (plywood, back, mdf) */
  materialSheets?: MaterialSheetConfig;
  /** Saved reusable offcuts / remnants available to pre-pack before opening new sheets */
  offcutLibrary?: OffcutStockItem[];
  /** When enabled, nesting consumes matching saved offcuts first before full sheets */
  useSavedOffcuts?: boolean;
  /** When enabled, non-grain parts marked noRotate (e.g. shelves, tops, stretchers) may rotate 90° during nesting */
  ignoreNoRotate?: boolean;
  /** Custom DXF part label options */
  dxfLabelOptions?: DxfLabelOptions;
  /** Customizable printable label & nested sheet sticker template */
  labelTemplate?: LabelTemplateSettings;
  /** Default edge-banding roll length in meters (e.g. 50, 100, 150, 200). */
  edgeBandRollLengthM?: number;
  /** Optional per-material edge-banding roll length overrides (keyed by lowercase material name). */
  edgeBandRollLengths?: Record<string, number>;
  /** Minimum remnant width (mm) when batch-saving detected remnants. */
  remnantMinWidth?: number;
  /** Minimum remnant height (mm) when batch-saving detected remnants. */
  remnantMinHeight?: number;
  /** Opt-in: deduct edge-band tape thickness from cut-list dimensions along banded edges (default false). */
  edgeBandDeductionEnabled?: boolean;
  /** Default edge-band tape thickness (mm) deducted per banded edge when enabled (default 1.0). */
  edgeBandThicknessMm?: number;
  /** Shelf pin hole blind depth (mm, default 12). */
  shelfPinDepth?: number;
  /** Drawer slide hole blind depth (mm, default 12). */
  slideHoleDepth?: number;
  /** Drawer back corner connector hole blind depth (mm, default 10). */
  drawerCornerHoleDepth?: number;
  /** Linear side slot overhang per end past cut panel edge (mm, default 3). */
  linearSlotOverhangMm?: number;
  /** Drawer bottom groove overhang per end past cut drawer side edge (mm, default 3). */
  drawerGrooveOverhangMm?: number;
  /** Drawer side cut length mode: "auto" keeps Qarnawi=slide+25 / others=boxD; "boxDepth" uses slide-depthFix; "slidePlusExtra" uses slide+drawerSideExtraLengthMm. */
  drawerSideLengthMode?: "auto" | "boxDepth" | "slidePlusExtra";
  /** Extra length (mm) added to nominal slide length when drawerSideLengthMode is "slidePlusExtra" (default 25). */
  drawerSideExtraLengthMm?: number;
  /**
   * Global VISUALIZATION-ONLY default handle configuration for eligible MDF doors.
   * Never enters CNC toolpaths, drilling, DXF, nesting, or cut lists.
   */
  visualMdfHandle?: Partial<VisualDoorHandleConfig>;
  /** Default Construction Color Mode state across Cabinet Studio & Assembly Studio. */
  constructionColorMode?: boolean;
}

export interface ManualSheetPlacement {
  sheetIndex: number;
  x: number;
  y: number;
  rotated: boolean;
  /** Exact orthogonal rotation in degrees (0, 90, 180, 270). Falls back to rotated ? 90 : 0. */
  rotDeg?: 0 | 90 | 180 | 270;
  /** Horizontal flip (left↔right) in the part's rotated bounding box. */
  mirrorX?: boolean;
  /** Vertical flip (top↔bottom) in the part's rotated bounding box. */
  mirrorY?: boolean;
  /** True only for deleted bonus spare 115mm toe-kick strips (ignored on real cut-list parts). */
  removed?: boolean;
  /** True when a real cut-list part is manually removed from a sheet into the Unplaced tray for re-nesting by hand. */
  unplaced?: boolean;
  /** Optional width override (mm) when two adjacent extra spare toe kicks are merged into one (ignored on real cut-list parts). */
  overrideW?: number;
  /** Optional height override (mm) when two adjacent extra spare toe kicks are merged into one (ignored on real cut-list parts). */
  overrideH?: number;
  /** Optional renamed label for merged extra spare toe kicks. */
  overrideName?: string;
}

export type ManualSheetPlacementMap = Record<string, ManualSheetPlacement>;

export interface DxfLabelOptions {
  enabled: boolean;
  cabName: boolean;
  groupName?: boolean;
  partName: boolean;
  dimensions: boolean;
  material: boolean;
  banding: boolean;
  grain: boolean;
  partIndex: boolean;
  fontScale?: number;
}

export type LabelLanguage = "en" | "ar" | "both";

export interface LabelTemplateFields {
  sheetNo: boolean;
  partNo: boolean;
  projectName: boolean;
  groupName?: boolean;
  cabinetName: boolean;
  partName: boolean;
  rotation: boolean;
  qrCode: boolean;
  dimensions: boolean;
  cutSize: boolean;
  material: boolean;
  boardXY: boolean;
  grain: boolean;
  holeCount: boolean;
  frontTag: boolean;
  bandingText: boolean;
  bandingDiagram: boolean;
  bandingArrows: boolean;
  sheetMap: boolean;
  sheetMapMargins: boolean;
  sheetMapSheetNumber: boolean;
  customHeader: boolean;
  customName: boolean;
  customFooter: boolean;
}

export type LabelPrintMode = "thermal" | "grid";

export interface LabelTemplateSettings {
  widthMm: number;
  heightMm: number;
  gapMm: number;
  paddingMm: number;
  borderRadiusMm: number;
  fontScale: number;
  qrScale?: number;
  bandingScale?: number;
  sheetMapScale?: number;
  sideColumnPercent?: number;
  printMode?: LabelPrintMode;
  includeOffcuts?: boolean;
  showBorder: boolean;
  language: LabelLanguage;
  customHeader: string;
  customName: string;
  customFooter: string;
  fields: LabelTemplateFields;
}

/* ---------- Polyboard construction methods & panel overrides ---------- */

export type JointPriority = "overpass" | "underpass";
export type BackMountMode = "applied" | "grooved" | "rabbeted" | "inset";
export type CarcassDepthMode = "deduct-front-and-back" | "deduct-back-only";
export type PlinthMode = "separate-box" | "integrated-sides" | "legs";
export type FittingType = "none" | "minifix" | "dowel" | "confirmat" | "cabineo";
export type EdgeRuleMode = "carcassFrontOnly" | "visibleSidesAndFront" | "allSides";
export type EdgeBandingThickness = 0.4 | 1 | 2;

export interface FittingLinkRule {
  type: FittingType;
  /** Distance from panel front/rear edge to first fastener (mm, e.g. 37mm System 32) */
  edgeInsetMm: number;
  countRule: "auto" | "2" | "3" | "pitch32";
  pitchMm?: number;
}

export interface MethodWorkshopSnapshot {
  bodyThk?: number;
  mdfThk?: number;
  backThk?: number;
  dividerDeduct?: number;
  shelfGapMin?: number;
  shelfGapMax?: number;
  shelfGapTarget?: number;
  shelfHoleCenter?: number;
  shelfHoleSpacing?: number;
  shelfHolesPerSide?: number;
  shelfFrontSetback?: number;
  shelfIncrease?: number;
  holeDiameter?: number;
  slideHoleDiameter?: number;
  kitchenSlideHolePattern?: number[];
  railHoleDiameter?: number;
  railHoleTopOffset1?: number;
  railHoleTopOffset2?: number;
  railHoleDepth?: number;
  kickHeight?: number;
  slotWidth?: number;
  slotFromFront?: number;
  kickInNesting?: boolean;
  clampHoles?: boolean;
  bandMarkers?: boolean;
  mdfSheet?: string;
  plyName?: string;
  plyColor?: string;
  plySolid?: boolean;
}

export interface ManufacturingMethod {
  id: string;
  name: string;
  description?: string;
  builtin?: boolean;
  structure: {
    topPriority: JointPriority;
    bottomPriority: JointPriority;
    backMode: BackMountMode;
    /** Whether cabinet depth deducts front + back ("deduct-front-and-back", default) or back only ("deduct-back-only", e.g. 575 - 5 = 570) */
    carcassDepthMode?: CarcassDepthMode;
    backGrooveDepthMm: number;
    backRearClearanceMm: number;
    plinthMode: PlinthMode;
    /** Mirror vertical divider front edge & hole datum opposite Side Panel L */
    dividerOppositeSideL?: boolean;
    /** Center shelf holes vertically within deduced divider height (-dividerDeduct / 2) */
    dividerCenterY?: boolean;
    /** Span threshold (mm, default 330) below which single shelves center strictly on divider */
    shortDividerThresholdMm?: number;
  };
  /** Default drawer slide profile id for this method (Universal first, Blum, DOMICILE, or custom) */
  defaultDrawerProfileId?: string;
  edgeRules: EdgeRuleMode;
  edgeThicknessMm: EdgeBandingThickness;
  fittings: {
    topSide: FittingLinkRule;
    bottomSide: FittingLinkRule;
    divisionJoin: FittingLinkRule;
    fixedShelfJoin: FittingLinkRule;
    backJoin: FittingLinkRule;
  };
  /** Optional captured shop thickness, boring, and material snapshot from JSON/cabinet */
  workshopSettings?: MethodWorkshopSnapshot;
}

export interface PanelOverride {
  band?: Banding;
  edgeThicknessMm?: EdgeBandingThickness;
  priority?: JointPriority;
  frontInsetMm?: number;
  rearInsetMm?: number;
  matId?: string | null;
  finish?: MdfFinish;
  grainLock?: boolean | null;
}

/* ---------- Room Mode (walls, countertops, fillers, plinths) ---------- */

export type RoomLayoutPreset = "straight" | "l-shape" | "u-shape" | "galley" | "custom";

export interface WallSegment {
  id: string;
  label?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  height: number;
  thickness: number;
}

export interface FillerStrip {
  id: string;
  label: string;
  wallId?: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotDeg?: number;
  mat: "mdf" | "plywood";
  finish?: MdfFinish;
  matId?: string | null;
}

export interface CountertopCutout {
  id: string;
  label: string;
  shape: "rect" | "circle";
  x: number;
  z: number;
  width: number;
  depth: number;
  cabinetId?: string;
}

export type CountertopEdgeProfile = "eased" | "beveled" | "bullnose" | "waterfall";

export interface CountertopConfig {
  enabled: boolean;
  autoFromBase: boolean;
  thickness: number;
  frontOverhang: number;
  sideOverhang: number;
  backsplashH: number;
  materialName: string;
  color: string;
  edgeProfile?: CountertopEdgeProfile;
  cutouts?: CountertopCutout[];
}

export type RoomOpeningKind = "door" | "window" | "archway";
export type DoorSwingSide = "left" | "right" | "double";

export interface RoomOpening {
  id: string;
  wallId: string;
  kind: RoomOpeningKind;
  /** Distance in mm from wall (x1, y1) along the wall segment to the opening's start edge. */
  offsetMm: number;
  widthMm: number;
  heightMm: number;
  /** Elevation from finished floor (0 for doors/archways, typically 900 for windows). */
  sillMm: number;
  swing?: DoorSwingSide;
  /** True when door leaf swings toward the room interior normal. */
  openInward?: boolean;
  label?: string;
}

export interface RoomConfig {
  preset: RoomLayoutPreset;
  walls: WallSegment[];
  openings?: RoomOpening[];
  fillers: FillerStrip[];
  countertop: CountertopConfig;
  continuousPlinth: boolean;
  snapToWall: boolean;
  snapToNeighbor: boolean;
  snapToGrid?: boolean;
  snapGridMm?: number;
  cabinetClearanceMm?: number;
  showWallsIn3D: boolean;
  showCountertopIn3D: boolean;
  showDimensions?: boolean;
  roomColorMode?: "category" | "finish";
  /** Optional 3D Showroom presentation preferences (persisted with project). */
  showroomLighting?: ShowroomLightingMood;
  showroomFloor?: ShowroomFloorMaterial;
  showroomGrid?: boolean;
}

export type ShowroomLightingMood = "daylight" | "warm" | "gallery" | "dramatic";
export type ShowroomFloorMaterial = "oak" | "concrete" | "limestone" | "slate";
export type CabinetHandleStyle = "bar" | "knob" | "rail" | "none";
export type CabinetHandleFinish = "steel" | "black" | "brass" | "champagne";

export type CncHoldDownMode = "none" | "tabs" | "onion-skin" | "both";
export type CncWorkOffset = "G54" | "G55" | "G56" | "G57" | "G58" | "G59";
export type CncParkMode = "safe-z" | "g28" | "g53-z0";
export type CncMaterialZZero = "top" | "bottom";
export type CutBitMode = "auto-from-gap" | "force-4mm" | "force-6mm" | "manual";

export interface CncJobToolOverrides {
  /** Optional explicit ATC tool slot overriding automatic hole rules (≤6mm → 4mm, >6–12mm → 6mm, Ø35mm hinge cup → T15/35mm). */
  holeToolNumber?: number;
  /** Optional explicit ATC tool slot overriding automatic drawer-groove rules (≤6mm → 4mm, >6mm → 6mm). */
  drawerGrooveToolNumber?: number;
  /** Optional explicit ATC tool slot overriding automatic linear/back-groove rules (slot → 6mm, back ≤6mm → 4mm, >6mm → 6mm). */
  linearGrooveToolNumber?: number;
  /** Optional explicit ATC tool slot for outer profiles & cutouts (default: resolved from CutBitMode / 6mm for >6mm cutouts). */
  cutToolNumber?: number;
  /** عزات ابو رياش: explicit choice for shelf & drawer slide holes ("ask" | "t4" | "t5"). */
  shelfDrawerHoleToolChoice?: "ask" | "t4" | "t5";
  /** When cutting a sheet with a 6mm bit, switch parts with shortest side ≤ 120mm to the 4mm flat router (default true). */
  use4mmForSmallPartsOn6mmSheet?: boolean;
}

export interface CncSimulationSettings {
  safeZ: number;
  origin: WorkOriginSetting;
  materialZZero?: CncMaterialZZero;
  grooveDepth: number;
  tabCount: number;
  tabWidth: number;
  tabThickness: number;
  playbackSpeed: number;
  showToolEnvelope: boolean;
  showTabMarkers: boolean;
  controller?: CncController;
  emitMetricG21?: boolean;
  workOffset?: CncWorkOffset;
  rampEnabled?: boolean;
  rampLengthMm?: number;
  holdDownMode?: CncHoldDownMode;
  holdDownMigratedV2?: boolean;
  onionSkinMm?: number;
  useCannedDrill?: boolean;
  vacuumControl?: boolean;
  parkMode?: CncParkMode;
  optimizeRapids?: boolean;
  viewMode?: "2d" | "3d";
  machineHomeX?: number;
  machineHomeY?: number;
  machineParkZ?: number;
  /** Emit G61 exact-stop mode (off by default to match Syntec E60 G90 G80 G54 reference format) */
  exactStopG61?: boolean;
  exactStopMigratedV1?: boolean;
  /** Automatic 4mm / 6mm (T6) / T15 (35mm) bit selection mode for outer cuts & linear grooves */
  cutBitMode?: CutBitMode;
  tooling4635MigratedV1?: boolean;
  holeToolNumber?: number;
  drawerGrooveToolNumber?: number;
  linearGrooveToolNumber?: number;
  cutToolNumber?: number;
  /** عزات ابو رياش: choose T5 (Ø4.9mm drill) or stay with T4 (Ø4mm) for shelf & drawer slide holes */
  shelfDrawerHoleToolChoice?: "ask" | "t4" | "t5";
  /** When cutting a sheet with a 6mm bit, automatically cut parts with shortest side ≤ 120mm using 4mm (default true). */
  use4mmForSmallPartsOn6mmSheet?: boolean;
}

export type WorkOriginSetting = "bottom-left" | "bottom-right" | "top-left" | "top-right";

/* ---------- parts ---------- */

export type PartMaterial = "plywood" | "mdf" | "back" | "glass";

export type HoleKind = "shelf" | "slide" | "hinge" | "hinge-screw" | "handle" | "fitting" | "through" | "rail";

export interface Hole {
  x: number;
  y: number;
  dia: number;
  depth: number;
  kind: HoleKind;
}

export interface Groove {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  /** "drawer" (default) = slide groove · "slot" = full-height linear slot · "back-groove" = dado back channel */
  kind?: "drawer" | "slot" | "back-groove";
}

export interface CutoutGeometry {
  id: string;
  shape: "rect" | "circle";
  /** rectangle lower-left X or circle center X, in mm from the panel's left edge */
  x: number;
  /** rectangle lower-left Y or circle center Y, in mm from the panel's bottom edge */
  y: number;
  width?: number;
  height?: number;
  diameter?: number;
  label?: string;
}

export interface CabinetCutout extends CutoutGeometry {
  /** Generated part name and dimensions before cut-list rotation; all identical matches receive this cutout. */
  partName: string;
  partW: number;
  partH: number;
}

export interface Banding {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
}

export interface Part {
  cabId: string;
  cabName: string;
  /** Optional parent project group id & name (propagated to cut lists, labels, nesting, DXF). */
  groupId?: string;
  groupName?: string;
  name: string;
  w: number;
  h: number;
  qty: number;
  material: PartMaterial;
  thickness: number;
  /** for plywood parts: the id of the user plywood material (matches `Settings.plyMaterials[].id`) */
  matId?: string;
  /**
   * true = skip the automatic 90° cut-list rotation for this part.
   * Span panels (tops, bottoms, shelves, row sections, splitters) and backs are
   * generated grain-along-Length already, so rotating them would turn their
   * locked grain 90° off and waste sheets in nesting.
   */
  noRotate?: boolean;
  band: Banding;
  holes: Hole[];
  grooves: Groove[];
  cutouts?: CutoutGeometry[];
  shape: "rect" | "poly";
  outline: [number, number][];
  grain: boolean;
  note: string;
  /** Nominal hardware slide length for drawer-side CNC groove machining. */
  drawerSlideLengthMm?: number;
  /** Part-local axis of the drawer slide groove; rotated with the part geometry. */
  drawerSlideAxis?: "x" | "y";
  /** Per-end CNC groove overhang (mm) beyond nominal drawer slide length (25mm for محمد القرناوي, 2.5mm for عزات ابو رياش). */
  drawerSlideGrooveOverhangMm?: number;
  /** Part-local physical edge facing the cabinet front for drawer slide holes. */
  drawerSlideFrontEdge?: "top" | "right" | "bottom" | "left";
  /**
   * reference part (rule H) — e.g. a glass door's hinge-cup positions.
   * Rendered DASHED everywhere, labelled "not drilled", and excluded from
   * drilling CSVs and DXF output.
   */
  reference?: boolean;
  /**
   * true = the user unchecked "In nesting" for this part in the cut list.
   * The part is dropped from sheet nesting and DXF output, but stays in the
   * cut list / BOM so it remains countable (cut from a different board).
   */
  skipNest?: boolean;
  /**
   * Stable pre-override per-part id (canonicalPartId computed BEFORE any
   * nest-only size override). Lets the cut-list toggles (rotation / grain /
   * in-nesting / size) keep targeting the same row even when a size override
   * changes the part's dimensions. undefined for parts that never had an
   * override — callers fall back to canonicalPartId(p).
   */
  canonicalId?: string;
  /** Optional user-assigned cut-list line number. */
  partNumber?: number | null;
  /**
   * Nest-only size override from the cut list: the Length/Width used for sheet
   * nesting and DXF output (NOT the 3D model geometry — w/h here may differ
   * from the cabinet). Holes / grooves / drilling stay anchored to the real
   * geometry, so the operator must be warned whenever this is set.
   */
  sizeOverride?: { w: number; h: number };
  /** Deterministic Polyboard panel identifier (e.g. "side-L", "side-R", "top", "bottom", "back") */
  panelKey?: string;
  /** Applied edge-banding tape gauge (mm) */
  edgeThicknessMm?: EdgeBandingThickness;
  /** Optional rotation-safe miter edge descriptors (in panel-local coords: top/right/bottom/left). */
  miterEdges?: MiterPartEdgeMeta[];
  miterAssemblyId?: string;
  miterPanelId?: string;
}

export const MATERIAL_LABEL: Record<PartMaterial, string> = {
  plywood: "Plywood",
  mdf: "MDF",
  back: "Veneer back",
  glass: "Glass (ref)",
};

export const HOLE_COLOR: Record<HoleKind, string> = {
  shelf: "#0284c7",
  slide: "#2dd4bf",
  hinge: "#f87171",
  "hinge-screw": "#fb7185",
  handle: "#f43f5e",
  fitting: "#fb923c",
  through: "#a78bfa",
  rail: "#eab308",
};

export const isCuttablePart = (p: Pick<Part, "material" | "reference"> & { name?: string; panelKey?: string }): boolean =>
  p.material !== "glass" &&
  !p.reference &&
  !(p.panelKey && (p.panelKey.startsWith("countertop") || p.panelKey.startsWith("backsplash"))) &&
  !(p.name && /\b(countertop|backsplash)\b/i.test(p.name));

export const BODY_MAT = "Polyboard 16.5mm";
export const BACK_MAT = "Veneer 5mm";
