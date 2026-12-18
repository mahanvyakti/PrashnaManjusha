import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const isProbe = process.argv.includes('--probe');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  throw new Error('Could not locate Chrome or Edge executable on this machine.');
}

const scriptPath = path.join(__dirname, 'voiceover_script.json');
const scriptData = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
const rawVideoDir = path.join(__dirname, 'raw-video');
fs.mkdirSync(rawVideoDir, { recursive: true });

// Remove previous raw recordings to keep raw-video/ unambiguous
for (const f of fs.readdirSync(rawVideoDir)) {
  if (f.endsWith('.webm') || f.endsWith('.png')) {
    fs.rmSync(path.join(rawVideoDir, f), { force: true });
  }
}

// Track current cursor position for smooth human-like trajectories
let cursorX = 960;
let cursorY = 540;

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

async function moveCursorTo(page, targetX, targetY, durationMs = 460) {
  const startX = cursorX;
  const startY = cursorY;
  const dist = Math.hypot(targetX - startX, targetY - startY);
  const steps = Math.max(12, Math.min(34, Math.round(durationMs / 16)));
  // Subtle natural arc offset perpendicular to motion
  const arcMag = Math.min(36, dist * 0.08) * (targetX >= startX ? 1 : -1);
  const midX = (startX + targetX) / 2;
  const midY = (startY + targetY) / 2 - arcMag * 0.35;

  for (let i = 1; i <= steps; i++) {
    const rawT = i / steps;
    const t = easeInOutCubic(rawT);
    const inv = 1 - t;
    const x = inv * inv * startX + 2 * inv * t * midX + t * t * targetX;
    const y = inv * inv * startY + 2 * inv * t * midY + t * t * targetY;
    await page.mouse.move(x, y);
    await page.waitForTimeout(Math.max(8, Math.round(durationMs / steps)));
  }
  cursorX = targetX;
  cursorY = targetY;
}

async function clickLocator(page, locator, opts = {}) {
  const { moveMs = 440, preClickMs = 110, postClickMs = 200, timeout = 8000 } = opts;
  const el = locator.first();
  await el.waitFor({ state: 'visible', timeout });
  await el.evaluate((node) => {
    node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  });
  await page.waitForTimeout(240);
  const box = await el.boundingBox();
  if (!box) throw new Error('Element has no bounding box after scrolling into view');
  const tx = box.x + box.width * 0.5;
  const ty = box.y + box.height * 0.5;
  await moveCursorTo(page, tx, ty, moveMs);
  await page.waitForTimeout(preClickMs);
  await page.mouse.down();
  await page.waitForTimeout(65);
  await page.mouse.up();
  await page.waitForTimeout(postClickMs);
}

async function hoverLocator(page, locator, moveMs = 500) {
  const el = locator.first();
  const visible = await el.isVisible().catch(() => false);
  if (!visible) return;
  await el.evaluate((node) => {
    node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  });
  await page.waitForTimeout(220);
  const box = await el.boundingBox();
  if (!box) return;
  await moveCursorTo(page, box.x + box.width * 0.5, box.y + box.height * 0.5, moveMs);
}

async function humanType(page, locator, text, opts = {}) {
  await clickLocator(page, locator, opts);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  for (const ch of text) {
    const delay = 42 + Math.floor(Math.random() * 26); // 42-68ms realistic typing
    await page.keyboard.type(ch, { delay: 0 });
    await page.waitForTimeout(delay);
  }
}

async function smoothScrollMain(page, targetY, durationMs = 1100) {
  await page.evaluate(
    async ({ y, dur }) => {
      const container = document.querySelector('.workspace-content') || document.scrollingElement || document.documentElement;
      const startY = container.scrollTop;
      const delta = y - startY;
      const start = performance.now();
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      await new Promise((resolve) => {
        function tick(now) {
          const p = Math.min(1, (now - start) / dur);
          container.scrollTop = startY + delta * ease(p);
          if (p < 1) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
    },
    { y: targetY, dur: durationMs }
  );
}

async function selectOptionSmooth(page, locator, value) {
  const el = locator.first();
  await el.waitFor({ state: 'visible', timeout: 8000 });
  const box = await el.boundingBox();
  if (box) {
    await moveCursorTo(page, box.x + box.width * 0.5, box.y + box.height * 0.5, 420);
  }
  await el.selectOption(value);
  await page.waitForTimeout(300);
}

const CURSOR_INIT_SCRIPT = () => {
  const injectCursor = () => {
    if (document.getElementById('__demo_cursor_layer__')) return;
    const style = document.createElement('style');
    style.textContent = `
      #__demo_cursor_layer__ {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 2147483647;
        overflow: hidden;
      }
      #__demo_cursor_ptr__ {
        position: fixed;
        top: 0;
        left: 0;
        width: 28px;
        height: 28px;
        transform: translate3d(960px, 540px, 0);
        transition: transform 14ms linear;
        filter: drop-shadow(0 3px 6px rgba(0,0,0,0.55));
        will-change: transform;
      }
      .__demo_ripple__ {
        position: fixed;
        width: 14px;
        height: 14px;
        margin-left: -7px;
        margin-top: -7px;
        border-radius: 999px;
        border: 2.5px solid #e0a96d;
        background: rgba(224, 169, 109, 0.28);
        pointer-events: none;
        animation: __demo_ripple_anim__ 520ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes __demo_ripple_anim__ {
        0% { transform: scale(0.5); opacity: 0.95; }
        100% { transform: scale(3.4); opacity: 0; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);

    const layer = document.createElement('div');
    layer.id = '__demo_cursor_layer__';
    layer.innerHTML = `
      <svg id="__demo_cursor_ptr__" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 3.5L22.5 14.2L14.2 15.8L10.5 23.5L5 3.5Z" fill="#11141C" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    `;
    document.documentElement.appendChild(layer);

    const ptr = document.getElementById('__demo_cursor_ptr__');
    window.addEventListener(
      'mousemove',
      (e) => {
        if (ptr) {
          ptr.style.transform = `translate3d(${e.clientX - 4}px, ${e.clientY - 3}px, 0)`;
        }
      },
      { passive: true, capture: true }
    );
    window.addEventListener(
      'mousedown',
      (e) => {
        const ring = document.createElement('div');
        ring.className = '__demo_ripple__';
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        layer.appendChild(ring);
        setTimeout(() => ring.remove(), 560);
      },
      { passive: true, capture: true }
    );
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectCursor, { once: true });
  } else {
    injectCursor();
  }
  setInterval(injectCursor, 800);
};

async function main() {
  // 1. Freshly prepare isolated demo SQLite database
  console.log('[record] Preparing isolated demo SQLite database...');
  execFileSync(process.execPath, [path.join(__dirname, 'prepare_demo_db.mjs')], {
    cwd: repoRoot,
    stdio: 'inherit',
  });

  // 2. Start isolated backend (PM_DATA_DIR=demo-studio/data, port 4299) + Vite dev server (port 5299)
  const demoDataDir = path.join(__dirname, 'data');
  const backendProc = spawn(
    process.execPath,
    [path.join(repoRoot, 'packages/app-desktop/src/main/devBackendServer.mjs')],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        PM_DATA_DIR: demoDataDir,
        PM_BACKEND_PORT: '4299',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  const viteProc = spawn(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules/vite/bin/vite.js'),
      '--config',
      path.join(__dirname, 'vite.demo.config.mjs'),
      '--port',
      '5299',
      '--strictPort',
    ],
    {
      cwd: repoRoot,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  backendProc.stderr.on('data', (d) => process.stderr.write(`[backend] ${d}`));
  viteProc.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));

  const cleanup = () => {
    try { backendProc.kill('SIGTERM'); } catch {}
    try { viteProc.kill('SIGTERM'); } catch {}
  };
  process.on('SIGINT', () => { cleanup(); process.exit(1); });

  const pageErrors = [];
  let browser;
  try {
    console.log('[record] Waiting for isolated backend (4299) and Vite UI (5299)...');
    await waitForHttp('http://127.0.0.1:4299/api/v1/health', 25000);
    await waitForHttp('http://127.0.0.1:5299/', 25000);
    console.log('[record] Both isolated servers online.');

    // Launch Chrome with clean demo flags (muted audio so voiceover stays crisp)
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        '--mute-audio',
        '--disable-infobars',
        '--font-render-hinting=none',
        '--force-color-profile=srgb',
        '--window-size=1920,1080',
      ],
    });

    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: rawVideoDir,
        size: { width: 1920, height: 1080 },
      },
    });
    await context.addInitScript(CURSOR_INIT_SCRIPT);

    const videoEpochMs = Date.now();
    const page = await context.newPage();
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
      console.error(`[pageerror] ${err.message}`);
    });

    // Seed localStorage preferences before load so initial frame is clean English/Dark + QUIZ_BVM_KBC_16_2026
    await page.addInitScript(() => {
      localStorage.setItem('pm_active_quiz_id', 'QUIZ_BVM_KBC_16_2026');
      localStorage.setItem('pm_theme_mode', 'HIGH_CONTRAST_DARK');
      localStorage.setItem('pm_accent_theme', 'bronze');
      localStorage.setItem('pm_sidebar_open', 'true');
      localStorage.setItem('pm_audio_routing_mode', 'CONDUCTOR_ONLY');
    });

    await page.goto('http://127.0.0.1:5299/#FULL_PROJECTOR', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    // Wait until SQLite backend hydration finishes and branding images decode completely
    await page.locator('.status-pill:has-text("SQLite")').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
    }, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Dismiss recovery notice banner if present
    const dismissBtn = page.locator('button:has-text("Dismiss")');
    if (await dismissBtn.isVisible().catch(() => false)) {
      await dismissBtn.click();
      await page.waitForTimeout(300);
    }

    if (isProbe) {
      await page.screenshot({ path: path.join(rawVideoDir, '_probe_screenshot.png') });
      await page.waitForTimeout(1800);
      const vidPath = await page.video().path();
      await context.close();
      await browser.close();
      console.log(`[probe] Saved probe screenshot and raw video: ${vidPath}`);
      return;
    }

    // Helper: run a timed scene synced strictly to its measured audio duration + buffer
    const sceneTimings = [];
    const trimStartMs = Date.now() - videoEpochMs;

    async function runScene(sceneIndex, actionsFn) {
      const scene = scriptData.scenes[sceneIndex];
      const targetDurMs = scene.durationMs + (scene.bufferAfterMs ?? scriptData.defaultBufferMs ?? 650);
      const wallStart = Date.now();
      const start_ms = wallStart - videoEpochMs;
      console.log(`[record] >>> ${scene.id} START @ ${start_ms}ms (target ${targetDurMs}ms): ${scene.title}`);

      await actionsFn(scene);

      const elapsed = Date.now() - wallStart;
      const padMs = Math.max(0, targetDurMs - elapsed);
      if (padMs > 0) {
        await page.waitForTimeout(padMs);
      }
      const end_ms = Date.now() - videoEpochMs;
      const actualVisualMs = end_ms - start_ms;
      console.log(
        `[record] <<< ${scene.id} END @ ${end_ms}ms (visual=${actualVisualMs}ms, audio=${scene.durationMs}ms, pad=${padMs}ms)`
      );
      sceneTimings.push({
        id: scene.id,
        title: scene.title,
        audioFile: scene.audioFile,
        audioDurationMs: scene.durationMs,
        bufferAfterMs: scene.bufferAfterMs ?? 650,
        start_ms,
        end_ms,
        actualVisualDurationMs: actualVisualMs,
      });
    }

    // =========================================================================
    // SCENE 01: Hook — Broadcast-Grade Offline Quiz Stage (WELCOME -> Conductor)
    // =========================================================================
    await runScene(0, async () => {
      // Showcase Fullscreen Audience Projector WELCOME screen with BVM Emblem & Dr. Navandar portrait
      await page.waitForTimeout(2600);
      // Gentle glide across top branding ribbon (Emblem -> President Portrait -> Center Stage)
      await moveCursorTo(page, 540, 210, 1400);
      await page.waitForTimeout(1800);
      await moveCursorTo(page, 1520, 210, 1800);
      await page.waitForTimeout(2400);
      await moveCursorTo(page, 1080, 560, 1400);
      await page.waitForTimeout(2200);
      // Transition into Live Conductor Studio
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 700, postClickMs: 600 });
      await moveCursorTo(page, 1380, 420, 1100);
    });

    // =========================================================================
    // SCENE 02: Core Workflow 1 — 16-Team Tournament Architecture
    // =========================================================================
    await runScene(1, async () => {
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Quizzes & Builder")'), { moveMs: 600, postClickMs: 500 });
      await page.waitForTimeout(1800);
      // Switch to Structure & Bracket Canvas tab
      await clickLocator(page, page.locator('button:has-text("2. Rounds & Bracket Canvas")'), { moveMs: 650, postClickMs: 600 });
      await page.waitForTimeout(1600);
      // Scroll smoothly to showcase the Tournament Bracket Canvas
      await smoothScrollMain(page, 420, 1400);
      await hoverLocator(page, page.locator('[data-testid="tournament-bracket-canvas"]'), 900);
      await page.waitForTimeout(2800);
      // Switch to Fixtures & Team Mapping tab
      await smoothScrollMain(page, 0, 800);
      await clickLocator(page, page.locator('button:has-text("4. Fixtures & Team Mapping")'), { moveMs: 650, postClickMs: 500 });
      await page.waitForTimeout(1800);
      await smoothScrollMain(page, 260, 1200);
    });

    // =========================================================================
    // SCENE 03: Core Workflow 2 — Trilingual Question Studio & Teams 360
    // =========================================================================
    await runScene(2, async () => {
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Question Studio")'), { moveMs: 600, postClickMs: 600 });
      await smoothScrollMain(page, 0, 400);
      // Type realistically into Question Studio search bar
      const searchBox = page.locator('main input[type="text"], main input[type="search"]').first();
      await humanType(page, searchBox, 'Kingdom');
      await page.waitForTimeout(1800);
      // Click Edit on the filtered Biology question to show slide-over trilingual editor + Version History
      const editBtn = page.locator('main button:has-text("Edit")').first();
      if (await editBtn.isVisible().catch(() => false)) {
        await clickLocator(page, editBtn, { moveMs: 550, postClickMs: 600 });
        await page.waitForTimeout(1600);
        const historyTab = page.locator('button:has-text("Version History"), button:has-text("History")').first();
        if (await historyTab.isVisible().catch(() => false)) {
          await clickLocator(page, historyTab, { moveMs: 500, postClickMs: 1400 });
        }
        const closeBtn = page.locator('button:has-text("Close"), button[aria-label*="Close"]').first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await clickLocator(page, closeBtn, { moveMs: 450, postClickMs: 400 });
        }
      }
      // Switch to Teams & POCs 360° Hub
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Teams & POCs")'), { moveMs: 650, postClickMs: 600 });
      await page.waitForTimeout(1400);
      const secondTeamBtn = page.locator('main button:has-text("रायगड"), main button:has-text("शिवनेरी")').first();
      if (await secondTeamBtn.isVisible().catch(() => false)) {
        await clickLocator(page, secondTeamBtn, { moveMs: 550, postClickMs: 500 });
      }
      await smoothScrollMain(page, 240, 1200);
    });

    // =========================================================================
    // SCENE 04: Stage Branding Studio & Pre-Flight Readiness
    // =========================================================================
    await runScene(3, async () => {
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Question Templates")'), { moveMs: 600, postClickMs: 600 });
      await smoothScrollMain(page, 0, 400);
      await page.waitForTimeout(1600);
      // Scroll to School Emblem, Former President & Live 16:9 Stage Preview
      await smoothScrollMain(page, 280, 1300);
      await moveCursorTo(page, 1380, 520, 1000);
      await page.waitForTimeout(2800);
      await moveCursorTo(page, 640, 520, 900);
      await page.waitForTimeout(2000);
      // Switch to Pre-Flight Check
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Pre-Flight Check")'), { moveMs: 650, postClickMs: 600 });
      await smoothScrollMain(page, 0, 400);
      await page.waitForTimeout(1800);
      await smoothScrollMain(page, 300, 1400);
    });

    // =========================================================================
    // SCENE 05: Core Workflow 3 — Live KBC Stage Conducting
    // =========================================================================
    await runScene(4, async () => {
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 600, postClickMs: 500 });
      await smoothScrollMain(page, 0, 350);
      await page.waitForTimeout(1000);

      // Reveal Q1 on stage from WELCOME banner (or Stage Mode -> Question)
      const beginQ1 = page.locator('[data-testid="conductor-begin-round-q1-btn"]');
      if (await beginQ1.isVisible().catch(() => false)) {
        await clickLocator(page, beginQ1, { moveMs: 550, postClickMs: 700 });
      } else {
        await clickLocator(page, page.locator('.mode-grid button:text-is("Question")'), { moveMs: 550, postClickMs: 700 });
      }
      await page.waitForTimeout(1800);

      // Live Trilingual toggle: Marathi -> English
      await clickLocator(page, page.locator('header .segmented-btn:text-is("मराठी")'), { moveMs: 600, postClickMs: 2200 });
      await clickLocator(page, page.locator('header .segmented-btn:text-is("En")'), { moveMs: 500, postClickMs: 1200 });

      // Step 1: Start 30s KBC Timer
      const startTimerBtn = page.locator('button:has-text("Start Timer"), button.tool-btn:text-is("Start")').first();
      await clickLocator(page, startTimerBtn, { moveMs: 550, postClickMs: 2400 });

      // Step 2: Select Option A (Five Kingdom Classification -> R. H. Whittaker)
      await clickLocator(page, page.locator('[data-testid="conductor-opt-btn-A"]'), { moveMs: 600, postClickMs: 1200 });

      // Step 3: Lock Option A
      await clickLocator(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 550, postClickMs: 1500 });

      // Step 4: Reveal & Auto-Score (+10 pts to Team Shivneri)
      await clickLocator(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 550, postClickMs: 1800 });

      // Push "Did You Know?" fact to the Audience Projector Mirror!
      const factBtn = page.locator('[data-testid="conductor-toggle-fact-audience-btn"]');
      if (await factBtn.isVisible().catch(() => false)) {
        await clickLocator(page, factBtn, { moveMs: 600, postClickMs: 1200 });
      }
      await moveCursorTo(page, 1460, 420, 900);
    });

    // =========================================================================
    // SCENE 06: Power Feature — Pass/Bounce, Undo & Synced Fullscreen Projector
    // =========================================================================
    await runScene(5, async () => {
      // Advance to Q2 (Pteridophyta)
      await clickLocator(page, page.locator('button.tool-btn:text-is("Next")'), { moveMs: 550, postClickMs: 600 });
      // Start Timer on Q2
      const startBtn = page.locator('button:has-text("Start Timer"), button.tool-btn:text-is("Start")').first();
      await clickLocator(page, startBtn, { moveMs: 500, postClickMs: 1400 });
      // Pass/Bounce to Team B (Raigad) for +5 pts!
      await clickLocator(page, page.locator('[data-testid="conductor-pass-bounce-btn"]'), { moveMs: 550, postClickMs: 1200 });
      // Start Pass Timer if idle after pass
      if (await startBtn.isVisible().catch(() => false)) {
        const disabled = await startBtn.isDisabled().catch(() => true);
        if (!disabled) await clickLocator(page, startBtn, { moveMs: 400, postClickMs: 900 });
      }
      // Select Option B, Lock, Reveal (+5 pts steal!)
      await clickLocator(page, page.locator('[data-testid="conductor-opt-btn-B"]'), { moveMs: 550, postClickMs: 700 });
      await clickLocator(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 450, postClickMs: 800 });
      await clickLocator(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 450, postClickMs: 1400 });

      // Hover Undo button to highlight safety without erasing score
      await hoverLocator(page, page.locator('[data-testid="conductor-tx-undo-btn"]'), 550);
      await page.waitForTimeout(1000);

      // Switch Projector Screen Mode to Leaderboard & open full Audience Projector tab
      await clickLocator(page, page.locator('.mode-grid button:text-is("Leaderboard")'), { moveMs: 550, postClickMs: 800 });
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 600, postClickMs: 900 });
      await moveCursorTo(page, 1100, 520, 900);
    });

    // =========================================================================
    // SCENE 07: Edge Feature — Display Guard, LAN Roles & Vault Backup
    // =========================================================================
    await runScene(6, async () => {
      // Open Display & LAN settings modal briefly
      await clickLocator(page, page.locator('header button:has-text("Display & LAN")'), { moveMs: 600, postClickMs: 2200 });
      await hoverLocator(page, page.locator('button:has-text("LAN Session")'), 600);
      await page.waitForTimeout(1800);
      // Close Display & LAN modal
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // Navigate to Import & Export Hub
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Import & Export")'), { moveMs: 600, postClickMs: 900 });
      await smoothScrollMain(page, 0, 350);
      await page.waitForTimeout(1800);

      // Open Database Vault (SQLite) tab
      await clickLocator(page, page.locator('button:has-text("Database Vault")'), { moveMs: 600, postClickMs: 2600 });
      await smoothScrollMain(page, 240, 1200);
      await page.waitForTimeout(1800);

      // Briefly show Import & Dedupe tab
      await smoothScrollMain(page, 0, 700);
      await clickLocator(page, page.locator('button:has-text("Import & Dedupe")'), { moveMs: 550, postClickMs: 1200 });
    });

    // =========================================================================
    // SCENE 08: Post-Quiz Delight — PrashnaManjusha Wrapped Studio
    // =========================================================================
    await runScene(7, async () => {
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Quiz Wrapped")'), { moveMs: 600, postClickMs: 700 });
      await smoothScrollMain(page, 0, 350);
      // Select completed 2025 BVM championship quiz so rich posters & president tribute shine
      const wrappedSelect = page.locator('select[aria-label="Select Quiz for Wrapped"]');
      if (await wrappedSelect.isVisible().catch(() => false)) {
        await selectOptionSmooth(page, wrappedSelect, 'BVM_QUIZ_2026_MAIN');
      }
      await page.waitForTimeout(2200);
      // Cycle through 2 editorial Wrapped cards
      const nextCardBtn = page.locator('button:has-text("Next ▶")').first();
      if (await nextCardBtn.isVisible().catch(() => false)) {
        await clickLocator(page, nextCardBtn, { moveMs: 550, postClickMs: 2200 });
        await clickLocator(page, nextCardBtn, { moveMs: 450, postClickMs: 2200 });
      }
      // Switch to Team Wrapped scope to show per-school shareable poster
      const teamScopeBtn = page.locator('main button:has-text("Per Team"), main button:has-text("Team")').first();
      if (await teamScopeBtn.isVisible().catch(() => false)) {
        await clickLocator(page, teamScopeBtn, { moveMs: 550, postClickMs: 1800 });
      }
      // Switch aspect ratio to 16:9 Slide to showcase responsive poster export
      const wideBtn = page.locator('button:has-text("16:9 Slide")').first();
      if (await wideBtn.isVisible().catch(() => false)) {
        await clickLocator(page, wideBtn, { moveMs: 550, postClickMs: 1200 });
      }
    });

    // =========================================================================
    // SCENE 09: Governance — Analytics, SHA-256 Committee Reports & Print Center
    // =========================================================================
    await runScene(8, async () => {
      // Multi-Year Analytics
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Analytics")'), { moveMs: 600, postClickMs: 700 });
      await smoothScrollMain(page, 0, 300);
      await page.waitForTimeout(1600);
      await smoothScrollMain(page, 420, 1400);
      await page.waitForTimeout(1600);

      // Committee Reports (SHA-256 Tamper-Evident Audit Ledger & Printable Dossier)
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Committee Reports")'), { moveMs: 600, postClickMs: 800 });
      await smoothScrollMain(page, 0, 300);
      await page.waitForTimeout(1800);
      await smoothScrollMain(page, 460, 1400);
      await page.waitForTimeout(2000);

      // Print & Certificates Studio
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Print & Certificates")'), { moveMs: 600, postClickMs: 900 });
      await smoothScrollMain(page, 0, 300);
      await page.waitForTimeout(1800);
      await smoothScrollMain(page, 320, 1200);
    });

    // =========================================================================
    // SCENE 10: Wrap-Up — Bilingual Manual & Championship Final Podium
    // =========================================================================
    await runScene(9, async () => {
      // Brief look at Bilingual User Manual & Hotkey Cards
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("User Manual")'), { moveMs: 600, postClickMs: 1800 });
      await smoothScrollMain(page, 280, 1100);
      await page.waitForTimeout(1600);

      // Switch Active Quiz to COMPLETED 2025 championship so Final Podium renders triumphantly
      await selectOptionSmooth(page, page.locator('select[aria-label="Active Quiz"]'), 'BVM_QUIZ_2026_MAIN');
      await page.waitForTimeout(600);
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 500, postClickMs: 500 });
      const showPodiumBtn = page.locator('button:has-text("Show Final Podium")').first();
      if (await showPodiumBtn.isVisible().catch(() => false)) {
        await clickLocator(page, showPodiumBtn, { moveMs: 500, postClickMs: 500 });
      }
      // Present full 16:9 Championship Final Podium on Audience Projector for closing frame!
      await clickLocator(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 550, postClickMs: 800 });
      await moveCursorTo(page, 1840, 1020, 800);
    });

    // Extra 1.0s tail cushion so video comfortably outlasts master audio
    await page.waitForTimeout(1000);

    const rawVideoPath = await page.video().path();
    await context.close();
    await browser.close();

    const timingsOutput = {
      trimStartMs,
      rawVideoPath,
      recordedAtIso: new Date().toISOString(),
      pageErrors,
      scenes: sceneTimings,
    };
    const timingsFile = path.join(__dirname, 'scene_timings.json');
    fs.writeFileSync(timingsFile, JSON.stringify(timingsOutput, null, 2) + '\n', 'utf8');
    console.log(`[record] Recording saved: ${rawVideoPath}`);
    console.log(`[record] Timings saved:   ${timingsFile}`);
    console.log(`[record] Page errors:     ${pageErrors.length}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    cleanup();
  }
}

main().catch((err) => {
  console.error('[record] FATAL:', err);
  process.exit(1);
});
