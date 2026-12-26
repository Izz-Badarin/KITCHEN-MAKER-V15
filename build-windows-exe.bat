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

rem Avoid unsigned winCodeSign signing failures on Windows machines without a code-signing cert
set "CSC_IDENTITY_AUTO_DISCOVERY=false"

echo [1/6] Installing dependencies...
if exist "package-lock.json" (
  call npm ci --no-audit --no-fund
) else (
  call npm install --no-audit --no-fund
)
if errorlevel 1 (
  echo ERROR: Dependency install failed. Check internet connection or Node.js version.
  pause
  exit /b 1
)

echo [2/6] Bumping app patch version and stamping build metadata...
call node scripts\bump-version.mjs
if errorlevel 1 (
  echo ERROR: Version bump failed.
  pause
  exit /b 1
)
set "BUILD_SHA=local"
where git >nul 2>&1
if not errorlevel 1 (
  for /f %%i in ('git rev-parse --short^=7 HEAD 2^>nul') do set "BUILD_SHA=%%i"
)
node scripts\stamp-build-info.mjs "%BUILD_SHA%"
if errorlevel 1 (
  echo ERROR: Failed to stamp build metadata.
  pause
  exit /b 1
)

echo [3/6] Running strict TypeScript check...
call npm run lint
if errorlevel 1 (
  echo ERROR: TypeScript check failed. Fix errors above before building the EXE.
  pause
  exit /b 1
)

echo [4/6] Building offline web bundle...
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

echo [5/6] Generating Windows app icons...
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
if not exist "build\icon.png" (
  echo ERROR: build\icon.png was not generated.
  pause
  exit /b 1
)

echo [6/6] Packaging Windows Setup ^& Portable EXEs...
call npx electron-builder --win --x64 --publish never
if errorlevel 1 (
  echo ERROR: Windows EXE packaging failed. See log above.
  pause
  exit /b 1
)

echo.
echo Build succeeded! Generated EXEs in release\:
dir /b release\*.exe
echo.
echo Note: Run the Setup EXE over an existing install to upgrade in place (all saved data is preserved).
echo Note: Both Setup and Portable builds update in place from Settings -^> Updates ^& Audit (zero duplicate EXEs).
if exist "release" start "" explorer "release"
endlocal
