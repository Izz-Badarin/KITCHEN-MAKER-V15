import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { createApiV1Router } from "./server/routes/apiV1.ts";
import { createDrawingImportRouter } from "./server/routes/drawingImport.ts";
import { attachWebSocketSyncHub } from "./server/ws/syncHub.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliFlag(flag: string): string | undefined {
  const args = process.argv.slice(2);
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) return args[idx + 1];
  const prefix = `${flag}=`;
  const match = args.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

async function startServer() {
  const app = express();
  const parsedPort = Number(readCliFlag("--port") ?? process.env.PORT ?? 3000);
  const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
  const HOST = readCliFlag("--host") ?? process.env.HOST ?? "0.0.0.0";

  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  // Higher JSON body limit scoped strictly to rasterized architectural drawing pages
  app.use("/api/v1/drawing", express.json({ limit: "25mb" }), createDrawingImportRouter());
  app.use(express.json({ limit: "8mb" }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON request body" });
      return;
    }
    next(err);
  });

  // Safe hardcoded download for generated remaining-parts JSON
  app.get("/api/download/group-2-remaining", (_req, res) => {
    const fileName = "GROUP_2_S45_S49_REMAINING.json";
    const candidates = [
      path.resolve(__dirname, "public", "assets", "aistudio", fileName),
      path.resolve(__dirname, "dist", "assets", "aistudio", fileName),
    ];
    res.download(candidates[0], fileName, (err) => {
      if (err && !res.headersSent) {
        res.download(candidates[1], fileName, (err2) => {
          if (err2 && !res.headersSent) {
            res.status(404).json({ error: "Remaining parts JSON not found" });
          }
        });
      }
    });
  });

  // Modular domain API router
  app.use("/api/v1", createApiV1Router());
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  const httpServer = http.createServer(app);
  const wss = attachWebSocketSyncHub(httpServer);

  let viteClose: (() => Promise<void>) | null = null;
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: "spa",
    });
    viteClose = () => vite.close();
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (base === "index.html" || base === "sw.js" || base === "manifest.webmanifest") {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if ((req.method !== "GET" && req.method !== "HEAD") || req.path.startsWith("/api/")) {
        return next();
      }
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[CNC-PRO] Received ${signal}, shutting down cleanly...`);
    wss.close();
    const finish = () => process.exit(0);
    const forceTimer = setTimeout(finish, 4000);
    forceTimer.unref();
    httpServer.close(() => {
      if (viteClose) {
        void viteClose().finally(finish);
      } else {
        finish();
      }
    });
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));

  httpServer.on("error", (err) => {
    console.error("[CNC-PRO] HTTP server error:", err);
    process.exit(1);
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`[CNC-PRO] Full-stack CAD/CAM server listening on http://${HOST}:${PORT}`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("[CNC-PRO] Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[CNC-PRO] Uncaught exception:", err);
  process.exit(1);
});

startServer().catch((err) => {
  console.error("[CNC-PRO] Failed to start server:", err);
  process.exit(1);
});
