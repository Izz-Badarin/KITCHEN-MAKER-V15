import { useEffect, useMemo, useRef, useState } from "react";
import { allPartsMerged, allProjectPartsMerged, bandingByMaterial, columnFaceWidth, columnLayout, doorDims, effectiveHingeCount, glassDoorRefs, kickH, stackOn, stackedHeights, columnHasDrawers, type CutListOverrides, type RotationOverrides, type SizeOverrides, type SkipNestOverrides } from "../lib/model";
import { countertopBomRows, fittingHardwareBom } from "../lib/polyboard";
import { nestParts, nestingPartsSig, nestingSettingsSig } from "../lib/nesting";
import { bomOrderQty, plyMaterialById, wastePctOf } from "../lib/defaults";
import type { Cabinet, Customer, PanelItem, ProjectInfo, Settings } from "../types";
import { Btn, Chip } from "../components/ui";
import { bomReportHtml, clientQuoteHtml, download, openPrintWindow, shopDrawingHtml } from "../lib/export";
import { edgeBandingPurchaseListHtml } from "../lib/workshopPdfs";
import { auth, createQuoteApprovalLink, revokeQuoteApproval } from "../lib/firebase";
import { Link2, Copy } from "lucide-react";
import { explodedReportHtml } from "../lib/explodedReport";
import { captureAllCabinetShots, type CabShots } from "../lib/cabShots";
import { ChevronDown, Compass, FileText, FileSpreadsheet, Printer, Camera, Layers, PackageOpen, Loader2, Tag, Clock, Save, Trash2, RotateCcw } from "lucide-react";
import { bomCostKey, formatBomMoney, normalizeBomCurrency } from "../lib/bomCosting";
import { csvCell } from "../lib/csv";
import { emitToast } from "../lib/toast";
import {
  listStoredQuoteLinks,
  markStoredQuoteLinkRevoked,
  recordStoredQuoteLink,
  removeStoredQuoteLink,
  type StoredQuoteLink,
} from "../lib/quoteLinks";
import { computeEdgeBandRollPlan, EDGE_BAND_ROLL_PRESETS, edgeBandLabelsHtml, normalizeBandMatKey, resolveBandRollLengthM } from "../lib/workshopSpeed";
import {
  clientQuoteExtendedHtml,
  computeQuotePricing,
  createQuoteRevision,
  estimateCncHoursFromSeconds,
  type QuoteLanguage,
  type QuoteRevision,
  type QuoteRevisionStatus,
} from "../lib/workshopOps";
import { estimateGroupsCncSeconds } from "../lib/workshopPack";
import { getCabinetGroups } from "../lib/cabinetGroups";

interface Props {
  cabinets: Cabinet[];
  settings: Settings;
  setSettings?: (s: Settings) => void;
  panels?: PanelItem[];
  /** grain overrides — affect nesting, hence the sheet counts */
  grain?: Record<string, boolean>;
  /** cut-list manual 90° rotations — every quantity below reflects them */
  rotation?: RotationOverrides;
  project?: ProjectInfo | null;
  setProject: (project: ProjectInfo) => void;
  customers?: Customer[] | null;
  skipNest?: SkipNestOverrides;
  sizeOverride?: SizeOverrides;
  cutListOverrides?: CutListOverrides;
}

interface BomRow {
  category: string;
  item: string;
  qty: number;
  unit: string;
  note?: string;
}

export function BomTab({ cabinets, settings, setSettings, panels = [], grain = {}, rotation = {}, skipNest = {}, sizeOverride = {}, cutListOverrides = {}, project = null, setProject, customers = null }: Props) {
  const projectGroups = useMemo(() => getCabinetGroups(project), [project]);
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const activeCabinets = useMemo(() => {
    if (filterGroup === "all") return cabinets;
    if (filterGroup === "__ungrouped__") return cabinets.filter((c) => !c.groupId);
    return cabinets.filter((c) => c.groupId === filterGroup);
  }, [cabinets, filterGroup]);
  const activePanels = useMemo(() => (filterGroup === "all" ? panels : []), [panels, filterGroup]);
  const [lastScreenshot, setLastScreenshot] = useState<string | null>(null);
  /** automatic ISO/front/left/exploded photos per cabinet — captured headlessly on demand */
  const [autoPhotos, setAutoPhotos] = useState(true);
  const [capturing, setCapturing] = useState<{ done: number; total: number } | null>(null);
  const [reportMenu, setReportMenu] = useState<"full" | "exploded" | null>(null);
  const reportMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reportMenu) return;
    const onDown = (e: MouseEvent) => {
      if (!reportMenuRef.current?.contains(e.target as Node)) setReportMenu(null);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [reportMenu]);
  const [currencyDraft, setCurrencyDraft] = useState(project?.bomCurrency ?? "USD");
  const [quoteMarkupPct, setQuoteMarkupPct] = useState(30);
  const [quoteLaborHours, setQuoteLaborHours] = useState(0);
  const [quoteLaborRate, setQuoteLaborRate] = useState(35);
  const [quoteCncHours, setQuoteCncHours] = useState(0);
  const [quoteCncRate, setQuoteCncRate] = useState(60);
  const [quoteDiscountPct, setQuoteDiscountPct] = useState(0);
  const [quoteVatPct, setQuoteVatPct] = useState(0);
  const [quoteDelivery, setQuoteDelivery] = useState(0);
  const [quoteInstall, setQuoteInstall] = useState(0);
  const [quoteValidDays, setQuoteValidDays] = useState(14);
  const [quoteLang, setQuoteLang] = useState<QuoteLanguage>(() => settings.labelTemplate?.language ?? "en");
  const [showInternalOnPdf, setShowInternalOnPdf] = useState(false);
  const [quoteNotes, setQuoteNotes] = useState("");
  const [approvalLink, setApprovalLink] = useState<{ token: string; url: string; expiresAtMs: number; revoked?: boolean } | null>(null);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [storedLinks, setStoredLinks] = useState<StoredQuoteLink[]>(() => listStoredQuoteLinks());
  const [showStoredLinks, setShowStoredLinks] = useState(false);
  const [quoteRevLabel, setQuoteRevLabel] = useState("");
  const quoteStorageKey = `cnc-quote-prefs:${project?.name || "default"}`;
  const quoteRevsKey = `cnc-quote-revs:${project?.name || "default"}`;
  const [quoteRevisions, setQuoteRevisions] = useState<QuoteRevision[]>(() => {
    try {
      const raw = localStorage.getItem(quoteRevsKey);
      return raw ? (JSON.parse(raw) as QuoteRevision[]) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(quoteRevsKey);
      setQuoteRevisions(raw ? (JSON.parse(raw) as QuoteRevision[]) : []);
    } catch {
      setQuoteRevisions([]);
    }
  }, [quoteRevsKey]);
  const persistRevisions = (next: QuoteRevision[]) => {
    setQuoteRevisions(next);
    try {
      localStorage.setItem(quoteRevsKey, JSON.stringify(next));
    } catch (err) {
      console.warn("[BOM] failed saving quote revisions", err);
    }
  };
  useEffect(() => {
    try {
      const raw = localStorage.getItem(quoteStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as Record<string, unknown>;
      if (typeof saved.markupPct === "number") setQuoteMarkupPct(saved.markupPct);
      if (typeof saved.laborHours === "number") setQuoteLaborHours(saved.laborHours);
      if (typeof saved.laborRate === "number") setQuoteLaborRate(saved.laborRate);
      if (typeof saved.cncHours === "number") setQuoteCncHours(saved.cncHours);
      if (typeof saved.cncRate === "number") setQuoteCncRate(saved.cncRate);
      if (typeof saved.discountPct === "number") setQuoteDiscountPct(saved.discountPct);
      if (typeof saved.vatPct === "number") setQuoteVatPct(saved.vatPct);
      if (typeof saved.delivery === "number") setQuoteDelivery(saved.delivery);
      if (typeof saved.install === "number") setQuoteInstall(saved.install);
      if (typeof saved.validDays === "number") setQuoteValidDays(saved.validDays);
      if (saved.lang === "en" || saved.lang === "ar" || saved.lang === "both") setQuoteLang(saved.lang);
      if (typeof saved.showInternal === "boolean") setShowInternalOnPdf(saved.showInternal);
      if (typeof saved.notes === "string") setQuoteNotes(saved.notes);
    } catch (err) {
      console.warn("[BOM] failed reading quote preferences", err);
    }
  }, [quoteStorageKey]);
  useEffect(() => {
    try {
      localStorage.setItem(
        quoteStorageKey,
        JSON.stringify({
          markupPct: quoteMarkupPct,
          laborHours: quoteLaborHours,
          laborRate: quoteLaborRate,
          cncHours: quoteCncHours,
          cncRate: quoteCncRate,
          discountPct: quoteDiscountPct,
          vatPct: quoteVatPct,
          delivery: quoteDelivery,
          install: quoteInstall,
          validDays: quoteValidDays,
          lang: quoteLang,
          showInternal: showInternalOnPdf,
          notes: quoteNotes,
        }),
      );
    } catch (err) {
      console.warn("[BOM] failed saving quote preferences", err);
    }
  }, [
    quoteStorageKey,
    quoteMarkupPct,
    quoteLaborHours,
    quoteLaborRate,
    quoteCncHours,
    quoteCncRate,
    quoteDiscountPct,
    quoteVatPct,
    quoteDelivery,
    quoteInstall,
    quoteValidDays,
    quoteLang,
    showInternalOnPdf,
    quoteNotes,
  ]);
  const wastePct = wastePctOf(settings);
  const currency = normalizeBomCurrency(project?.bomCurrency);

  useEffect(() => setCurrencyDraft(project?.bomCurrency ?? "USD"), [project?.bomCurrency]);

  // reads the overall 3D PNG captured in 3D View (E1)
  useEffect(() => {
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) setLastScreenshot(s);
    } catch {}
  }, []);

  const nestPartsForBom = useMemo(
    () => allProjectPartsMerged(cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides),
    [cabinets, settings, project, grain, panels, rotation, skipNest, sizeOverride, cutListOverrides],
  );
  const nestPartsSig = useMemo(() => nestingPartsSig(nestPartsForBom), [nestPartsForBom]);
  const nestSettingsSig = useMemo(() => nestingSettingsSig(settings), [settings]);
  const bomNestGroups = useMemo(
    () => nestParts(nestPartsForBom, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nestPartsSig, nestSettingsSig],
  );
  const sheetCount = useMemo(() => {
    const counts: Record<string, number> = {};
    bomNestGroups.forEach((g) => {
      const k = `${g.material}@${g.matId ?? "def"}`;
      counts[k] = (counts[k] ?? 0) + g.sheets.length;
    });
    return counts;
  }, [bomNestGroups]);
  const estimatedCncHours = useMemo(() => {
    if (!bomNestGroups.length) return 0;
    try {
      return estimateCncHoursFromSeconds(estimateGroupsCncSeconds(bomNestGroups, settings));
    } catch {
      return 0;
    }
  }, [bomNestGroups, settings]);

  const bandingRows = useMemo(
    () => bandingByMaterial(cabinets, settings, grain, panels, rotation),
    [cabinets, settings, grain, panels, rotation],
  );
  const edgeBandRollPlan = useMemo(
    () => computeEdgeBandRollPlan(bandingRows, settings, wastePct),
    [bandingRows, settings, wastePct],
  );
  const totalBandRolls = edgeBandRollPlan.reduce((sum, row) => sum + row.rollsNeeded, 0);
  const defaultRollM = resolveBandRollLengthM(settings);

  const exportBandRollsCsv = () => {
    const header = ["Material", "Net (m)", `Order (+${wastePct}%) (m)`, "Roll Length (m)", "Rolls Needed", "Total Roll (m)", "Leftover (m)"].map(csvCell).join(",");
    const lines = edgeBandRollPlan.map((row) =>
      [row.material, row.netMeters, row.orderMeters, row.rollLengthM, row.rollsNeeded, row.totalPurchasedM, row.leftoverM].map(csvCell).join(","),
    );
    download("edge_banding_rolls.csv", [header, ...lines].join("\r\n"), "text/csv");
    emitToast("Exported edge-banding roll plan CSV.", "ok");
  };

  const bom = useMemo(() => {
    const rows: BomRow[] = [];
    let hinges = 0, railMm = 0;
    // shelf PINS are hardware: 4 per shelf (2 per side), independent of how many
    // holes are drilled — the Drilling tab keeps the hole-op count (e.g. 132)
    const allForPins = allPartsMerged(activeCabinets, settings, grain, activePanels, rotation, {}, sizeOverride, cutListOverrides, project?.cabinetGroups);
    const totalShelves = allForPins.filter((p) => p.name.startsWith("Shelf")).reduce((a, p) => a + p.qty, 0);
    const shelfPins = totalShelves * 4;
    const slides: Record<number, number> = {};
    const materials: Record<string, number> = {};
    // veneer back area tracked PER PLYWOOD MATERIAL — the back follows the
    // cabinet's plywood (matId), so the BOM gets one line per back material
    const backArea: Record<string, number> = {};
    const addArea = (p: { material: string; matId?: string | null; w: number; h: number; qty: number }) => {
      const m = p.material === "plywood" ? (p.matId ?? "plywood") : p.material === "back" ? `back:${p.matId ?? "def"}` : p.material;
      materials[m] = (materials[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
      if (p.material === "back") backArea[m] = (backArea[m] ?? 0) + (p.w / 1000) * (p.h / 1000) * p.qty;
    };
    allProjectPartsMerged([], settings, project, grain, activePanels, rotation, {}, sizeOverride, cutListOverrides).forEach(addArea);
    activeCabinets.forEach((cab) => {
      allPartsMerged([cab], settings, grain, [], rotation, {}, sizeOverride, cutListOverrides, project?.cabinetGroups).forEach(addArea);
      // HINGES are counted ONCE, from the door definitions below (loop + full
      // door). drillOps() is NOT used for the BOM count — its hinge cups are
      // the same cups the door loop counts, so adding both doubled the BOM
      // (14 doors × 2 hinges showed 56 instead of 28).
      const qty = cab.qty ?? 1;
      const kick = kickH(cab, settings);
      const fullSpan = (stackOn(cab) ? stackedHeights(cab).reduce((a, h) => a + h, 0) : cab.height) - kick;
      // a cabinet-level full door (stacked cabinets) suppresses EVERY
      // per-column door — exactly like the part generator — so the BOM must
      // not count the suppressed per-column hinges. Fixed panels and columns
      // with visible drawers also have no door in the model.
      const fullDoorActive = stackOn(cab) && !!cab.fullDoor && cab.fullDoor !== "off";
      cab.rows.forEach((row) => {
        const lays = columnLayout(cab, row, settings);
        row.columns.forEach((col, ci) => {
          if (col.door && !col.fixed && !fullDoorActive) {
            const allHidden = col.drawers.length > 0 && col.drawers.every((dr) => dr.hidden);
            if (!columnHasDrawers(col) || allHidden) {
              const lay = lays.find((l) => l.col.id === col.id) ?? lays[ci];
              const faceW = lays.length === 1 ? cab.width : columnFaceWidth(cab, lay, settings);
              const dd = doorDims(faceW, col.door.full ? fullSpan : row.h, col.door, settings);
              hinges += qty * dd.count * effectiveHingeCount(col.door, dd.h);
            }
          }
          col.drawers.forEach((dr) => {
            const cm = Math.round(dr.slideDepthCm);
            slides[cm] = (slides[cm] ?? 0) + qty;
          });
          if (col.rail && col.rail !== "off") {
            // hanging rails are sold BY THE METER: each rail spans the column's
            // clear width (lays[ci].w), a "double" rail is 2 rails, × cabinet qty
            const rails = col.rail === "double" ? 2 : 1;
            railMm += rails * (cab.qty ?? 1) * (lays[ci]?.w ?? cab.width - 2 * settings.bodyThk);
          }
        });
      });
      if (fullDoorActive) {
        // the full door counts exactly like genCabinetFullDoor
        const raw = cab.fullDoor as string;
        const fdSuffix = raw.includes("-") ? raw.split("-")[1] : "";
        const fdType = fdSuffix === "double" ? "double" : fdSuffix === "left" || fdSuffix === "right" ? "single" : cab.width > 620 ? "double" : "single";
        const fdSpec: any = { type: fdType, style: "overlay", swing: fdSuffix === "right" ? "right" : "left", material: raw.startsWith("glass") ? "glass" : raw.startsWith("poly") || raw.startsWith("ply") ? "poly" : "mdf", mdfThk: settings.mdfThk, hingeBrand: "Universal 35mm", hasHandle: false, handlePos: "center", full: true, hingeCount: cab.fullDoorHinges };
        const dd = doorDims(cab.width, fullSpan, fdSpec, settings);
        hinges += qty * dd.count * effectiveHingeCount(fdSpec, dd.h);
      }
    });
    // sheet counts come from the signature-keyed cached nestParts memo above
    const plyMats = settings.plyMaterials ?? [];
    if (plyMats.length > 0) {
      plyMats.forEach((pm) => {
        const area = materials[pm.id] ?? 0;
        if (area > 0) {
          const plyDims = pm.sheetW && pm.sheetH ? { w: pm.sheetW, h: pm.sheetH } : (settings.materialSheets?.plywood ?? { w: settings.sheetW, h: settings.sheetH });
          rows.push({category:"Materials",item:`${pm.name} (${plyDims.w}×${plyDims.h})`,qty:sheetCount[`plywood@${pm.id}`] ?? 0,unit:"sheets",note:`${area.toFixed(2)} m² · ${pm.solid ? "solid" : "grain"} · nesting`});
        }
      });
    } else {
      const a = materials["plywood"] ?? 0;
      const plyDims = settings.materialSheets?.plywood ?? { w: settings.sheetW, h: settings.sheetH };
      if (a>0) rows.push({category:"Materials",item:`Plywood (${plyDims.w}×${plyDims.h})`,qty:Math.ceil(a/((plyDims.w/1000)*(plyDims.h/1000))),unit:"sheets",note:`${a.toFixed(2)} m²`});
    }
    if (materials["mdf"]) {
      const mdfDims = (settings.mdfSheet === "1220x3050" || settings.mdfSheet === "3050x1220")
        ? { w: 1220, h: 3050 }
        : (settings.materialSheets?.mdf ?? { w: settings.sheetW, h: settings.sheetH });
      rows.push({category:"Materials",item:`MDF (${settings.mdfSheet})`,qty:sheetCount["mdf@def"] ?? Math.ceil(materials["mdf"]/((mdfDims.w/1000)*(mdfDims.h/1000))),unit:"sheets",note:`${materials["mdf"].toFixed(2)} m² · nesting`});
    }
    // every veneer back material gets its own row, named after the plywood it
    // follows — sheet count from the actual nesting output (back@<plyId>)
    Object.entries(backArea).sort((a, b) => b[1] - a[1]).forEach(([key, area]) => {
      const mid = key.slice("back:".length);
      const pm = plyMaterialById(settings, mid === "def" ? null : mid);
      const backDims = settings.materialSheets?.back ?? { w: settings.sheetW, h: settings.sheetH };
      rows.push({category:"Materials",item:`Veneer back — ${pm.name} (${backDims.w}×${backDims.h})`,qty:sheetCount[`back@${mid}`] ?? Math.ceil(area/((backDims.w/1000)*(backDims.h/1000))),unit:"sheets",note:`${area.toFixed(2)} m² · follows ${pm.name} · nesting`});
    });
    edgeBandRollPlan.forEach((b) => {
      rows.push({
        category: "Materials",
        item: `Edge banding — ${b.material}`,
        qty: b.netMeters,
        unit: "m",
        note: `${b.mm.toFixed(0)} mm · ${b.rollsNeeded} roll${b.rollsNeeded === 1 ? "" : "s"} @ ${b.rollLengthM}m (${b.leftoverM.toFixed(1)}m left)`,
      });
    });
    // Glass doors are PURCHASED hardware (aluminium + glass) — they are listed
    // in the BOM ONLY. They never become a cut part, so the cut list, nesting
    // and every DXF stay glass-free. One row per leaf (size included), counted
    // from the same reference list the Drilling tab shows, × cabinet qty.
    const cabQty = new Map(cabinets.map((c) => [c.id, c.qty ?? 1]));
    const glassAgg: Record<string, { qty: number; w: number; h: number }> = {};
    glassDoorRefs(cabinets, settings).forEach((g) => {
      const key = g.name.replace(" (reference)", "");
      const cur = (glassAgg[key] ??= { qty: 0, w: g.w, h: g.h });
      cur.qty += cabQty.get(g.cabId) ?? 1;
    });
    Object.entries(glassAgg).forEach(([name, { qty, w, h }]) => {
      // name already reads "Glass door" / "Glass full door L" etc.
      rows.push({
        category: "Hardware",
        item: `${name} · ${w}×${h}`,
        qty,
        unit: "pcs",
        note: "purchased (alu + glass) · NOT cut · NOT in DXF · Ø35 hinge cups are drilled in the glass at the positions shown in Drilling",
      });
    });
    if (hinges>0) rows.push({category:"Hardware",item:"Hinges — Universal 35mm",qty:hinges,unit:"pcs",note:"Ø35 cup bored in the door only · auto: <900→2 · 900-1799→3 · 1800-2399→4 · 2400-2999→5 · ≥3000→6 · 140mm from ends"});
    Object.keys(slides).map(Number).sort((a, b) => a - b).forEach((cm) => {
      if (slides[cm] > 0) rows.push({category:"Hardware",item:`Drawer slides ${cm}0mm`,qty:slides[cm],unit:"pairs",note:"1 pair per drawer, by real drawer depth"});
    });
    if (railMm>0) rows.push({category:"Hardware",item:"Hanging rails",qty:Math.round((railMm/1000)*10)/10,unit:"m",note:"ordered per meter · each rail spans the column width · suits/dresses"});
    if (shelfPins>0) rows.push({category:"Hardware",item:"Shelf pins (32mm)",qty:shelfPins,unit:"pcs",note:`${totalShelves} shelves ×4`});
    fittingHardwareBom(cabinets, settings).forEach((fh) => {
      rows.push({ category: "Hardware", item: fh.item, qty: fh.qty, unit: fh.unit, note: fh.spec });
    });
    countertopBomRows(cabinets, project?.room).forEach((ctRow) => {
      rows.push(ctRow);
    });
    return rows;
  }, [activeCabinets, cabinets, settings, activePanels, panels, project, grain, rotation, sizeOverride, cutListOverrides, sheetCount, edgeBandRollPlan]);

  const groupRollups = useMemo(() => {
    if (!projectGroups.length) return [];
    const byId = new Map<string, { id: string; name: string; cabs: number; pieces: number; areaM2: number }>();
    for (const g of projectGroups) byId.set(g.id, { id: g.id, name: g.name, cabs: 0, pieces: 0, areaM2: 0 });
    const ungrouped = { id: "__ungrouped__", name: "Ungrouped", cabs: 0, pieces: 0, areaM2: 0 };
    const allWithGroups = allPartsMerged(cabinets, settings, grain, panels, rotation, {}, sizeOverride, cutListOverrides, project?.cabinetGroups);
    const cabGroupMap = new Map(cabinets.map((c) => [c.id, c.groupId ?? null]));
    for (const c of cabinets) {
      const b = c.groupId && byId.has(c.groupId) ? byId.get(c.groupId)! : ungrouped;
      b.cabs += c.qty ?? 1;
    }
    for (const p of allWithGroups) {
      const gid = p.groupId ?? cabGroupMap.get(p.cabId) ?? null;
      const b = gid && byId.has(gid) ? byId.get(gid)! : ungrouped;
      b.pieces += p.qty;
      b.areaM2 += (p.w / 1000) * (p.h / 1000) * p.qty;
    }
    const list = [...byId.values()].filter((g) => g.cabs > 0 || g.pieces > 0);
    if (ungrouped.cabs > 0 || ungrouped.pieces > 0) list.push(ungrouped);
    return list;
  }, [projectGroups, cabinets, settings, grain, panels, rotation, sizeOverride, cutListOverrides, project?.cabinetGroups]);

  const exportCsv = () => {
    const h = ["Category", "Item", "Net qty", `Order qty (+${wastePct}% waste)`, "Unit", "Unit cost", "Extended cost", "Currency", "Note"].map(csvCell).join(",");
    const l = bom.map((r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      const lineTotal = Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : "";
      return [r.category, r.item, r.qty, bomOrderQty(r.qty, r.unit, r.item, wastePct), r.unit, cost ?? "", lineTotal, currency, r.note ?? ""].map(csvCell).join(",");
    });
    download("bom.csv", [h,...l].join("\n"), "text/csv");
  };
  const exportHtml = () => {
    const escape = (value: string) => value.replace(/[<>&'"]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&#39;", '"': "&quot;" }[char]!));
    const rows = bom.map((r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      const lineTotal = Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : null;
      return `<tr><td>${escape(r.category)}</td><td>${escape(r.item)}</td><td>${r.qty}</td><td><b>${bomOrderQty(r.qty, r.unit, r.item, wastePct)}</b></td><td>${escape(r.unit)}</td><td>${cost == null ? "" : formatBomMoney(cost, currency)}</td><td>${lineTotal == null ? "" : formatBomMoney(lineTotal, currency)}</td><td>${escape(r.note ?? "")}</td></tr>`;
    }).join("");
    const total = bom.reduce((sum, r) => {
      const cost = project?.bomUnitCosts?.[bomCostKey(r.category, r.item, r.unit)];
      return sum + (Number.isFinite(cost) ? bomOrderQty(r.qty, r.unit, r.item, wastePct) * cost! : 0);
    }, 0);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>BOM</title><style>body{font-family:Arial,sans-serif;padding:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px 10px;text-align:left}th{background:#eee}.num{text-align:right}</style></head><body><h1>Bill of Materials</h1><p>Order = net + ${wastePct}% waste only for edge banding, shelf pins and hinges — all other items are ordered at the exact net quantity. Cost estimate covers priced material/hardware only; labor and taxes are excluded.</p><table><thead><tr><th>Category</th><th>Item</th><th>Net</th><th>Order (+${wastePct}%)</th><th>Unit</th><th>Unit cost</th><th>Extended cost</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table><h2>Priced materials & hardware subtotal: ${formatBomMoney(total, currency)}</h2></body></html>`;
    download("bom.html", html, "text/html");
  };

  const fullReport = (print = false) => {
    let shot: string | null = lastScreenshot;
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) shot = s;
    } catch {}
    const html = bomReportHtml(cabinets, settings, panels, grain, project, customers ?? undefined, { screenshotDataUrl: shot }, rotation, skipNest, sizeOverride);
    if (print) openPrintWindow(html);
    else download(`BOM-Report-${(project?.name || "project").replace(/[^\w\-]+/g, "_")}.html`, html, "text/html");
  };

  /** New O - exploded per-cabinet report: each cabinet gets its own pages
   *  (exploded schematic, open-door view, drilling map, panel size table, hardware).
   *  With “auto photos” on, ISO/front/left pictures of every cabinet are
   *  captured headlessly first — no user screenshots needed. */
  const explodedReport = async (print = false) => {
    if (capturing) return;
    let shot: string | null = lastScreenshot;
    try {
      const s = localStorage.getItem("cnc-last-3d-png");
      if (s) shot = s;
    } catch {}
    let auto: Record<string, CabShots> | undefined;
    if (autoPhotos && cabinets.length > 0) {
      try {
        setCapturing({ done: 0, total: cabinets.length });
        auto = await captureAllCabinetShots(cabinets, settings, {
          onProgress: (done, total) => setCapturing({ done, total }),
        });
      } catch {
        auto = undefined;
      } finally {
        setCapturing(null);
      }
    }
    const html = explodedReportHtml(cabinets, settings, panels, grain, project, customers ?? undefined, {
      screenshotDataUrl: shot,
      autoShots: auto,
    }, rotation);
    if (print) openPrintWindow(html);
    else download(`Exploded-Report-${(project?.name || "project").replace(/[^\w\-]+/g, "_")}.html`, html, "text/html");
  };

  const bomCostTotal = bom.reduce((sum, row) => {
    const unitCost = project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)];
    return sum + (Number.isFinite(unitCost) ? bomOrderQty(row.qty, row.unit, row.item, wastePct) * unitCost! : 0);
  }, 0);
  const quotePricing = useMemo(
    () =>
      computeQuotePricing({
        materialCost: bomCostTotal,
        markupPct: quoteMarkupPct,
        laborHours: quoteLaborHours,
        laborRate: quoteLaborRate,
        cncHours: quoteCncHours,
        cncRate: quoteCncRate,
        deliveryFee: quoteDelivery,
        installFee: quoteInstall,
        discountPct: quoteDiscountPct,
        vatPct: quoteVatPct,
      }),
    [bomCostTotal, quoteMarkupPct, quoteLaborHours, quoteLaborRate, quoteCncHours, quoteCncRate, quoteDelivery, quoteInstall, quoteDiscountPct, quoteVatPct],
  );
  const quoteGrandTotal = quotePricing.grandTotal;
  const exportClientQuote = (print = false) => {
    const customerName =
      customers?.find((c) => c.id === project?.customerId)?.name ?? "";
    const html = clientQuoteExtendedHtml({
      projectName: project?.name || "Cabinet Project",
      customerName,
      currency,
      language: quoteLang,
      showInternalBreakdown: showInternalOnPdf,
      validDays: quoteValidDays,
      notes: quoteNotes,
      cabinets,
      pricing: quotePricing,
      vatPct: quoteVatPct,
      discountPct: quoteDiscountPct,
    });
    if (print) openPrintWindow(html);
    else download(`Client-Quote-${(project?.name || "project").replace(/[^\w\-]+/g, "_")}.html`, html, "text/html");
    emitToast(showInternalOnPdf ? "Generated detailed quote (internal breakdown shown)." : "Generated client-safe quote PDF (margins hidden).", "ok");
  };
  const saveQuoteVersion = () => {
    const rev = createQuoteRevision({
      existingCount: quoteRevisions.length,
      label: quoteRevLabel,
      currency,
      pricing: quotePricing,
      snapshot: {
        markupPct: quoteMarkupPct,
        laborHours: quoteLaborHours,
        laborRate: quoteLaborRate,
        cncHours: quoteCncHours,
        cncRate: quoteCncRate,
        deliveryFee: quoteDelivery,
        installFee: quoteInstall,
        discountPct: quoteDiscountPct,
        vatPct: quoteVatPct,
        validDays: quoteValidDays,
        language: quoteLang,
        showInternal: showInternalOnPdf,
        notes: quoteNotes,
      },
    });
    persistRevisions([rev, ...quoteRevisions]);
    setQuoteRevLabel("");
    emitToast(`Saved quote version "${rev.label}".`, "ok");
  };
  const loadQuoteVersion = (rev: QuoteRevision) => {
    const s = rev.snapshot;
    setQuoteMarkupPct(s.markupPct);
    setQuoteLaborHours(s.laborHours);
    setQuoteLaborRate(s.laborRate);
    setQuoteCncHours(s.cncHours);
    setQuoteCncRate(s.cncRate);
    setQuoteDelivery(s.deliveryFee);
    setQuoteInstall(s.installFee);
    setQuoteDiscountPct(s.discountPct);
    setQuoteVatPct(s.vatPct);
    setQuoteValidDays(s.validDays);
    setQuoteLang(s.language);
    setShowInternalOnPdf(s.showInternal);
    setQuoteNotes(s.notes);
    emitToast(`Loaded "${rev.label}" into quote editor.`, "ok");
  };
  const printQuoteVersion = (rev: QuoteRevision) => {
    const customerName = customers?.find((c) => c.id === project?.customerId)?.name ?? "";
    const snap = rev.snapshot;
    const revPricing = computeQuotePricing({
      materialCost: bomCostTotal,
      markupPct: snap.markupPct,
      laborHours: snap.laborHours,
      laborRate: snap.laborRate,
      cncHours: snap.cncHours,
      cncRate: snap.cncRate,
      deliveryFee: snap.deliveryFee,
      installFee: snap.installFee,
      discountPct: snap.discountPct,
      vatPct: snap.vatPct,
    });
    const html = clientQuoteExtendedHtml({
      projectName: `${project?.name || "Cabinet Project"} (${rev.label})`,
      customerName,
      currency: rev.currency,
      language: snap.language,
      showInternalBreakdown: snap.showInternal,
      validDays: snap.validDays,
      notes: snap.notes,
      cabinets,
      pricing: revPricing,
      vatPct: snap.vatPct,
      discountPct: snap.discountPct,
    });
    openPrintWindow(html);
    emitToast(`Opened print view for "${rev.label}".`, "ok");
  };
  const updateRevisionStatus = (id: string, status: QuoteRevisionStatus) => {
    const next = quoteRevisions.map((r) => (r.id === id ? { ...r, status } : r));
    persistRevisions(next);
    emitToast(`Updated quote status to ${status}.`, "ok");
  };
  const deleteQuoteVersion = (id: string) => {
    persistRevisions(quoteRevisions.filter((r) => r.id !== id));
    emitToast("Deleted saved quote version.", "ok");
  };
  const exportLegacyClientQuote = () => {
    const html = clientQuoteHtml(cabinets, settings, {
      project,
      customers,
      panels,
      grain,
      rot: rotation,
      skip: skipNest,
      size: sizeOverride,
      cutList: cutListOverrides,
      markupPct: quoteMarkupPct,
      deliveryFee: quoteDelivery,
      installFee: quoteInstall,
      validDays: quoteValidDays,
      quoteNotes,
    });
    openPrintWindow(html);
  };
  const pricedBomLines = bom.filter((row) => Number.isFinite(project?.bomUnitCosts?.[bomCostKey(row.category, row.item, row.unit)])).length;
  const setUnitCost = (key: string, rawValue: string) => {
    const costs = { ...(project?.bomUnitCosts ?? {}) };
    if (rawValue.trim() === "") {
      delete costs[key];
    } else {
      const value = Number(rawValue);
      if (!Number.isFinite(value) || value < 0) return;
      costs[key] = value;
    }
    setProject({ ...(project ?? { name: "Untitled Project", type: "", customerId: null, status: "draft", notes: "" }), bomUnitCosts: costs });
  };
  const commitCurrency = () => {
    if (!/^[A-Z]{3}$/.test(currencyDraft.trim())) {
      setCurrencyDraft(currency);
      return;
    }
    setProject({ ...(project ?? { name: "Untitled Project", type: "", customerId: null, status: "draft", notes: "" }), bomCurrency: currencyDraft.trim().toUpperCase() });
  };

  return (
    <div className="space-y-4 anim-rise">
      <nav
        aria-label="BOM section quick jump"
        className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#091220]/95 px-3 py-1.5 text-[11px] font-medium backdrop-blur"
      >
        <span className="text-ink-400 uppercase tracking-wider text-[10px] font-semibold">Jump:</span>
        <button type="button" onClick={() => document.getElementById("bom-table")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="text-sky-700 dark:text-sky-300 hover:underline">
          BOM Table
        </button>
        {edgeBandRollPlan.length > 0 && (
          <>
            <span className="text-ink-500">·</span>
            <button type="button" onClick={() => document.getElementById("bom-rolls")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="text-sky-700 dark:text-sky-300 hover:underline">
              Edge-Banding Rolls
            </button>
          </>
        )}
        <span className="text-ink-500">·</span>
        <button type="button" onClick={() => document.getElementById("bom-quote")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="text-sky-700 dark:text-sky-300 hover:underline">
          Client Quote
        </button>
        <span className="text-ink-500">·</span>
        <button type="button" onClick={() => document.getElementById("bom-revisions")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="text-sky-700 dark:text-sky-300 hover:underline">
          Quote Versions ({quoteRevisions.length})
        </button>
      </nav>
      <div id="bom-table" className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden scroll-mt-12">
        <div className="cad-pane-header flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FileText size={15} className="text-sky-600 dark:text-sky-400" />
            <span className="font-display font-semibold text-ink-100">Bill of Materials &amp; Hardware</span>
            <Chip tone="slate">{bom.length} lines</Chip>
          </div>
          <div className="flex gap-1.5 flex-wrap items-center" ref={reportMenuRef}>
            {projectGroups.length > 0 && (
              <select
                className="inp !w-auto !py-1 !px-2 text-[11.5px]"
                aria-label="Filter BOM by project group"
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                title="Scope BOM hardware and panel area to this group"
              >
                <option value="all">All groups ({cabinets.length})</option>
                {projectGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
                <option value="__ungrouped__">Ungrouped</option>
              </select>
            )}
            <div className="relative">
              <Btn
                size="sm"
                variant="warn"
                onClick={() => setReportMenu((m) => (m === "full" ? null : "full"))}
                title="Full report, HTML, CSV, and Shop Drawing exports"
              >
                <FileText size={13} /> Reports <ChevronDown size={12} />
              </Btn>
              {reportMenu === "full" && (
                <div className="absolute right-0 mt-1 w-52 rounded-md border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0a111c] p-1 shadow-xl z-40">
                  <button type="button" onClick={() => { setReportMenu(null); fullReport(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Printer size={13} /> Full Report (Print / PDF)</button>
                  <button type="button" onClick={() => { setReportMenu(null); fullReport(false); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FileText size={13} /> Save Full Report (.html)</button>
                  <button type="button" onClick={() => { setReportMenu(null); openPrintWindow(shopDrawingHtml(cabinets, settings, project, grain, panels, rotation, sizeOverride, cutListOverrides, skipNest)); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Compass size={13} /> Shop Drawing</button>
                  <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                  <button type="button" onClick={() => { setReportMenu(null); exportHtml(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Printer size={13} /> Simple HTML Summary</button>
                  <button type="button" onClick={() => { setReportMenu(null); exportCsv(); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><FileSpreadsheet size={13} /> Export CSV</button>
                </div>
              )}
            </div>
            <div className="relative">
              <Btn
                size="sm"
                variant="ok"
                onClick={() => setReportMenu((m) => (m === "exploded" ? null : "exploded"))}
                title="Per-cabinet exploded views, open-door hinges, and drilling map"
              >
                {capturing ? <Loader2 size={13} className="animate-spin" /> : <Layers size={13} />}
                {capturing ? `Capturing ${capturing.done}/${capturing.total}…` : "Exploded"}
                <ChevronDown size={12} />
              </Btn>
              {reportMenu === "exploded" && (
                <div className="absolute right-0 mt-1 w-56 rounded-md border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0a111c] p-1 shadow-xl z-40">
                  <button type="button" onClick={() => { setReportMenu(null); void explodedReport(true); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><Printer size={13} /> Print / PDF Exploded</button>
                  <button type="button" onClick={() => { setReportMenu(null); void explodedReport(false); }} className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"><PackageOpen size={13} /> Save Exploded (.html)</button>
                  <div className="my-1 border-t border-slate-200 dark:border-white/[0.06]" />
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[12px] text-ink-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]">
                    <input type="checkbox" className="chk !h-3.5 !w-3.5" checked={autoPhotos} onChange={(e) => setAutoPhotos(e.target.checked)} />
                    <Camera size={12} className="text-sky-600 dark:text-sky-400" /> Auto 3D photos
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>

        {(groupRollups.length > 0 || lastScreenshot) && (
          <div className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#09101a] px-4 py-2 space-y-2">
            {groupRollups.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {groupRollups.map((g) => {
                  const active = filterGroup === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setFilterGroup((cur) => (cur === g.id ? "all" : g.id))}
                      className={`rounded-[5px] border px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-400/10"
                          : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.02] hover:border-sky-400/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[11.5px] text-ink-100 truncate">{g.name}</span>
                        <span className="font-mono text-[10px] text-ink-400 tabular-nums">{g.cabs} cab{g.cabs === 1 ? "" : "s"}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-ink-300 tabular-nums">
                        {g.pieces} pcs · {g.areaM2.toFixed(2)} m²
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            {lastScreenshot && (
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone="green"><Camera size={12} /> 3D screenshot ready ({Math.round(lastScreenshot.length/1024)} KB)</Chip>
                <Btn size="sm" variant="danger" onClick={() => { try{ localStorage.removeItem("cnc-last-3d-png"); }catch{}; setLastScreenshot(null); }}>Clear</Btn>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto overflow-y-hidden">
          <table className="tbl w-full">
            <caption className="sr-only">BOM quantities, editable unit prices, and estimated extended cost</caption>
            <thead><tr><th scope="col">Category</th><th scope="col">Item</th><th scope="col" className="!text-right" title="Real (net) quantity">Net</th><th scope="col" className="!text-right" title={`Order = net + ${wastePct}% waste ONLY for edge banding, shelf pins and hinges; all other items are ordered at the exact net (Settings → BOM)`}>Order (+{wastePct}%)</th><th scope="col">Unit</th><th scope="col">Unit cost</th><th scope="col" className="!text-right">Extended cost</th><th scope="col">Note</th></tr></thead>
            <tbody className="bg-white dark:bg-[#0b121e]">{bom.map((r,i) => {
              const key = bomCostKey(r.category, r.item, r.unit);
              const unitCost = project?.bomUnitCosts?.[key];
              const ordered = bomOrderQty(r.qty, r.unit, r.item, wastePct);
              return <tr key={i}><td className="text-ink-400">{r.category}</td><td className="font-medium text-ink-100">{r.item}</td><td className="!text-right font-mono text-ink-300">{r.qty}</td><td className="!text-right font-mono font-semibold text-teal-700 dark:text-teal-300">{ordered}</td><td className="text-ink-400">{r.unit}</td><td><input type="number" min="0" step="0.01" inputMode="decimal" aria-label={`Unit cost for ${r.item}`} className="inp w-28 !px-2 !py-1 !rounded-[4px] text-right font-mono" value={unitCost ?? ""} onChange={(event) => setUnitCost(key, event.target.value)} /></td><td className="!text-right font-mono text-ink-200">{unitCost == null ? "—" : formatBomMoney(ordered * unitCost, currency)}</td><td className="text-ink-400 text-[11px]">{r.note??""}</td></tr>;
            })}</tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#0f1826] px-4 py-3">
          <div>
            <h3 className="text-[12.5px] font-semibold text-ink-100">Materials &amp; hardware estimate</h3>
            <p className="mt-0.5 text-[11px] text-ink-400">{pricedBomLines} of {bom.length} BOM lines priced · based on order quantities · excludes labor, tax, and overhead.</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-[11px] font-medium text-ink-300" htmlFor="bom-currency">Currency</label>
            <input id="bom-currency" className="inp w-20 !py-1 !rounded-[4px] uppercase" aria-label="Currency code" maxLength={3} value={currencyDraft} onChange={(event) => setCurrencyDraft(event.target.value.toUpperCase())} onBlur={commitCurrency} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
            <strong className="font-mono text-lg font-bold text-teal-700 dark:text-teal-300 tabular-nums">{formatBomMoney(bomCostTotal, currency)}</strong>
          </div>
        </div>
      </div>

      {edgeBandRollPlan.length > 0 && (
        <div id="bom-rolls" className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden scroll-mt-12">
          <div className="cad-pane-header flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Tag size={15} className="text-amber-600 dark:text-amber-400" />
              <span className="font-display font-semibold text-ink-100">Edge-Banding Roll Planner</span>
              <span className="text-[11px] font-mono tabular-nums text-ink-400">
                {totalBandRolls} roll{totalBandRolls === 1 ? "" : "s"} total · +{wastePct}% waste
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {setSettings && (
                <div className="flex items-center gap-0.5 rounded-[4px] bg-slate-100 dark:bg-white/[0.04] p-0.5 text-[10.5px]">
                  <span className="px-1.5 text-ink-400">Roll:</span>
                  {EDGE_BAND_ROLL_PRESETS.map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => {
                        setSettings({ ...settings, edgeBandRollLengthM: len });
                        emitToast(`Default edge-banding roll set to ${len}m.`, "ok");
                      }}
                      className={`rounded-[3px] px-2 py-0.5 font-mono tabular-nums font-medium transition-colors ${defaultRollM === len ? "bg-white dark:bg-[#1a263a] text-ink-100 shadow-xs" : "text-ink-400 hover:text-ink-200"}`}
                    >
                      {len}m
                    </button>
                  ))}
                </div>
              )}
              <Btn size="sm" onClick={exportBandRollsCsv} title="Download edge-banding roll quantities CSV">
                <FileSpreadsheet size={13} /> Rolls CSV
              </Btn>
              <Btn
                size="sm"
                variant="ok"
                onClick={() => {
                  openPrintWindow(edgeBandLabelsHtml(edgeBandRollPlan, settings, project, wastePct));
                  emitToast("Opened printable edge-banding roll labels.", "ok");
                }}
                title="Print workshop edge-banding roll pick labels"
              >
                <Printer size={13} /> Print Banding Labels
              </Btn>
              <Btn
                size="sm"
                variant="primary"
                onClick={() => {
                  openPrintWindow(
                    edgeBandingPurchaseListHtml(
                      edgeBandRollPlan,
                      project ?? { name: "Untitled Project", type: "", customerId: null, status: "draft", notes: "" },
                      wastePct,
                      {
                        currency: project?.bomCurrency || "USD",
                      },
                    ),
                  );
                  emitToast("Opened Edge-Banding Roll Purchase List PDF.", "ok");
                }}
                title="Print supplier edge-banding roll purchase order list PDF"
              >
                <Printer size={13} /> Purchase List PDF
              </Btn>
            </div>
          </div>
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="tbl w-full">
              <caption className="sr-only">Edge-banding roll requirements and estimated leftover meters per material</caption>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col" className="!text-right">Net (m)</th>
                  <th scope="col" className="!text-right">Order (+{wastePct}%)</th>
                  <th scope="col" className="!text-right">Roll length (m)</th>
                  <th scope="col" className="!text-right">Rolls to buy</th>
                  <th scope="col" className="!text-right">Leftover (m)</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#0b121e]">
                {edgeBandRollPlan.map((row) => {
                  const key = normalizeBandMatKey(row.material);
                  return (
                    <tr key={row.material}>
                      <td className="font-medium text-ink-100">{row.material}</td>
                      <td className="!text-right font-mono tabular-nums text-ink-300">{row.netMeters.toFixed(1)}</td>
                      <td className="!text-right font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-300">{row.orderMeters.toFixed(1)}</td>
                      <td className="!text-right">
                        {setSettings ? (
                          <input
                            type="number"
                            min={10}
                            step={10}
                            className="inp w-20 !px-2 !py-0.5 !rounded-[4px] text-right font-mono tabular-nums"
                            value={row.rollLengthM}
                            aria-label={`Roll length in meters for ${row.material}`}
                            onChange={(e) => {
                              const nextLen = Math.max(1, Number(e.target.value) || defaultRollM);
                              setSettings({
                                ...settings,
                                edgeBandRollLengths: { ...(settings.edgeBandRollLengths ?? {}), [key]: nextLen },
                              });
                            }}
                          />
                        ) : (
                          <span className="font-mono tabular-nums text-ink-300">{row.rollLengthM}</span>
                        )}
                      </td>
                      <td className="!text-right font-mono tabular-nums font-bold text-ink-100">
                        {row.rollsNeeded} {row.rollsNeeded === 1 ? "roll" : "rolls"}
                      </td>
                      <td className="!text-right font-mono tabular-nums text-ink-400">
                        {row.leftoverM.toFixed(1)} m
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div id="bom-quote" className="cad-pane rounded-[5px] border border-slate-200 dark:border-white/[0.08] overflow-hidden scroll-mt-12">
        <div className="cad-pane-header flex-wrap gap-2">
          <div>
            <span className="font-display font-semibold text-ink-100">Client Quote &amp; Commercial Pricing</span>
            <span className="ml-2 text-[11px] font-normal text-ink-400">Materials + labor + CNC machining + discount &amp; VAT. Margins stay private on PDF by default.</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-[4px] border border-slate-300 dark:border-white/[0.12] overflow-hidden text-[11px]">
              {(["en", "ar", "both"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setQuoteLang(lang)}
                  className={`px-2 py-1 font-medium transition-colors ${
                    quoteLang === lang
                      ? "bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950"
                      : "text-ink-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  {lang === "en" ? "EN" : lang === "ar" ? "AR RTL" : "Both"}
                </button>
              ))}
            </div>
            <Btn size="sm" variant="ok" onClick={() => exportClientQuote(true)}>
              <Printer size={13} /> Print Client Quote PDF
            </Btn>
            <Btn size="sm" onClick={() => exportClientQuote(false)}>
              <FileText size={13} /> Save HTML
            </Btn>
            <Btn size="sm" variant="ghost" onClick={exportLegacyClientQuote} title="Print full itemized visual quote">
              Full Itemized
            </Btn>
            <Btn
              size="sm"
              variant="primary"
              disabled={approvalBusy || cabinets.length === 0}
              title="Create a secure read-only approval link for the client (no internal costs or margins exposed)"
              onClick={() => {
                const user = auth?.currentUser;
                if (!user) {
                  emitToast("Sign in with Google in the top bar first to publish a shareable client approval link.", "warn");
                  return;
                }
                setApprovalBusy(true);
                const customerName = customers?.find((c) => c.id === project?.customerId)?.name ?? undefined;
                const summaryItems = cabinets.map((c) => ({
                  label: c.name || c.type,
                  size: `${c.width}×${c.height}×${c.depth} mm`,
                  qty: c.qty ?? 1,
                }));
                void createQuoteApprovalLink(user, {
                  projectName: project?.name || "Untitled Project",
                  revisionLabel: quoteRevLabel.trim() || "Rev 1",
                  clientName: customerName,
                  currency,
                  subtotal: quotePricing.taxableSubtotal,
                  taxAmount: quotePricing.vatAmount,
                  grandTotal: quotePricing.grandTotal,
                  summaryItems,
                  notes: quoteNotes || undefined,
                  validDays: 14,
                })
                  .then((res) => {
                    setApprovalLink({ ...res, revoked: false });
                    setStoredLinks(
                      recordStoredQuoteLink({
                        token: res.token,
                        url: res.url,
                        projectName: project?.name || "Untitled Project",
                        revisionLabel: quoteRevLabel.trim() || "Rev 1",
                        clientName: customerName,
                        currency,
                        grandTotal: quotePricing.grandTotal,
                        expiresAtMs: res.expiresAtMs,
                        createdAtMs: Date.now(),
                        revoked: false,
                      }),
                    );
                    if (navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(res.url).catch(() => {});
                    }
                    emitToast("Client approval link created & copied to clipboard (internal margins excluded).", "ok");
                  })
                  .catch(() => {
                    emitToast("Could not publish approval link — check Cloud sign-in & connection.", "err");
                  })
                  .finally(() => setApprovalBusy(false));
              }}
            >
              <Link2 size={13} /> {approvalBusy ? "Publishing…" : "Share Approval Link"}
            </Btn>
          </div>
        </div>
        {approvalLink && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-500/10 px-4 py-2 text-[11px]">
            <div className="min-w-0 flex-1 truncate font-mono text-sky-900 dark:text-sky-100">
              {approvalLink.revoked ? (
                <span className="text-red-600 dark:text-red-300 font-semibold">REVOKED · </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">ACTIVE · </span>
              )}
              <span>{approvalLink.url}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Btn
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(approvalLink.url).catch(() => {});
                  emitToast("Copied client approval link.", "ok");
                }}
              >
                <Copy size={11} /> Copy
              </Btn>
              {!approvalLink.revoked && (
                <Btn
                  size="sm"
                  variant="warn"
                  onClick={() => {
                    void revokeQuoteApproval(approvalLink.token)
                      .then(() => {
                        setApprovalLink({ ...approvalLink, revoked: true });
                        setStoredLinks(markStoredQuoteLinkRevoked(approvalLink.token));
                        emitToast("Revoked client approval link.", "ok");
                      })
                      .catch(() => emitToast("Could not revoke link.", "err"));
                  }}
                >
                  Revoke
                </Btn>
              )}
            </div>
          </div>
        )}
        {storedLinks.length > 0 && (
          <div className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] px-4 py-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setShowStoredLinks((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left font-medium text-ink-300 hover:text-ink-100"
            >
              <span>Issued Approval Links ({storedLinks.length})</span>
              <span className="text-[10.5px] text-sky-700 dark:text-sky-300">
                {showStoredLinks ? "Hide" : "Manage"}
              </span>
            </button>
            {showStoredLinks && (
              <div className="mt-2 space-y-1.5 pb-1">
                {storedLinks.map((lnk) => {
                  const expired = !lnk.revoked && lnk.expiresAtMs <= Date.now();
                  const statusLabel = lnk.revoked ? "REVOKED" : expired ? "EXPIRED" : "ACTIVE";
                  const statusCls = lnk.revoked
                    ? "text-red-700 dark:text-red-300"
                    : expired
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-emerald-700 dark:text-emerald-300";
                  return (
                    <div
                      key={lnk.token}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-black/20 px-2.5 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-mono text-[10px] font-bold ${statusCls}`}>{statusLabel}</span>
                          <span className="font-semibold text-ink-100 truncate">{lnk.projectName}</span>
                          <span className="text-ink-400">· {lnk.revisionLabel}</span>
                          {lnk.clientName && <span className="text-ink-400">· {lnk.clientName}</span>}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-ink-400">
                          {formatBomMoney(lnk.grandTotal, lnk.currency)} · Exp {new Date(lnk.expiresAtMs).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Btn
                          size="sm"
                          onClick={() => {
                            void navigator.clipboard?.writeText(lnk.url).catch(() => {});
                            emitToast("Copied client approval link.", "ok");
                          }}
                        >
                          <Copy size={11} /> Copy
                        </Btn>
                        {!lnk.revoked && !expired && (
                          <Btn
                            size="sm"
                            variant="warn"
                            onClick={() => {
                              void revokeQuoteApproval(lnk.token)
                                .then(() => {
                                  setStoredLinks(markStoredQuoteLinkRevoked(lnk.token));
                                  if (approvalLink?.token === lnk.token) {
                                    setApprovalLink({ ...approvalLink, revoked: true });
                                  }
                                  emitToast("Revoked client approval link.", "ok");
                                })
                                .catch(() => emitToast("Could not revoke link.", "err"));
                            }}
                          >
                            Revoke
                          </Btn>
                        )}
                        <Btn
                          size="sm"
                          variant="ghost"
                          title="Remove from local list"
                          onClick={() => {
                            setStoredLinks(removeStoredQuoteLink(lnk.token));
                            emitToast("Removed link from local list.", "ok");
                          }}
                        >
                          <Trash2 size={11} />
                        </Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            <label className="text-[11px] font-medium text-ink-300">
              Markup (%)
              <input type="number" min={0} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteMarkupPct} onChange={(e) => setQuoteMarkupPct(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Labor (hrs)
              <input type="number" min={0} step={0.5} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteLaborHours} onChange={(e) => setQuoteLaborHours(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Labor rate ({currency}/h)
              <input type="number" min={0} step={5} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteLaborRate} onChange={(e) => setQuoteLaborRate(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              <span className="flex items-center justify-between gap-1">
                <span>CNC time (hrs)</span>
                {estimatedCncHours > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteCncHours(estimatedCncHours);
                      emitToast(`Auto-filled CNC run time: ${estimatedCncHours.toFixed(1)} hrs.`, "ok");
                    }}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 hover:underline dark:text-sky-300 whitespace-nowrap shrink-0"
                    title="Fill from estimated nested toolpath machining time"
                  >
                    <Clock size={10} /> Use {estimatedCncHours.toFixed(1)}h
                  </button>
                )}
              </span>
              <input type="number" min={0} step={0.1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteCncHours} onChange={(e) => setQuoteCncHours(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              CNC rate ({currency}/h)
              <input type="number" min={0} step={5} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteCncRate} onChange={(e) => setQuoteCncRate(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Delivery ({currency})
              <input type="number" min={0} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteDelivery} onChange={(e) => setQuoteDelivery(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Installation ({currency})
              <input type="number" min={0} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteInstall} onChange={(e) => setQuoteInstall(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Discount (%)
              <input type="number" min={0} max={100} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteDiscountPct} onChange={(e) => setQuoteDiscountPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              VAT / Tax (%)
              <input type="number" min={0} max={100} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteVatPct} onChange={(e) => setQuoteVatPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
            </label>
            <label className="text-[11px] font-medium text-ink-300">
              Validity (days)
              <input type="number" min={1} step={1} className="inp mt-1 w-full !rounded-[4px] font-mono tabular-nums" value={quoteValidDays} onChange={(e) => setQuoteValidDays(Math.max(1, Math.round(Number(e.target.value) || 14)))} />
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-[11.5px] text-ink-200 cursor-pointer">
            <input type="checkbox" className="chk" checked={showInternalOnPdf} onChange={(e) => setShowInternalOnPdf(e.target.checked)} />
            <span>Show internal cost &amp; profit margin breakdown on exported PDF (off by default for client privacy)</span>
          </label>
          <label className="block text-[11px] font-medium text-ink-300">
            Terms &amp; quote notes (optional)
            <textarea rows={2} className="inp mt-1 w-full !rounded-[4px] text-[12px]" placeholder="e.g., 50% deposit on sign-off, 14 business day lead time, warranty 2 years…" value={quoteNotes} onChange={(e) => setQuoteNotes(e.target.value)} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-sky-500/30 dark:border-sky-400/20 bg-sky-50 dark:bg-sky-400/[0.06] px-3 py-2 text-[12px]">
            <span className="text-ink-300 tabular-nums">
              Cost <strong className="font-mono">{formatBomMoney(quotePricing.internalCostTotal, currency)}</strong> · Profit <strong className="font-mono text-emerald-700 dark:text-emerald-300">{formatBomMoney(quotePricing.grossProfit, currency)}</strong> ({quotePricing.marginPct.toFixed(1)}%)
              {quotePricing.discountAmount > 0 && <> · Disc <strong className="font-mono">-{formatBomMoney(quotePricing.discountAmount, currency)}</strong></>}
              {quotePricing.vatAmount > 0 && <> · VAT <strong className="font-mono">{formatBomMoney(quotePricing.vatAmount, currency)}</strong></>}
            </span>
            <strong className="font-mono text-base font-bold text-sky-700 dark:text-sky-300 tabular-nums">
              Client Total: {formatBomMoney(quoteGrandTotal, currency)}
            </strong>
          </div>

          {/* Saved Quote Versions & Client Approval Status */}
          <div id="bom-revisions" className="border-t border-slate-200 dark:border-white/[0.08] pt-3 space-y-2 scroll-mt-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                Saved Quote Versions ({quoteRevisions.length})
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  className="inp !w-36 !py-1 !px-2 !rounded-[4px] text-[11px]"
                  placeholder={`Label (e.g. Rev ${quoteRevisions.length + 1})`}
                  value={quoteRevLabel}
                  onChange={(e) => setQuoteRevLabel(e.target.value)}
                />
                <Btn size="sm" variant="primary" onClick={saveQuoteVersion}>
                  <Save size={12} /> Save Version
                </Btn>
              </div>
            </div>
            {quoteRevisions.length > 0 && (
              <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                {quoteRevisions.map((rev) => (
                  <div key={rev.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11.5px]">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-semibold text-ink-100 truncate">{rev.label}</span>
                      <span className="text-[10.5px] text-ink-400 font-mono tabular-nums">
                        {new Date(rev.createdAtIso).toLocaleDateString()} · {formatBomMoney(rev.grandTotal, rev.currency)} · {rev.marginPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        aria-label={`Status for ${rev.label}`}
                        className="inp !w-auto !py-0.5 !px-1.5 !rounded-[4px] text-[10.5px] font-medium"
                        value={rev.status}
                        onChange={(e) => updateRevisionStatus(rev.id, e.target.value as QuoteRevisionStatus)}
                      >
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="approved">Approved</option>
                        <option value="declined">Declined</option>
                      </select>
                      <Btn size="sm" variant="ghost" onClick={() => loadQuoteVersion(rev)} title="Load snapshot into editor">
                        <RotateCcw size={11} /> Load
                      </Btn>
                      <Btn size="sm" variant="ghost" onClick={() => printQuoteVersion(rev)} title="Print this saved quote revision">
                        <Printer size={11} />
                      </Btn>
                      <Btn size="sm" variant="ghost" onClick={() => deleteQuoteVersion(rev.id)} title="Delete saved revision">
                        <Trash2 size={11} />
                      </Btn>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
