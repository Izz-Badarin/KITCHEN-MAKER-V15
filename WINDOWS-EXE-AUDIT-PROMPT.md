# Professional Audit & Windows EXE Build Prompt

Copy and paste the prompt below into any future engineering session whenever you want a complete audit, bug-fix pass, and verified Windows Setup + Portable EXE release pipeline for **CNC Cabinet Designer Pro**.

---

```text
Role: Act as a Principal Full-Stack, CAD/CAM & Electron Release Engineer.

Objective:
Perform a complete end-to-end audit of this CNC Cabinet Designer Pro repository, find every real bug across the web app, CAD/CAM core, Electron desktop shell, and Windows EXE packaging pipeline, fix every confirmed issue cleanly (without restyling or breaking existing CNC output or offline/plane-mode behavior), and verify everything before reporting back.

Constraints:
- Do NOT restyle the UI, rename the app, or remove working offline/plane-mode features.
- Never mask or ignore real test failures — inspect the root cause and fix code or stale test assertions accurately.
- Preserve all user data in localStorage/IndexedDB and keep Setup upgrades in place (`deleteAppDataOnUninstall: false`).
- Keep Electron hardened (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, strict HTTPS host allowlists, SHA-256 verification before launching downloaded updates).
- Keep both Windows EXE targets working: Setup Installer (NSIS, x64) and Portable single-file EXE (x64).

Audit & Execution Checklist:

1. Baseline Diagnostics (Read-Only First)
   - Verify package manager hygiene (npm only; remove stray yarn/pnpm/bun lockfiles).
   - Check `package.json` scripts to confirm EVERY `tests/*.test.ts` file is wired into `npm test`.
   - Run `npm run lint` (`tsc --noEmit`).
   - Run `npx eslint firestore.rules` (verify zero security-rule errors).
   - Run `node --check` on `electron/main.cjs`, `electron/preload.cjs`, and all `scripts/*.mjs`.
   - Execute ALL `test:*` suites individually and capture full failure outputs.
   - Probe live Express API endpoints (`/api/v1/health`, recalculation, methods, presets, 404/400 validation) and WebSocket `/ws` sync handshake if running a dev server.

2. Root-Cause Bug Fixes
   - Fix every failing test after comparing against intended product specs in source code, fixtures, and saved defaults.
   - Check UI placeholder fallbacks match `DEFAULT_SETTINGS`.
   - Fix any TypeScript, ESLint, server API, WebSocket, or runtime console errors.

3. Electron Desktop & Windows EXE Packaging Audit
   - `electron-builder.yml`:
     * Confirm `build/icon.ico` and `build/icon.png` are included inside `files:` (runtime taskbar/window icon) as well as `win.icon`.
     * Confirm unused dev/reference dumps (`!dist/assets/aistudio/**/*`) are excluded from packaged builds.
     * Use `signExecutable: false` (NOT `signAndEditExecutable: false`) when unsigned so Windows still embeds the custom icon and version/product metadata.
     * Confirm both `nsis` (x64) and `portable` (x64) targets use clean, space-free hyphenated filenames (`CNC-Cabinet-Designer-Pro-${version}-Setup-${arch}.${ext}` and `-Portable-`).
     * Confirm `nsis.deleteAppDataOnUninstall: false` and `asar: true`.
   - `electron/main.cjs` & `electron/preload.cjs`:
     * Verify `console-message` uses the modern Electron event details shape (`event.level`, `event.message`, `event.lineNumber`, `event.sourceId`).
     * Verify `did-fail-load` ignores sub-frame failures and `errorCode === -3` (aborted navigation).
     * Verify the load-error recovery button genuinely reloads `dist/index.html` (or dev URL), NOT the `data:text/html` error page.
     * Verify saved window bounds are clamped onto an active display work area.
     * Verify `setWindowOpenHandler` uses the same HTTPS host allowlist as `cnc:open-external-safe`.
     * Verify update downloads stay in OS temp, `spawn` calls attach an `error` listener with env-var-only paths (never interpolated strings), write-permission pre-checks run before quitting, and both Portable and Setup replace in place with rollback backup and post-startup cleanup.
   - Build Scripts & CI:
     * `build-windows-exe.bat`: Install dependencies before bumping version, run `scripts/stamp-build-info.mjs`, run `npm run lint`, run `npm run build`, generate & verify both `build\icon.ico` and `build\icon.png`, run `npx electron-builder --win --x64`, and list built EXEs in `release\`.
     * `.github/workflows/build-windows-exe.yml`: Default `run_tests: true` and `allow_known_test_failures: false`, stamp build commit via `scripts/stamp-build-info.mjs`, generate `SHA256SUMS.txt` and `RELEASE-NOTES.md`, and publish Setup + Portable EXEs to GitHub Releases.
   - Sync `UPGRADE-AUDIT.md`, `src/lib/appUpdates.ts`, and `scripts/generate-release-notes.mjs` with verified results.

4. Final Verification Gate
   - Re-run `npm run desktop:icon` and verify `build/icon.ico` and `build/icon.png` exist and are non-empty.
   - Re-run `npm run lint`, `npx eslint firestore.rules`, `npm test` (ALL suites passing, 0 skipped, 0 failed), and `npm run build`.
   - Verify `dist/index.html` builds cleanly and check its bundle size.
   - Confirm syntax checks pass on all Electron/script files and remove temporary `.tmp/` artifacts.
   - Provide a concise summary covering: (a) issues found & fixed, (b) verification results with exact pass counts, and (c) anything requiring Windows execution (e.g., running `build-windows-exe.bat` or triggering the GitHub Actions Windows workflow, plus optional code-signing for SmartScreen).

5. Windows Shop-PC Smoke Test Matrix (After Building EXEs)
   - [ ] Setup EXE installs cleanly without admin rights and shows custom icon + version in File Properties.
   - [ ] Upgrading Setup EXE over an older install preserves existing projects, settings, and nesting snapshots.
   - [ ] Portable EXE launches offline (Wi-Fi disabled / airplane mode) from a USB drive or desktop folder.
   - [ ] 3D View, 2D View, Nesting Worker, DXF export, and CNC G-code export work offline with zero errors in `%APPDATA%\cnc-cabinet-designer-pro\desktop.log`.
   - [ ] Settings → Updates & Audit checks GitHub, verifies SHA-256, and displays accurate version/commit.
   - [ ] Disconnecting a second monitor and relaunching restores the window visibly on the primary screen.
```
