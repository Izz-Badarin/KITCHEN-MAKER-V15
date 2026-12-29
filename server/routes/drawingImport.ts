import { Router, type NextFunction, type Request, type Response } from "express";
import { getGeminiClient } from "../lib/geminiClient.ts";

const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_CHARS = 22_000_000; // ~16.5 MB binary

const DRAWING_ANALYSIS_MODEL = "gemini-helium";

const SYSTEM_INSTRUCTION = `You are a precision architectural millwork and kitchen drawing analyst.
Analyze the provided 2D architectural elevation, floor plan, or section drawing of a kitchen or wardrobe and return a structured JSON extraction of every cabinet, dimension chain, and annotation.

CRITICAL RULES:
1. ENGLISH OUTPUT ONLY: If the drawing contains Hebrew, Arabic, or any non-English annotations, TRANSLATE every cabinet name, note, material name, door description, and appliance label into clear English (for example: "מגירות" -> "Drawers", "מדפים" -> "Shelves", "קלפה" -> "Lift-Up Door", "דלתות זכוכית" -> "Glass Doors", "ארון כיור" -> "Sink Cabinet", "ארון מזווה" -> "Pantry Cabinet", "תנור" -> "Built-in Oven", "מיקרוגל" -> "Microwave", "צוקל" -> "Toe Kick", "סגירה" -> "Filler / Closing Panel"). Place the raw verbatim source text ONLY in "originalLabel" for traceability.
2. NEVER INVENT MISSING DIMENSIONS: If width, height, or depth is not printed or clearly readable on this specific drawing page, return null for that number and add a short English warning. Do NOT assume standard depths (like 560 or 350 mm) when depth is not written on the page.
3. DISTINGUISH UNITS ACCURATELY: Report the exact numeric values printed on the drawing in "width", "height", "depth" along with "unit" ("mm", "cm", "m", or "unknown"). Do NOT silently guess between cm and mm — if units are omitted or unclear, set "unit": "unknown".
4. EXTRACT INTERNAL COMPONENTS CAREFULLY: Count exact drawers (and list drawerHeightsMm if annotated), shelves (and list shelfPositionsMm from bottom if annotated), fixed shelves, vertical dividers, doors (none, single, double, sliding, glass, lift-up), and appliance openings (Built-in Oven, Microwave, Fridge, Dishwasher, Sink, Cooktop, Range Hood).
5. BOUNDING BOXES: For every cabinet, provide normalized 0..1 bounding box coordinates { x, y, w, h } relative to the top-left corner of the image so the user can click it directly on the drawing.
6. DIMENSION CHAINS: Extract overall wall/run width lines, filler/closing panel widths, and appliance gap widths separately so the app can verify math (sum of cabinets + fillers + gaps vs overall wall width).
7. MULTI-VIEW CONSISTENCY: If knownDrawingIds are provided from earlier pages of the same project and you see the exact same cabinet ID on this view (e.g., C01 on plan matching C01 on elevation), reuse the exact same drawingId so the app merges them instead of duplicating.
8. Order cabinets left-to-right per wall with 0-based "orderIndex". Mark upper/wall-mounted units with "isUpper": true.`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    viewKind: {
      type: "string",
      enum: ["elevation", "plan", "section", "detail", "unknown"],
    },
    wallLabel: {
      type: "string",
      description: "Detected wall name in English, e.g. 'Wall A', 'Main Kitchen Wall', 'Left Wall'.",
    },
    detectedUnit: {
      type: "string",
      enum: ["mm", "cm", "m", "unknown"],
    },
    pageSummary: {
      type: "string",
      description: "Concise 1-2 sentence English summary of what this drawing sheet shows.",
    },
    cabinets: {
      type: "array",
      items: {
        type: "object",
        properties: {
          drawingId: { type: "string", description: "Cabinet ID printed on drawing or C01, C02, W01..." },
          name: { type: "string", description: "Short English name describing this cabinet." },
          originalLabel: { type: "string", description: "Raw verbatim text from the drawing if present." },
          cabinetType: {
            type: "string",
            enum: [
              "custom",
              "base",
              "wall",
              "tall",
              "cornerBase",
              "cornerWall",
              "baseDoorFixed",
              "doorBase",
              "sinkBase",
              "cooktopBase",
              "openWall",
              "fridgeHousing",
              "L",
              "C",
            ],
          },
          width: { type: "number", nullable: true },
          height: { type: "number", nullable: true },
          depth: { type: "number", nullable: true },
          unit: { type: "string", enum: ["mm", "cm", "m", "unknown"] },
          qty: { type: "integer" },
          wallLabel: { type: "string" },
          orderIndex: { type: "integer" },
          gapBeforeMm: { type: "number", nullable: true },
          elevationMm: { type: "number", nullable: true },
          isUpper: { type: "boolean" },
          hasToeKick: { type: "boolean" },
          toeKickHeightMm: { type: "number", nullable: true },
          drawerCount: { type: "integer" },
          drawerHeightsMm: { type: "array", items: { type: "number" } },
          shelfCount: { type: "integer" },
          fixedShelfCount: { type: "integer" },
          shelfPositionsMm: { type: "array", items: { type: "number" } },
          dividerCount: { type: "integer" },
          doorKind: {
            type: "string",
            enum: ["none", "single", "double", "sliding", "glass", "lift-up"],
          },
          doorSwing: { type: "string", enum: ["left", "right"] },
          applianceNote: { type: "string" },
          materialName: { type: "string" },
          thicknessMm: { type: "number", nullable: true },
          confidence: { type: "number", description: "0.0 to 1.0 confidence in extraction accuracy." },
          warnings: { type: "array", items: { type: "string" } },
          notes: { type: "string" },
          box: {
            type: "object",
            properties: {
              x: { type: "number" },
              y: { type: "number" },
              w: { type: "number" },
              h: { type: "number" },
            },
            required: ["x", "y", "w", "h"],
          },
        },
        required: [
          "drawingId",
          "name",
          "cabinetType",
          "unit",
          "isUpper",
          "drawerCount",
          "shelfCount",
          "dividerCount",
          "doorKind",
          "confidence",
          "box",
        ],
      },
    },
    dimensionChains: {
      type: "array",
      items: {
        type: "object",
        properties: {
          wallLabel: { type: "string" },
          label: { type: "string" },
          overallWidth: { type: "number", nullable: true },
          unit: { type: "string", enum: ["mm", "cm", "m", "unknown"] },
          fillerWidths: { type: "array", items: { type: "number" } },
          gapWidths: { type: "array", items: { type: "number" } },
          cabinetDrawingIds: { type: "array", items: { type: "string" } },
          note: { type: "string" },
        },
        required: ["wallLabel", "label", "unit", "cabinetDrawingIds"],
      },
    },
  },
  required: ["viewKind", "wallLabel", "detectedUnit", "pageSummary", "cabinets", "dimensionChains"],
};

function createAnalyzeRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, hits] of buckets.entries()) {
      const recent = hits.filter((t) => t > cutoff);
      if (recent.length === 0) buckets.delete(k);
      else buckets.set(k, recent);
    }
  }, windowMs);
  timer.unref();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || "local";
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((t) => t > now - windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({ error: "Too many drawing analysis requests. Wait a moment and retry." });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    next();
  };
}

function parseDataUrl(dataUrl: string, fallbackMime?: string): { mimeType: string; base64: string } | null {
  const trimmed = dataUrl.trim();
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  if (match) {
    return { mimeType: match[1], base64: match[2].replace(/\s+/g, "") };
  }
  if (fallbackMime && ALLOWED_MIMES.has(fallbackMime) && /^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
    return { mimeType: fallbackMime, base64: trimmed.replace(/\s+/g, "") };
  }
  return null;
}

function extractStatusAndMessage(err: unknown): { status: number; message: string; retryable: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  const obj = err as { status?: number; code?: string | number } | null;
  const code = typeof obj?.status === "number" ? obj.status : 0;

  if (code === 403 || /PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: "API permission denied. Please verify the API key in Settings > Secrets.",
      retryable: false,
    };
  }
  if (code === 400 && /API_KEY_INVALID|invalid api key/i.test(raw)) {
    return {
      status: 400,
      message: "Invalid API key. Please check your key in Settings > Secrets.",
      retryable: false,
    };
  }
  if (code === 429 || /RESOURCE_EXHAUSTED|rate limit|quota/i.test(raw)) {
    return {
      status: 429,
      message: "AI analysis quota or rate limit reached. Please retry in a moment or check Settings > Secrets.",
      retryable: true,
    };
  }
  if (code === 404 || /NOT_FOUND/i.test(raw)) {
    return {
      status: 502,
      message: `Drawing analysis model (${DRAWING_ANALYSIS_MODEL}) was not found.`,
      retryable: false,
    };
  }
  if (code >= 500 || /ETIMEDOUT|ECONNRESET|fetch failed|overloaded|unavailable/i.test(raw)) {
    return {
      status: 503,
      message: "The drawing analysis service is temporarily unavailable. Please retry.",
      retryable: true,
    };
  }
  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: raw || "Drawing analysis failed.",
    retryable: false,
  };
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export function createDrawingImportRouter(): Router {
  const router = Router();
  router.use(createAnalyzeRateLimiter(12, 60_000));

  router.post("/analyze", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Drawing analysis is unavailable because no API key is configured in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      imageDataUrl?: string;
      mimeType?: string;
      fileName?: string;
      pageIndex?: number;
      viewHint?: string;
      wallHint?: string;
      knownDrawingIds?: string[];
    };

    if (!body?.imageDataUrl || typeof body.imageDataUrl !== "string") {
      res.status(400).json({ error: "Missing drawing image payload." });
      return;
    }

    if (body.imageDataUrl.length > MAX_BASE64_CHARS) {
      res.status(413).json({ error: "Drawing image is too large (max ~16 MB per page)." });
      return;
    }

    const parsed = parseDataUrl(body.imageDataUrl, body.mimeType);
    if (!parsed || !ALLOWED_MIMES.has(parsed.mimeType)) {
      res.status(400).json({ error: "Unsupported image format. Upload PDF, PNG, JPG, or WebP." });
      return;
    }

    const safeFileName = typeof body.fileName === "string" ? body.fileName.slice(0, 120) : "drawing.png";
    const safePage = Number.isFinite(body.pageIndex) ? Math.max(1, Math.min(99, Math.round(body.pageIndex! + 1))) : 1;
    const safeViewHint = typeof body.viewHint === "string" ? body.viewHint.slice(0, 32) : "";
    const safeWallHint = typeof body.wallHint === "string" ? body.wallHint.slice(0, 60) : "";
    const knownIds = Array.isArray(body.knownDrawingIds)
      ? body.knownDrawingIds.filter((s): s is string => typeof s === "string").slice(0, 80)
      : [];

    const promptParts = [
      `Analyze architectural drawing "${safeFileName}" (page ${safePage}).`,
      safeViewHint && safeViewHint !== "unknown" ? `Expected view type: ${safeViewHint}.` : "",
      safeWallHint ? `Suggested wall label: ${safeWallHint}.` : "",
      knownIds.length > 0
        ? `Previously detected cabinet IDs on earlier pages of this same project (reuse exact ID if same cabinet appears here): ${knownIds.join(", ")}.`
        : "",
      "Extract all cabinets, bounding boxes, internal drawers/shelves/dividers/doors, appliance openings, materials, and dimension chains. Translate all Hebrew/Arabic annotations to English, preserving raw source text only in originalLabel. Never invent missing dimensions — use null.",
    ].filter(Boolean);

    const maxAttempts = 3;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model: DRAWING_ANALYSIS_MODEL,
          system_instruction: SYSTEM_INSTRUCTION,
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: RESPONSE_SCHEMA,
          },
          input: [
            {
              type: "image",
              mime_type: parsed.mimeType,
              data: parsed.base64,
            },
            {
              type: "text",
              text: promptParts.join(" "),
            },
          ],
        });

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          res.status(502).json({ error: "The analysis returned an empty response. Please retry." });
          return;
        }

        let json: unknown;
        try {
          json = JSON.parse(rawText);
        } catch {
          const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(rawText);
          if (fenced) {
            json = JSON.parse(fenced[1].trim());
          } else {
            throw new Error("Could not parse structured JSON from drawing analysis.");
          }
        }

        if (!json || typeof json !== "object") {
          res.status(502).json({ error: "Invalid drawing analysis payload received." });
          return;
        }

        const payload = json as {
          viewKind?: string;
          wallLabel?: string;
          detectedUnit?: string;
          pageSummary?: string;
          cabinets?: unknown[];
          dimensionChains?: unknown[];
        };

        res.json({
          ok: true,
          model: DRAWING_ANALYSIS_MODEL,
          viewKind: payload.viewKind ?? "unknown",
          wallLabel: typeof payload.wallLabel === "string" ? payload.wallLabel : safeWallHint || "Wall A",
          detectedUnit: payload.detectedUnit ?? "unknown",
          pageSummary: typeof payload.pageSummary === "string" ? payload.pageSummary : "",
          cabinets: Array.isArray(payload.cabinets) ? payload.cabinets : [],
          dimensionChains: Array.isArray(payload.dimensionChains) ? payload.dimensionChains : [],
        });
        return;
      } catch (err) {
        lastError = err;
        const mapped = extractStatusAndMessage(err);
        if (!mapped.retryable || attempt === maxAttempts) {
          res.status(mapped.status).json({ error: mapped.message });
          return;
        }
        await sleep(500 * Math.pow(2, attempt - 1));
      }
    }

    const fallback = extractStatusAndMessage(lastError);
    res.status(fallback.status).json({ error: fallback.message });
  });

  return router;
}
