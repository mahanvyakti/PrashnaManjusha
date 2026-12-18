import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const versionJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'version.json'), 'utf8'));
const appVersion = String(versionJson.appVersion || '1.0.0');
const nodeVersionTag = process.version; // e.g. v24.12.0

const releaseDir = path.join(repoRoot, 'release');
const cacheDir = path.join(repoRoot, '.build-cache');
const stagingRoot = path.join(cacheDir, 'staging');
fs.mkdirSync(releaseDir, { recursive: true });
fs.mkdirSync(cacheDir, { recursive: true });

const args = process.argv.slice(2);
const skipBuild = args.includes('--skip-build');
const requestedTargets = [];
if (args.includes('--all')) {
  requestedTargets.push('win-x64', 'darwin-arm64', 'darwin-x64', 'linux-x64');
} else {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--target' && args[i + 1]) {
      requestedTargets.push(args[i + 1]);
      i += 1;
    }
  }
}
if (requestedTargets.length === 0) {
  const defaultTarget =
    process.platform === 'win32'
      ? 'win-x64'
      : process.platform === 'darwin'
      ? process.arch === 'arm64'
        ? 'darwin-arm64'
        : 'darwin-x64'
      : 'linux-x64';
  requestedTargets.push(defaultTarget);
}

const HOST_TARGET =
  process.platform === 'win32'
    ? `win-${process.arch}`
    : process.platform === 'darwin'
    ? `darwin-${process.arch}`
    : `linux-${process.arch}`;

if (!skipBuild) {
  console.log('[package] Building production frontend (vite build)...');
  execSync('npx vite build', { cwd: repoRoot, stdio: 'inherit' });
}

// Compute minimal production-only dependency closure for devBackendServer.mjs
const SERVER_ROOT_DEPS = ['fastify', '@fastify/websocket', 'ws', 'jszip'];
function collectProdDependencyNames(rootPkgNames) {
  const visited = new Set();
  const queue = [...rootPkgNames];
  const nmRoot = path.join(repoRoot, 'node_modules');
  while (queue.length > 0) {
    const pkgName = queue.shift();
    if (!pkgName || visited.has(pkgName)) continue;
    const pkgJsonPath = path.join(nmRoot, ...pkgName.split('/'), 'package.json');
    if (!fs.existsSync(pkgJsonPath)) continue;
    visited.add(pkgName);
    try {
      const meta = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
      for (const dep of Object.keys(meta.dependencies || {})) {
        if (!visited.has(dep)) queue.push(dep);
      }
      for (const dep of Object.keys(meta.optionalDependencies || {})) {
        if (!visited.has(dep)) queue.push(dep);
      }
    } catch {
      // ignore malformed package.json
    }
  }
  return Array.from(visited);
}

const prodDeps = collectProdDependencyNames(SERVER_ROOT_DEPS);
console.log(`[package] Resolved ${prodDeps.length} minimal production server packages.`);

async function ensureNodeBinaryForTarget(target) {
  const targetRuntimeDir = path.join(cacheDir, 'node-runtimes', `${nodeVersionTag}-${target}`);
  const binName = target.startsWith('win-') ? 'node.exe' : 'node';
  const cachedBin = path.join(targetRuntimeDir, binName);
  if (fs.existsSync(cachedBin)) {
    return cachedBin;
  }

  fs.mkdirSync(targetRuntimeDir, { recursive: true });

  // Fast path: reuse current Node 24 executable when packaging for the host OS/arch
  if (target === HOST_TARGET) {
    console.log(`[package] Using local Node ${nodeVersionTag} binary for ${target}`);
    fs.copyFileSync(process.execPath, cachedBin);
    return cachedBin;
  }

  // Cross-platform download from official nodejs.org/dist
  const ext = target.startsWith('win-') ? 'zip' : 'tar.gz';
  const baseName = `node-${nodeVersionTag}-${target}`;
  const url = `https://nodejs.org/dist/${nodeVersionTag}/${baseName}.${ext}`;
  const archivePath = path.join(cacheDir, `${baseName}.${ext}`);

  if (!fs.existsSync(archivePath)) {
    console.log(`[package] Downloading official Node runtime: ${url}`);
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to download Node runtime (${res.status}) from ${url}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(archivePath, buf);
  }

  if (ext === 'zip') {
    const zip = await JSZip.loadAsync(fs.readFileSync(archivePath));
    const entry = zip.file(`${baseName}/node.exe`);
    if (!entry) throw new Error(`node.exe not found inside ${archivePath}`);
    fs.writeFileSync(cachedBin, await entry.async('nodebuffer'));
  } else {
    const extractDir = path.join(cacheDir, 'extract', baseName);
    fs.mkdirSync(extractDir, { recursive: true });
    execFileSync('tar', ['-xzf', archivePath, '-C', extractDir, `${baseName}/bin/node`], { stdio: 'inherit' });
    fs.copyFileSync(path.join(extractDir, baseName, 'bin', 'node'), cachedBin);
    fs.chmodSync(cachedBin, 0o755);
  }
  return cachedBin;
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function buildTeacherReadme(target) {
  const launchInstr = target.startsWith('win-')
    ? 'Double-click "PrashnaManjusha.vbs" (recommended, silent) or "PrashnaManjusha-Console.cmd".'
    : target.startsWith('darwin-')
    ? 'Double-click "PrashnaManjusha.app" (first time: right-click -> Open -> Open).'
    : 'Run "./PrashnaManjusha.sh" or double-click "PrashnaManjusha.desktop".';

  return `====================================================================
  PRASHNAMANJUSHA (प्रश्नमंजुषा) v${appVersion} — School Teacher Quick Guide
====================================================================

1. REQUIREMENTS
   - Google Chrome installed (recommended for HDMI dual-screen & PDF printing).
   - ZERO other installations needed! Node.js & SQLite are bundled inside.

2. HOW TO START
   - ${launchInstr}
   - Chrome will open automatically to the Live Conductor screen.
   - To project on an HDMI TV/Projector: click "Audience Projector" ->
     drag that Chrome tab onto the 2nd screen and press F11 for Fullscreen.
   - Note (Windows first launch): If Windows SmartScreen appears, click
     "More info" -> "Run anyway".

3. SAFE UPGRADES (YOUR DATA IS NEVER OVERWRITTEN!)
   - All your quizzes, questions, teams, scores, and uploaded logos/audio
     are stored safely outside this app folder:
       * Windows: %LOCALAPPDATA%\\PrashnaManjusha
       * macOS:   ~/Library/Application Support/PrashnaManjusha
       * Linux:   ~/.local/share/PrashnaManjusha
   - When you receive a newer version, simply extract/install the new build
     and run it. It automatically backs up your SQLite database and upgrades
     your data smoothly with zero data loss.

4. USB PORTABLE MODE (OPTIONAL)
   - Want to carry the app + data together on a USB pen drive?
   - Create an empty file named "portable.mode" inside this folder before
     launching. Data will then be stored in "./PrashnaManjushaData".

5. FULL BACKUP / MOVING TO ANOTHER COMPUTER
   - Open "Import & Export" -> "Database Vault (SQLite)" tab.
   - Click "Download Complete Vault (.pmvault.zip)" to export your entire
     database + all uploaded school logos, portraits, and audio in one file.
====================================================================
`;
}

async function zipFolderToFile(folderPath, rootFolderName, outZipPath, executableRelPaths = new Set()) {
  const zip = new JSZip();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(folderPath, full).split(path.sep).join('/');
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const isExec = executableRelPaths.has(rel);
        zip.file(`${rootFolderName}/${rel}`, fs.readFileSync(full), {
          unixPermissions: isExec ? '755' : '644',
        });
      }
    }
  }
  walk(folderPath);
  const buf = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  fs.writeFileSync(outZipPath, buf);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const checksums = [];

for (const target of requestedTargets) {
  console.log(`\n[package] === Packaging PrashnaManjusha v${appVersion} for ${target} ===`);
  const nodeBin = await ensureNodeBinaryForTarget(target);
  const bundleFolderName = `PrashnaManjusha-v${appVersion}-${target}`;
  const stageDir = path.join(stagingRoot, bundleFolderName);
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  const runtimeDir = path.join(stageDir, 'runtime');
  const appDir = path.join(stageDir, 'app');
  const serverDir = path.join(appDir, 'server');
  fs.mkdirSync(runtimeDir, { recursive: true });
  fs.mkdirSync(serverDir, { recursive: true });

  // 1. Copy Node 24 binary
  const binName = target.startsWith('win-') ? 'node.exe' : 'node';
  fs.copyFileSync(nodeBin, path.join(runtimeDir, binName));
  if (!target.startsWith('win-')) {
    fs.chmodSync(path.join(runtimeDir, binName), 0o755);
  }

  // 2. Copy server scripts + version.json + package.json (type: module)
  const mainSrcDir = path.join(repoRoot, 'packages', 'app-desktop', 'src', 'main');
  for (const f of [
    'devBackendServer.mjs',
    'storagePaths.mjs',
    'MigrationEngine.mjs',
    'launcherSupervisor.mjs',
    'LicenseService.mjs',
    'licensePublicKey.mjs',
  ]) {
    fs.copyFileSync(path.join(mainSrcDir, f), path.join(serverDir, f));
  }
  fs.copyFileSync(path.join(repoRoot, 'version.json'), path.join(appDir, 'version.json'));
  fs.writeFileSync(
    path.join(appDir, 'package.json'),
    JSON.stringify({ name: 'prashnamanjusha-runtime', version: appVersion, type: 'module', private: true }, null, 2),
    'utf8'
  );

  // 3. Copy production dist/ and built-in public/assets/
  copyDirRecursive(path.join(repoRoot, 'dist'), path.join(appDir, 'dist'));
  copyDirRecursive(path.join(repoRoot, 'public', 'assets'), path.join(appDir, 'public', 'assets'));

  // 4. Copy minimal production node_modules
  const nmSrc = path.join(repoRoot, 'node_modules');
  const nmDest = path.join(appDir, 'node_modules');
  for (const pkgName of prodDeps) {
    copyDirRecursive(path.join(nmSrc, ...pkgName.split('/')), path.join(nmDest, ...pkgName.split('/')));
  }

  // 5. Write Teacher Guide + Native OS Launchers
  fs.writeFileSync(path.join(stageDir, 'README-TEACHER.txt'), buildTeacherReadme(target), 'utf8');

  const execRelPaths = new Set();
  if (target.startsWith('win-')) {
    // Silent VBScript launcher (zero black console flash)
    const vbs = `Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
nodeExe = baseDir & "\\runtime\\node.exe"
entryJs = baseDir & "\\app\\server\\launcherSupervisor.mjs"
sh.CurrentDirectory = baseDir
sh.Run """" & nodeExe & """ """ & entryJs & """", 0, False
`;
    fs.writeFileSync(path.join(stageDir, 'PrashnaManjusha.vbs'), vbs, 'utf8');

    // Diagnostic console launcher
    const cmd = `@echo off
setlocal
cd /d "%~dp0"
"%~dp0runtime\\node.exe" "%~dp0app\\server\\launcherSupervisor.mjs"
if errorlevel 1 pause
`;
    fs.writeFileSync(path.join(stageDir, 'PrashnaManjusha-Console.cmd'), cmd, 'utf8');
  } else if (target.startsWith('darwin-')) {
    execRelPaths.add('runtime/node');
    const appBundleMacOs = path.join(stageDir, 'PrashnaManjusha.app', 'Contents', 'MacOS');
    fs.mkdirSync(appBundleMacOs, { recursive: true });
    const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>PrashnaManjusha</string>
  <key>CFBundleDisplayName</key><string>PrashnaManjusha</string>
  <key>CFBundleIdentifier</key><string>org.prashnamanjusha.qpms</string>
  <key>CFBundleVersion</key><string>${appVersion}</string>
  <key>CFBundleShortVersionString</key><string>${appVersion}</string>
  <key>CFBundleExecutable</key><string>PrashnaManjusha</string>
  <key>CFBundlePackageType</key><string>APPL</string>
</dict>
</plist>
`;
    fs.writeFileSync(path.join(stageDir, 'PrashnaManjusha.app', 'Contents', 'Info.plist'), infoPlist, 'utf8');
    const macLaunch = `#!/bin/bash
DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
exec "$DIR/runtime/node" "$DIR/app/server/launcherSupervisor.mjs"
`;
    const macBinPath = path.join(appBundleMacOs, 'PrashnaManjusha');
    fs.writeFileSync(macBinPath, macLaunch, 'utf8');
    fs.chmodSync(macBinPath, 0o755);
    execRelPaths.add('PrashnaManjusha.app/Contents/MacOS/PrashnaManjusha');
  } else {
    execRelPaths.add('runtime/node');
    const linuxLaunch = `#!/usr/bin/env bash
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/runtime/node" "$DIR/app/server/launcherSupervisor.mjs"
`;
    fs.writeFileSync(path.join(stageDir, 'PrashnaManjusha.sh'), linuxLaunch, 'utf8');
    fs.chmodSync(path.join(stageDir, 'PrashnaManjusha.sh'), 0o755);
    execRelPaths.add('PrashnaManjusha.sh');

    const desktopEntry = `[Desktop Entry]
Type=Application
Name=PrashnaManjusha
Comment=Offline-First Trilingual Quiz Presentation & Management System
Exec=sh -c '"$(dirname "$1")/PrashnaManjusha.sh"' _ %k
Terminal=false
Categories=Education;Office;
`;
    fs.writeFileSync(path.join(stageDir, 'PrashnaManjusha.desktop'), desktopEntry, 'utf8');
    execRelPaths.add('PrashnaManjusha.desktop');
  }

  // 6. Compress into release archive
  const archiveFilename = `${bundleFolderName}.zip`;
  const outZipPath = path.join(releaseDir, archiveFilename);
  const sha = await zipFolderToFile(stageDir, bundleFolderName, outZipPath, execRelPaths);
  const sizeMb = (fs.statSync(outZipPath).size / (1024 * 1024)).toFixed(1);
  checksums.push(`${sha}  ${archiveFilename}`);
  console.log(`[package] Built ${archiveFilename} (${sizeMb} MB) | SHA-256: ${sha.slice(0, 16)}...`);
}

fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), `${checksums.join('\n')}\n`, 'utf8');
console.log(`\n[package] Done! Artifacts written to ${releaseDir}`);
