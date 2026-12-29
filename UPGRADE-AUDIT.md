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

- **[FIXED] 3 failing regression tests & 3 orphaned suites missing from `npm test`** (*Geometry & Quality*)
  - `test:hardware` still expected legacy `55mm` kitchen last-drawer offset (`275` / `55` vs `45mm` default `265` / `45`), `test:cutouts` expected legacy multi-ring `[2, 5]` on holes `<= 2× tool diameter` (now single-orbit `[5]`), and `test:criticalUpgrade` expected side-cover `+8mm ovh` format on a `top-cover` (now `F8/B0`). In addition, `test:assembly`, `test:criticalUpgrade`, and `test:assemblyQa` were omitted from the master `npm test` script.
  - **Status**: Fixed — updated stale test assertions (preserving single-orbit and adding multi-ring Ø26mm coverage), aligned UI placeholder fallbacks to `45mm`, and wired all 42 suites into `npm test`.

- **[FIXED] Windows EXE missing icon/metadata, unused reference dumps & space-laden names** (*Build & Release*)
  - `electron-builder.yml` omitted `build/icon.ico`/`build/icon.png` from runtime `files:`, copied 1.7 MB of `dist/assets/aistudio/` dev dumps into the EXE, set `signAndEditExecutable: false` (which skipped icon & version metadata embedding even when unsigned), and used spaces in installer filenames.
  - **Status**: Fixed — bundled runtime icons, excluded `dist/assets/aistudio/**/*`, switched to `signExecutable: false` so icons/metadata are embedded while skipping code signing, and adopted clean hyphenated filenames.

- **[FIXED] Electron 45 runtime bugs & load-error recovery** (*Desktop & Security*)
  - `electron/main.cjs` used the deprecated positional `console-message` listener, reloaded the `data:text/html` error page on Reload click, triggered crash UI on non-main-frame or aborted loads, did not guard off-screen window restore coordinates, and allowed arbitrary `http/https` URLs in `setWindowOpenHandler`.
  - **Status**: Fixed — migrated to structured `console-message` event details with legacy fallback, wired `cnc-retry://reload` to reload the real workspace, scoped `did-fail-load` to main-frame non-aborted errors, added display-bounds validation on window restore, guarded `spawn` errors during updates, and restricted `setWindowOpenHandler` to the official GitHub host allowlist.

- **[FIXED] Local & CI Windows EXE builder hardening** (*Build & Release*)
  - `build-windows-exe.bat` ran `npm install` after bumping version, lacked strict TypeScript validation, and used inline `node -e` quoting. `.github/workflows/build-windows-exe.yml` skipped tests by default and ignored failures.
  - **Status**: Fixed — added cross-platform `scripts/stamp-build-info.mjs`, reordered `build-windows-exe.bat` with `npm run lint` and icon verification, and defaulted GitHub Actions CI to run all 42 suites and fail on regressions.

- **[FIXED] True in-place Windows self-updater (no duplicate EXEs)** (*Desktop & Security*)
  - Previously, Portable updates downloaded to `Downloads` and launched a duplicate copy alongside the original EXE, and Setup updates ran interactively without rollback protection or temp cleanup.
  - **Status**: Fixed — both Setup and Portable now download strictly to OS temp, verify SHA-256 and target folder writability before quitting, swap/upgrade silently in place via an env-var-driven PowerShell helper with rollback backup, delete temp files and backups after verified startup, and show a confirmation or rollback toast.

- **[FIXED] One-click automatic updater & commit-SHA release detection** (*Desktop & Security*)
  - Locally bumped versions (e.g., `v12.0.1` `Build: local`) previously hid published `v12.0.0-build.N` releases, prereleases were missed by `/releases/latest`, and updating required multiple clicks or showed `"Build EXE"` prompts while GitHub was building.
  - **Status**: Fixed — scans recent releases including prereleases, matches embedded `Build Commit` SHA alongside semver, shows **Preparing update…** with automatic 60-second background polling until ready, and runs download → SHA-256 verify → in-place replace → relaunch from one **Update App** button.

- **[FIXED] Cut-bit + 0.01 mm clearance guard when moving parts** (*Geometry & Quality*)
  - Manual part moves, snapping, and Pull-Inside rounded coordinates to `0.1 mm` (truncating `4.01 mm` to `4.00 mm`), and placement audits allowed `0.15 mm` slack below required clearance.
  - **Status**: Fixed — enforced `max(clearance, bitDiameter + 0.01 mm)` across all drags, nudges, coordinate edits, rotations, snaps, and Pull-Inside actions in both CNC Output and Sheet Simulation with `0.01 mm` precision and strict `0.001 mm` audit tolerance.

- **[OPEN] Unsigned Windows executables trigger SmartScreen warnings** (*Desktop & Security*)
  - `electron-builder.yml` sets `signExecutable: false`, so Windows Defender SmartScreen may show an "Unknown publisher" warning when running downloaded EXEs.
  - **Next step**: Add a code-signing certificate via GitHub Actions secrets before distributing broadly outside your own shop PCs.

- **[FIXED] Commit `package-lock.json` for deterministic CI installs** (*Build & Release*)
  - **Status**: Fixed — generated `package-lock.json` and switched `.github/workflows/build-windows-exe.yml` to run deterministic `npm ci --no-audit --no-fund --prefer-offline` with lockfile caching.

## Planned / Future

- **[OPEN] Optional signed silent background auto-updater & macOS/Linux builds** (*Desktop & Security*)
  - Today, updates check silently when online (15-min cooldown) and install in place on click from **Settings → Updates & Audit** (preserving 100% offline/plane-mode behavior) with SHA-256 verification and rollback backup for both Setup and Portable.
  - **Next step**: Consider `electron-updater` and macOS/Linux release targets if code signing is added later.
