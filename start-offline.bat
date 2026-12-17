@echo off
setlocal EnableExtensions
rem ============================================================
rem  CNC Cabinet Designer Pro - one-click LOCAL / OFFLINE launcher
rem  Builds the app if needed, starts a local offline web server
rem  on http://127.0.0.1:4173, and opens it in your browser.
rem  Works 100% offline with zero external requests.
rem ============================================================
pushd "%~dp0" >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Could not switch to project folder: %~dp0
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  if exist "dist\index.html" (
    echo [WARN] Node.js not found — opening standalone dist\index.html directly...
    start "" "%CD%\dist\index.html"
    popd
    exit /b 0
  )
  echo [ERROR] Node.js is not installed. Get it from https://nodejs.org
  echo After installing, double-click this file again.
  popd
  pause
  exit /b 1
)

set "NEED_BUILD=0"
if not exist "dist\index.html" set "NEED_BUILD=1"

if "%NEED_BUILD%"=="0" (
  node -e "const fs=require('fs'),p=require('path');const d=fs.statSync('dist/index.html').mtimeMs;let n=0;function w(x){if(!fs.existsSync(x))return;const s=fs.statSync(x);if(s.isDirectory()){for(const f of fs.readdirSync(x))w(p.join(x,f))}else if(s.mtimeMs>n)n=s.mtimeMs}['src','public','index.html','vite.config.ts','package.json','tsconfig.json','firebase-applet-config.json'].forEach(w);process.exit(n>d?1:0);" >nul 2>nul
  if errorlevel 1 set "NEED_BUILD=1"
)

if "%NEED_BUILD%"=="1" (
  if not exist "node_modules\.bin\vite.cmd" (
    if exist "dist\index.html" (
      echo [WARN] Dependencies not installed; using existing offline build in dist\index.html...
      set "NEED_BUILD=0"
    ) else (
      echo [BUILD] Installing dependencies ^(first time needs internet, then offline forever^)...
      call npm install --no-audit --no-fund
      if errorlevel 1 goto :fail
    )
  )
)

if "%NEED_BUILD%"=="1" (
  echo [BUILD] Building offline app — please wait...
  call npm run build
  if errorlevel 1 (
    if exist "dist\index.html" (
      echo [WARN] Build failed — continuing with existing dist\index.html...
    ) else (
      goto :fail
    )
  ) else (
    echo [BUILD] Done — dist\index.html is ready.
  )
) else (
  echo [OK] Offline build is up to date.
)

if not exist "dist\index.html" goto :fail

echo [START] Starting local offline server...
node "scripts\serve-offline.mjs" --open
if errorlevel 1 (
  echo [WARN] Local server could not start — opening standalone dist\index.html...
  start "" "%CD%\dist\index.html"
  popd
  timeout /t 3 >nul
  exit /b 0
)

popd
exit /b 0

:fail
echo.
echo [ERROR] Could not build or launch the offline app.
echo Make sure Node.js is installed and run "npm install" once while online.
if exist "dist\index.html" (
  echo [FALLBACK] Opening existing dist\index.html...
  start "" "%CD%\dist\index.html"
)
popd
pause
exit /b 1
