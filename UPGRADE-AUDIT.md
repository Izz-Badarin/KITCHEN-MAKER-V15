# Upgrade Audit — What Needs Upgrading

This checklist tracks real, verified items from inspecting the **CNC Cabinet Designer Pro** (`Izz-Badarin/KITCHEN-MAKER-V15`) repository. It mirrors the in-app **Settings → Updates & Audit** panel and is appended to every GitHub Release.

## Blockers (Fix First)

- **[OPEN] 2 failing kitchen drawer slide-hole Y assertions** (*Geometry & Quality*)
  - `npm run test:geometry` currently fails on:
    - `Bottom Kitchen`: slide-hole Y = `[58.5, 198.5, 448.5]` (expected `458.5`)
    - `Top Kitchen`: slide-hole Y = `[75, 215, 465]` (expected `475`)
  - **Next step**: Confirm the physical workshop slide-hole spec before changing any manufacturing geometry, then update either the model or the test expectation so CI passes cleanly.

- **[FIXED] GitHub Actions npm cache without `package-lock.json`** (*Build & Release*)
  - Previously, `.github/workflows/build-windows-exe.yml` enabled `cache: npm`, which aborted Windows builds when no lockfile was committed.
  - **Status**: Fixed — the workflow now detects whether `package-lock.json` exists and falls back to `npm install --no-audit --no-fund`.

## Recommended Upgrades

- **[FIXED] Publish Setup & Portable EXEs directly to GitHub Releases** (*Build & Release*)
  - Previously, EXEs were only attached to Releases on `v*` tag pushes; manual runs produced expiring artifacts only.
  - **Status**: Fixed — manual workflow runs and `v*` tags now publish both `.exe` files, `SHA256SUMS.txt`, and generated release notes directly to GitHub Releases.

- **[FIXED] Version bump script sync with in-app version badge** (*Build & Release*)
  - `scripts/bump-version.mjs` previously skipped `src/lib/appVersion.ts`.
  - **Status**: Fixed — `package.json`, `public/sw.js`, and `src/lib/appVersion.ts` now stay synchronized.

- **[OPEN] Unsigned Windows executables trigger SmartScreen warnings** (*Desktop & Security*)
  - `electron-builder.yml` sets `signAndEditExecutable: false`, so Windows may show an "Unknown publisher" warning when running downloaded EXEs.
  - **Next step**: Add a code-signing certificate via GitHub Actions secrets before distributing broadly outside your own shop PCs.

- **[OPEN] Commit `package-lock.json` for deterministic CI installs** (*Build & Release*)
  - **Next step**: Run `npm install` once locally, verify the build and tests, and commit `package-lock.json` so CI can use `npm ci` with caching enabled.

- **[OPEN] Electron renderer sandbox hardening** (*Desktop & Security*)
  - `electron/main.cjs` uses `contextIsolation: true` and `nodeIntegration: false`, with `sandbox: false`.
  - **Next step**: Verify preload compatibility and move to `sandbox: true`.

- **[OPEN] Outdated offline documentation & dark-only PWA manifest** (*Docs & Polish*)
  - `README-OFFLINE.md` still references legacy `v14` storage keys and `v2` SW notes while the app uses cache `v25`, and `public/manifest.webmanifest` uses dark `#070b12` colors while the app defaults to warm studio light mode.
  - **Next step**: Update `README-OFFLINE.md` and align manifest colors with the default theme.

## Planned / Future

- **[OPEN] Optional signed silent background auto-updater & macOS/Linux builds** (*Desktop & Security*)
  - Today, updates run strictly on click from **Settings → Updates & Audit** (preserving 100% offline/plane-mode behavior) with SHA-256 verification and safe in-place Setup handoff.
  - **Next step**: Consider `electron-updater` and macOS/Linux release targets if code signing is added later.
