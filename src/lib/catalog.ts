import type { Cabinet, CabinetType, ColumnSpec, DoorSpec, DrawerSpec, RowSpec, Settings } from "../types";
import {
  DEFAULT_CUTS,
  DEFAULT_SETTINGS,
  TYPE_META,
  mkColumn,
  mkDoor,
  mkDrawer,
  nextCopyName,
  recommendedShelves,
  slideDepthForCabinet,
  uid,
} from "./defaults";
import { resolveCabinetShelfSettings } from "./polyboard";

export const CATALOG_DRAG_MIME = "application/x-cnc-catalog-preset";

export type CatalogCategory =
  | "base"
  | "wall"
  | "tall"
  | "wardrobe"
  | "bathroom"
  | "shoe"
  | "bedroom"
  | "appliance"
  | "office"
  | "media";

export type CatalogPreviewKind =
  | "drawers-2"
  | "drawers-3"
  | "drawers-4"
  | "drawer-door"
  | "double-door"
  | "sink"
  | "corner"
  | "wall-single"
  | "wall-double"
  | "wall-glass"
  | "wall-open"
  | "wall-top"
  | "tall-pantry"
  | "tall-oven"
  | "tall-utility"
  | "tall-fridge"
  | "wardrobe-rail"
  | "wardrobe-double-rail"
  | "wardrobe-inner-drawers"
  | "wardrobe-split"
  | "wardrobe-corner"
  | "wardrobe-sliding-2"
  | "wardrobe-sliding-3"
  | "vanity-single"
  | "vanity-double"
  | "mirror-cab"
  | "laundry-tower"
  | "shoe-tall"
  | "entry-bench"
  | "coat-tree"
  | "nightstand"
  | "dresser-4"
  | "dressing-table"
  | "dishwasher"
  | "bookcase-tower"
  | "desk-pedestal"
  | "office-desk"
  | "office-credenza"
  | "media-console";

export interface CatalogBuildOptions {
  width?: number;
  height?: number;
  depth?: number;
  name?: string;
  qty?: number;
  isKitchen?: boolean;
  hasToeKick?: boolean;
  kickHeight?: number;
  methodId?: string | null;
  doorFinish?: "white" | "oak";
}

export interface CatalogPreset {
  id: string;
  category: CatalogCategory;
  name: string;
  nameAr?: string;
  subtitle: string;
  subtitleAr?: string;
  type: CabinetType;
  defaultDims: [number, number, number];
  quickWidths: number[];
  defaultKitchen: boolean;
  defaultToeKick: boolean;
  preview: CatalogPreviewKind;
  build: (opts: CatalogBuildOptions, settings: Settings) => Cabinet;
}

export interface CatalogDragPayload {
  presetId: string;
  width?: number;
  height?: number;
  depth?: number;
  isKitchen?: boolean;
  hasToeKick?: boolean;
  snapFlush?: boolean;
}

export const CATALOG_CATEGORIES: { id: CatalogCategory | "all"; label: string; labelAr: string }[] = [
  { id: "all", label: "All", labelAr: "الكل" },
  { id: "base", label: "Kitchen Base", labelAr: "خزائن مطبخ سفلية" },
  { id: "wall", label: "Wall & Glass", labelAr: "خزائن علوية وزجاج" },
  { id: "tall", label: "Tall & Towers", labelAr: "خزائن طويلة وأبراج" },
  { id: "appliance", label: "Appliance Housings", labelAr: "بيوت أجهزة المطبخ" },
  { id: "wardrobe", label: "Wardrobe & Dressing", labelAr: "دواليب وغرف ملابس" },
  { id: "bedroom", label: "Bedroom & Dressing", labelAr: "نوم وتسريحة" },
  { id: "bathroom", label: "Bathroom & Laundry", labelAr: "حمام وغسيل" },
  { id: "shoe", label: "Shoe & Entryway", labelAr: "أحذية ومدخل" },
  { id: "office", label: "Bookcases & Office", labelAr: "مكتبات ومكاتب" },
  { id: "media", label: "TV & Living", labelAr: "تلفاز ومعيشة" },
];

export function evenDrawerHeights(totalH: number, count: number): number[] {
  const n = Math.max(1, Math.round(count));
  const h = Math.max(80, Math.round(totalH));
  const base = Math.floor(h / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? h - base * (n - 1) : base));
}

export function proportionedKitchenDrawerHeights(totalH: number, count: number): number[] {
  const n = Math.max(1, Math.round(count));
  const h = Math.max(120, Math.round(totalH));
  if (n === 1) return [h];
  if (n === 2) {
    // Kitchen 2-drawer rule: bottom = 300mm, top = remaining height
    // (safe proportional fallback only when total height is below 380mm)
    if (h >= 380) return [300, h - 300];
    const bot = Math.round(h * 0.55);
    return [bot, h - bot];
  }
  if (n === 3) {
    // Kitchen 3-drawer rule: bottom = 300mm, middle = 300mm, top = remaining height
    // Example: 755mm → [300, 300, 155], producing slide Y = 75, 375, 645mm
    if (h >= 680) return [300, 300, h - 600];
    // Safe fallback if box is unusually short (< 680mm)
    const top = Math.max(90, Math.round(h * 0.2));
    const rem = Math.max(160, h - top);
    const bot = Math.floor(rem / 2);
    return [bot, rem - bot, top];
  }
  if (n === 4) {
    // Bottom pot drawer + mid + 2 shallow cutlery drawers
    const top1 = Math.max(100, Math.round(h * 0.18));
    const top2 = Math.max(100, Math.round(h * 0.18));
    const rem = Math.max(160, h - top1 - top2);
    const bot = Math.round(rem * 0.56);
    const mid = rem - bot;
    return [bot, mid, top2, top1];
  }
  return evenDrawerHeights(h, n);
}

function makePresetCabinet(
  type: CabinetType,
  opts: CatalogBuildOptions,
  defaults: { w: number; h: number; d: number; name: string; isKitchen: boolean; hasToeKick: boolean; hasFronts: boolean },
  settings: Settings,
  buildRows: (boxH: number, width: number, slideCm: number, finish: "white" | "oak", cabSettings: Settings) => RowSpec[],
): Cabinet {
  const cabSettings = resolveCabinetShelfSettings({ methodId: opts.methodId ?? settings.activeMethodId }, settings);
  const width = Math.max(120, Math.round(opts.width ?? defaults.w));
  const height = Math.max(120, Math.round(opts.height ?? defaults.h));
  const depth = Math.max(100, Math.round(opts.depth ?? defaults.d));
  const isKitchen = opts.isKitchen ?? defaults.isKitchen;
  const allowKick = TYPE_META[type].kick;
  const explicitKick = opts.kickHeight !== undefined
    ? (Number.isFinite(opts.kickHeight) && opts.kickHeight > 0 ? Math.round(opts.kickHeight * 10) / 10 : 0)
    : undefined;
  const hasToeKick = allowKick
    ? (explicitKick !== undefined ? explicitKick > 0 && opts.hasToeKick !== false : (opts.hasToeKick ?? defaults.hasToeKick))
    : false;
  const kick = hasToeKick ? (explicitKick ?? settings.kickHeight) : 0;
  const boxH = Math.max(100, height - kick);
  const netDepth = Math.max(40, depth - (defaults.hasFronts ? settings.mdfThk : 0) - settings.backThk);
  const slideCm = slideDepthForCabinet(netDepth, isKitchen);
  const finish = opts.doorFinish ?? settings.mdfFinish ?? "white";

  return {
    id: uid(),
    name: (opts.name || defaults.name).trim() || defaults.name,
    type,
    width,
    height,
    depth,
    qty: Math.max(1, Math.round(opts.qty ?? 1)),
    isKitchen,
    hasToeKick,
    ...(explicitKick !== undefined ? { kickHeight: hasToeKick ? kick : 0 } : !allowKick ? { kickHeight: 0 } : {}),
    ...(opts.methodId ? { methodId: opts.methodId } : {}),
    hasFronts: defaults.hasFronts,
    hasBack: true,
    rows: buildRows(boxH, width, slideCm, finish, cabSettings),
    ...DEFAULT_CUTS,
  };
}

function drawerList(
  heights: number[],
  slideCm: number,
  extra?: Partial<DrawerSpec>,
): DrawerSpec[] {
  return heights.map((fh) => mkDrawer(fh, { slideDepthCm: slideCm, frontMdf: true, ...extra }));
}

function rowOf(h: number, ...columns: ColumnSpec[]): RowSpec {
  return { id: uid(), h: Math.max(1, Math.round(h)), columns };
}

function doorSpec(
  type: DoorSpec["type"],
  material: DoorSpec["material"],
  finish: "white" | "oak",
  settings: Settings,
  swing: DoorSpec["swing"] = "left",
): DoorSpec {
  return mkDoor(type, {
    material,
    finish,
    mdfThk: settings.mdfThk,
    swing,
  });
}

export const CATALOG_PRESETS: CatalogPreset[] = [
  /* ================= BASE & DRAWERS ================= */
  {
    id: "base-2-drawers",
    category: "base",
    name: "2-Drawer Pot Bank",
    nameAr: "وحدة درجين عميقين للقدور",
    subtitle: "2 deep pot & pan drawers",
    subtitleAr: "درجان عميقان للقدور والمقالي",
    type: "base",
    defaultDims: [800, 720, 560],
    quickWidths: [600, 800, 900, 1000],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-2",
    build: (opts, settings) =>
      makePresetCabinet(
        "base",
        opts,
        { w: 800, h: 720, d: 560, name: "2-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 2), slideCm) }))],
      ),
  },
  {
    id: "base-3-drawers",
    category: "base",
    name: "3-Drawer Kitchen Bank",
    nameAr: "وحدة 3 أدراج مطبخ",
    subtitle: "Top cutlery + 2 deep drawers",
    subtitleAr: "درج ملاعق علوي + درجان عميقان",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-3",
    build: (opts, settings) =>
      makePresetCabinet(
        "base",
        opts,
        { w: 600, h: 720, d: 560, name: "3-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }))],
      ),
  },
  {
    id: "base-4-drawers",
    category: "base",
    name: "4-Drawer Bank",
    nameAr: "وحدة 4 أدراج مطبخ",
    subtitle: "2 cutlery + 2 utility drawers",
    subtitleAr: "درجان ملاعق + درجان تخزين",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-4",
    build: (opts, settings) =>
      makePresetCabinet(
        "base",
        opts,
        { w: 600, h: 720, d: 560, name: "4-Drawer Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 4), slideCm) }))],
      ),
  },
  {
    id: "base-drawer-door",
    category: "base",
    name: "1 Drawer + Door Base",
    nameAr: "درج علوي + باب سفلي",
    subtitle: "Top drawer over shelved cupboard",
    subtitleAr: "درج علوي فوق خزانة برف",
    type: "doorBase",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawer-door",
    build: (opts, settings) =>
      makePresetCabinet(
        "doorBase",
        opts,
        { w: 600, h: 720, d: 560, name: "Drawer + Door Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, slideCm, finish, cabS) => {
          const topH = Math.min(200, Math.max(120, Math.round(bh * 0.25)));
          const botH = Math.max(120, bh - topH);
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(botH, mkColumn({ shelves: Math.max(1, recommendedShelves(botH, cabS)), door: doorSpec(doorType, "mdf", finish, settings) })),
            rowOf(topH, mkColumn({ drawers: drawerList([topH], slideCm) })),
          ];
        },
      ),
  },
  {
    id: "base-double-door",
    category: "base",
    name: "Kitchen Door Base",
    nameAr: "خزانة أرضية بأبواب",
    subtitle: "Doors with adjustable shelf",
    subtitleAr: "أبواب مع رف قابل للتعديل",
    type: "doorBase",
    defaultDims: [800, 720, 560],
    quickWidths: [400, 450, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "double-door",
    build: (opts, settings) =>
      makePresetCabinet(
        "doorBase",
        opts,
        { w: 800, h: 720, d: 560, name: "Door Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish, cabS) => {
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(bh, mkColumn({ shelves: Math.max(1, recommendedShelves(bh, cabS)), door: doorSpec(doorType, "mdf", finish, settings) })),
          ];
        },
      ),
  },
  {
    id: "base-sink",
    category: "base",
    name: "Sink Base Unit",
    nameAr: "وحدة مجلى (حوض)",
    subtitle: "Clear plumbing space + double doors",
    subtitleAr: "مساحة سباكة مفتوحة + بابين",
    type: "sinkBase",
    defaultDims: [900, 720, 560],
    quickWidths: [800, 900, 1000],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "sink",
    build: (opts, settings) =>
      makePresetCabinet(
        "sinkBase",
        opts,
        { w: 900, h: 720, d: 560, name: "Sink Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish) => [rowOf(bh, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) }))],
      ),
  },
  {
    id: "base-cooktop",
    category: "base",
    name: "Cooktop Drawer Base",
    nameAr: "وحدة أدراج أسفل الموقد",
    subtitle: "Shallow utensil + 2 deep pan drawers",
    subtitleAr: "درج أدوات + درجان عميقان للقدور",
    type: "cooktopBase",
    defaultDims: [800, 720, 560],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "drawers-3",
    build: (opts, settings) =>
      makePresetCabinet(
        "cooktopBase",
        opts,
        { w: 800, h: 720, d: 560, name: "Cooktop Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }))],
      ),
  },
  {
    id: "base-corner",
    category: "base",
    name: "Corner Base 900",
    nameAr: "خزانة زاوية سفلية 900",
    subtitle: "5-sided corner unit with shelves",
    subtitleAr: "وحدة زاوية خماسية مع أرفف",
    type: "cornerBase",
    defaultDims: [900, 720, 900],
    quickWidths: [850, 900, 950],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "corner",
    build: (opts, settings) =>
      makePresetCabinet(
        "cornerBase",
        opts,
        { w: 900, h: 720, d: 900, name: "Corner Base", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish, cabS) => [
          rowOf(bh, mkColumn({ shelves: Math.max(1, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) })),
        ],
      ),
  },

  /* ================= WALL & GLASS ================= */
  {
    id: "wall-single",
    category: "wall",
    name: "Wall Single Door",
    nameAr: "علوية باب مفرد",
    subtitle: "Upper cupboard · 2 shelves",
    subtitleAr: "خزانة علوية · رفين",
    type: "wall",
    defaultDims: [450, 720, 350],
    quickWidths: [400, 450, 500, 600],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-single",
    build: (opts, settings) =>
      makePresetCabinet(
        "wall",
        opts,
        { w: 450, h: 720, d: 350, name: "Wall Single", isKitchen: true, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish, cabS) => [
          rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) })),
        ],
      ),
  },
  {
    id: "wall-double",
    category: "wall",
    name: "Wall Double Door",
    nameAr: "علوية بابين",
    subtitle: "Upper double cupboard · 2 shelves",
    subtitleAr: "خزانة علوية ببابين · رفين",
    type: "wall",
    defaultDims: [800, 720, 350],
    quickWidths: [600, 800, 900, 1000],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-double",
    build: (opts, settings) =>
      makePresetCabinet(
        "wall",
        opts,
        { w: 800, h: 720, d: 350, name: "Wall Double", isKitchen: true, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish, cabS) => [
          rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("double", "mdf", finish, settings) })),
        ],
      ),
  },
  {
    id: "wall-glass",
    category: "wall",
    name: "Glass Display Wall",
    nameAr: "علوية عرض زجاج",
    subtitle: "Aluminum-framed glass double doors",
    subtitleAr: "أبواب زجاج بإطار ألمنيوم",
    type: "wall",
    defaultDims: [800, 720, 350],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-glass",
    build: (opts, settings) =>
      makePresetCabinet(
        "wall",
        opts,
        { w: 800, h: 720, d: 350, name: "Glass Wall", isKitchen: true, hasToeKick: false, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish, cabS) => {
          const dt: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec(dt, "glass", finish, settings) }))];
        },
      ),
  },
  {
    id: "wall-open",
    category: "wall",
    name: "Open Wall Shelves",
    nameAr: "أرفف علوية مفتوحة",
    subtitle: "Open display shelves · no doors",
    subtitleAr: "أرفف عرض مفتوحة بدون أبواب",
    type: "openWall",
    defaultDims: [600, 720, 350],
    quickWidths: [400, 600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-open",
    build: (opts, settings) =>
      makePresetCabinet(
        "openWall",
        opts,
        { w: 600, h: 720, d: 350, name: "Open Wall", isKitchen: true, hasToeKick: false, hasFronts: false },
        settings,
        (bh, _w, _sc, _f, cabS) => [rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)) }))],
      ),
  },
  {
    id: "wall-top-lift",
    category: "wall",
    name: "Top / Over-Fridge Box",
    nameAr: "خزانة فوق الثلاجة",
    subtitle: "Compact upper bridging unit",
    subtitleAr: "وحدة جسرية علوية مدمجة",
    type: "wall",
    defaultDims: [800, 400, 350],
    quickWidths: [600, 800, 900, 1000],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "wall-top",
    build: (opts, settings) =>
      makePresetCabinet(
        "wall",
        opts,
        { w: 800, h: 400, d: 350, name: "Top Wall Box", isKitchen: true, hasToeKick: false, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish) => [
          rowOf(bh, mkColumn({ shelves: 0, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) })),
        ],
      ),
  },
  {
    id: "wall-corner",
    category: "wall",
    name: "Corner Wall 700",
    nameAr: "خزانة زاوية علوية 700",
    subtitle: "5-sided upper corner cupboard",
    subtitleAr: "وحدة زاوية علوية خماسية",
    type: "cornerWall",
    defaultDims: [700, 720, 700],
    quickWidths: [650, 700, 750],
    defaultKitchen: true,
    defaultToeKick: false,
    preview: "corner",
    build: (opts, settings) =>
      makePresetCabinet(
        "cornerWall",
        opts,
        { w: 700, h: 720, d: 700, name: "Corner Wall", isKitchen: true, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish, cabS) => [
          rowOf(bh, mkColumn({ shelves: Math.max(2, recommendedShelves(bh, cabS)), door: doorSpec("single", "mdf", finish, settings) })),
        ],
      ),
  },

  /* ================= TALL & APPLIANCES ================= */
  {
    id: "tall-pantry-drawers",
    category: "tall",
    name: "Tall Pantry + Inner Drawers",
    nameAr: "برج مؤونة بأدراج مخفية",
    subtitle: "Lower inner drawers + shelved pantry",
    subtitleAr: "أدراج داخلية سفلية + أرفف علوية",
    type: "tall",
    defaultDims: [600, 2100, 560],
    quickWidths: [450, 600, 800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "tall-pantry",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 600, h: 2100, d: 560, name: "Tall Pantry", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, slideCm, finish, cabS) => {
          const lowerH = Math.min(720, Math.round(bh * 0.36));
          const upperH = Math.max(200, bh - lowerH);
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(
              lowerH,
              mkColumn({
                door: doorSpec(doorType, "mdf", finish, settings),
                drawers: drawerList(evenDrawerHeights(lowerH - 80, 3), slideCm, { hidden: true, frontMdf: true }),
              }),
            ),
            rowOf(
              upperH,
              mkColumn({
                shelves: Math.max(3, recommendedShelves(upperH, cabS)),
                door: doorSpec(doorType, "mdf", finish, settings),
              }),
            ),
          ];
        },
      ),
  },
  {
    id: "tall-oven-microwave",
    category: "tall",
    name: "Oven & Microwave Tower",
    nameAr: "برج فرن ومايكرويف",
    subtitle: "2 drawers + oven + microwave + top",
    subtitleAr: "درجان + فرن + مايكرويف + تخزين علوي",
    type: "tall",
    defaultDims: [600, 2100, 560],
    quickWidths: [600, 650],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-oven",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 600, h: 2100, d: 560, name: "Oven Tower", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, slideCm, finish, cabS) => {
          const scale = Math.min(1, bh / 2000);
          const drawersH = Math.round(600 * scale);
          const ovenH = Math.round(600 * scale);
          const microH = Math.round(380 * scale);
          const topH = Math.max(180, bh - drawersH - ovenH - microH);
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(drawersH, mkColumn({ drawers: drawerList(evenDrawerHeights(drawersH, 2), slideCm) })),
            rowOf(ovenH, mkColumn()),
            rowOf(microH, mkColumn()),
            rowOf(topH, mkColumn({ shelves: Math.max(1, recommendedShelves(topH, cabS)), door: doorSpec(doorType, "mdf", finish, settings) })),
          ];
        },
      ),
  },
  {
    id: "tall-utility",
    category: "tall",
    name: "Tall Broom / Utility",
    nameAr: "خزانة أدوات تنظيف طويلة",
    subtitle: "Double-bay broom & shelf closet",
    subtitleAr: "خزانة مقسّمة للمكنسة والأرفف",
    type: "tall",
    defaultDims: [800, 2100, 560],
    quickWidths: [600, 800, 900],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-utility",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 800, h: 2100, d: 560, name: "Tall Utility", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish, cabS) => {
          const topH = Math.round(bh * 0.24);
          const mainH = Math.max(300, bh - topH);
          return [
            rowOf(
              mainH,
              mkColumn({ width: 0, shelves: 0, door: doorSpec("single", "mdf", finish, settings, "left") }),
              mkColumn({ width: 0, shelves: Math.max(3, recommendedShelves(mainH, cabS)), door: doorSpec("single", "mdf", finish, settings, "right") }),
            ),
            rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) })),
          ];
        },
      ),
  },
  {
    id: "tall-fridge",
    category: "tall",
    name: "Fridge Housing + Top",
    nameAr: "بيت ثلاجة مع تخزين علوي",
    subtitle: "Appliance opening + top storage door",
    subtitleAr: "فتحة ثلاجة + باب تخزين علوي",
    type: "fridgeHousing",
    defaultDims: [900, 2100, 650],
    quickWidths: [800, 900, 1000],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-fridge",
    build: (opts, settings) =>
      makePresetCabinet(
        "fridgeHousing",
        opts,
        { w: 900, h: 2100, d: 650, name: "Fridge Housing", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish) => {
          const appH = Math.min(1760, Math.round(bh * 0.82));
          const topH = Math.max(160, bh - appH);
          return [
            rowOf(appH, mkColumn()),
            rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) })),
          ];
        },
      ),
  },

  /* ================= WARDROBE ================= */
  {
    id: "wardrobe-rail",
    category: "wardrobe",
    name: "Wardrobe Rail + Shelf",
    nameAr: "دولاب تعليق + رف علوي",
    subtitle: "Suits hanging rail + auto top shelf",
    subtitleAr: "علاقة ملابس + رف علوي تلقائي",
    type: "tall",
    defaultDims: [800, 2100, 600],
    quickWidths: [600, 800, 900, 1000],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-rail",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 800, h: 2100, d: 600, name: "Wardrobe Rail", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish) => [
          rowOf(
            bh,
            mkColumn({
              rail: "suits",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings),
            }),
          ),
        ],
      ),
  },
  {
    id: "wardrobe-double-rail",
    category: "wardrobe",
    name: "Double-Hang Wardrobe",
    nameAr: "دولاب تعليق مزدوج",
    subtitle: "2 stacked short-hang rails",
    subtitleAr: "علاقتان فوق بعض للتعليق القصير",
    type: "tall",
    defaultDims: [900, 2100, 600],
    quickWidths: [800, 900, 1000],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-double-rail",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 900, h: 2100, d: 600, name: "Double Rail Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish) => [
          rowOf(
            bh,
            mkColumn({
              rail: "double",
              railShelf: true,
              railShelfMode: "auto",
              door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings),
            }),
          ),
        ],
      ),
  },
  {
    id: "wardrobe-inner-drawers",
    category: "wardrobe",
    name: "Wardrobe + Inner Drawers",
    nameAr: "دولاب بأدراج داخلية",
    subtitle: "3 inner drawers + splitter + shelves",
    subtitleAr: "3 أدراج داخلية + فاصل + أرفف",
    type: "tall",
    defaultDims: [800, 2100, 600],
    quickWidths: [600, 800, 900],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-inner-drawers",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 800, h: 2100, d: 600, name: "Wardrobe + Drawers", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, slideCm, finish) => {
          const bankH = Math.min(540, Math.round(bh * 0.28));
          return [
            rowOf(
              bh,
              mkColumn({
                shelves: 3,
                splitter: true,
                splitterShelves: 3,
                door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings),
                drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true }),
              }),
            ),
          ];
        },
      ),
  },
  {
    id: "wardrobe-split-bay",
    category: "wardrobe",
    name: "2-Bay Wardrobe System",
    nameAr: "دولاب بفتحتين متكامل",
    subtitle: "Left hanging bay + right shelves & drawers",
    subtitleAr: "تعليق يسار + أرفف وأدراج يمين",
    type: "tall",
    defaultDims: [1000, 2100, 600],
    quickWidths: [900, 1000, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-split",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 1000, h: 2100, d: 600, name: "2-Bay Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish, cabS) => {
          const botH = Math.round(bh * 0.34);
          const topH = Math.max(300, bh - botH);
          return [
            rowOf(
              botH,
              mkColumn({ rail: "suits", door: doorSpec("single", "mdf", finish, settings, "left") }),
              mkColumn({
                drawers: drawerList(evenDrawerHeights(botH, 3), slideCm, { hidden: false, frontMdf: true }),
              }),
            ),
            rowOf(
              topH,
              mkColumn({
                rail: "suits",
                railShelf: true,
                railShelfMode: "auto",
                door: doorSpec("single", "mdf", finish, settings, "left"),
              }),
              mkColumn({
                shelves: Math.max(2, recommendedShelves(topH, cabS)),
                door: doorSpec("single", "mdf", finish, settings, "right"),
              }),
            ),
          ];
        },
      ),
  },
  {
    id: "wardrobe-split-shelf-alcove",
    category: "wardrobe",
    name: "Split Shelf + 200mm Alcove",
    nameAr: "أرفف مقسمة + خانة جانبية 200",
    subtitle: "4-shelf bay + full-height 200mm side compartment",
    subtitleAr: "4 أرفف + فتحة جانبية بارتفاع كامل",
    type: "custom",
    defaultDims: [750, 1800, 580],
    quickWidths: [750, 800, 900],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "wardrobe-split",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 750, h: 1800, d: 580, name: "Split Shelf Tower", isKitchen: false, hasToeKick: false, hasFronts: false },
        settings,
        (bh) => [
          rowOf(
            bh,
            mkColumn({ width: 0, shelves: 4 }),
            mkColumn({ width: 200, shelves: 0 }),
          ),
        ],
      ),
  },
  {
    id: "wardrobe-hidden-drawers-tower",
    category: "wardrobe",
    name: "Dressing Inner-Drawer Tower",
    nameAr: "برج ملابس بأدراج داخلية",
    subtitle: "Upper MDF doors + 3 inner drawers + open shoe bay",
    subtitleAr: "أبواب علوية + 3 أدراج داخلية + رف أحذية",
    type: "custom",
    defaultDims: [690, 1810, 440],
    quickWidths: [600, 690, 800],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "wardrobe-inner-drawers",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 690, h: 1810, d: 440, name: "Dressing Tower", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, width, slideCm, finish) => {
          const botH = Math.round(bh * 0.43);
          const topH = Math.max(300, bh - botH);
          const drawerBankH = Math.min(480, Math.round(topH * 0.48));
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(botH, mkColumn({ shelves: 1 })),
            rowOf(
              topH,
              mkColumn({
                shelves: 1,
                splitter: true,
                door: doorSpec(doorType, "mdf", finish, settings),
                drawers: drawerList(evenDrawerHeights(drawerBankH, 3), slideCm, { hidden: true, frontMdf: true }),
              }),
            ),
          ];
        },
      ),
  },
  {
    id: "tall-bookcase-display",
    category: "tall",
    name: "Tall Display Bookcase",
    nameAr: "مكتبة عرض طويلة",
    subtitle: "Full-height 5-shelf open display tower",
    subtitleAr: "وحدة عرض مفتوحة بـ 5 أرفف",
    type: "custom",
    defaultDims: [680, 2180, 300],
    quickWidths: [600, 680, 800],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "bookcase-tower",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 680, h: 2180, d: 300, name: "Bookcase Tower", isKitchen: false, hasToeKick: false, hasFronts: false },
        settings,
        (bh) => [rowOf(bh, mkColumn({ shelves: 5 }))],
      ),
  },

  /* ================= TV & LIVING ================= */
  {
    id: "media-floating-console",
    category: "media",
    name: "Floating TV / Media Console",
    nameAr: "وحدة تلفاز معلّقة",
    subtitle: "Wall-hung 3-bay drawer media unit",
    subtitleAr: "وحدة ميديا معلّقة بـ 3 أدراج",
    type: "custom",
    defaultDims: [1600, 360, 440],
    quickWidths: [1400, 1600, 1800, 2000],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "media-console",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1600, h: 360, d: 440, name: "TV Console", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(
            bh,
            mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) }),
            mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) }),
            mkColumn({ drawers: drawerList([bh], slideCm, { hidden: false, frontMdf: true }) }),
          ),
        ],
      ),
  },
  /* ================= APPLIANCE HOUSINGS (KHAZANA) ================= */
  {
    id: "appliance-fridge-surround",
    category: "appliance",
    name: "Built-in Fridge Surround",
    nameAr: "إطار ثلاجة مدمجة",
    subtitle: "Side gables + top bridging cupboard",
    subtitleAr: "جوانب ثلاجة + خزانة علوية جسرية",
    type: "fridgeHousing",
    defaultDims: [960, 2200, 650],
    quickWidths: [860, 960, 1020],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-fridge",
    build: (opts, settings) =>
      makePresetCabinet(
        "fridgeHousing",
        opts,
        { w: 960, h: 2200, d: 650, name: "Fridge Surround", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish) => {
          const appH = Math.min(1820, Math.round(bh * 0.83));
          const topH = Math.max(180, bh - appH);
          return [
            rowOf(appH, mkColumn()),
            rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) })),
          ];
        },
      ),
  },
  {
    id: "appliance-double-oven",
    category: "appliance",
    name: "Double Oven + Micro Tower",
    nameAr: "برج فرن مزدوج ومايكرويف",
    subtitle: "Lower drawer + double oven + microwave bay",
    subtitleAr: "درج سفلي + فرنين + خانة مايكرويف",
    type: "tall",
    defaultDims: [600, 2200, 580],
    quickWidths: [600, 650],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-oven",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 600, h: 2200, d: 580, name: "Double Oven Tower", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, slideCm, finish) => {
          const drawerH = Math.round(bh * 0.16);
          const ovenH = Math.round(bh * 0.28);
          const microH = Math.round(bh * 0.2);
          const topH = Math.max(200, bh - drawerH - ovenH - microH);
          const doorType: DoorSpec["type"] = width >= 550 ? "double" : "single";
          return [
            rowOf(drawerH, mkColumn({ drawers: drawerList([drawerH], slideCm) })),
            rowOf(ovenH, mkColumn()),
            rowOf(microH, mkColumn()),
            rowOf(topH, mkColumn({ shelves: 1, door: doorSpec(doorType, "mdf", finish, settings) })),
          ];
        },
      ),
  },
  {
    id: "appliance-dishwasher",
    category: "appliance",
    name: "Dishwasher Enclosure",
    nameAr: "بيت غسالة صحون",
    subtitle: "Open appliance bay + side gables",
    subtitleAr: "فتحة غسالة صحون مع جوانب",
    type: "base",
    defaultDims: [600, 720, 560],
    quickWidths: [450, 600],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "dishwasher",
    build: (opts, settings) =>
      makePresetCabinet(
        "base",
        opts,
        { w: 600, h: 720, d: 560, name: "Dishwasher Bay", isKitchen: true, hasToeKick: true, hasFronts: false },
        settings,
        (bh) => [rowOf(bh, mkColumn({ shelves: 0 }))],
      ),
  },
  {
    id: "appliance-pullout-pantry",
    category: "appliance",
    name: "Pull-Out Pantry Tower",
    nameAr: "برج سحب للمؤونة",
    subtitle: "Tall slim storage with 4 inner trays",
    subtitleAr: "وحدة تخزين رفيعة بـ 4 سلال/أدراج",
    type: "tall",
    defaultDims: [400, 2100, 560],
    quickWidths: [300, 400, 450],
    defaultKitchen: true,
    defaultToeKick: true,
    preview: "tall-pantry",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 400, h: 2100, d: 560, name: "Pull-Out Pantry", isKitchen: true, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish) => [
          rowOf(
            bh,
            mkColumn({
              shelves: 2,
              door: doorSpec("single", "mdf", finish, settings),
              drawers: drawerList(evenDrawerHeights(Math.min(720, Math.round(bh * 0.42)), 4), slideCm, { hidden: true, frontMdf: true }),
            }),
          ),
        ],
      ),
  },

  /* ================= CORNER & SLIDING WARDROBES (KHAZANA) ================= */
  {
    id: "wardrobe-corner",
    category: "wardrobe",
    name: "L-Corner Wardrobe",
    nameAr: "دولاب زاوية L",
    subtitle: "Full-height corner hanging + shelves",
    subtitleAr: "خزانة زاوية كاملة مع تعليق وأرفف",
    type: "cornerBase",
    defaultDims: [1000, 2200, 1000],
    quickWidths: [900, 1000, 1100],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-corner",
    build: (opts, settings) =>
      makePresetCabinet(
        "cornerBase",
        opts,
        { w: 1000, h: 2200, d: 1000, name: "Corner Wardrobe", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish) => [
          rowOf(
            bh,
            mkColumn({
              rail: "suits",
              railShelf: true,
              railShelfMode: "auto",
              shelves: 2,
              door: doorSpec("single", "mdf", finish, settings),
            }),
          ),
        ],
      ),
  },
  {
    id: "wardrobe-sliding-2",
    category: "wardrobe",
    name: "2-Door Sliding Wardrobe",
    nameAr: "دولاب سحاب بابين",
    subtitle: "2 wide bays · hanging + shelves + drawers",
    subtitleAr: "فتحتين واسعتين · تعليق + أرفف + أدراج",
    type: "tall",
    defaultDims: [1600, 2200, 620],
    quickWidths: [1400, 1600, 1800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-sliding-2",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 1600, h: 2200, d: 620, name: "Sliding Wardrobe 2D", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish, cabS) => {
          const bankH = Math.min(540, Math.round(bh * 0.28));
          return [
            rowOf(
              bh,
              mkColumn({
                rail: "suits",
                railShelf: true,
                railShelfMode: "auto",
                door: doorSpec("single", "mdf", finish, settings, "left"),
              }),
              mkColumn({
                shelves: Math.max(3, recommendedShelves(bh - bankH, cabS)),
                splitter: true,
                door: doorSpec("single", "mdf", finish, settings, "right"),
                drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true }),
              }),
            ),
          ];
        },
      ),
  },
  {
    id: "wardrobe-sliding-3",
    category: "wardrobe",
    name: "3-Door Sliding Wardrobe",
    nameAr: "دولاب سحاب 3 أبواب",
    subtitle: "3-bay master closet with rails & drawers",
    subtitleAr: "خزانة رئيسية 3 فتحات مع تعليق وأدراج",
    type: "tall",
    defaultDims: [2400, 2200, 620],
    quickWidths: [2100, 2400, 2700],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "wardrobe-sliding-3",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 2400, h: 2200, d: 620, name: "Sliding Wardrobe 3D", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish, cabS) => {
          const bankH = Math.min(540, Math.round(bh * 0.28));
          return [
            rowOf(
              bh,
              mkColumn({
                rail: "double",
                railShelf: true,
                railShelfMode: "auto",
                door: doorSpec("single", "mdf", finish, settings, "left"),
              }),
              mkColumn({
                shelves: Math.max(3, recommendedShelves(bh - bankH, cabS)),
                splitter: true,
                door: doorSpec("single", "mdf", finish, settings, "left"),
                drawers: drawerList(evenDrawerHeights(bankH, 3), slideCm, { hidden: true, frontMdf: true }),
              }),
              mkColumn({
                rail: "suits",
                railShelf: true,
                railShelfMode: "auto",
                door: doorSpec("single", "mdf", finish, settings, "right"),
              }),
            ),
          ];
        },
      ),
  },

  /* ================= BATHROOM & LAUNDRY (KHAZANA) ================= */
  {
    id: "bathroom-vanity-single",
    category: "bathroom",
    name: "Single Sink Vanity",
    nameAr: "مغسلة حمام مفردة",
    subtitle: "Wall-hung 2-drawer vanity cabinet",
    subtitleAr: "خزانة مغسلة معلّقة بدرجين",
    type: "custom",
    defaultDims: [800, 600, 480],
    quickWidths: [600, 750, 800, 900],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "vanity-single",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 800, h: 600, d: 480, name: "Single Vanity", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) })),
        ],
      ),
  },
  {
    id: "bathroom-vanity-double",
    category: "bathroom",
    name: "Double Sink Vanity",
    nameAr: "مغسلة حمام مزدوجة",
    subtitle: "2-bay wide vanity · 4 soft-close drawers",
    subtitleAr: "مغسلة عريضة بفتحتين و4 أدراج",
    type: "custom",
    defaultDims: [1400, 600, 480],
    quickWidths: [1200, 1400, 1600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "vanity-double",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1400, h: 600, d: 480, name: "Double Vanity", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(
            bh,
            mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) }),
            mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) }),
          ),
        ],
      ),
  },
  {
    id: "bathroom-mirror-cabinet",
    category: "bathroom",
    name: "Mirror Medicine Cabinet",
    nameAr: "خزانة مرآة حمام",
    subtitle: "Shallow wall unit · 2 adjustable shelves",
    subtitleAr: "خزانة حمام علوية نحيفة · رفين",
    type: "wall",
    defaultDims: [800, 700, 160],
    quickWidths: [600, 800, 1000, 1200],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "mirror-cab",
    build: (opts, settings) =>
      makePresetCabinet(
        "wall",
        opts,
        { w: 800, h: 700, d: 160, name: "Mirror Cabinet", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish) => [
          rowOf(bh, mkColumn({ shelves: 2, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) })),
        ],
      ),
  },
  {
    id: "bathroom-laundry-tower",
    category: "bathroom",
    name: "Washer / Dryer Tower",
    nameAr: "برج غسالة ونشافة",
    subtitle: "Open appliance stack + upper linen doors",
    subtitleAr: "فتحة غسالة ونشافة + تخزين علوي",
    type: "tall",
    defaultDims: [650, 2100, 650],
    quickWidths: [650, 700],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "laundry-tower",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 650, h: 2100, d: 650, name: "Laundry Tower", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, _slideCm, finish) => {
          const topH = Math.max(260, Math.round(bh * 0.2));
          const midH = Math.round((bh - topH) * 0.5);
          const botH = bh - topH - midH;
          return [
            rowOf(botH, mkColumn()),
            rowOf(midH, mkColumn()),
            rowOf(topH, mkColumn({ shelves: 1, door: doorSpec("double", "mdf", finish, settings) })),
          ];
        },
      ),
  },

  /* ================= SHOE & ENTRYWAY (KHAZANA) ================= */
  {
    id: "shoe-tall-cabinet",
    category: "shoe",
    name: "Tall Shoe Cabinet",
    nameAr: "خزانة أحذية طويلة",
    subtitle: "7 sloped/flat shoe shelves + double doors",
    subtitleAr: "7 أرفف أحذية مع بابين",
    type: "tall",
    defaultDims: [800, 1950, 360],
    quickWidths: [600, 800, 1000],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "shoe-tall",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 800, h: 1950, d: 360, name: "Tall Shoe Cabinet", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, width, _slideCm, finish) => [
          rowOf(bh, mkColumn({ shelves: 7, door: doorSpec(width >= 550 ? "double" : "single", "mdf", finish, settings) })),
        ],
      ),
  },
  {
    id: "shoe-entry-bench",
    category: "shoe",
    name: "Entryway Shoe Bench",
    nameAr: "مقعد مدخل للأحذية",
    subtitle: "Low seating height · 2 open cubby bays",
    subtitleAr: "مقعد منخفض مع فتحتين للأحذية",
    type: "custom",
    defaultDims: [1000, 460, 380],
    quickWidths: [800, 1000, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "entry-bench",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1000, h: 460, d: 380, name: "Entry Bench", isKitchen: false, hasToeKick: true, hasFronts: false },
        settings,
        (bh) => [
          rowOf(bh, mkColumn({ shelves: 1 }), mkColumn({ shelves: 1 })),
        ],
      ),
  },
  {
    id: "shoe-hall-tree",
    category: "shoe",
    name: "Hall Tree / Coat Closet",
    nameAr: "وحدة مدخل وتعليق معاطف",
    subtitle: "Lower shoe drawers + coat rail + top shelf",
    subtitleAr: "أدراج سفلية + تعليق معاطف + رف علوي",
    type: "tall",
    defaultDims: [900, 2100, 420],
    quickWidths: [800, 900, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "coat-tree",
    build: (opts, settings) =>
      makePresetCabinet(
        "tall",
        opts,
        { w: 900, h: 2100, d: 420, name: "Hall Tree", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish) => {
          const benchH = Math.round(bh * 0.24);
          const midH = Math.round(bh * 0.58);
          const topH = Math.max(200, bh - benchH - midH);
          return [
            rowOf(benchH, mkColumn({ drawers: drawerList([benchH], slideCm) }), mkColumn({ drawers: drawerList([benchH], slideCm) })),
            rowOf(midH, mkColumn({ rail: "suits", railShelf: false })),
            rowOf(topH, mkColumn({ shelves: 0, door: doorSpec("double", "mdf", finish, settings) })),
          ];
        },
      ),
  },

  /* ================= BEDROOM & DRESSING (KHAZANA) ================= */
  {
    id: "bedroom-nightstand",
    category: "bedroom",
    name: "Nightstand 2-Drawer",
    nameAr: "كومودينا بدرجين",
    subtitle: "Compact bedside drawer table",
    subtitleAr: "طاولة سرير جانبية مدمجة بدرجين",
    type: "custom",
    defaultDims: [500, 480, 420],
    quickWidths: [450, 500, 600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "nightstand",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 500, h: 480, d: 420, name: "Nightstand", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 2), slideCm) })),
        ],
      ),
  },
  {
    id: "bedroom-dresser-4",
    category: "bedroom",
    name: "Chest of Drawers (4D)",
    nameAr: "شيفونيرة 4 أدراج",
    subtitle: "Wide bedroom dresser · 4 deep drawers",
    subtitleAr: "وحدة أدراج غرفة نوم · 4 أدراج عميقة",
    type: "custom",
    defaultDims: [900, 880, 480],
    quickWidths: [800, 900, 1000, 1200],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "dresser-4",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 900, h: 880, d: 480, name: "Dresser 4D", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(bh, mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 4), slideCm) })),
        ],
      ),
  },
  {
    id: "bedroom-dressing-table",
    category: "bedroom",
    name: "Dressing Table / Vanity Desk",
    nameAr: "تسريحة غرفة نوم",
    subtitle: "2 side drawer pedestals + open kneehole",
    subtitleAr: "درجان جانبيان مع فراغ جلوس وسطي",
    type: "custom",
    defaultDims: [1100, 760, 480],
    quickWidths: [1000, 1100, 1200, 1400],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "dressing-table",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1100, h: 760, d: 480, name: "Dressing Table", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => {
          const topH = Math.min(180, Math.round(bh * 0.24));
          const botH = bh - topH;
          return [
            rowOf(
              botH,
              mkColumn({ width: 320, drawers: drawerList(evenDrawerHeights(botH, 2), slideCm) }),
              mkColumn({ width: 0 }),
            ),
            rowOf(
              topH,
              mkColumn({ drawers: drawerList([topH], slideCm) }),
              mkColumn({ drawers: drawerList([topH], slideCm) }),
            ),
          ];
        },
      ),
  },

  /* ================= BOOKCASES & OFFICE (KHAZANA) ================= */
  {
    id: "office-bookcase-wide",
    category: "office",
    name: "Wide 4-Shelf Bookcase",
    nameAr: "مكتبة عريضة 4 أرفف",
    subtitle: "Double-bay open library shelving",
    subtitleAr: "مكتبة مفتوحة بفتحتين و4 أرفف",
    type: "custom",
    defaultDims: [1200, 1800, 320],
    quickWidths: [1000, 1200, 1400],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "bookcase-tower",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1200, h: 1800, d: 320, name: "Wide Bookcase", isKitchen: false, hasToeKick: true, hasFronts: false },
        settings,
        (bh) => [
          rowOf(bh, mkColumn({ shelves: 4 }), mkColumn({ shelves: 4 })),
        ],
      ),
  },
  {
    id: "office-desk-pedestal",
    category: "office",
    name: "Office Desk Pedestal",
    nameAr: "وحدة أدراج مكتب",
    subtitle: "3 compact filing & stationery drawers",
    subtitleAr: "3 أدراج مدمجة للملفات والقرطاسية",
    type: "custom",
    defaultDims: [450, 700, 520],
    quickWidths: [400, 450, 500],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "desk-pedestal",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 450, h: 700, d: 520, name: "Desk Pedestal", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(bh, mkColumn({ drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) })),
        ],
      ),
  },
  {
    id: "office-desk-unit",
    category: "office",
    name: "Home Office Desk Unit",
    nameAr: "مكتب منزلي متكامل",
    subtitle: "Side drawer bay + wide legroom span",
    subtitleAr: "وحدة أدراج جانبية مع مساحة عمل واسعة",
    type: "custom",
    defaultDims: [1400, 750, 600],
    quickWidths: [1200, 1400, 1600],
    defaultKitchen: false,
    defaultToeKick: false,
    preview: "office-desk",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1400, h: 750, d: 600, name: "Office Desk", isKitchen: false, hasToeKick: false, hasFronts: true },
        settings,
        (bh, _w, slideCm) => [
          rowOf(
            bh,
            mkColumn({ width: 0 }),
            mkColumn({ width: 420, drawers: drawerList(proportionedKitchenDrawerHeights(bh, 3), slideCm) }),
          ),
        ],
      ),
  },
  {
    id: "office-credenza",
    category: "office",
    name: "Low Office Credenza",
    nameAr: "خزانة مكتب منخفضة",
    subtitle: "Center drawers flanked by shelved doors",
    subtitleAr: "أدراج وسطية مع أبواب جانبية وأرفف",
    type: "custom",
    defaultDims: [1500, 720, 440],
    quickWidths: [1200, 1500, 1800],
    defaultKitchen: false,
    defaultToeKick: true,
    preview: "office-credenza",
    build: (opts, settings) =>
      makePresetCabinet(
        "custom",
        opts,
        { w: 1500, h: 720, d: 440, name: "Office Credenza", isKitchen: false, hasToeKick: true, hasFronts: true },
        settings,
        (bh, _w, slideCm, finish) => [
          rowOf(
            bh,
            mkColumn({ shelves: 1, door: doorSpec("single", "mdf", finish, settings, "left") }),
            mkColumn({ drawers: drawerList(evenDrawerHeights(bh, 3), slideCm) }),
            mkColumn({ shelves: 1, door: doorSpec("single", "mdf", finish, settings, "right") }),
          ),
        ],
      ),
  },
];

export function findCatalogPreset(id: string): CatalogPreset | undefined {
  return CATALOG_PRESETS.find((p) => p.id === id);
}

export function getCatalogCategoryLabel(id: CatalogCategory | "all", lang: "en" | "ar"): string {
  const cat = CATALOG_CATEGORIES.find((c) => c.id === id);
  if (!cat) return id;
  return lang === "ar" ? cat.labelAr : cat.label;
}

export function getPresetDisplayName(preset: CatalogPreset, lang: "en" | "ar"): string {
  return lang === "ar" && preset.nameAr ? preset.nameAr : preset.name;
}

export function getPresetDisplaySubtitle(preset: CatalogPreset, lang: "en" | "ar"): string {
  return lang === "ar" && preset.subtitleAr ? preset.subtitleAr : preset.subtitle;
}

export function matchesCatalogSearch(preset: CatalogPreset, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    preset.name.toLowerCase().includes(q) ||
    preset.subtitle.toLowerCase().includes(q) ||
    preset.category.toLowerCase().includes(q) ||
    (preset.nameAr ? preset.nameAr.toLowerCase().includes(q) : false) ||
    (preset.subtitleAr ? preset.subtitleAr.toLowerCase().includes(q) : false)
  );
}

function detectDoorFinish(cab: Cabinet, fallback: "white" | "oak"): "white" | "oak" {
  for (const row of cab.rows) {
    for (const col of row.columns) {
      if (col.door?.finish === "oak" || col.door?.finish === "white") return col.door.finish;
    }
  }
  return fallback;
}

/**
 * In-place cabinet configuration swapper:
 * Replaces internal rows/front layout with the chosen preset while preserving
 * cabinet identity, name, W×H×D dimensions, qty, room placement, method, material,
 * toe kick, covers, and visual room finish.
 */
export function swapCabinetWithPreset(
  existing: Cabinet,
  presetId: string,
  settings: Settings = DEFAULT_SETTINGS,
): Cabinet | null {
  const preset = findCatalogPreset(presetId);
  if (!preset) return null;
  const finish = detectDoorFinish(existing, settings.mdfFinish ?? "white");
  const rebuilt = preset.build(
    {
      width: existing.width,
      height: existing.height,
      depth: existing.depth,
      name: existing.name,
      qty: existing.qty,
      isKitchen: preset.defaultKitchen,
      hasToeKick: TYPE_META[preset.type].kick ? existing.hasToeKick : false,
      kickHeight: existing.kickHeight,
      methodId: existing.methodId ?? settings.activeMethodId ?? undefined,
      doorFinish: finish,
    },
    settings,
  );
  return {
    ...existing,
    type: preset.type,
    isKitchen: rebuilt.isKitchen,
    hasFronts: rebuilt.hasFronts,
    hasBack: rebuilt.hasBack,
    hasToeKick: rebuilt.hasToeKick,
    ...(rebuilt.kickHeight !== undefined ? { kickHeight: rebuilt.kickHeight } : {}),
    rows: rebuilt.rows,
    stack: null,
    fullDoor: undefined,
  };
}

/** Snap a newly inserted cabinet flush along the active run (2D wall elevation + 3D floor plan). */
export function snapCabinetNextInRun(
  cab: Cabinet,
  existingCabinets: Cabinet[],
  snapFlush = true,
): { layoutX: number; layoutY: number; planX: number; planZ: number } {
  const isWallType = cab.type === "wall" || cab.type === "openWall" || cab.type === "cornerWall";
  const gap = snapFlush ? 0 : 4;
  let floorRight = 0;
  let wallRight = 0;
  let cursor = 0;
  for (const c of existingCabinets) {
    const cx = c.plan?.x ?? c.layout?.x ?? cursor;
    const isWall = c.type === "wall" || c.type === "openWall" || c.type === "cornerWall";
    const right = cx + c.width;
    if (isWall) wallRight = Math.max(wallRight, right);
    else floorRight = Math.max(floorRight, right);
    cursor = Math.max(cursor + c.width + 4, right + 4);
  }
  const hasAnyWall = existingCabinets.some((c) => c.type === "wall" || c.type === "openWall" || c.type === "cornerWall");
  const hasAnyFloor = existingCabinets.some((c) => !(c.type === "wall" || c.type === "openWall" || c.type === "cornerWall"));
  const layoutX = Math.round(
    isWallType
      ? (hasAnyWall ? wallRight + gap : 0)
      : (hasAnyFloor ? floorRight + gap : 0),
  );
  const layoutY = isWallType ? 1400 : 0;
  const planX = Math.round(
    isWallType
      ? (hasAnyWall ? wallRight + gap : 0)
      : (hasAnyFloor ? floorRight + gap : 0),
  );
  return { layoutX, layoutY, planX, planZ: 0 };
}

export function buildFromCatalogPreset(
  presetId: string,
  opts: CatalogBuildOptions,
  existingCabinets: Cabinet[],
  settings: Settings = DEFAULT_SETTINGS,
): Cabinet | null {
  const preset = findCatalogPreset(presetId);
  if (!preset) return null;
  const cab = preset.build(opts, settings);
  const usedNames = existingCabinets.map((c) => c.name);
  if (usedNames.includes(cab.name)) {
    cab.name = nextCopyName(cab.name, usedNames);
  }
  return cab;
}
