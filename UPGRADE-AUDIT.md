# Upgrade Audit — What Needs Upgrading

This checklist tracks real, verified items from inspecting the **CNC Cabinet Designer Pro** (`Izz-Badarin/KITCHEN-MAKER-V15`) repository. It mirrors the in-app **Settings → Updates & Audit** panel and is appended to every GitHub Release.

## Blockers (Fix First)

- **[FIXED] 2 failing kitchen drawer slide-hole Y assertions** (*Geometry & Quality*)
  - `tests/geometry.smoke.test.ts` still hardcoded the legacy `55mm` rear offset (`[58.5, 198.5, 458.5]` and `[75, 215, 475]`), whereas `src/lib/defaults.ts`, `src/three/scene.ts`, and fixtures all use `kitchenHoleLastOffset = 45mm`.
  - **Status**: Fixed — updated the 2 stale test assertions to `[58.5, 198.5, 448.5]` and `[75, 215, 465]` without altering any CNC drill output.

- **[FIXED] GitHub Actions npm cache without `package-lock.json`** (*Build & Release*)
  - Previously, `.github/workflows/build-windows-exe.yml` enabled `cache: npm`, which aborted Windows builds when no lockfile was committed.
  - **Status**: Fixed — the workflow now detects whether `package-lock.json` exists and falls back to `npm install --no-audit --no-fund`.

## Recommended Upgrades

- **[FIXED] Publish Setup & Portable EXEs directly to GitHub Releases** (*Build & Release*)
  - Previously, EXEs were only attached to Releases on `v*` tag pushes; manual runs produced expiring artifacts only.
  - **Status**: Fixed — manual workflow runs and `v*` tags now publish both `.exe` files, `SHA256SUMS.txt`, and generated release notes directly to GitHub Releases.

- **[FIXED] Version bump script sync & local build commit stamping** (*Build & Release*)
  - `scripts/bump-version.mjs` previously skipped `src/lib/appVersion.ts`, and local `build-windows-exe.bat` builds showed `(local)`.
  - **Status**: Fixed — `package.json`, `public/sw.js`, and `src/lib/appVersion.ts` stay synchronized, and `build-windows-exe.bat` now stamps the Git commit SHA when Git is available.

- **[FIXED] Electron renderer sandbox hardening** (*Desktop & Security*)
  - `electron/preload.cjs` uses only `contextBridge` and `ipcRenderer` with zero direct Node APIs.
  - **Status**: Fixed — enabled `sandbox: true` alongside `contextIsolation: true` and `nodeIntegration: false` in `electron/main.cjs`.

- **[FIXED] Outdated offline documentation & dark-only PWA manifest** (*Docs & Polish*)
  - **Status**: Fixed — refreshed `README-OFFLINE.md` to match current caching/storage/EXE update behavior and aligned `public/manifest.webmanifest` and `index.html` theme colors with the warm studio light default (`#f1ede6` / `#a85b14`).

- **[OPEN] Unsigned Windows executables trigger SmartScreen warnings** (*Desktop & Security*)
  - `electron-builder.yml` sets `signAndEditExecutable: false`, so Windows may show an "Unknown publisher" warning when running downloaded EXEs.
  - **Next step**: Add a code-signing certificate via GitHub Actions secrets before distributing broadly outside your own shop PCs.

- **[OPEN] Commit `package-lock.json` for deterministic CI installs** (*Build & Release*)
  - **Next step**: Run `npm install` once locally, verify the build and tests, and commit `package-lock.json` so CI can use `npm ci` with caching enabled.

## Planned / Future

- **[OPEN] Optional signed silent background auto-updater & macOS/Linux builds** (*Desktop & Security*)
  - Today, updates run strictly on click from **Settings → Updates & Audit** (preserving 100% offline/plane-mode behavior) with SHA-256 verification and safe in-place Setup handoff.
  - **Next step**: Consider `electron-updater` and macOS/Linux release targets if code signing is added later.
