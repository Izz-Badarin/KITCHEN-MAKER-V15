import { Router, type NextFunction, type Request, type Response } from "express";
import type { Cabinet, RoomConfig, Settings } from "../../src/types.ts";
import { DEFAULT_SETTINGS, migrateCabinet, migrateSettings } from "../../src/lib/defaults.ts";
import { allParts, allPartsMerged, bandLengthMm, validateCabinet } from "../../src/lib/model.ts";
import { defaultManufacturingMethods, migrateRoomConfig } from "../../src/lib/polyboard.ts";
import { getRoomDimensions, getRoomPlacementIssues, findRoomPlacement } from "../../src/lib/roomPlanner.ts";
import { layoutCabs } from "../../src/lib/layout2d.ts";
import { nestParts } from "../../src/lib/nesting.ts";
import { buildSheetMachiningIR, postProcessorRegistry } from "../../src/lib/postProcessors.ts";
import { generateRoutedDoorToolpaths, ROUTED_DOOR_PRESETS, type RoutedDoorConfig } from "../../src/lib/routedDoors.ts";

const SERVER_BUILD_SIGNATURE = `${process.env.npm_package_version || "11.0.0"}-${Date.now().toString(36)}`;

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, hits] of buckets.entries()) {
      const recent = hits.filter((t) => t > cutoff);
      if (recent.length === 0) buckets.delete(key);
      else buckets.set(key, recent);
    }
  }, windowMs);
  timer.unref();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || "local";
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= maxRequests) {
      res.status(429).json({ error: "Too many requests — please wait a moment and retry." });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    next();
  };
}

export function createApiV1Router(): Router {
  const router = Router();
  const generalLimiter = createRateLimiter(120, 60_000);
  const heavyLimiter = createRateLimiter(20, 60_000);
  router.use(generalLimiter);

  router.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "cnc-cabinet-designer-api",
      version: "11.0.0",
      buildSignature: SERVER_BUILD_SIGNATURE,
      dialectsCount: postProcessorRegistry.listProfiles().length,
    });
  });

  // Feature 1: Parametric cabinet recalculation
  router.post("/cabinets/recalculate", (req, res) => {
    try {
      const body = req.body as { cabinet?: Cabinet; settings?: Partial<Settings> };
      if (!body?.cabinet || typeof body.cabinet !== "object") {
        res.status(400).json({ error: "Missing cabinet payload" });
        return;
      }
      const cab = migrateCabinet(body.cabinet);
      if (
        !Number.isFinite(cab.width) || cab.width < 50 || cab.width > 10000 ||
        !Number.isFinite(cab.height) || cab.height < 50 || cab.height > 10000 ||
        !Number.isFinite(cab.depth) || cab.depth < 50 || cab.depth > 10000
      ) {
        res.status(400).json({ error: "Cabinet dimensions must be between 50mm and 10000mm" });
        return;
      }
      const settings = body.settings ? migrateSettings(body.settings) : DEFAULT_SETTINGS;
      const parts = allParts([cab], settings);
      const issues = validateCabinet(cab, settings);
      res.json({
        cabinetId: cab.id,
        partCount: parts.reduce((sum, p) => sum + p.qty, 0),
        holeCount: parts.reduce((sum, p) => sum + p.qty * p.holes.length, 0),
        parts,
        issues,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Recalculation failed" });
    }
  });

  // Feature 2: Room planning & wall snapping
  router.post("/rooms/snap-place", (req, res) => {
    try {
      const body = req.body as { cabinet?: Cabinet; cabinets?: Cabinet[]; room?: RoomConfig; gridMm?: number };
      if (!body?.cabinet || typeof body.cabinet !== "object") {
        res.status(400).json({ error: "Missing candidate cabinet" });
        return;
      }
      const room = migrateRoomConfig(body.room);
      const existing = Array.isArray(body.cabinets) ? body.cabinets.slice(0, 250).map(migrateCabinet) : [];
      const candidate = migrateCabinet(body.cabinet);
      const grid = Math.max(10, Math.min(250, Number(body.gridMm ?? 50) || 50));
      const placement = findRoomPlacement(candidate, existing, room, grid);
      const dims = getRoomDimensions(room);
      const issues = getRoomPlacementIssues([...existing, { ...candidate, plan: { x: placement.x, z: placement.z } }], room);
      res.json({
        roomDimensions: dims,
        placement,
        issues,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Room placement failed" });
    }
  });

  // Feature 3: 2D orthographic & 3D scene bounds
  router.post("/views/orthographic", (req, res) => {
    try {
      const body = req.body as { cabinets?: Cabinet[]; settings?: Partial<Settings> };
      const cabinets = Array.isArray(body?.cabinets) ? body.cabinets.slice(0, 250).map(migrateCabinet) : [];
      const settings = body?.settings ? migrateSettings(body.settings) : DEFAULT_SETTINGS;
      const runLayout = layoutCabs(cabinets);
      const parts = allParts(cabinets, settings);
      res.json({
        elevationItems: runLayout.map((item) => ({
          id: item.cab.id,
          name: item.cab.name,
          xMm: item.x,
          yMm: item.y,
          widthMm: item.cab.width,
          heightMm: item.cab.height,
          depthMm: item.cab.depth,
        })),
        totalParts: parts.reduce((acc, p) => acc + p.qty, 0),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "View calculation failed" });
    }
  });

  // Feature 4: Manufacturing methods catalog
  router.get("/methods", (_req, res) => {
    res.json({ methods: defaultManufacturingMethods() });
  });

  // Feature 5: Real-time Cut List generation
  router.post("/cut-list", (req, res) => {
    try {
      const body = req.body as { cabinets?: Cabinet[]; settings?: Partial<Settings> };
      const cabinets = Array.isArray(body?.cabinets) ? body.cabinets.slice(0, 250).map(migrateCabinet) : [];
      const settings = body?.settings ? migrateSettings(body.settings) : DEFAULT_SETTINGS;
      const merged = allPartsMerged(cabinets, settings);
      const totalParts = merged.reduce((s, p) => s + p.qty, 0);
      const totalAreaM2 = Math.round(merged.reduce((s, p) => s + (p.w * p.h * p.qty) / 1e6, 0) * 1000) / 1000;
      const totalBandingM = Math.round(merged.reduce((s, p) => s + (bandLengthMm(p) * p.qty) / 1000, 0) * 100) / 100;
      res.json({
        summary: { lineItems: merged.length, totalParts, totalAreaM2, totalBandingM },
        items: merged,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Cut list generation failed" });
    }
  });

  // CNC Post-Processors (175+ dialects)
  router.get("/cnc/dialects", (req, res) => {
    const q = String(req.query.q ?? "").trim().toLowerCase();
    const family = String(req.query.family ?? "").trim();
    const all = postProcessorRegistry.listProfiles();
    const filtered = all.filter((p) => {
      if (family && p.family !== family) return false;
      if (q && !`${p.vendor} ${p.model} ${p.fileExtension}`.toLowerCase().includes(q)) return false;
      return true;
    });
    res.json({ total: all.length, count: filtered.length, dialects: filtered });
  });

  router.post("/cnc/emit", heavyLimiter, (req, res) => {
    try {
      const body = req.body as {
        cabinets?: Cabinet[];
        settings?: Partial<Settings>;
        dialectId?: string;
        sheetIndex?: number;
        side?: "front" | "back";
      };
      const cabinets = Array.isArray(body?.cabinets) ? body.cabinets.slice(0, 250).map(migrateCabinet) : [];
      const settings = body?.settings ? migrateSettings(body.settings) : DEFAULT_SETTINGS;
      const dialectId = body?.dialectId || "syntec-industrial-atc-syntec-6ma-atc";
      const side = body?.side === "back" ? "back" : "front";

      if (
        body?.sheetIndex !== undefined &&
        (typeof body.sheetIndex !== "number" || !Number.isInteger(body.sheetIndex) || body.sheetIndex < 0)
      ) {
        res.status(400).json({ error: "sheetIndex must be a non-negative integer" });
        return;
      }

      const parts = allParts(cabinets, settings);
      const groups = nestParts(parts, settings);
      const allSheets = groups.flatMap((g) => g.sheets);
      if (allSheets.length === 0) {
        res.status(400).json({ error: "No nested sheets available for CNC emission" });
        return;
      }
      const idx = body?.sheetIndex ?? 0;
      const targetSheet = allSheets[idx];
      if (!targetSheet) {
        res.status(400).json({ error: `sheetIndex ${idx} out of range (0..${allSheets.length - 1})` });
        return;
      }
      const ir = buildSheetMachiningIR(targetSheet, settings, side);
      const compiled = postProcessorRegistry.emit(ir, dialectId);
      res.json({
        dialect: compiled.profile,
        side,
        sheetIndex: targetSheet.index,
        estimatedCycleSec: ir.estimatedCycleSec,
        lineCount: compiled.lineCount,
        program: compiled.content,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Post-processor emission failed" });
    }
  });

  // Routed Door Library preview
  router.get("/doors/presets", (_req, res) => {
    res.json({ presets: ROUTED_DOOR_PRESETS });
  });

  router.post("/doors/routed-preview", (req, res) => {
    const body = req.body as { widthMm?: unknown; heightMm?: unknown; thicknessMm?: unknown; config?: RoutedDoorConfig };
    const rawW = body?.widthMm === undefined ? 450 : Number(body.widthMm);
    const rawH = body?.heightMm === undefined ? 716 : Number(body.heightMm);
    const rawThk = body?.thicknessMm === undefined ? 19 : Number(body.thicknessMm);
    if (!Number.isFinite(rawW) || !Number.isFinite(rawH) || !Number.isFinite(rawThk)) {
      res.status(400).json({ error: "widthMm, heightMm, and thicknessMm must be finite numbers" });
      return;
    }
    const w = Math.max(80, Math.min(2400, rawW));
    const h = Math.max(80, Math.min(2800, rawH));
    const thk = Math.max(12, Math.min(40, rawThk));
    const cfg: RoutedDoorConfig = body?.config && typeof body.config === "object" ? body.config : ROUTED_DOOR_PRESETS[1].defaults;
    const toolpaths = generateRoutedDoorToolpaths(w, h, thk, cfg);
    res.json({ widthMm: w, heightMm: h, thicknessMm: thk, toolpaths });
  });

  return router;
}
