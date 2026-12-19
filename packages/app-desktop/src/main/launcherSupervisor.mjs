import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolveStoragePaths } from './storagePaths.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storage = resolveStoragePaths({ ensureDirs: true });
const serverEntry = path.join(__dirname, 'devBackendServer.mjs');
const MAX_CRASH_RESTARTS = 5;

function readBundleAppVersion() {
  const candidates = [
    path.resolve(__dirname, '..', 'version.json'),
    path.resolve(__dirname, '..', '..', '..', '..', 'version.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed?.appVersion) return String(parsed.appVersion);
      }
    } catch {
      // ignore
    }
  }
  return null;
}

const BUNDLE_APP_VERSION = readBundleAppVersion();

function probeJson(port, urlPath, timeoutMs = 800) {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: '127.0.0.1', port, path: urlPath, timeout: timeoutMs },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function probeHealth(port, timeoutMs = 800) {
  const json = await probeJson(port, '/api/v1/health', timeoutMs);
  return json?.ok && json?.app === 'PrashnaManjusha' ? json : null;
}

async function findRunningInstanceUrl() {
  const portsToCheck = [];
  let runtimePid = null;
  try {
    if (fs.existsSync(storage.runtimeInfoPath)) {
      const info = JSON.parse(fs.readFileSync(storage.runtimeInfoPath, 'utf8'));
      if (info?.port) portsToCheck.push(Number(info.port));
      if (info?.pid) runtimePid = Number(info.pid);
    }
  } catch {
    // ignore
  }
  const preferred = Number(process.env.PM_BACKEND_PORT || 4200);
  if (!portsToCheck.includes(preferred)) portsToCheck.push(preferred);

  for (const p of portsToCheck) {
    const health = await probeHealth(p);
    if (health) {
      // Check if running server matches THIS bundle's version (seamless upgrade replacement!)
      let runningVersion = health.appVersion || null;
      if (!runningVersion) {
        const sysInfo = await probeJson(p, '/api/v1/system/info', 1000);
        runningVersion = sysInfo?.appVersion || null;
      }
      if (BUNDLE_APP_VERSION && runningVersion && runningVersion !== BUNDLE_APP_VERSION) {
        // Older/different version is still running — terminate it cleanly so the new version takes over!
        if (runtimePid && runtimePid !== process.pid) {
          try {
            process.kill(runtimePid, 'SIGTERM');
          } catch {
            // ignore
          }
        }
        await new Promise((r) => setTimeout(r, 800));
        return null;
      }
      return `http://127.0.0.1:${health.port || p}/#LIVE_CONDUCTOR`;
    }
  }
  return null;
}

function openBrowser(url) {
  if (process.env.PM_NO_BROWSER === '1') return;
  try {
    if (process.platform === 'win32') {
      // Prefer Google Chrome if installed, otherwise default Windows handler
      const chromeCandidates = [
        path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ];
      const chromePath = chromeCandidates.find((p) => p && fs.existsSync(p));
      if (chromePath) {
        spawn(chromePath, [url], { detached: true, stdio: 'ignore' }).unref();
      } else {
        spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      }
    } else if (process.platform === 'darwin') {
      const chromeApp = '/Applications/Google Chrome.app';
      if (fs.existsSync(chromeApp)) {
        spawn('open', ['-a', 'Google Chrome', url], { detached: true, stdio: 'ignore' }).unref();
      } else {
        spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
      }
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // non-fatal
  }
}

async function waitForServerReady(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const url = await findRunningInstanceUrl();
    if (url) return url;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

// 1. Single-Instance Check: If already running, just open a new Chrome tab and exit cleanly!
const existingUrl = await findRunningInstanceUrl();
if (existingUrl) {
  console.log(`[PrashnaManjusha] Already running at ${existingUrl} — opening browser tab.`);
  openBrowser(existingUrl);
  process.exit(0);
}

// 2. Watchdog Supervisor Loop: Auto-restarts server within 1s on unexpected crash (non-zero exit)
let crashRestarts = 0;
let browserOpened = false;

function launchServer() {
  const child = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      PM_PRODUCTION: '1',
      PM_SERVE_UI: '1',
      NODE_ENV: 'production',
    },
    stdio: 'inherit',
    windowsHide: true,
  });

  if (!browserOpened) {
    waitForServerReady(15000).then((url) => {
      if (url && !browserOpened) {
        browserOpened = true;
        openBrowser(url);
      }
    });
  }

  child.on('exit', (code, signal) => {
    // Exit 0 or intentional termination signal -> shut down cleanly without restarting
    if (code === 0 || signal === 'SIGINT' || signal === 'SIGTERM') {
      process.exit(0);
    }
    crashRestarts += 1;
    if (crashRestarts <= MAX_CRASH_RESTARTS) {
      console.error(
        `[PrashnaManjusha Watchdog] Server exited unexpectedly (code=${code}, signal=${signal}). Auto-restarting (${crashRestarts}/${MAX_CRASH_RESTARTS}) in 1s...`
      );
      setTimeout(launchServer, 1000);
    } else {
      console.error(`[PrashnaManjusha Watchdog] Exceeded ${MAX_CRASH_RESTARTS} crash restarts. Exiting.`);
      process.exit(code || 1);
    }
  });

  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
}

launchServer();
