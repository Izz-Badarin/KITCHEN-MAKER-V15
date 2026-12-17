import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const indexFile = path.join(distDir, "index.html");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".woff2": "font/woff2",
};

const shouldOpen = process.argv.includes("--open");
const host = "127.0.0.1";
const preferredPort = Number(process.env.PORT) || 4173;

function openBrowser(url) {
  try {
    if (process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore", windowsHide: true }).unref();
    } else if (process.platform === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    } else {
      spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
    }
  } catch {
    // User can always copy/open the printed URL manually.
  }
}

function checkExistingServer(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host, port, path: "/manifest.webmanifest", timeout: 800 },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          if (body.length < 4096) body += chunk;
        });
        res.on("end", () => {
          resolve(res.statusCode === 200 && body.includes("CNC Cabinet Designer Pro"));
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

function createStaticServer() {
  return http.createServer((req, res) => {
    if (!req.url || (req.method !== "GET" && req.method !== "HEAD")) {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    let reqPath = "/";
    try {
      reqPath = decodeURIComponent(req.url.split("?")[0] || "/");
    } catch {
      res.writeHead(400);
      res.end("Bad Request");
      return;
    }

    if (reqPath === "/") reqPath = "/index.html";
    const safeRelative = reqPath.replace(/^\/+/, "");
    let filePath = path.resolve(distDir, safeRelative);

    // Prevent path traversal outside distDir
    if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = indexFile;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const isVolatile = filePath === indexFile || path.basename(filePath) === "sw.js";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": isVolatile ? "no-cache" : "public, max-age=86400",
    });

    if (req.method === "HEAD") {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) res.writeHead(500);
      res.end("Read error");
    });
    stream.pipe(res);
  });
}

function tryListen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

async function main() {
  if (!fs.existsSync(indexFile)) {
    console.error("[ERROR] dist/index.html not found. Run `npm run build` first.");
    process.exit(1);
  }

  if (await checkExistingServer(preferredPort)) {
    const url = `http://${host}:${preferredPort}/`;
    console.log(`[OK] Offline app is already running at ${url}`);
    if (shouldOpen) openBrowser(url);
    process.exit(0);
  }

  const server = createStaticServer();
  let boundPort = null;

  for (let p = preferredPort; p <= preferredPort + 20; p++) {
    try {
      await tryListen(server, p);
      boundPort = p;
      break;
    } catch (err) {
      if (err && (err.code === "EADDRINUSE" || err.code === "EACCES")) continue;
      throw err;
    }
  }

  if (boundPort === null) {
    console.error("[ERROR] Could not bind a local port for the offline server.");
    process.exit(1);
  }

  const url = `http://${host}:${boundPort}/`;
  console.log("============================================================");
  console.log(" CNC Cabinet Designer Pro — Local Offline Server");
  console.log(` Running locally at: ${url}`);
  console.log(" Works 100% offline. Keep this window open while working.");
  console.log(" Press Ctrl+C (or close this window) to stop the server.");
  console.log("============================================================");

  if (shouldOpen) openBrowser(url);

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 500).unref();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[ERROR] Failed to start local offline server:", err);
  process.exit(1);
});
