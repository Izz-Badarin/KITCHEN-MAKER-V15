const { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");
const zlib = require("zlib");
const { spawn } = require("child_process");

const isDev = !!process.env.ELECTRON_DEV_URL;
const APP_TITLE = "CNC Cabinet Designer Pro";
const BG_COLOR = "#f1f5f9";
const GITHUB_REPO_SLUG = "Izz-Badarin/KITCHEN-MAKER-V15";
const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`;
const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;

const ALLOWED_DOWNLOAD_HOSTS = new Set([
  "github.com",
  "api.github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
]);

const ALLOWED_EXTERNAL_HOSTS = new Set([
  "github.com",
]);

let mainWindow = null;
let activeDownloadReq = null;
let activeDownloadCancelled = false;
let lastDownloadedFilePath = null;
let lastDownloadedVersion = "";
let lastDownloadedCommit = "";
let lastDownloadedSha256 = "";
let lastDownloadedChecksumStatus = "missing";
let installOnCloseState = null;
let updateHelperLaunched = false;
let isCloseApproved = false;
let isCloseDialogOpen = false;
let skippedClosePromptForPath = "";
let pendingPostUpdateStatus = null;

function readBuildCommit() {
  try {
    const infoPath = path.join(__dirname, "build-info.json");
    if (!fs.existsSync(infoPath)) return "local";
    const parsed = JSON.parse(fs.readFileSync(infoPath, "utf8"));
    return typeof parsed.commit === "string" && parsed.commit.trim()
      ? parsed.commit.trim().slice(0, 12)
      : "local";
  } catch {
    return "local";
  }
}

function isPortableRuntime() {
  return Boolean(process.env.PORTABLE_EXECUTABLE_DIR || process.env.PORTABLE_EXECUTABLE_FILE);
}

function getUpdatesDir() {
  return path.join(app.getPath("temp"), "cnc-cabinet-designer-updates");
}

function getUpdateMarkerPath() {
  return path.join(app.getPath("userData"), "pending-update-status.json");
}

function getReadyUpdateMetaPath() {
  return path.join(app.getPath("userData"), "ready-update.json");
}

function getHelperLogPath() {
  return path.join(app.getPath("userData"), "update-helper.log");
}

function persistReadyUpdateState(meta) {
  try {
    const metaPath = getReadyUpdateMetaPath();
    fs.mkdirSync(path.dirname(metaPath), { recursive: true });
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf8");
  } catch (err) {
    logDesktop("WARN", `Could not persist ready-update metadata: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function clearReadyUpdateState() {
  lastDownloadedFilePath = null;
  lastDownloadedVersion = "";
  lastDownloadedCommit = "";
  lastDownloadedSha256 = "";
  lastDownloadedChecksumStatus = "missing";
  installOnCloseState = null;
  try {
    fs.rmSync(getReadyUpdateMetaPath(), { force: true });
  } catch {
    // ignore unlink errors
  }
}

function compareSemverBasic(aRaw, bRaw) {
  const parse = (v) => {
    const clean = normalizeVersion(v).split("-")[0];
    const parts = clean.split(".").map((n) => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) ? parsed : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };
  const a = parse(aRaw);
  const b = parse(bRaw);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function isAlreadyOnTarget(targetVersion, targetCommit) {
  const actualVersion = normalizeVersion(app.getVersion());
  const actualCommit = readBuildCommit().toLowerCase();
  const expCommit = String(targetCommit || "").trim().toLowerCase();
  if (expCommit && actualCommit && actualCommit !== "local" && actualCommit !== "dev") {
    return actualCommit.startsWith(expCommit) || expCommit.startsWith(actualCommit);
  }
  const expVer = normalizeVersion(targetVersion || "");
  if (expVer && actualVersion) {
    const cmp = compareSemverBasic(actualVersion, expVer);
    if (cmp > 0) return true;
    if (cmp === 0 && !expCommit && actualVersion === expVer) return true;
  }
  return false;
}

function restoreReadyUpdateState() {
  const metaPath = getReadyUpdateMetaPath();
  if (!fs.existsSync(metaPath)) return;
  try {
    const raw = fs.readFileSync(metaPath, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    const filePath = typeof parsed?.filePath === "string" ? path.resolve(parsed.filePath) : "";
    const updatesDir = getUpdatesDir();
    if (!filePath || !isPathInsideDir(filePath, updatesDir) || !filePath.toLowerCase().endsWith(".exe")) {
      clearReadyUpdateState();
      return;
    }
    if (!fs.existsSync(filePath)) {
      clearReadyUpdateState();
      return;
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 1024 * 1024) {
      clearReadyUpdateState();
      return;
    }
    const version = typeof parsed.version === "string" ? normalizeVersion(parsed.version) : "";
    const targetCommit = typeof parsed.targetCommit === "string" ? parsed.targetCommit.trim().toLowerCase().slice(0, 12) : "";
    if (isAlreadyOnTarget(version, targetCommit)) {
      try { fs.rmSync(filePath, { force: true }); } catch {}
      clearReadyUpdateState();
      return;
    }
    lastDownloadedFilePath = filePath;
    lastDownloadedVersion = version;
    lastDownloadedCommit = targetCommit;
    lastDownloadedSha256 = typeof parsed.sha256 === "string" ? parsed.sha256.trim().toLowerCase() : "";
    lastDownloadedChecksumStatus =
      parsed.checksumStatus === "verified" || parsed.checksumStatus === "mismatch"
        ? parsed.checksumStatus
        : "missing";
    logDesktop(
      "INFO",
      `Restored verified update from disk: ${path.basename(filePath)} (v${version || "?"}, ${targetCommit || "no-commit"})`,
    );
  } catch (err) {
    logDesktop("WARN", `Could not restore ready-update metadata: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function waitForFileExists(filePath, timeoutMs, isAborted) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      try {
        if (fs.existsSync(filePath)) {
          resolve(true);
          return;
        }
      } catch {}
      if ((typeof isAborted === "function" && isAborted()) || Date.now() - start >= timeoutMs) {
        resolve(false);
        return;
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

function isPathInsideDir(candidatePath, baseDir) {
  const resolvedCandidate = path.resolve(candidatePath);
  const resolvedBase = path.resolve(baseDir);
  if (resolvedCandidate === resolvedBase) return false;
  const rel = path.relative(resolvedBase, resolvedCandidate);
  return Boolean(rel && !rel.startsWith("..") && !path.isAbsolute(rel));
}

function isProtectedWindowsDir(dirPath) {
  const normalized = String(dirPath || "").replace(/\//g, "\\").toLowerCase();
  return /^[a-z]:\\(program files|program files \(x86\)|windows)(\\|$)/.test(normalized);
}

function ensureDirWritable(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      return { ok: false, missing: true, error: `Target folder does not exist: ${dirPath}` };
    }
    const probe = path.join(dirPath, `.cnc-write-probe-${process.pid}-${Date.now()}.tmp`);
    const fd = fs.openSync(probe, "wx");
    try {
      fs.writeSync(fd, "ok");
    } finally {
      fs.closeSync(fd);
    }
    fs.unlinkSync(probe);
    return { ok: true };
  } catch (err) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code || "") : "";
    const isPermissionError = code === "EPERM" || code === "EACCES" || code === "EROFS";
    const detail = err instanceof Error ? err.message : String(err);
    const hint = isProtectedWindowsDir(dirPath)
      ? "Windows protects Program Files folders from non-admin writes."
      : "Move the app to a writable folder (not a read-only USB or locked directory) and try again.";
    return {
      ok: false,
      code,
      isPermissionError,
      error: `Cannot write to app folder (${dirPath}). ${hint} Details: ${detail}`,
    };
  }
}

function resolveWriteStrategy(mode, installDir) {
  const updatesDir = getUpdatesDir();
  try {
    fs.mkdirSync(updatesDir, { recursive: true });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, needsElevation: false, error: `Cannot prepare update temp folder (${updatesDir}): ${detail}` };
  }
  const tempCheck = ensureDirWritable(updatesDir);
  if (!tempCheck.ok) {
    return { ok: false, needsElevation: false, error: tempCheck.error };
  }

  const installCheck = ensureDirWritable(installDir);
  if (installCheck.ok) {
    return { ok: true, needsElevation: false };
  }
  if (installCheck.missing) {
    return { ok: false, needsElevation: false, error: installCheck.error };
  }
  if (mode === "setup" && (installCheck.isPermissionError || isProtectedWindowsDir(installDir))) {
    // Setup mode stages downloads, backups, and scripts inside %TEMP% and runs the NSIS installer
    // via a UAC-elevated helper when Program Files blocks non-admin writes.
    return { ok: true, needsElevation: true };
  }
  return { ok: false, needsElevation: false, error: installCheck.error };
}

function resolveInPlaceTarget(mode) {
  if (mode === "portable") {
    const rawExe = process.env.PORTABLE_EXECUTABLE_FILE ? String(process.env.PORTABLE_EXECUTABLE_FILE).trim() : "";
    if (!rawExe || !rawExe.toLowerCase().endsWith(".exe")) {
      return {
        ok: false,
        error: "Could not determine the running Portable EXE location. Launch the packaged Portable .exe directly and retry.",
      };
    }
    const targetExe = path.resolve(rawExe);
    if (!fs.existsSync(targetExe) || !fs.statSync(targetExe).isFile()) {
      return {
        ok: false,
        error: `Running Portable EXE could not be found at ${targetExe}.`,
      };
    }
    return { ok: true, mode: "portable", targetExe, installDir: path.dirname(targetExe) };
  }

  const targetExe = path.resolve(process.execPath);
  if (!targetExe.toLowerCase().endsWith(".exe") || !fs.existsSync(targetExe)) {
    return {
      ok: false,
      error: `Could not locate the installed executable at ${targetExe}.`,
    };
  }
  return { ok: true, mode: "setup", targetExe, installDir: path.dirname(targetExe) };
}

function buildPortableUpdateScript(defaultConfigPath = "") {
  const escapedCfg = String(defaultConfigPath || "").replace(/'/g, "''");
  return [
    `param([string]$ConfigPath = '${escapedCfg}')`,
    '$ErrorActionPreference = "Stop"',
    "",
    "$cfg = $null",
    "if ($ConfigPath -and (Test-Path -LiteralPath $ConfigPath)) {",
    '  $cfgRaw = [System.IO.File]::ReadAllText($ConfigPath, [System.Text.Encoding]::UTF8).TrimStart([char]0xFEFF)',
    "  $cfg = $cfgRaw | ConvertFrom-Json",
    "}",
    "",
    "function Get-CfgVal {",
    "  param([string]$PropName, [string]$EnvName)",
    '  if ($cfg -and $null -ne $cfg.PSObject.Properties[$PropName]) { return [string]$cfg.$PropName }',
    "  $ev = [System.Environment]::GetEnvironmentVariable($EnvName)",
    '  if ($null -ne $ev) { return [string]$ev }',
    '  return ""',
    "}",
    "",
    '$targetExe = Get-CfgVal "targetExe" "CNC_TARGET_EXE"',
    '$newExe = Get-CfgVal "newExe" "CNC_NEW_EXE"',
    '$backupPath = Get-CfgVal "backupPath" "CNC_BACKUP_PATH"',
    '$stagedPath = Get-CfgVal "stagedPath" "CNC_STAGED_PATH"',
    '$markerFile = Get-CfgVal "markerFile" "CNC_MARKER_FILE"',
    '$helperScript = Get-CfgVal "helperScript" "CNC_HELPER_SCRIPT"',
    '$helperLog = Get-CfgVal "helperLogPath" "CNC_HELPER_LOG"',
    '$startupFlag = Get-CfgVal "startupFlagPath" "CNC_STARTUP_FLAG"',
    '$targetVersion = Get-CfgVal "targetVersion" "CNC_TARGET_VERSION"',
    '$targetCommit = Get-CfgVal "targetCommit" "CNC_TARGET_COMMIT"',
    '$expectedSha256 = Get-CfgVal "expectedSha256" "CNC_EXPECTED_SHA256"',
    '$relaunch = (Get-CfgVal "relaunch" "CNC_RELAUNCH") -ne "0"',
    '$oldPidRaw = Get-CfgVal "oldPid" "CNC_OLD_PID"',
    "$oldPid = 0",
    "[int]::TryParse($oldPidRaw, [ref]$oldPid) | Out-Null",
    'if (-not $helperLog -and $markerFile) { $helperLog = Join-Path (Split-Path -Parent $markerFile) "update-helper.log" }',
    "",
    "function Write-StartupFlag {",
    "  if (-not $startupFlag) { return }",
    "  try {",
    "    $dir = Split-Path -Parent $startupFlag",
    "    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }",
    '    [System.IO.File]::WriteAllText($startupFlag, [string]$PID, [System.Text.Encoding]::ASCII)',
    "  } catch {}",
    "}",
    "",
    "function Write-HelperLog {",
    "  param([string]$Msg)",
    "  if (-not $helperLog) { return }",
    "  try {",
    "    $dir = Split-Path -Parent $helperLog",
    "    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }",
    '    $line = "[" + (Get-Date).ToUniversalTime().ToString("o") + "] [portable] " + $Msg + [Environment]::NewLine',
    "    [System.IO.File]::AppendAllText($helperLog, $line, [System.Text.Encoding]::UTF8)",
    "  } catch {}",
    "}",
    "",
    "function Clear-StaleElectronEnv {",
    '  foreach ($name in @("PORTABLE_EXECUTABLE_FILE","PORTABLE_EXECUTABLE_DIR","PORTABLE_EXECUTABLE_APP_FILENAME","CHROME_CRASHPAD_PIPE_NAME","ELECTRON_RUN_AS_NODE","ELECTRON_NO_ATTACH_CONSOLE","ELECTRON_ENABLE_STACK_DUMPING")) {',
    "    try { [System.Environment]::SetEnvironmentVariable($name, $null, [System.EnvironmentVariableTarget]::Process) } catch {}",
    "  }",
    "}",
    "",
    "function Write-Marker {",
    "  param([string]$Status, [string]$ErrMsg, [string]$ActualSha = \"\")",
    "  try {",
    "    $parent = Split-Path -Parent $markerFile",
    "    if ($parent -and -not (Test-Path -LiteralPath $parent)) {",
    "      New-Item -ItemType Directory -Path $parent -Force | Out-Null",
    "    }",
    "    $obj = @{",
    "      status = $Status",
    '      mode = "portable"',
    "      version = $targetVersion",
    "      targetCommit = $targetCommit",
    "      expectedSha256 = $expectedSha256",
    "      actualSha256 = $ActualSha",
    "      targetExe = $targetExe",
    "      backupPath = $backupPath",
    "      helperScriptPath = $helperScript",
    "      configPath = $ConfigPath",
    "      tempDownloadPath = $newExe",
    '      completedAt = (Get-Date).ToUniversalTime().ToString("o")',
    "    }",
    "    if ($ErrMsg) {",
    "      $obj.error = $ErrMsg",
    "    }",
    "    $json = $obj | ConvertTo-Json -Depth 4 -Compress",
    "    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)",
    "    [System.IO.File]::WriteAllText($markerFile, $json, $utf8NoBom)",
    "  } catch {",
    "  }",
    "}",
    "",
    "function Show-UpdateError {",
    "  param([string]$Title, [string]$Message)",
    "  try {",
    "    Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop | Out-Null",
    "    [System.Windows.Forms.MessageBox]::Show($Message, $Title, [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error) | Out-Null",
    "  } catch {}",
    "}",
    "",
    "function Get-TargetProcesses {",
    "  $list = @()",
    "  if (-not $targetExe) { return $list }",
    "  $norm = $targetExe.ToLowerInvariant()",
    "  try {",
    "    $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLowerInvariant() -eq $norm }",
    "    if ($procs) { $list += $procs }",
    "  } catch {}",
    "  if ($list.Count -eq 0) {",
    "    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($targetExe)",
    "    if ($baseName) {",
    "      $byName = Get-Process -Name $baseName -ErrorAction SilentlyContinue",
    "      if ($byName) { $list += $byName }",
    "    }",
    "  }",
    "  return $list",
    "}",
    "",
    "function Test-TargetRunning {",
    "  $p = @(Get-TargetProcesses)",
    "  return ($p.Count -gt 0)",
    "}",
    "",
    "function Wait-ForOldPid {",
    "  $deadline = (Get-Date).AddSeconds(35)",
    "  if ($oldPid -gt 0) {",
    "    while ((Get-Date) -lt $deadline) {",
    "      $proc = Get-Process -Id $oldPid -ErrorAction SilentlyContinue",
    "      if (-not $proc) { break }",
    "      Start-Sleep -Milliseconds 300",
    "    }",
    "  }",
    "  $extraDeadline = (Get-Date).AddSeconds(15)",
    "  while ((Get-Date) -lt $extraDeadline) {",
    "    if (-not (Test-TargetRunning)) { return }",
    "    Start-Sleep -Milliseconds 350",
    "  }",
    "  $norm = if ($targetExe) { $targetExe.ToLowerInvariant() } else { \"\" }",
    "  if ($norm) {",
    "    try {",
    "      $lingering = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLowerInvariant() -eq $norm }",
    "      foreach ($lp in $lingering) {",
    '        Write-HelperLog "Stopping lingering target process PID=$($lp.ProcessId)"',
    "        Stop-Process -Id $lp.ProcessId -Force -ErrorAction SilentlyContinue",
    "      }",
    "    } catch {}",
    "  }",
    "}",
    "",
    "function Move-WithRetry {",
    "  param([string]$Src, [string]$Dst, [int]$MaxAttempts = 40)",
    "  for ($i = 1; $i -le $MaxAttempts; $i++) {",
    "    try {",
    "      Move-Item -LiteralPath $Src -Destination $Dst -Force",
    "      return",
    "    } catch {",
    "      if ($i -eq $MaxAttempts) { throw }",
    "      Start-Sleep -Milliseconds 500",
    "    }",
    "  }",
    "}",
    "",
    "function Relaunch-App {",
    "  if (-not $targetExe -or -not (Test-Path -LiteralPath $targetExe)) {",
    '    Write-HelperLog "Relaunch skipped: targetExe missing ($targetExe)"',
    "    return $false",
    "  }",
    "  Clear-StaleElectronEnv",
    "  $workDir = Split-Path -Parent $targetExe",
    "  Start-Sleep -Milliseconds 1000",
    "  try {",
    '    Write-HelperLog "Relaunching via Start-Process -WindowStyle Normal: $targetExe"',
    "    $started = Start-Process -FilePath $targetExe -WorkingDirectory $workDir -WindowStyle Normal -PassThru -ErrorAction Stop",
    "    Start-Sleep -Milliseconds 4000",
    "    if (($started -and -not $started.HasExited) -or (Test-TargetRunning)) {",
    '      Write-HelperLog "Relaunch confirmed running."',
    "      return $true",
    "    }",
    "  } catch {",
    '    Write-HelperLog "Start-Process relaunch failed: $($_.Exception.Message)"',
    "  }",
    "  try {",
    '    Write-HelperLog "Fallback relaunch via explorer.exe: $targetExe"',
    '    Start-Process -FilePath "explorer.exe" -ArgumentList (\'"\' + $targetExe + \'"\') -WorkingDirectory $workDir | Out-Null',
    "    Start-Sleep -Milliseconds 4500",
    "    if (Test-TargetRunning) {",
    '      Write-HelperLog "Fallback explorer.exe confirmed running."',
    "      return $true",
    "    }",
    "  } catch {",
    '    Write-HelperLog "Fallback explorer.exe failed: $($_.Exception.Message)"',
    "  }",
    "  return $false",
    "}",
    "",
    "Write-StartupFlag",
    "$backupCreated = $false",
    "try {",
    '  Write-HelperLog "Helper started (pid=$PID, oldPid=$oldPid, relaunch=$relaunch, target=$targetExe)"',
    "  if (-not $targetExe -or -not $newExe -or -not (Test-Path -LiteralPath $newExe)) {",
    '    throw "Update files were missing before replacement."',
    "  }",
    "  try { Unblock-File -LiteralPath $newExe -ErrorAction SilentlyContinue } catch {}",
    "",
    "  Wait-ForOldPid",
    '  Write-HelperLog "Old process exited."',
    "  Start-Sleep -Milliseconds 600",
    "",
    "  $expectedSize = (Get-Item -LiteralPath $newExe).Length",
    "  if ($expectedSize -lt 1048576) {",
    '    throw "Downloaded update file was unexpectedly small."',
    "  }",
    "",
    "  if (Test-Path -LiteralPath $stagedPath) {",
    "    Remove-Item -LiteralPath $stagedPath -Force -ErrorAction SilentlyContinue",
    "  }",
    "  Copy-Item -LiteralPath $newExe -Destination $stagedPath -Force",
    "  $stagedSize = (Get-Item -LiteralPath $stagedPath).Length",
    "  if ($stagedSize -ne $expectedSize) {",
    '    throw "Staged copy size mismatch while preparing update."',
    "  }",
    "",
    "  if (Test-Path -LiteralPath $backupPath) {",
    "    Remove-Item -LiteralPath $backupPath -Force -ErrorAction SilentlyContinue",
    "  }",
    "",
    "  Move-WithRetry -Src $targetExe -Dst $backupPath -MaxAttempts 60",
    "  $backupCreated = $true",
    "",
    "  Move-WithRetry -Src $stagedPath -Dst $targetExe -MaxAttempts 20",
    "  $finalSize = (Get-Item -LiteralPath $targetExe).Length",
    "  if ($finalSize -ne $expectedSize) {",
    '    throw "Replaced EXE size check failed."',
    "  }",
    "  $actualSha = \"\"",
    "  if ($expectedSha256) {",
    "    $actualSha = (Get-FileHash -LiteralPath $targetExe -Algorithm SHA256).Hash.ToLower()",
    "    if ($actualSha -ne $expectedSha256.ToLower()) {",
    '      throw "Replaced EXE SHA-256 verification failed."',
    "    }",
    "  }",
    "",
    '  Write-HelperLog "Portable replace succeeded (sha=$actualSha)"',
    '  Write-Marker -Status "success" -ErrMsg "" -ActualSha $actualSha',
    "  if ($relaunch) {",
    "    $opened = Relaunch-App",
    "    if (-not $opened) {",
    '      Show-UpdateError -Title "CNC Cabinet Designer Pro Update" -Message "The update finished, but Windows could not reopen the app automatically. Please open:`r`n$targetExe"',
    "    }",
    "  }",
    "  exit 0",
    "} catch {",
    "  $errText = $_.Exception.Message",
    '  Write-HelperLog "ERROR: $errText"',
    "  if (Test-Path -LiteralPath $stagedPath) {",
    "    Remove-Item -LiteralPath $stagedPath -Force -ErrorAction SilentlyContinue",
    "  }",
    "  if ($backupCreated -and (Test-Path -LiteralPath $backupPath)) {",
    "    try {",
    "      Move-WithRetry -Src $backupPath -Dst $targetExe -MaxAttempts 30",
    "    } catch {",
    '      $errText = "$errText | Rollback error: $($_.Exception.Message)"',
    '      Write-HelperLog "ROLLBACK ERROR: $errText"',
    "    }",
    "  }",
    '  Write-Marker -Status "rolled_back" -ErrMsg $errText',
    '  Show-UpdateError -Title "CNC Cabinet Designer Pro Update Failed" -Message "Could not apply the update:`r`n$errText`r`n`r`nDownloaded update kept at:`r`n$newExe`r`n`r`nLog: $helperLog"',
    "  if ($relaunch) { Relaunch-App | Out-Null }",
    "  exit 1",
    "}",
    "",
  ].join("\r\n");
}

function buildSetupUpdateScript(defaultConfigPath = "") {
  const escapedCfg = String(defaultConfigPath || "").replace(/'/g, "''");
  return [
    `param([string]$ConfigPath = '${escapedCfg}')`,
    '$ErrorActionPreference = "Stop"',
    "",
    "$cfg = $null",
    "if ($ConfigPath -and (Test-Path -LiteralPath $ConfigPath)) {",
    '  $cfgRaw = [System.IO.File]::ReadAllText($ConfigPath, [System.Text.Encoding]::UTF8).TrimStart([char]0xFEFF)',
    "  $cfg = $cfgRaw | ConvertFrom-Json",
    "}",
    "",
    "function Get-CfgVal {",
    "  param([string]$PropName, [string]$EnvName)",
    '  if ($cfg -and $null -ne $cfg.PSObject.Properties[$PropName]) { return [string]$cfg.$PropName }',
    "  $ev = [System.Environment]::GetEnvironmentVariable($EnvName)",
    '  if ($null -ne $ev) { return [string]$ev }',
    '  return ""',
    "}",
    "",
    '$targetExe = Get-CfgVal "targetExe" "CNC_TARGET_EXE"',
    '$installDir = Get-CfgVal "installDir" "CNC_INSTALL_DIR"',
    '$newExe = Get-CfgVal "newExe" "CNC_NEW_EXE"',
    '$backupPath = Get-CfgVal "backupPath" "CNC_BACKUP_PATH"',
    '$markerFile = Get-CfgVal "markerFile" "CNC_MARKER_FILE"',
    '$helperScript = Get-CfgVal "helperScript" "CNC_HELPER_SCRIPT"',
    '$helperLog = Get-CfgVal "helperLogPath" "CNC_HELPER_LOG"',
    '$startupFlag = Get-CfgVal "startupFlagPath" "CNC_STARTUP_FLAG"',
    '$targetVersion = Get-CfgVal "targetVersion" "CNC_TARGET_VERSION"',
    '$targetCommit = Get-CfgVal "targetCommit" "CNC_TARGET_COMMIT"',
    '$expectedSha256 = Get-CfgVal "expectedSha256" "CNC_EXPECTED_SHA256"',
    '$relaunch = (Get-CfgVal "relaunch" "CNC_RELAUNCH") -ne "0"',
    '$useDArg = Get-CfgVal "useDArg" "CNC_USE_D_ARG"',
    '$elevated = (Get-CfgVal "elevated" "CNC_ELEVATED") -eq "1"',
    '$oldPidRaw = Get-CfgVal "oldPid" "CNC_OLD_PID"',
    "$oldPid = 0",
    "[int]::TryParse($oldPidRaw, [ref]$oldPid) | Out-Null",
    'if (-not $helperLog -and $markerFile) { $helperLog = Join-Path (Split-Path -Parent $markerFile) "update-helper.log" }',
    "",
    "function Write-StartupFlag {",
    "  if (-not $startupFlag) { return }",
    "  try {",
    "    $dir = Split-Path -Parent $startupFlag",
    "    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }",
    '    [System.IO.File]::WriteAllText($startupFlag, [string]$PID, [System.Text.Encoding]::ASCII)',
    "  } catch {}",
    "}",
    "",
    "function Write-HelperLog {",
    "  param([string]$Msg)",
    "  if (-not $helperLog) { return }",
    "  try {",
    "    $dir = Split-Path -Parent $helperLog",
    "    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }",
    '    $line = "[" + (Get-Date).ToUniversalTime().ToString("o") + "] [setup] " + $Msg + [Environment]::NewLine',
    "    [System.IO.File]::AppendAllText($helperLog, $line, [System.Text.Encoding]::UTF8)",
    "  } catch {}",
    "}",
    "",
    "function Clear-StaleElectronEnv {",
    '  foreach ($name in @("PORTABLE_EXECUTABLE_FILE","PORTABLE_EXECUTABLE_DIR","PORTABLE_EXECUTABLE_APP_FILENAME","CHROME_CRASHPAD_PIPE_NAME","ELECTRON_RUN_AS_NODE","ELECTRON_NO_ATTACH_CONSOLE","ELECTRON_ENABLE_STACK_DUMPING")) {',
    "    try { [System.Environment]::SetEnvironmentVariable($name, $null, [System.EnvironmentVariableTarget]::Process) } catch {}",
    "  }",
    "}",
    "",
    "function Write-Marker {",
    "  param([string]$Status, [string]$ErrMsg, [string]$NewProductVersion = \"\")",
    "  try {",
    "    $parent = Split-Path -Parent $markerFile",
    "    if ($parent -and -not (Test-Path -LiteralPath $parent)) {",
    "      New-Item -ItemType Directory -Path $parent -Force | Out-Null",
    "    }",
    "    $obj = @{",
    "      status = $Status",
    '      mode = "setup"',
    "      version = $targetVersion",
    "      targetCommit = $targetCommit",
    "      newProductVersion = $NewProductVersion",
    "      targetExe = $targetExe",
    "      backupPath = $backupPath",
    "      helperScriptPath = $helperScript",
    "      configPath = $ConfigPath",
    "      tempDownloadPath = $newExe",
    '      completedAt = (Get-Date).ToUniversalTime().ToString("o")',
    "    }",
    "    if ($ErrMsg) {",
    "      $obj.error = $ErrMsg",
    "    }",
    "    $json = $obj | ConvertTo-Json -Depth 4 -Compress",
    "    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)",
    "    [System.IO.File]::WriteAllText($markerFile, $json, $utf8NoBom)",
    "  } catch {",
    "  }",
    "}",
    "",
    "function Show-UpdateError {",
    "  param([string]$Title, [string]$Message)",
    "  try {",
    "    Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop | Out-Null",
    "    [System.Windows.Forms.MessageBox]::Show($Message, $Title, [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error) | Out-Null",
    "  } catch {}",
    "}",
    "",
    "function Get-InstallDirProcesses {",
    "  $list = @()",
    "  if (-not $installDir) { return $list }",
    "  $dirNorm = $installDir.TrimEnd('\\').ToLowerInvariant() + '\\'",
    "  $exeNorm = if ($targetExe) { $targetExe.ToLowerInvariant() } else { \"\" }",
    "  try {",
    "    $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {",
    "      $_.ProcessId -ne $PID -and $_.ExecutablePath -and (",
    "        $_.ExecutablePath.ToLowerInvariant() -eq $exeNorm -or",
    "        $_.ExecutablePath.ToLowerInvariant().StartsWith($dirNorm)",
    "      )",
    "    }",
    "    if ($procs) { $list += $procs }",
    "  } catch {}",
    "  return $list",
    "}",
    "",
    "function Test-TargetRunning {",
    "  if (-not $targetExe) { return $false }",
    "  $norm = $targetExe.ToLowerInvariant()",
    "  try {",
    "    $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLowerInvariant() -eq $norm }",
    "    if ($procs) { return $true }",
    "  } catch {}",
    "  $baseName = [System.IO.Path]::GetFileNameWithoutExtension($targetExe)",
    "  if ($baseName) {",
    "    $byName = Get-Process -Name $baseName -ErrorAction SilentlyContinue",
    "    if ($byName) { return $true }",
    "  }",
    "  return $false",
    "}",
    "",
    "function Wait-ForOldPid {",
    "  $deadline = (Get-Date).AddSeconds(35)",
    "  if ($oldPid -gt 0) {",
    "    while ((Get-Date) -lt $deadline) {",
    "      $proc = Get-Process -Id $oldPid -ErrorAction SilentlyContinue",
    "      if (-not $proc) { break }",
    "      Start-Sleep -Milliseconds 300",
    "    }",
    "  }",
    "  $extraDeadline = (Get-Date).AddSeconds(15)",
    "  while ((Get-Date) -lt $extraDeadline) {",
    "    if (-not (Test-TargetRunning)) { return }",
    "    Start-Sleep -Milliseconds 350",
    "  }",
    "  $lingering = @(Get-InstallDirProcesses)",
    "  foreach ($lp in $lingering) {",
    '    Write-HelperLog "Stopping lingering process in installDir PID=$($lp.ProcessId) ($($lp.Name))"',
    "    Stop-Process -Id $lp.ProcessId -Force -ErrorAction SilentlyContinue",
    "  }",
    "  Start-Sleep -Milliseconds 500",
    "}",
    "",
    "function Relaunch-App {",
    "  if (-not $targetExe -or -not (Test-Path -LiteralPath $targetExe)) {",
    '    Write-HelperLog "Relaunch skipped: targetExe missing ($targetExe)"',
    "    return $false",
    "  }",
    "  Clear-StaleElectronEnv",
    "  $workDir = Split-Path -Parent $targetExe",
    "  Start-Sleep -Milliseconds 1000",
    "  if ($elevated) {",
    "    try {",
    '      Write-HelperLog "Relaunching unelevated via explorer.exe: $targetExe"',
    '      Start-Process -FilePath "explorer.exe" -ArgumentList (\'"\' + $targetExe + \'"\') -WorkingDirectory $workDir | Out-Null',
    "      Start-Sleep -Milliseconds 3500",
    "      if (Test-TargetRunning) {",
    '        Write-HelperLog "Relaunch via explorer.exe confirmed running."',
    "        return $true",
    "      }",
    "    } catch {",
    '      Write-HelperLog "explorer.exe relaunch failed: $($_.Exception.Message)"',
    "    }",
    "  }",
    "  try {",
    '    Write-HelperLog "Relaunching via Start-Process -WindowStyle Normal: $targetExe"',
    "    $started = Start-Process -FilePath $targetExe -WorkingDirectory $workDir -WindowStyle Normal -PassThru -ErrorAction Stop",
    "    Start-Sleep -Milliseconds 3500",
    "    if (($started -and -not $started.HasExited) -or (Test-TargetRunning)) {",
    '      Write-HelperLog "Start-Process relaunch confirmed running."',
    "      return $true",
    "    }",
    "  } catch {",
    '    Write-HelperLog "Start-Process relaunch failed: $($_.Exception.Message)"',
    "  }",
    "  try {",
    '    Write-HelperLog "Fallback relaunch via explorer.exe: $targetExe"',
    '    Start-Process -FilePath "explorer.exe" -ArgumentList (\'"\' + $targetExe + \'"\') -WorkingDirectory $workDir | Out-Null',
    "    Start-Sleep -Milliseconds 3500",
    "    if (Test-TargetRunning) {",
    '      Write-HelperLog "Fallback explorer.exe confirmed running."',
    "      return $true",
    "    }",
    "  } catch {",
    '    Write-HelperLog "Fallback explorer.exe failed: $($_.Exception.Message)"',
    "  }",
    "  return $false",
    "}",
    "",
    "Write-StartupFlag",
    "$backupCreated = $false",
    "try {",
    '  Write-HelperLog "Helper started (pid=$PID, oldPid=$oldPid, relaunch=$relaunch, elevated=$elevated, target=$targetExe)"',
    "  if (-not $targetExe -or -not $installDir -or -not $newExe -or -not (Test-Path -LiteralPath $newExe)) {",
    '    throw "Update files were missing before silent install."',
    "  }",
    "  try { Unblock-File -LiteralPath $newExe -ErrorAction SilentlyContinue } catch {}",
    "",
    "  Wait-ForOldPid",
    '  Write-HelperLog "Old process exited."',
    "  Start-Sleep -Milliseconds 600",
    "",
    "  if ($expectedSha256) {",
    "    $downloadSha = (Get-FileHash -LiteralPath $newExe -Algorithm SHA256).Hash.ToLower()",
    "    if ($downloadSha -ne $expectedSha256.ToLower()) {",
    '      throw "Installer SHA-256 verification failed before launch."',
    "    }",
    "  }",
    "",
    "  $beforeHash = \"\"",
    "  $beforeTime = [int64]0",
    "  $beforeAppAsarHash = \"\"",
    "  if (Test-Path -LiteralPath $targetExe) {",
    "    try { $beforeHash = (Get-FileHash -LiteralPath $targetExe -Algorithm SHA256).Hash.ToLower() } catch {}",
    "    try { $beforeTime = (Get-Item -LiteralPath $targetExe).LastWriteTimeUtc.Ticks } catch {}",
    "  }",
    "  $asarPath = Join-Path $installDir \"resources\\app.asar\"",
    "  if (Test-Path -LiteralPath $asarPath) {",
    "    try { $beforeAppAsarHash = (Get-FileHash -LiteralPath $asarPath -Algorithm SHA256).Hash.ToLower() } catch {}",
    "  }",
    "",
    "  try {",
    "    $backupDrive = [System.IO.Path]::GetPathRoot($backupPath)",
    "    if ($backupDrive) {",
    "      $di = New-Object System.IO.DriveInfo($backupDrive)",
    "      if ($di.IsReady -and $di.AvailableFreeSpace -lt 150MB) {",
    '        throw "Not enough free disk space on $backupDrive to prepare rollback backup."',
    "      }",
    "    }",
    "  } catch {",
    '    if ($_.Exception.Message -match "Not enough free disk space") { throw }',
    "  }",
    "",
    '  Write-HelperLog "Backing up $installDir -> $backupPath"',
    "  if (Test-Path -LiteralPath $backupPath) {",
    "    Remove-Item -LiteralPath $backupPath -Recurse -Force -ErrorAction SilentlyContinue",
    "  }",
    "  New-Item -ItemType Directory -Path $backupPath -Force | Out-Null",
    "  Get-ChildItem -LiteralPath $installDir -Force | ForEach-Object {",
    "    Copy-Item -LiteralPath $_.FullName -Destination $backupPath -Recurse -Force",
    "  }",
    "  $backupCreated = $true",
    '  Write-HelperLog "Backup complete."',
    "",
    "  $installDirClean = if ($installDir.Length -gt 3) { $installDir.TrimEnd('\\') } else { $installDir }",
    '  $installerArgs = if ($useDArg -eq "1") { "/S /D=$installDirClean" } else { "/S" }',
    '  Write-HelperLog "Launching installer: $newExe $installerArgs"',
    "  $proc = Start-Process -FilePath $newExe -ArgumentList $installerArgs -Wait -PassThru -ErrorAction Stop",
    "  if (-not $proc) {",
    '    throw "Could not start the silent installer process."',
    "  }",
    '  Write-HelperLog "Installer exited with code $($proc.ExitCode)"',
    "  if ($proc.ExitCode -ne 0) {",
    '    throw "Silent installer exited with code $($proc.ExitCode)."',
    "  }",
    "",
    "  $verifyDeadline = (Get-Date).AddSeconds(30)",
    "  $replaced = $false",
    "  while ((Get-Date) -lt $verifyDeadline) {",
    "    if (Test-Path -LiteralPath $targetExe) {",
    "      $curHash = \"\"",
    "      $curTime = [int64]0",
    "      $curAsarHash = \"\"",
    "      try { $curHash = (Get-FileHash -LiteralPath $targetExe -Algorithm SHA256).Hash.ToLower() } catch {}",
    "      try { $curTime = (Get-Item -LiteralPath $targetExe).LastWriteTimeUtc.Ticks } catch {}",
    "      if (Test-Path -LiteralPath $asarPath) {",
    "        try { $curAsarHash = (Get-FileHash -LiteralPath $asarPath -Algorithm SHA256).Hash.ToLower() } catch {}",
    "      }",
    "      if (($beforeAppAsarHash -and $curAsarHash -and $curAsarHash -ne $beforeAppAsarHash) -or ($beforeHash -and $curHash -and $curHash -ne $beforeHash) -or ($beforeTime -gt 0 -and $curTime -gt 0 -and $curTime -ne $beforeTime)) {",
    "        $replaced = $true",
    "        break",
    "      }",
    "    }",
    "    Start-Sleep -Milliseconds 500",
    "  }",
    "  if (-not (Test-Path -LiteralPath $targetExe)) {",
    '    throw "Installed executable was not found after upgrade."',
    "  }",
    "  if (-not $replaced -and ($beforeAppAsarHash -or $beforeHash)) {",
    '    throw "Installer exited 0, but files in $installDirClean were not replaced. Run the downloaded Setup EXE manually from: $newExe"',
    "  }",
    "  $newProductVer = \"\"",
    "  try { $newProductVer = [string](Get-Item -LiteralPath $targetExe).VersionInfo.ProductVersion } catch {}",
    "",
    '  Write-HelperLog "Installer verified updated; newProductVer=$newProductVer"',
    '  Write-Marker -Status "success" -ErrMsg "" -NewProductVersion $newProductVer',
    "  if ($relaunch) {",
    "    $opened = Relaunch-App",
    "    if (-not $opened) {",
    '      Show-UpdateError -Title "CNC Cabinet Designer Pro Update" -Message "The update finished, but Windows could not reopen the app automatically. Please open:`r`n$targetExe"',
    "    }",
    "  }",
    "  exit 0",
    "} catch {",
    "  $errText = $_.Exception.Message",
    '  Write-HelperLog "ERROR: $errText"',
    "  if ($backupCreated -and (Test-Path -LiteralPath $backupPath)) {",
    "    try {",
    "      Get-ChildItem -LiteralPath $backupPath -Force | ForEach-Object {",
    "        Copy-Item -LiteralPath $_.FullName -Destination $installDir -Recurse -Force",
    "      }",
    "    } catch {",
    '      $errText = "$errText | Rollback error: $($_.Exception.Message)"',
    '      Write-HelperLog "ROLLBACK ERROR: $errText"',
    "    }",
    "  }",
    '  Write-Marker -Status "rolled_back" -ErrMsg $errText',
    '  Show-UpdateError -Title "CNC Cabinet Designer Pro Update Failed" -Message "Could not install the update:`r`n$errText`r`n`r`nDownloaded installer kept at:`r`n$newExe`r`n`r`nLog: $helperLog"',
    "  if ($relaunch) { Relaunch-App | Out-Null }",
    "  exit 1",
    "}",
    "",
  ].join("\r\n");
}

function handlePendingUpdateMarker() {
  const markerPath = getUpdateMarkerPath();
  if (!fs.existsSync(markerPath)) return null;
  let statusPayload = null;
  try {
    const raw = fs.readFileSync(markerPath, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    const status = parsed?.status === "rolled_back" ? "rolled_back" : parsed?.status === "success" ? "success" : null;
    if (!status) return null;

    const mode = parsed?.mode === "portable" ? "portable" : "setup";
    const updatesDir = getUpdatesDir();
    let cleanedUp = true;

    const tryRemove = (candidate, allowCheck) => {
      if (typeof candidate !== "string" || !candidate.trim()) return;
      const resolved = path.resolve(candidate);
      if (!allowCheck(resolved)) return;
      try {
        if (fs.existsSync(resolved)) {
          fs.rmSync(resolved, { recursive: true, force: true });
        }
      } catch (err) {
        cleanedUp = false;
        logDesktop("WARN", `Post-update cleanup skipped for ${resolved}: ${err instanceof Error ? err.message : String(err)}`);
      }
    };

    const portableExe = process.env.PORTABLE_EXECUTABLE_FILE ? path.resolve(process.env.PORTABLE_EXECUTABLE_FILE) : "";
    tryRemove(parsed.backupPath, (resolved) => {
      if (mode === "portable") {
        if (portableExe && resolved === `${portableExe}.bak`) return true;
        if (typeof parsed.targetExe === "string" && parsed.targetExe.trim()) {
          const expected = `${path.resolve(parsed.targetExe)}.bak`;
          if (resolved === expected) return true;
        }
        return false;
      }
      return isPathInsideDir(resolved, updatesDir);
    });

    const expectedVersion = typeof parsed.version === "string" && parsed.version.trim() ? normalizeVersion(parsed.version.trim()) : "";
    const expectedCommit = typeof parsed.targetCommit === "string" && parsed.targetCommit.trim() ? parsed.targetCommit.trim().toLowerCase().slice(0, 12) : "";
    const actualVersion = normalizeVersion(app.getVersion());
    const actualCommit = readBuildCommit().toLowerCase();
    const versionMatches = !expectedVersion || actualVersion === expectedVersion || actualVersion.split("-")[0] === expectedVersion.split("-")[0];
    const commitMatches =
      !expectedCommit ||
      Boolean(
        actualCommit &&
          actualCommit !== "local" &&
          (actualCommit.startsWith(expectedCommit) || expectedCommit.startsWith(actualCommit)),
      );
    const verified = status === "success" ? (expectedCommit ? commitMatches : versionMatches) : false;

    tryRemove(parsed.helperScriptPath, (resolved) => {
      return isPathInsideDir(resolved, updatesDir) && resolved.toLowerCase().endsWith(".ps1");
    });

    tryRemove(parsed.configPath, (resolved) => {
      return isPathInsideDir(resolved, updatesDir) && resolved.toLowerCase().endsWith(".json");
    });

    // Only delete the downloaded installer/EXE when the update succeeded AND the new version/commit is verified.
    // On rollback or mismatch, keep it so the user can retry immediately without re-downloading.
    if (status === "success" && verified) {
      tryRemove(parsed.tempDownloadPath, (resolved) => {
        return isPathInsideDir(resolved, updatesDir) && resolved.toLowerCase().endsWith(".exe");
      });
      clearReadyUpdateState();
    } else if (typeof parsed.tempDownloadPath === "string" && parsed.tempDownloadPath.trim()) {
      const keptPath = path.resolve(parsed.tempDownloadPath);
      if (isPathInsideDir(keptPath, updatesDir) && keptPath.toLowerCase().endsWith(".exe") && fs.existsSync(keptPath)) {
        logDesktop("INFO", `Kept downloaded update installer for retry: ${keptPath}`);
      }
    }

    statusPayload = {
      status,
      mode,
      version: expectedVersion || actualVersion,
      actualVersion,
      actualCommit,
      verified,
      ...(typeof parsed.error === "string" && parsed.error.trim() ? { error: parsed.error.trim() } : {}),
      cleanedUp,
    };
    logDesktop(
      status === "success" && verified ? "INFO" : "WARN",
      `Post-update status: ${status} (${mode}, expected=${expectedVersion || "?"}/${expectedCommit || "?"}, actual=${actualVersion}/${actualCommit}, verified=${verified}, cleanedUp=${cleanedUp})${statusPayload.error ? ` — ${statusPayload.error}` : ""}`,
    );
  } catch (err) {
    logDesktop("WARN", `Failed reading update marker: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    try {
      fs.rmSync(markerPath, { force: true });
    } catch {
      // ignore marker unlink errors
    }
  }
  return statusPayload;
}

function getLogPath() {
  try {
    return path.join(app.getPath("userData"), "desktop.log");
  } catch {
    return path.join(process.cwd(), "desktop.log");
  }
}

function logDesktop(level, message) {
  try {
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    fs.appendFileSync(getLogPath(), line, "utf8");
  } catch {
    // ignore logging failures
  }
}

function getWindowStatePath() {
  return path.join(app.getPath("userData"), "window-state.json");
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), "utf8");
    const parsed = JSON.parse(raw);
    const width = Number.isFinite(parsed.width) && parsed.width >= 1024 ? parsed.width : 1440;
    const height = Number.isFinite(parsed.height) && parsed.height >= 680 ? parsed.height : 900;
    let x = Number.isFinite(parsed.x) ? parsed.x : undefined;
    let y = Number.isFinite(parsed.y) ? parsed.y : undefined;
    if (x !== undefined && y !== undefined) {
      const visible = screen.getAllDisplays().some((d) => {
        const b = d.workArea;
        return x + 100 > b.x && x < b.x + b.width - 100 && y + 60 > b.y && y < b.y + b.height - 60;
      });
      if (!visible) {
        x = undefined;
        y = undefined;
      }
    }
    return {
      width,
      height,
      x,
      y,
      isMaximized: !!parsed.isMaximized,
    };
  } catch {
    return { width: 1440, height: 900, isMaximized: false };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = win.getNormalBounds();
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({ ...bounds, isMaximized }, null, 2),
      "utf8",
    );
  } catch {
    // ignore state persistence errors
  }
}

function isAllowedHost(rawUrl, allowSet) {
  try {
    const u = new URL(String(rawUrl));
    return u.protocol === "https:" && allowSet.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function sanitizeDownloadFileName(rawName) {
  const base = path.basename(String(rawName || "CNC-Cabinet-Designer-Pro-Update.exe"));
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  if (!cleaned || !cleaned.toLowerCase().endsWith(".exe")) {
    return "CNC-Cabinet-Designer-Pro-Update.exe";
  }
  return cleaned;
}

function classifyAsset(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("sha256") || lower.endsWith(".sha256")) return "checksums";
  if (lower.endsWith(".exe") && lower.includes("portable")) return "portable";
  if (lower.endsWith(".exe") && (lower.includes("setup") || lower.includes("installer"))) return "setup";
  if (lower.endsWith(".exe")) return "setup";
  return "other";
}

function normalizeVersion(raw) {
  return String(raw || "").trim().replace(/^v/i, "");
}

function extractBuildCommitFromBody(body, targetCommitish) {
  const text = String(body || "");
  const match = text.match(/\*\*Build Commit\*\*:\s*`([a-f0-9]{7,40})`/i);
  if (match) return match[1].toLowerCase().slice(0, 12);
  const tc = String(targetCommitish || "").trim().toLowerCase();
  if (/^[a-f0-9]{7,40}$/.test(tc)) return tc.slice(0, 12);
  return "";
}

function cleanupStaleTempDownloads(updatesDir, keepFileName) {
  try {
    if (!fs.existsSync(updatesDir)) return;
    const keepLower = String(keepFileName || "").toLowerCase();
    for (const entry of fs.readdirSync(updatesDir)) {
      const lower = entry.toLowerCase();
      if (!lower.endsWith(".exe")) continue;
      if (keepLower && lower === keepLower) continue;
      const full = path.join(updatesDir, entry);
      if (isPathInsideDir(full, updatesDir)) {
        fs.rmSync(full, { force: true });
      }
    }
  } catch {
    // best-effort temp cleanup
  }
}

function httpsGetBuffer(
  rawUrl,
  { timeoutMs = 6000, maxRedirects = 5, maxBytes = 2 * 1024 * 1024, followRedirects = true, ifNoneMatch = "" } = {},
) {
  return new Promise((resolve, reject) => {
    if (!isAllowedHost(rawUrl, ALLOWED_DOWNLOAD_HOSTS)) {
      reject(new Error(`Blocked disallowed host for URL: ${rawUrl}`));
      return;
    }
    let settled = false;
    let req = null;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadlineTimer);
      fn(val);
    };
    const deadlineTimer = setTimeout(() => {
      const err = new Error("Timed out connecting to GitHub.");
      if (req) {
        try { req.destroy(err); } catch {}
      }
      finish(reject, err);
    }, timeoutMs);

    const headers = {
      "User-Agent": `CNC-Cabinet-Designer-Pro/${app.getVersion()}`,
      Accept: "application/vnd.github+json",
      "Accept-Encoding": "gzip, deflate, br",
    };
    if (ifNoneMatch) headers["If-None-Match"] = ifNoneMatch;

    req = https.get(
      rawUrl,
      { headers, timeout: timeoutMs },
      (res) => {
        const status = res.statusCode || 0;
        if (followRedirects && status >= 300 && status < 400 && res.headers.location && maxRedirects > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, rawUrl).toString();
          clearTimeout(deadlineTimer);
          httpsGetBuffer(nextUrl, { timeoutMs, maxRedirects: maxRedirects - 1, maxBytes, followRedirects, ifNoneMatch })
            .then((v) => finish(resolve, v))
            .catch((e) => finish(reject, e));
          return;
        }
        if (status === 304) {
          res.resume();
          finish(resolve, { status: 304, headers: res.headers || {}, buffer: Buffer.alloc(0) });
          return;
        }
        const encoding = String(res.headers["content-encoding"] || "").toLowerCase();
        let stream = res;
        if (encoding === "gzip") {
          stream = res.pipe(zlib.createGunzip());
        } else if (encoding === "deflate") {
          stream = res.pipe(zlib.createInflate());
        } else if (encoding === "br" && typeof zlib.createBrotliDecompress === "function") {
          stream = res.pipe(zlib.createBrotliDecompress());
        }
        const chunks = [];
        let received = 0;
        stream.on("data", (chunk) => {
          received += chunk.length;
          if (received > maxBytes) {
            const err = new Error("Response exceeded maximum allowed size.");
            try { req.destroy(err); } catch {}
            finish(reject, err);
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () => {
          finish(resolve, { status, headers: res.headers || {}, buffer: Buffer.concat(chunks) });
        });
        stream.on("error", (err) => {
          finish(reject, err);
        });
      },
    );
    req.on("timeout", () => {
      const err = new Error("Timed out connecting to GitHub.");
      try { req.destroy(err); } catch {}
      finish(reject, err);
    });
    req.on("error", (err) => finish(reject, err));
  });
}

function sendUpdateProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("cnc:update:progress", payload);
  }
}

function getReadyUpdateStatePayload() {
  const mode = isPortableRuntime() ? "portable" : "setup";
  const hasReadyUpdate = Boolean(lastDownloadedFilePath && fs.existsSync(lastDownloadedFilePath));
  if (!hasReadyUpdate) {
    return {
      hasReadyUpdate: false,
      installOnClose: false,
      mode,
    };
  }
  return {
    hasReadyUpdate: true,
    filePath: lastDownloadedFilePath,
    fileName: path.basename(lastDownloadedFilePath),
    version: lastDownloadedVersion || undefined,
    targetCommit: lastDownloadedCommit || undefined,
    checksumStatus: lastDownloadedChecksumStatus,
    installOnClose: Boolean(installOnCloseState && installOnCloseState.filePath === lastDownloadedFilePath),
    mode,
  };
}

function broadcastReadyUpdateState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("cnc:update:ready-changed", getReadyUpdateStatePayload());
  }
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

function downloadFileWithProgress(rawUrl, destPath, { maxRedirects = 5, timeoutMs = 60000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!isAllowedHost(rawUrl, ALLOWED_DOWNLOAD_HOSTS)) {
      reject(new Error("Blocked download from untrusted host."));
      return;
    }
    const req = https.get(
      rawUrl,
      {
        headers: {
          "User-Agent": `CNC-Cabinet-Designer-Pro/${app.getVersion()}`,
          Accept: "application/octet-stream",
        },
        timeout: timeoutMs,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && maxRedirects > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, rawUrl).toString();
          downloadFileWithProgress(nextUrl, destPath, { maxRedirects: maxRedirects - 1, timeoutMs })
            .then(resolve)
            .catch(reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`GitHub download failed with HTTP ${status}`));
          return;
        }

        const totalBytes = Number(res.headers["content-length"] || 0);
        let receivedBytes = 0;
        const hash = crypto.createHash("sha256");
        const out = fs.createWriteStream(destPath);
        let lastEmit = 0;

        res.on("data", (chunk) => {
          if (activeDownloadCancelled) {
            req.destroy(new Error("CANCELLED"));
            return;
          }
          receivedBytes += chunk.length;
          hash.update(chunk);
          const now = Date.now();
          if (now - lastEmit >= 120) {
            lastEmit = now;
            const percent = totalBytes > 0 ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : 0;
            sendUpdateProgress({
              phase: "downloading",
              receivedBytes,
              totalBytes,
              percent,
              fileName: path.basename(destPath),
            });
          }
        });

        out.on("error", (err) => {
          req.destroy(err);
        });

        out.on("finish", () => {
          out.close(() => {
            if (activeDownloadCancelled) {
              try { fs.unlinkSync(destPath); } catch {}
              reject(new Error("CANCELLED"));
              return;
            }
            resolve({ receivedBytes, totalBytes: totalBytes || receivedBytes, sha256: hash.digest("hex") });
          });
        });

        res.on("error", (err) => {
          out.destroy();
          try { fs.unlinkSync(destPath); } catch {}
          reject(err);
        });

        res.pipe(out);
      },
    );

    activeDownloadReq = req;
    req.on("timeout", () => req.destroy(new Error("Download timed out.")));
    req.on("error", (err) => {
      try { fs.unlinkSync(destPath); } catch {}
      reject(err);
    });
  });
}

function parseSha256ForFile(text, fileName) {
  const target = path.basename(fileName).toLowerCase();
  const lines = String(text || "").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (!match) continue;
    const entryName = path.basename(match[2].trim()).toLowerCase();
    if (entryName === target) return match[1].toLowerCase();
  }
  return null;
}

function registerUpdateIpcHandlers() {
  ipcMain.handle("cnc:open-external-safe", async (_event, url) => {
    if (!isAllowedHost(url, ALLOWED_EXTERNAL_HOSTS) && !isAllowedHost(url, ALLOWED_DOWNLOAD_HOSTS)) {
      return { ok: false, error: "Only official GitHub links can be opened." };
    }
    try {
      await shell.openExternal(String(url));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle("cnc:show-item-in-folder", async (_event, filePath) => {
    if (typeof filePath !== "string" || !filePath || filePath !== lastDownloadedFilePath) {
      return { ok: false };
    }
    if (!fs.existsSync(filePath)) return { ok: false };
    shell.showItemInFolder(filePath);
    return { ok: true };
  });

  const UPDATE_CHECK_CACHE_TTL_MS = 45 * 1000;
  let updateCache = null;
  let releasesEtag = "";
  let cachedRelease = undefined;
  let commitsEtag = "";
  let cachedRecentCommits = [];
  let activeUpdateCheckPromise = null;

  ipcMain.handle("cnc:update:check", async (_event, opts) => {
    const force = Boolean(opts && opts.force);
    const currentVersion = app.getVersion();
    const currentCommit = readBuildCommit();
    if (!force && updateCache && Date.now() - updateCache.checkedAtMs < UPDATE_CHECK_CACHE_TTL_MS) {
      return {
        ...updateCache.result,
        currentVersion,
        currentCommit,
      };
    }
    if (activeUpdateCheckPromise) {
      return activeUpdateCheckPromise;
    }

    activeUpdateCheckPromise = (async () => {
      const checkedAt = new Date().toISOString();
      const apiBase = `https://api.github.com/repos/${GITHUB_REPO_SLUG}`;

      try {
        const [releasesRes, commitsRes] = await Promise.all([
          httpsGetBuffer(`${apiBase}/releases?per_page=5`, { timeoutMs: 6000, ifNoneMatch: releasesEtag }).catch(() => ({
            status: 0,
            headers: {},
            buffer: Buffer.alloc(0),
          })),
          httpsGetBuffer(`${apiBase}/commits?sha=main&per_page=5`, { timeoutMs: 3500, ifNoneMatch: commitsEtag }).catch(() => ({
            status: 0,
            headers: {},
            buffer: Buffer.alloc(0),
          })),
        ]);

        if (releasesRes.status === 0 && commitsRes.status === 0) {
          if (updateCache) {
            return { ...updateCache.result, currentVersion, currentCommit };
          }
          return {
            ok: false,
            error: "Could not reach GitHub. Check your internet connection or plane mode.",
            checkedAt,
            currentVersion,
            currentCommit,
            hasRelease: false,
            recentCommits: [],
          };
        }

        if (releasesRes.status === 403) {
          if (updateCache) {
            return { ...updateCache.result, currentVersion, currentCommit };
          }
          const webLatest = await httpsGetBuffer(`${GITHUB_RELEASES_URL}/latest`, {
            followRedirects: false,
            timeoutMs: 4000,
          }).catch(() => null);
          const location = webLatest?.headers?.location ? String(webLatest.headers.location) : "";
          const tagMatch = location.match(/\/releases\/tag\/([^/?#]+)/);
          if (webLatest && webLatest.status >= 300 && webLatest.status < 400 && tagMatch) {
            const tag = decodeURIComponent(tagMatch[1]);
            return {
              ok: true,
              checkedAt,
              currentVersion,
              currentCommit,
              hasRelease: true,
              release: {
                tag,
                version: normalizeVersion(tag),
                name: `Release ${tag}`,
                url: `${GITHUB_RELEASES_URL}/tag/${encodeURIComponent(tag)}`,
                publishedAt: "",
                body: "GitHub API rate limit reached (HTTP 403). Found the latest release tag — retry in a few minutes to update automatically.",
                prerelease: /-(alpha|beta|rc|build)/i.test(tag),
                assets: [],
              },
              recentCommits: [],
            };
          }

          let apiMsg = "";
          try {
            const parsed = JSON.parse(releasesRes.buffer.toString("utf8"));
            if (typeof parsed?.message === "string") apiMsg = parsed.message;
          } catch {}
          const remaining = releasesRes.headers?.["x-ratelimit-remaining"];
          const resetSec = Number(releasesRes.headers?.["x-ratelimit-reset"] || 0);
          const resetTime = resetSec > 0 ? new Date(resetSec * 1000).toLocaleTimeString() : "";
          const reason =
            String(remaining) === "0" || /rate limit/i.test(apiMsg)
              ? `GitHub API rate limit reached${resetTime ? ` (resets at ${resetTime})` : ""}. Wait a few minutes and try again.`
              : apiMsg
                ? `GitHub returned HTTP 403: ${apiMsg}`
                : `GitHub returned HTTP 403 for ${GITHUB_REPO_SLUG}. If this repo is private or blocked by network policy, check your access settings.`;
          return {
            ok: false,
            error: reason,
            checkedAt,
            currentVersion,
            currentCommit,
            hasRelease: false,
            recentCommits: [],
          };
        }

        if (releasesRes.status >= 400 && releasesRes.status !== 404 && commitsRes.status >= 400) {
          if (updateCache) {
            return { ...updateCache.result, currentVersion, currentCommit };
          }
          return {
            ok: false,
            error: `GitHub returned HTTP ${releasesRes.status}.`,
            checkedAt,
            currentVersion,
            currentCommit,
            hasRelease: false,
            recentCommits: [],
          };
        }

        if (releasesRes.status === 404 && commitsRes.status === 404) {
          return {
            ok: false,
            error: `GitHub returned HTTP 404 for ${GITHUB_REPO_SLUG}. If this repository is private, unauthenticated in-app updates cannot access it.`,
            checkedAt,
            currentVersion,
            currentCommit,
            hasRelease: false,
            recentCommits: [],
          };
        }

        let release = cachedRelease;
        if (releasesRes.status === 304) {
          if (releasesRes.headers?.etag) releasesEtag = String(releasesRes.headers.etag);
        } else if (releasesRes.status >= 200 && releasesRes.status < 300) {
          if (releasesRes.headers?.etag) releasesEtag = String(releasesRes.headers.etag);
          const parsedReleases = JSON.parse(releasesRes.buffer.toString("utf8"));
          const list = Array.isArray(parsedReleases) ? parsedReleases : parsedReleases ? [parsedReleases] : [];
          const nonDraft = list.filter((r) => r && !r.draft);
          const mapOne = (raw) => {
            const tag = String(raw.tag_name || "").trim();
            const bodyFull = String(raw.body || "");
            const assets = (Array.isArray(raw.assets) ? raw.assets : [])
              .map((a) => ({
                name: String(a.name || ""),
                url: String(a.browser_download_url || ""),
                size: Number(a.size || 0),
                kind: classifyAsset(a.name),
              }))
              .filter((a) => a.name && a.url);
            const buildCommit = extractBuildCommitFromBody(bodyFull, raw.target_commitish);
            return {
              tag: tag || `v${currentVersion}`,
              version: normalizeVersion(tag || currentVersion),
              name: String(raw.name || tag || "Latest Release"),
              url: String(raw.html_url || GITHUB_RELEASES_URL),
              publishedAt: String(raw.published_at || raw.created_at || ""),
              body: bodyFull.slice(0, 4000),
              prerelease: Boolean(raw.prerelease),
              ...(buildCommit ? { buildCommit } : {}),
              assets,
            };
          };
          const mapped = nonDraft.map(mapOne);
          const preferredKind = isPortableRuntime() ? "portable" : "setup";
          release =
            mapped.find((r) => r.assets.some((a) => a.kind === preferredKind)) ||
            mapped.find((r) => r.assets.some((a) => a.kind === "setup" || a.kind === "portable")) ||
            mapped[0];
          cachedRelease = release;
        } else if (releasesRes.status === 404) {
          release = undefined;
          cachedRelease = undefined;
        }

        let recentCommits = cachedRecentCommits;
        if (commitsRes.status === 304) {
          if (commitsRes.headers?.etag) commitsEtag = String(commitsRes.headers.etag);
        } else if (commitsRes.status >= 200 && commitsRes.status < 300) {
          if (commitsRes.headers?.etag) commitsEtag = String(commitsRes.headers.etag);
          const rawCommits = JSON.parse(commitsRes.buffer.toString("utf8"));
          if (Array.isArray(rawCommits)) {
            recentCommits = rawCommits.slice(0, 5).map((c) => {
              const sha = String(c.sha || "");
              const msg = String(c.commit?.message || "").trim().split(/\r?\n/)[0] || "(no message)";
              return {
                sha,
                shortSha: sha.slice(0, 7),
                message: msg,
                date: String(c.commit?.author?.date || ""),
                author: String(c.commit?.author?.name || "Unknown"),
                url: String(c.html_url || GITHUB_REPO_URL),
              };
            });
            cachedRecentCommits = recentCommits;
          }
        }

        const result = {
          ok: true,
          checkedAt,
          currentVersion,
          currentCommit,
          hasRelease: Boolean(release),
          release,
          mainHeadCommit: recentCommits[0],
          recentCommits,
        };
        updateCache = { checkedAtMs: Date.now(), result };
        return result;
      } catch (err) {
        logDesktop("WARN", `Update check failed: ${err instanceof Error ? err.message : String(err)}`);
        if (updateCache) {
          return { ...updateCache.result, currentVersion, currentCommit };
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Update check failed.",
          checkedAt,
          currentVersion,
          currentCommit,
          hasRelease: false,
          recentCommits: [],
        };
      } finally {
        activeUpdateCheckPromise = null;
      }
    })();

    return activeUpdateCheckPromise;
  });

  ipcMain.handle("cnc:update:cancel", async () => {
    activeDownloadCancelled = true;
    if (activeDownloadReq) {
      try { activeDownloadReq.destroy(new Error("CANCELLED")); } catch {}
      activeDownloadReq = null;
    }
    return { ok: true };
  });

  ipcMain.handle("cnc:update:consume-post-status", async () => {
    if (!pendingPostUpdateStatus) {
      pendingPostUpdateStatus = handlePendingUpdateMarker();
    }
    const out = pendingPostUpdateStatus;
    pendingPostUpdateStatus = null;
    return out;
  });

  ipcMain.handle("cnc:update:download", async (_event, payload) => {
    const assetUrl = String(payload?.assetUrl || "");
    const checksumsUrl = payload?.checksumsUrl ? String(payload.checksumsUrl) : "";
    const fileName = sanitizeDownloadFileName(payload?.fileName);
    const version = payload?.version ? normalizeVersion(payload.version) : "";
    const targetCommit = payload?.targetCommit ? String(payload.targetCommit).trim().toLowerCase().slice(0, 12) : "";

    if (!isAllowedHost(assetUrl, ALLOWED_DOWNLOAD_HOSTS)) {
      return {
        phase: "error",
        receivedBytes: 0,
        totalBytes: 0,
        percent: 0,
        error: "Update URL is not an official GitHub Release host.",
      };
    }

    // Always download into the OS temp folder so neither Portable nor Setup creates duplicate EXEs in Downloads.
    const updatesDir = getUpdatesDir();
    fs.mkdirSync(updatesDir, { recursive: true });
    cleanupStaleTempDownloads(updatesDir, "");
    const destPath = path.join(updatesDir, fileName);

    activeDownloadCancelled = false;
    try {
      const downloaded = await downloadFileWithProgress(assetUrl, destPath);
      activeDownloadReq = null;

      if (downloaded.receivedBytes < 1024 * 1024) {
        try { fs.unlinkSync(destPath); } catch {}
        return {
          phase: "error",
          receivedBytes: downloaded.receivedBytes,
          totalBytes: downloaded.totalBytes,
          percent: 0,
          error: "Downloaded file was unexpectedly small and was discarded for safety.",
        };
      }

      let checksumStatus = "missing";
      if (checksumsUrl && isAllowedHost(checksumsUrl, ALLOWED_DOWNLOAD_HOSTS)) {
        sendUpdateProgress({
          phase: "verifying",
          receivedBytes: downloaded.receivedBytes,
          totalBytes: downloaded.totalBytes,
          percent: 99,
          fileName,
        });
        try {
          const sumRes = await httpsGetBuffer(checksumsUrl, { maxBytes: 256 * 1024 });
          if (sumRes.status >= 200 && sumRes.status < 300) {
            const expected = parseSha256ForFile(sumRes.buffer.toString("utf8"), fileName);
            if (expected) {
              if (expected !== downloaded.sha256.toLowerCase()) {
                try { fs.unlinkSync(destPath); } catch {}
                return {
                  phase: "error",
                  receivedBytes: downloaded.receivedBytes,
                  totalBytes: downloaded.totalBytes,
                  percent: 0,
                  checksumStatus: "mismatch",
                  error: "SHA-256 checksum mismatch. The download was removed for safety.",
                };
              }
              checksumStatus = "verified";
            }
          }
        } catch (err) {
          logDesktop("WARN", `Checksum fetch failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      if (isPortableRuntime() && process.env.PORTABLE_EXECUTABLE_FILE && fs.existsSync(process.env.PORTABLE_EXECUTABLE_FILE)) {
        try {
          const runningSha = await computeFileSha256(process.env.PORTABLE_EXECUTABLE_FILE);
          if (runningSha.toLowerCase() === downloaded.sha256.toLowerCase()) {
            try { fs.unlinkSync(destPath); } catch {}
            return {
              phase: "error",
              receivedBytes: downloaded.receivedBytes,
              totalBytes: downloaded.totalBytes,
              percent: 0,
              checksumStatus,
              error: "Downloaded EXE is identical to the currently running version.",
            };
          }
        } catch {
          // ignore if running EXE hash cannot be read
        }
      }

      lastDownloadedFilePath = destPath;
      lastDownloadedVersion = version;
      lastDownloadedCommit = targetCommit;
      lastDownloadedSha256 = downloaded.sha256.toLowerCase();
      lastDownloadedChecksumStatus = checksumStatus;
      installOnCloseState = null;
      skippedClosePromptForPath = "";
      persistReadyUpdateState({
        filePath: destPath,
        fileName,
        version,
        targetCommit,
        sha256: lastDownloadedSha256,
        checksumStatus,
        downloadedAt: new Date().toISOString(),
      });
      const done = {
        phase: "ready",
        receivedBytes: downloaded.receivedBytes,
        totalBytes: downloaded.totalBytes,
        percent: 100,
        fileName,
        filePath: destPath,
        sha256: downloaded.sha256,
        expectedVersion: version || undefined,
        targetCommit: targetCommit || undefined,
        checksumStatus,
      };
      sendUpdateProgress(done);
      broadcastReadyUpdateState();
      logDesktop("INFO", `Downloaded update ${fileName} (${downloaded.receivedBytes} bytes, checksum=${checksumStatus}, target=${version || "?"}/${targetCommit || "?"}) to temp`);
      return done;
    } catch (err) {
      activeDownloadReq = null;
      if (err instanceof Error && err.message === "CANCELLED") {
        const cancelled = { phase: "cancelled", receivedBytes: 0, totalBytes: 0, percent: 0, fileName };
        sendUpdateProgress(cancelled);
        return cancelled;
      }
      const failed = {
        phase: "error",
        receivedBytes: 0,
        totalBytes: 0,
        percent: 0,
        fileName,
        error: err instanceof Error ? err.message : "Download failed.",
      };
      sendUpdateProgress(failed);
      logDesktop("ERROR", `Update download failed: ${failed.error}`);
      return failed;
    }
  });

  ipcMain.handle("cnc:update:get-ready-state", async () => {
    return getReadyUpdateStatePayload();
  });

  ipcMain.handle("cnc:update:set-install-on-close", async (_event, payload) => {
    const enabled = Boolean(payload?.enabled);
    if (!enabled) {
      installOnCloseState = null;
      broadcastReadyUpdateState();
      return { ok: true, enabled: false };
    }
    const filePath = String(payload?.filePath || lastDownloadedFilePath || "");
    if (!filePath || filePath !== lastDownloadedFilePath || !fs.existsSync(filePath)) {
      return { ok: false, enabled: false, error: "Verified update file could not be found." };
    }
    if (isDev || process.platform !== "win32") {
      return {
        ok: false,
        enabled: false,
        error: "Update on Close is only supported inside a packaged Windows desktop build.",
      };
    }
    const mode = isPortableRuntime() ? "portable" : "setup";
    const assetKind = classifyAsset(path.basename(filePath));
    if (mode === "portable" && assetKind === "setup") {
      return {
        ok: false,
        enabled: false,
        error: "This release does not include a Portable EXE asset.",
      };
    }
    if (mode === "setup" && assetKind === "portable") {
      return {
        ok: false,
        enabled: false,
        error: "This release only includes a Portable EXE asset, which cannot upgrade a Setup installation.",
      };
    }
    const resolvedTarget = resolveInPlaceTarget(mode);
    if (!resolvedTarget.ok) {
      return { ok: false, enabled: false, error: resolvedTarget.error };
    }
    const writeStrategy = resolveWriteStrategy(mode, resolvedTarget.installDir);
    if (!writeStrategy.ok) {
      return { ok: false, enabled: false, error: writeStrategy.error };
    }
    const version = (payload?.version ? normalizeVersion(payload.version) : "") || lastDownloadedVersion || app.getVersion();
    const targetCommit = payload?.targetCommit ? String(payload.targetCommit).trim().toLowerCase().slice(0, 12) : lastDownloadedCommit;
    installOnCloseState = { filePath, version, targetCommit, mode, needsElevation: writeStrategy.needsElevation };
    broadcastReadyUpdateState();
    logDesktop("INFO", `Armed update-on-close for ${mode} v${version} (${targetCommit || "no-commit"}, needsElevation=${writeStrategy.needsElevation})`);
    return { ok: true, enabled: true, needsElevation: writeStrategy.needsElevation };
  });

  ipcMain.handle("cnc:update:install", async (_event, payload) => {
    if (payload?.confirmed !== true) {
      return { ok: false, error: "Update requires explicit user confirmation before closing the app." };
    }
    const relaunch = payload?.relaunch !== false;
    const filePath = String(payload?.filePath || "");
    const launchRes = await launchInPlaceUpdateHelper({
      filePath,
      version: payload?.version,
      targetCommit: payload?.targetCommit,
      relaunch,
    });
    if (!launchRes.ok) return launchRes;
    isCloseApproved = true;
    setTimeout(() => {
      app.quit();
    }, 650);
    return launchRes;
  });
}

async function launchInPlaceUpdateHelper({ filePath, version, targetCommit, relaunch }) {
  if (updateHelperLaunched) {
    return { ok: true, alreadyLaunched: true };
  }
  if (!filePath || filePath !== lastDownloadedFilePath || !fs.existsSync(filePath)) {
    return { ok: false, error: "Verified update file could not be found." };
  }
  if (isDev || process.platform !== "win32") {
    return {
      ok: false,
      error: "In-place EXE replacement is only supported inside a packaged Windows desktop build.",
    };
  }

  const mode = isPortableRuntime() ? "portable" : "setup";
  const assetKind = classifyAsset(path.basename(filePath));
  if (mode === "portable" && assetKind === "setup") {
    return {
      ok: false,
      error: "This release does not include a Portable EXE asset. Download the Setup installer manually to switch modes.",
    };
  }
  if (mode === "setup" && assetKind === "portable") {
    return {
      ok: false,
      error: "This release only includes a Portable EXE asset, which cannot silently upgrade a Setup installation.",
    };
  }

  const resolvedTarget = resolveInPlaceTarget(mode);
  if (!resolvedTarget.ok) {
    return { ok: false, error: resolvedTarget.error };
  }

  const writeStrategy = resolveWriteStrategy(mode, resolvedTarget.installDir);
  if (!writeStrategy.ok) {
    return { ok: false, error: writeStrategy.error };
  }
  const needsElevation = Boolean(writeStrategy.needsElevation);

  const updatesDir = getUpdatesDir();
  const markerFile = getUpdateMarkerPath();
  const helperLogPath = getHelperLogPath();
  const targetVersion =
    (version ? normalizeVersion(version) : "") || lastDownloadedVersion || app.getVersion();
  const resolvedCommit =
    (targetCommit ? String(targetCommit).trim().toLowerCase().slice(0, 12) : "") || lastDownloadedCommit || "";
  const helperFileName = mode === "portable" ? "apply-portable-update.ps1" : "apply-setup-update.ps1";
  const helperScriptPath = path.join(updatesDir, helperFileName);
  const configPath = path.join(updatesDir, mode === "portable" ? "portable-update-job.json" : "setup-update-job.json");
  const startupFlagPath = path.join(updatesDir, `helper-started-${process.pid}-${Date.now()}.flag`);
  const backupPath =
    mode === "portable"
      ? `${resolvedTarget.targetExe}.bak`
      : path.join(updatesDir, `setup-backup-${Date.now()}`);
  const stagedPath = `${resolvedTarget.targetExe}.new.tmp`;

  try {
    fs.mkdirSync(updatesDir, { recursive: true });
    try { fs.rmSync(startupFlagPath, { force: true }); } catch {}

    // Persist job metadata as UTF-8 JSON for BOTH portable and setup (elevated & non-elevated)
    // so neither UAC elevation nor detached spawn can ever lose parameters.
    const jobConfig = {
      targetExe: resolvedTarget.targetExe,
      installDir: resolvedTarget.installDir,
      newExe: filePath,
      backupPath,
      stagedPath,
      markerFile,
      helperScript: helperScriptPath,
      helperLogPath,
      startupFlagPath,
      targetVersion,
      targetCommit: resolvedCommit,
      expectedSha256: lastDownloadedSha256 || "",
      relaunch: relaunch ? "1" : "0",
      oldPid: String(process.pid),
      useDArg: "1",
      elevated: needsElevation ? "1" : "0",
    };
    fs.writeFileSync(configPath, JSON.stringify(jobConfig, null, 2), "utf8");

    const scriptContent =
      mode === "portable"
        ? buildPortableUpdateScript(configPath)
        : buildSetupUpdateScript(configPath);
    fs.writeFileSync(helperScriptPath, `\uFEFF${scriptContent}`, "utf8");

    const systemRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
    const psExe = path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    const psBin = fs.existsSync(psExe) ? psExe : "powershell.exe";

    const helperEnv = {
      ...process.env,
      CNC_TARGET_EXE: resolvedTarget.targetExe,
      CNC_INSTALL_DIR: resolvedTarget.installDir,
      CNC_NEW_EXE: filePath,
      CNC_BACKUP_PATH: backupPath,
      CNC_STAGED_PATH: stagedPath,
      CNC_MARKER_FILE: markerFile,
      CNC_HELPER_SCRIPT: helperScriptPath,
      CNC_HELPER_LOG: helperLogPath,
      CNC_STARTUP_FLAG: startupFlagPath,
      CNC_TARGET_VERSION: targetVersion,
      CNC_TARGET_COMMIT: resolvedCommit,
      CNC_EXPECTED_SHA256: lastDownloadedSha256 || "",
      CNC_RELAUNCH: relaunch ? "1" : "0",
      CNC_OLD_PID: String(process.pid),
      CNC_USE_D_ARG: "1",
      CNC_ELEVATED: needsElevation ? "1" : "0",
    };

    if (mode === "setup" && needsElevation) {
      const elevateErrLog = path.join(updatesDir, "elevate-error.log");
      try { fs.rmSync(elevateErrLog, { force: true }); } catch {}

      const elevateCmd = [
        "try {",
        "  $scriptArg = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File \"' + $env:CNC_HELPER_SCRIPT + '\"'",
        "  Start-Process -FilePath $env:CNC_PS_BIN -ArgumentList $scriptArg -Verb RunAs -WindowStyle Hidden -ErrorAction Stop | Out-Null",
        "  exit 0",
        "} catch {",
        "  try { [System.IO.File]::WriteAllText($env:CNC_ELEVATE_ERR, [string]$_.Exception.Message, [System.Text.Encoding]::UTF8) } catch {}",
        "  exit 1",
        "}",
      ].join("; ");

      const elevatedOk = await new Promise((resolve) => {
        const launcher = spawn(
          psBin,
          ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-Command", elevateCmd],
          {
            stdio: "ignore",
            windowsHide: true,
            env: {
              ...process.env,
              CNC_PS_BIN: psBin,
              CNC_HELPER_SCRIPT: helperScriptPath,
              CNC_ELEVATE_ERR: elevateErrLog,
            },
          },
        );
        launcher.once("error", (err) => {
          logDesktop("ERROR", `Failed spawning PowerShell UAC launcher: ${err.message}`);
          resolve(false);
        });
        launcher.once("close", (code) => resolve(code === 0));
      });

      if (!elevatedOk) {
        let detail = "";
        try {
          if (fs.existsSync(elevateErrLog)) {
            detail = fs.readFileSync(elevateErrLog, "utf8").replace(/^\uFEFF/, "").trim();
            fs.rmSync(elevateErrLog, { force: true });
          }
        } catch {}
        try { fs.rmSync(configPath, { force: true }); } catch {}
        try { fs.rmSync(startupFlagPath, { force: true }); } catch {}
        const isCancel = !detail || /cancel|1223|denied/i.test(detail);
        logDesktop("WARN", `Elevated setup update ${isCancel ? "cancelled/denied" : "failed to launch"} for ${resolvedTarget.installDir}${detail ? `: ${detail}` : ""}`);
        return {
          ok: false,
          cancelled: isCancel,
          error: isCancel
            ? "Administrator permission was cancelled or denied. The app was kept open and not updated."
            : `Could not launch elevated updater: ${detail}`,
        };
      }

      const confirmed = await waitForFileExists(startupFlagPath, 8000);
      try { fs.rmSync(startupFlagPath, { force: true }); } catch {}
      if (!confirmed) {
        logDesktop("ERROR", `Elevated updater did not confirm startup (flag missing). Check ${helperLogPath}`);
        return {
          ok: false,
          error: `The updater helper did not start properly. Your app was kept open and your download is saved. Log: ${helperLogPath}`,
        };
      }
    } else {
      let spawnError = null;
      let exitedEarlyCode = null;
      const child = spawn(
        psBin,
        [
          "-NoProfile",
          "-NonInteractive",
          "-WindowStyle",
          "Hidden",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          helperScriptPath,
        ],
        {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
          env: helperEnv,
        },
      );
      child.once("error", (err) => {
        spawnError = err;
        logDesktop("ERROR", `Failed to launch in-place updater helper: ${err.message}`);
      });
      child.once("exit", (code) => {
        exitedEarlyCode = code;
      });
      child.unref();

      const confirmed = await waitForFileExists(
        startupFlagPath,
        5000,
        () => Boolean(spawnError) || exitedEarlyCode !== null,
      );
      try { fs.rmSync(startupFlagPath, { force: true }); } catch {}

      if (spawnError || !confirmed) {
        const reason = spawnError
          ? `Could not launch PowerShell updater: ${spawnError.message}`
          : exitedEarlyCode !== null
            ? `Updater helper exited immediately (code ${exitedEarlyCode}) before starting.`
            : "Updater helper did not confirm startup within 5 seconds (possibly blocked by antivirus or Windows policy).";
        logDesktop("ERROR", `${reason} Log: ${helperLogPath}`);
        return {
          ok: false,
          error: `${reason} Your app was kept open and the downloaded update was saved.`,
        };
      }
    }

    updateHelperLaunched = true;
    installOnCloseState = null;
    logDesktop(
      "INFO",
      `Scheduled in-place ${mode} update to v${targetVersion} (${resolvedCommit || "no-commit"}, relaunch=${relaunch}, elevated=${needsElevation}): target=${resolvedTarget.targetExe}`,
    );
    return { ok: true, mode, elevated: needsElevation, filePath, targetPath: resolvedTarget.targetExe };
  } catch (err) {
    updateHelperLaunched = false;
    logDesktop("ERROR", `Could not prepare in-place update: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function buildErrorHtml(title, detail) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(APP_TITLE)}</title>
<style>
  body { margin:0; font-family:"Segoe UI",Arial,sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; height:100vh; }
  .box { max-width:580px; padding:28px; border-radius:10px; background:#1e293b; border:1px solid #334155; }
  h1 { margin:0 0 10px; font-size:20px; }
  p { margin:0 0 12px; font-size:13px; line-height:1.55; color:#cbd5e1; }
  pre { margin:0 0 16px; padding:10px; border-radius:6px; background:#020617; color:#fca5a5; font-size:11px; overflow:auto; white-space:pre-wrap; }
  button { border:0; border-radius:6px; padding:8px 16px; background:#0284c7; color:#fff; font-weight:600; cursor:pointer; }
</style>
</head>
<body>
  <div class="box">
    <h1>${esc(title)}</h1>
    <p>CNC Cabinet Designer Pro hit an error while loading the workspace.</p>
    <pre>${esc(detail)}</pre>
    <p>Diagnostic log: <code>${esc(getLogPath())}</code></p>
    <button onclick="location.href='cnc-retry://reload'">Retry Load</button>
  </div>
</body>
</html>`;
}

function showLoadFailure(win, title, detail) {
  if (!win || win.isDestroyed()) return;
  logDesktop("ERROR", `${title}: ${detail}`);
  const html = buildErrorHtml(title, detail);
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => {});
  if (!win.isVisible()) win.show();
}

function buildAppMenu() {
  const buildCommit = readBuildCommit();
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Reload Workspace",
          accelerator: "CmdOrCtrl+R",
          click: () => mainWindow?.webContents.reload(),
        },
        { type: "separator" },
        { role: "quit", label: "Exit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        ...(isDev ? [{ type: "separator" }, { role: "toggleDevTools" }] : []),
      ],
    },
    {
      label: "Window",
      submenu: [{ role: "minimize" }, { role: "zoom" }, { role: "close" }],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Check & Update from GitHub...",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send("cnc:open-updates");
            }
          },
        },
        {
          label: "Open GitHub Releases",
          click: () => {
            shell.openExternal(GITHUB_RELEASES_URL).catch(() => {});
          },
        },
        { type: "separator" },
        {
          label: "Toggle Developer Tools",
          accelerator: "F12",
          click: () => mainWindow?.webContents.toggleDevTools(),
        },
        {
          label: "Open Diagnostic Log",
          click: () => {
            const p = getLogPath();
            if (fs.existsSync(p)) shell.openPath(p).catch(() => {});
          },
        },
        { type: "separator" },
        {
          label: `About ${APP_TITLE}`,
          click: () => {
            dialog.showMessageBox(mainWindow ?? undefined, {
              type: "info",
              title: `About ${APP_TITLE}`,
              message: `${APP_TITLE} v${app.getVersion()} (${buildCommit})`,
              detail: `Saved projects and settings folder:\n${app.getPath("userData")}\n\nTo upgrade, use Help → Check & Update from GitHub or run the newer Setup EXE directly over this install. All saved data is preserved.`,
              buttons: ["OK"],
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const state = loadWindowState();
  const buildCommit = readBuildCommit();
  const iconCandidates = [
    path.join(__dirname, "..", "build", "icon.ico"),
    path.join(__dirname, "..", "build", "icon.png"),
  ];
  const iconPath = iconCandidates.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: BG_COLOR,
    show: false,
    autoHideMenuBar: true,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [
        `--cnc-app-version=${app.getVersion()}`,
        `--cnc-build-commit=${buildCommit}`,
        `--cnc-is-portable=${isPortableRuntime() ? "1" : "0"}`,
      ],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  if (state.isMaximized) {
    mainWindow.maximize();
  }

  let shown = false;
  const ensureVisible = () => {
    if (shown || !mainWindow || mainWindow.isDestroyed()) return;
    shown = true;
    mainWindow.show();
  };

  // Show promptly on ready-to-show, or guarantee visibility after 2.5s so the app never hangs hidden
  const showFallbackTimer = setTimeout(ensureVisible, 2500);
  mainWindow.once("ready-to-show", () => {
    clearTimeout(showFallbackTimer);
    ensureVisible();
    if (!pendingPostUpdateStatus) {
      pendingPostUpdateStatus = handlePendingUpdateMarker();
    }
    if (pendingPostUpdateStatus && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("cnc:update:post-status", pendingPostUpdateStatus);
    }
  });

  const loadWorkspace = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (isDev) {
      logDesktop("INFO", `Loading dev URL: ${process.env.ELECTRON_DEV_URL}`);
      mainWindow.loadURL(process.env.ELECTRON_DEV_URL).catch((err) => {
        showLoadFailure(mainWindow, "Failed to connect to dev server", String(err));
      });
    } else {
      const distIndex = path.join(__dirname, "..", "dist", "index.html");
      logDesktop("INFO", `Loading offline bundle: ${distIndex} (v${app.getVersion()}, ${buildCommit}, ${process.platform})`);
      if (!fs.existsSync(distIndex)) {
        showLoadFailure(
          mainWindow,
          "Missing offline build",
          `Could not find ${distIndex}.\nRun npm run build before packaging or launching the desktop app.`,
        );
        return;
      }
      mainWindow.loadFile(distIndex).catch((err) => {
        showLoadFailure(mainWindow, "Failed to open offline bundle", String(err));
      });
    }
  };

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url === "cnc-retry://reload") {
      event.preventDefault();
      loadWorkspace();
      return;
    }
    if (url.startsWith("data:text/html")) return;
    if (isDev && process.env.ELECTRON_DEV_URL && url.startsWith(process.env.ELECTRON_DEV_URL)) return;
    if (!isDev && url.startsWith("file://")) {
      const targetIndex = path.join(__dirname, "..", "dist", "index.html").replace(/\\/g, "/").toLowerCase();
      if (decodeURI(url).replace(/\\/g, "/").toLowerCase().includes(targetIndex)) return;
    }
    event.preventDefault();
    if (isAllowedHost(url, ALLOWED_EXTERNAL_HOSTS) || isAllowedHost(url, ALLOWED_DOWNLOAD_HOSTS)) {
      shell.openExternal(url).catch(() => {});
    } else {
      logDesktop("WARN", `Blocked unexpected navigation URL: ${url}`);
    }
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    showLoadFailure(
      mainWindow,
      "Failed to load workspace",
      `Code ${errorCode}: ${errorDescription}\nURL: ${validatedURL}`,
    );
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    showLoadFailure(
      mainWindow,
      "Workspace renderer stopped",
      `Reason: ${details.reason}\nExit code: ${details.exitCode}`,
    );
  });

  mainWindow.webContents.on("console-message", (event, legacyLevel, legacyMessage, legacyLine, legacySourceId) => {
    const isDetailsObj = event && typeof event.level !== "undefined" && typeof event.message === "string";
    const level = isDetailsObj ? event.level : legacyLevel;
    const message = isDetailsObj ? event.message : legacyMessage;
    const line = isDetailsObj ? event.lineNumber : legacyLine;
    const sourceId = isDetailsObj ? event.sourceId : legacySourceId;
    const isError = level === "error" || (typeof level === "number" && level >= 3);
    const isWarn = level === "warning" || level === 2;
    if (isError || isWarn) {
      logDesktop(isError ? "RENDERER-ERROR" : "RENDERER-WARN", `${message} (${sourceId || ""}:${line || 0})`);
    }
  });

  mainWindow.on("close", (event) => {
    saveWindowState(mainWindow);
    if (isDev || process.platform !== "win32" || updateHelperLaunched || isCloseApproved) {
      return;
    }

    if (installOnCloseState && installOnCloseState.filePath === lastDownloadedFilePath && fs.existsSync(lastDownloadedFilePath)) {
      event.preventDefault();
      if (isCloseDialogOpen) return;
      isCloseDialogOpen = true;
      const pendingState = installOnCloseState;
      void launchInPlaceUpdateHelper({
        filePath: pendingState.filePath,
        version: pendingState.version,
        targetCommit: pendingState.targetCommit,
        relaunch: false,
      })
        .then((launchRes) => {
          isCloseDialogOpen = false;
          if (!mainWindow || mainWindow.isDestroyed()) return;
          if (!launchRes.ok) {
            dialog.showMessageBox(mainWindow, {
              type: launchRes.cancelled ? "info" : "error",
              title: launchRes.cancelled ? "Update Cancelled" : "Update on Close Failed",
              message: launchRes.cancelled ? "Update was not started." : "Could not start the pending update.",
              detail: launchRes.error || "Unknown error.",
              buttons: ["OK"],
            }).catch(() => {});
            return;
          }
          isCloseApproved = true;
          mainWindow.close();
        })
        .catch(() => {
          isCloseDialogOpen = false;
        });
      return;
    }

    if (lastDownloadedFilePath && fs.existsSync(lastDownloadedFilePath) && skippedClosePromptForPath !== lastDownloadedFilePath) {
      event.preventDefault();
      if (isCloseDialogOpen) return;
      isCloseDialogOpen = true;
      const targetLabel = lastDownloadedVersion ? `v${lastDownloadedVersion}` : "new version";
      dialog
        .showMessageBox(mainWindow, {
          type: "question",
          title: "Update Ready to Install",
          message: `Update ${targetLabel} is downloaded and ready.`,
          detail:
            "Choose 'Update & Close' to install the new version in place now without reopening the app, or 'Close Without Updating' to keep your current version.",
          buttons: ["Update & Close", "Close Without Updating", "Cancel"],
          defaultId: 0,
          cancelId: 2,
          noLink: true,
        })
        .then(async ({ response }) => {
          if (!mainWindow || mainWindow.isDestroyed()) {
            isCloseDialogOpen = false;
            return;
          }
          if (response === 0) {
            const launchRes = await launchInPlaceUpdateHelper({
              filePath: lastDownloadedFilePath,
              version: lastDownloadedVersion,
              targetCommit: lastDownloadedCommit,
              relaunch: false,
            });
            isCloseDialogOpen = false;
            if (!launchRes.ok) {
              dialog.showMessageBox(mainWindow, {
                type: launchRes.cancelled ? "info" : "error",
                title: launchRes.cancelled ? "Update Cancelled" : "Update Failed",
                message: launchRes.cancelled ? "Update was not started." : "Could not apply the update on close.",
                detail: launchRes.error || "Unknown error.",
                buttons: ["OK"],
              }).catch(() => {});
              return;
            }
            isCloseApproved = true;
            mainWindow.close();
          } else if (response === 1) {
            isCloseDialogOpen = false;
            skippedClosePromptForPath = lastDownloadedFilePath;
            isCloseApproved = true;
            mainWindow.close();
          } else {
            isCloseDialogOpen = false;
          }
        })
        .catch(() => {
          isCloseDialogOpen = false;
        });
    }
  });
  mainWindow.on("closed", () => {
    clearTimeout(showFallbackTimer);
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedHost(url, ALLOWED_EXTERNAL_HOSTS) || isAllowedHost(url, ALLOWED_DOWNLOAD_HOSTS)) {
      shell.openExternal(url).catch(() => {});
    } else {
      logDesktop("WARN", `Blocked external window.open URL: ${url}`);
    }
    return { action: "deny" };
  });

  loadWorkspace();
}

process.on("uncaughtException", (err) => {
  logDesktop("FATAL", `uncaughtException: ${err && err.stack ? err.stack : String(err)}`);
});
process.on("unhandledRejection", (reason) => {
  logDesktop("FATAL", `unhandledRejection: ${String(reason)}`);
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.cncworkbench.cabinetdesigner");
    pendingPostUpdateStatus = handlePendingUpdateMarker();
    restoreReadyUpdateState();
    registerUpdateIpcHandlers();
    buildAppMenu();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on("will-quit", () => {
    try {
      app.releaseSingleInstanceLock();
    } catch {
      // ignore lock release errors
    }
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
