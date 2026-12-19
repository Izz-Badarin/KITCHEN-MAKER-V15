const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const fs = require("fs");
const path = require("path");

const isDev = !!process.env.ELECTRON_DEV_URL;
const APP_TITLE = "CNC Cabinet Designer Pro";
const BG_COLOR = "#f1f5f9";

let mainWindow = null;

function getLogPath() {
  try {
    return path.join(app.getPath("userData"), "desktop.log");
  } catch {
    return path.join(process.cwd(), "desktop.log");
  }
}

function logDesktop(level, message) {
  try {
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    fs.appendFileSync(getLogPath(), line, "utf8");
  } catch {
    // ignore logging failures
  }
}

function getWindowStatePath() {
  return path.join(app.getPath("userData"), "window-state.json");
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      width: Number.isFinite(parsed.width) && parsed.width >= 800 ? parsed.width : 1440,
      height: Number.isFinite(parsed.height) && parsed.height >= 600 ? parsed.height : 900,
      x: Number.isFinite(parsed.x) ? parsed.x : undefined,
      y: Number.isFinite(parsed.y) ? parsed.y : undefined,
      isMaximized: !!parsed.isMaximized,
    };
  } catch {
    return { width: 1440, height: 900, isMaximized: false };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = win.getNormalBounds();
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({ ...bounds, isMaximized }, null, 2),
      "utf8",
    );
  } catch {
    // ignore state persistence errors
  }
}

function buildErrorHtml(title, detail) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(APP_TITLE)}</title>
<style>
  body { margin:0; font-family:"Segoe UI",Arial,sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; height:100vh; }
  .box { max-width:580px; padding:28px; border-radius:10px; background:#1e293b; border:1px solid #334155; }
  h1 { margin:0 0 10px; font-size:20px; }
  p { margin:0 0 12px; font-size:13px; line-height:1.55; color:#cbd5e1; }
  pre { margin:0 0 16px; padding:10px; border-radius:6px; background:#020617; color:#fca5a5; font-size:11px; overflow:auto; white-space:pre-wrap; }
  button { border:0; border-radius:6px; padding:8px 16px; background:#0284c7; color:#fff; font-weight:600; cursor:pointer; }
</style>
</head>
<body>
  <div class="box">
    <h1>${esc(title)}</h1>
    <p>CNC Cabinet Designer Pro hit an error while loading the workspace.</p>
    <pre>${esc(detail)}</pre>
    <p>Diagnostic log: <code>${esc(getLogPath())}</code></p>
    <button onclick="location.reload()">Reload</button>
  </div>
</body>
</html>`;
}

function showLoadFailure(win, title, detail) {
  if (!win || win.isDestroyed()) return;
  logDesktop("ERROR", `${title}: ${detail}`);
  const html = buildErrorHtml(title, detail);
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => {});
  if (!win.isVisible()) win.show();
}

function buildAppMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Reload Workspace",
          accelerator: "CmdOrCtrl+R",
          click: () => mainWindow?.webContents.reload(),
        },
        { type: "separator" },
        { role: "quit", label: "Exit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        ...(isDev ? [{ type: "separator" }, { role: "toggleDevTools" }] : []),
      ],
    },
    {
      label: "Window",
      submenu: [{ role: "minimize" }, { role: "zoom" }, { role: "close" }],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Toggle Developer Tools",
          accelerator: "F12",
          click: () => mainWindow?.webContents.toggleDevTools(),
        },
        {
          label: "Open Diagnostic Log",
          click: () => {
            const p = getLogPath();
            if (fs.existsSync(p)) shell.openPath(p).catch(() => {});
          },
        },
        { type: "separator" },
        {
          label: `About ${APP_TITLE}`,
          click: () => {
            dialog.showMessageBox(mainWindow ?? undefined, {
              type: "info",
              title: `About ${APP_TITLE}`,
              message: `${APP_TITLE} v${app.getVersion()}`,
              detail: `Saved projects and settings folder:\n${app.getPath("userData")}\n\nTo upgrade, run the newer Setup EXE directly over this install. All saved data is preserved.`,
              buttons: ["OK"],
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const state = loadWindowState();
  const iconCandidates = [
    path.join(__dirname, "..", "build", "icon.ico"),
    path.join(__dirname, "..", "build", "icon.png"),
  ];
  const iconPath = iconCandidates.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: BG_COLOR,
    show: false,
    autoHideMenuBar: true,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [`--cnc-app-version=${app.getVersion()}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  if (state.isMaximized) {
    mainWindow.maximize();
  }

  let shown = false;
  const ensureVisible = () => {
    if (shown || !mainWindow || mainWindow.isDestroyed()) return;
    shown = true;
    mainWindow.show();
  };

  // Show promptly on ready-to-show, or guarantee visibility after 2.5s so the app never hangs hidden
  const showFallbackTimer = setTimeout(ensureVisible, 2500);
  mainWindow.once("ready-to-show", () => {
    clearTimeout(showFallbackTimer);
    ensureVisible();
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    showLoadFailure(
      mainWindow,
      "Failed to load workspace",
      `Code ${errorCode}: ${errorDescription}\nURL: ${validatedURL}`,
    );
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    showLoadFailure(
      mainWindow,
      "Workspace renderer stopped",
      `Reason: ${details.reason}\nExit code: ${details.exitCode}`,
    );
  });

  mainWindow.webContents.on("console-message", (_event, level, message, line, sourceId) => {
    if (level >= 2) {
      logDesktop(level >= 3 ? "RENDERER-ERROR" : "RENDERER-WARN", `${message} (${sourceId}:${line})`);
    }
  });

  mainWindow.on("close", () => saveWindowState(mainWindow));
  mainWindow.on("closed", () => {
    clearTimeout(showFallbackTimer);
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  if (isDev) {
    logDesktop("INFO", `Loading dev URL: ${process.env.ELECTRON_DEV_URL}`);
    mainWindow.loadURL(process.env.ELECTRON_DEV_URL).catch((err) => {
      showLoadFailure(mainWindow, "Failed to connect to dev server", String(err));
    });
  } else {
    const distIndex = path.join(__dirname, "..", "dist", "index.html");
    logDesktop("INFO", `Loading offline bundle: ${distIndex} (v${app.getVersion()}, ${process.platform})`);
    if (!fs.existsSync(distIndex)) {
      showLoadFailure(
        mainWindow,
        "Missing offline build",
        `Could not find ${distIndex}.\nRun npm run build before packaging or launching the desktop app.`,
      );
      return;
    }
    mainWindow.loadFile(distIndex).catch((err) => {
      showLoadFailure(mainWindow, "Failed to open offline bundle", String(err));
    });
  }
}

process.on("uncaughtException", (err) => {
  logDesktop("FATAL", `uncaughtException: ${err && err.stack ? err.stack : String(err)}`);
});
process.on("unhandledRejection", (reason) => {
  logDesktop("FATAL", `unhandledRejection: ${String(reason)}`);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.cncworkbench.cabinetdesigner");
    buildAppMenu();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
