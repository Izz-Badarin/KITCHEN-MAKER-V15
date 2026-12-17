import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";

const DEV_URL = process.env.ELECTRON_DEV_URL || "http://localhost:3000";

function isServerUp(url) {
  return new Promise((resolve) => {
    const req = http.get(url, () => resolve(true));
    req.on("error", () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp(url)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  let serverProc = null;
  const alreadyRunning = await isServerUp(DEV_URL);
  if (!alreadyRunning) {
    console.log("Starting local dev server for Electron...");
    serverProc = spawn("npx", ["tsx", "server.ts"], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    const ready = await waitForServer(DEV_URL);
    if (!ready) {
      console.error(`Timed out waiting for ${DEV_URL}`);
      serverProc.kill();
      process.exit(1);
    }
  }

  const electronBin = path.resolve(
    "node_modules",
    ".bin",
    process.platform === "win32" ? "electron.cmd" : "electron",
  );
  const child = spawn(electronBin, ["."], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ELECTRON_DEV_URL: DEV_URL },
  });

  child.on("close", (code) => {
    if (serverProc) serverProc.kill();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
