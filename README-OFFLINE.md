# CNC Cabinet Designer Pro — Offline, Desktop EXE & Plane Mode Guide

This app is **100% offline-first**. No internet is required while you design: the 3D viewer generates procedural wood textures, nesting runs in an inline Web Worker, projects autosave locally (`localStorage` + IndexedDB fallback), and CSV/DXF/G-code exports are generated on your machine.

Plane mode: run the installed **Windows Desktop EXE**, the **Portable EXE** from a USB stick, or copy `dist/` to any shop PC and double-click `index.html`.

---

## Easiest options

### 1. Windows Desktop EXE (recommended)
Download either the **Setup Installer** (upgrades in place, preserves all saved projects) or **Portable EXE** (no install needed) from **GitHub Releases**:

- **In-app Updates**: Open **Settings → Updates & Audit** (or **Help → Check & Update from GitHub...** in the desktop app) and click **Check GitHub for Updates**.
- Zero automatic background network requests — GitHub is only contacted when you click the button.
- Downloaded updates are verified against `SHA256SUMS.txt` when attached to the release before launching the installer.

To build locally on Windows, double-click **`build-windows-exe.bat`**. It bumps the patch version, stamps the current Git commit hash, installs dependencies, builds the offline bundle, generates the app icon, and outputs both `.exe` installers into `release/`.

### 2. Local offline browser launcher: `start-offline.bat`
Double-click **`start-offline.bat`**. It builds `dist/` if needed, starts a zero-dependency local server on `http://127.0.0.1:4173/`, and opens the app in your default browser with full PWA/IndexedDB support.

On macOS/Linux:
```sh
npm run build
npm run start:offline
```

---

## Manual build (for developers)

```sh
npm install
npm run build
```

The single-file offline bundle is generated at **`dist/index.html`** (JS + CSS + Web Worker inlined), alongside `manifest.webmanifest`, `sw.js`, and `icon.svg`.

---

## Current offline architecture & reliability

### Version & cache synchronization
- `scripts/bump-version.mjs` keeps `package.json`, `public/sw.js`, and `src/lib/appVersion.ts` (`APP_VERSION` & `OFFLINE_CACHE_VERSION`) synchronized together.
- In production web/PWA builds, the Service Worker uses network-first navigation with offline `index.html` fallback and cache-first assets scoped only to `cnc-*` caches.

### Storage & backups
- **Version migration**: older `cnc-cabinet-designer-pro-v*` keys are detected and migrated forward automatically without losing projects.
- **Quota handling**: when `localStorage` fills up (~5 MB), the app trims oldest backups and falls back to IndexedDB (`cnc-pro-db`).
- **Backup rotation**: saves rotating timestamped backups (5 local + 15 IndexedDB) alongside manual `.json` project export/import.
- **Autosave & error log**: debounced autosave with `beforeunload` dirty guard and a rolling 20 KB `cnc-error-log` viewable inside **Settings → Users & storage**.

### Desktop security & plane mode
- Electron runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- GitHub update downloads strictly allowlist official GitHub hosts and never run automatically on startup.
- Manifest colors match the default warm studio light palette (`#f1ede6` background, `#a85b14` accent).
- Hash-based share links (`#p=...`) and 3D PNG screenshots stored locally continue working completely offline.

---

## Live development

```sh
npm run dev
```

Starts the local full-stack dev server on `http://localhost:3000`.
