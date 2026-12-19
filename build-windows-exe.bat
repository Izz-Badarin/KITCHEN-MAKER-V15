@echo off
setlocal EnableExtensions
echo ======================================================
echo  CNC Cabinet Designer Pro - Windows EXE Builder
echo ======================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js 20+ is required. Install from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo ERROR: npm was not found in PATH. Reinstall Node.js 20+ from https://nodejs.org/
  pause
  exit /b 1
)

rem Avoid unsigned winCodeSign symlink errors on Windows machines without Developer Mode
set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo [1/5] Bumping app patch version (11.0.x)...
call node scripts\bump-version.mjs
if errorlevel 1 (
  echo ERROR: Version bump failed.
  pause
  exit /b 1
)

echo [2/5] Installing dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo ERROR: npm install failed. Check internet connection or Node.js version.
  pause
  exit /b 1
)

echo [3/5] Building offline web bundle...
call npm run build
if errorlevel 1 (
  echo ERROR: Vite production build failed.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo ERROR: dist\index.html was not generated.
  pause
  exit /b 1
)

echo [4/5] Generating Windows app icon...
call npm run desktop:icon
if errorlevel 1 (
  echo ERROR: Icon generation failed.
  pause
  exit /b 1
)
if not exist "build\icon.ico" (
  echo ERROR: build\icon.ico was not generated.
  pause
  exit /b 1
)

echo [5/5] Packaging Windows Setup & Portable EXE...
call npx electron-builder --win --x64
if errorlevel 1 (
  echo ERROR: Windows EXE packaging failed. See log above.
  pause
  exit /b 1
)

echo.
echo Build succeeded! Run the new Setup EXE over your existing install to upgrade in place (all saved data is preserved).
echo Opening release\ folder...
if exist "release" start "" explorer "release"
endlocal
