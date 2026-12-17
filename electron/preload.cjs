const { contextBridge } = require("electron");

const versionArg = process.argv.find((arg) => arg.startsWith("--cnc-app-version="));
const version = versionArg ? versionArg.slice("--cnc-app-version=".length) : "11.0.0";

contextBridge.exposeInMainWorld("cncDesktop", {
  isDesktop: true,
  platform: process.platform,
  version,
});
