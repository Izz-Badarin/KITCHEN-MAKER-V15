@echo off
setlocal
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
call npm install
if errorlevel 1 (
  echo ERROR: npm install failed.
  pause
  exit /b 1
)
call npm run dist:win
if errorlevel 1 (
  echo ERROR: Windows EXE build failed.
  pause
  exit /b 1
)
echo.
echo Build succeeded! Opening release\ folder...
if exist "release" start "" explorer "release"
endlocal
