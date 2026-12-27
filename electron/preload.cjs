const { contextBridge, ipcRenderer } = require("electron");

const readArg = (prefix, fallback) => {
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
};

const version = readArg("--cnc-app-version=", "15.0.0");
const buildCommit = readArg("--cnc-build-commit=", "local");
const isPortable = readArg("--cnc-is-portable=", "0") === "1";

contextBridge.exposeInMainWorld("cncDesktop", {
  isDesktop: true,
  platform: process.platform,
  version,
  buildCommit,
  isPortable,
  checkForUpdates: (opts) => ipcRenderer.invoke("cnc:update:check", opts),
  downloadUpdate: (payload) => ipcRenderer.invoke("cnc:update:download", payload),
  cancelUpdateDownload: () => ipcRenderer.invoke("cnc:update:cancel"),
  installUpdate: (payload) => ipcRenderer.invoke("cnc:update:install", payload),
  setInstallOnClose: (payload) => ipcRenderer.invoke("cnc:update:set-install-on-close", payload),
  getReadyUpdateState: () => ipcRenderer.invoke("cnc:update:get-ready-state"),
  openExternalSafe: (url) => ipcRenderer.invoke("cnc:open-external-safe", url),
  showItemInFolder: (filePath) => ipcRenderer.invoke("cnc:show-item-in-folder", filePath),
  consumePostUpdateStatus: () => ipcRenderer.invoke("cnc:update:consume-post-status"),
  onUpdateProgress: (cb) => {
    if (typeof cb !== "function") return () => {};
    const handler = (_event, data) => cb(data);
    ipcRenderer.on("cnc:update:progress", handler);
    return () => ipcRenderer.removeListener("cnc:update:progress", handler);
  },
  onUpdateReadyChanged: (cb) => {
    if (typeof cb !== "function") return () => {};
    const handler = (_event, data) => cb(data);
    ipcRenderer.on("cnc:update:ready-changed", handler);
    return () => ipcRenderer.removeListener("cnc:update:ready-changed", handler);
  },
  onPostUpdateStatus: (cb) => {
    if (typeof cb !== "function") return () => {};
    const handler = (_event, data) => cb(data);
    ipcRenderer.on("cnc:update:post-status", handler);
    return () => ipcRenderer.removeListener("cnc:update:post-status", handler);
  },
  onOpenUpdatesRequested: (cb) => {
    if (typeof cb !== "function") return () => {};
    const handler = () => cb();
    ipcRenderer.on("cnc:open-updates", handler);
    return () => ipcRenderer.removeListener("cnc:open-updates", handler);
  },
});
