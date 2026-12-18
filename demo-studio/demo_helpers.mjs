import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const studioRoot = __dirname;
export const repoRoot = path.resolve(__dirname, '..');

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

export function resolveChromePath() {
  const found = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Could not locate Chrome or Edge executable.');
  return found;
}

export async function waitForHttp(url, timeoutMs = 30000) {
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

export function createCursorController() {
  let cursorX = 960;
  let cursorY = 540;

  const easeInOutCubic = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  async function moveTo(page, targetX, targetY, durationMs = 440) {
    const startX = cursorX;
    const startY = cursorY;
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const steps = Math.max(10, Math.min(32, Math.round(durationMs / 16)));
    const arcMag = Math.min(34, dist * 0.075) * (targetX >= startX ? 1 : -1);
    const midX = (startX + targetX) / 2;
    const midY = (startY + targetY) / 2 - arcMag * 0.35;

    for (let i = 1; i <= steps; i++) {
      const t = easeInOutCubic(i / steps);
      const inv = 1 - t;
      const x = inv * inv * startX + 2 * inv * t * midX + t * t * targetX;
      const y = inv * inv * startY + 2 * inv * t * midY + t * t * targetY;
      await page.mouse.move(x, y);
      await page.waitForTimeout(Math.max(8, Math.round(durationMs / steps)));
    }
    cursorX = targetX;
    cursorY = targetY;
  }

  async function waitLazySettled(page) {
    await page
      .locator('.lazy-view-fallback')
      .waitFor({ state: 'hidden', timeout: 6000 })
      .catch(() => {});
  }

  async function clickEl(page, locator, opts = {}) {
    const { moveMs = 400, preClickMs = 95, postClickMs = 200, timeout = 8000 } = opts;
    const el = locator.first();
    await el.waitFor({ state: 'visible', timeout });
    await el.evaluate((node) => {
      node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    });
    await page.waitForTimeout(200);
    const box = await el.boundingBox();
    if (!box) throw new Error('Element has no bounding box after scroll');
    await moveTo(page, box.x + box.width * 0.5, box.y + box.height * 0.5, moveMs);
    await page.waitForTimeout(preClickMs);
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    await waitLazySettled(page);
    await page.waitForTimeout(postClickMs);
  }

  async function tryClick(page, locator, opts = {}) {
    const visible = await locator.first().isVisible().catch(() => false);
    if (!visible) return false;
    const disabled = await locator.first().isDisabled().catch(() => false);
    if (disabled) return false;
    await clickEl(page, locator, opts);
    return true;
  }

  async function hoverEl(page, locator, moveMs = 460) {
    const el = locator.first();
    if (!(await el.isVisible().catch(() => false))) return;
    await el.evaluate((node) => {
      node.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    });
    await page.waitForTimeout(180);
    const box = await el.boundingBox();
    if (!box) return;
    await moveTo(page, box.x + box.width * 0.5, box.y + box.height * 0.5, moveMs);
  }

  async function humanType(page, locator, text, opts = {}) {
    await clickEl(page, locator, opts);
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    for (const ch of text) {
      const delay = 40 + Math.floor(Math.random() * 26); // 40-66ms realistic cadence
      await page.keyboard.type(ch, { delay: 0 });
      await page.waitForTimeout(delay);
    }
  }

  async function selectSmooth(page, locator, value) {
    const el = locator.first();
    await el.waitFor({ state: 'visible', timeout: 8000 });
    const box = await el.boundingBox();
    if (box) await moveTo(page, box.x + box.width * 0.5, box.y + box.height * 0.5, 380);
    await el.selectOption(value);
    await page.waitForTimeout(300);
  }

  async function smoothScroll(page, targetY, durationMs = 1000) {
    await page.evaluate(
      async ({ y, dur }) => {
        const container =
          document.querySelector('.workspace-content') ||
          document.scrollingElement ||
          document.documentElement;
        const startY = container.scrollTop;
        const delta = y - startY;
        const start = performance.now();
        const ease = (t) =>
          t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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

  return { moveTo, clickEl, tryClick, hoverEl, humanType, selectSmooth, smoothScroll, waitLazySettled };
}

export const CURSOR_INIT_SCRIPT = () => {
  const injectCursor = () => {
    if (document.getElementById('__demo_cursor_layer__')) return;
    const style = document.createElement('style');
    style.textContent = `
      #__demo_cursor_layer__ {
        position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; overflow: hidden;
      }
      #__demo_cursor_ptr__ {
        position: fixed; top: 0; left: 0; width: 28px; height: 28px;
        transform: translate3d(960px, 540px, 0); transition: transform 14ms linear;
        filter: drop-shadow(0 3px 6px rgba(0,0,0,0.55)); will-change: transform;
      }
      .__demo_ripple__ {
        position: fixed; width: 14px; height: 14px; margin-left: -7px; margin-top: -7px;
        border-radius: 999px; border: 2.5px solid #e0a96d; background: rgba(224, 169, 109, 0.28);
        pointer-events: none; animation: __demo_ripple_anim__ 520ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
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
        if (ptr) ptr.style.transform = `translate3d(${e.clientX - 4}px, ${e.clientY - 3}px, 0)`;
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

export async function runRecordedSession({ variantDir, scenesCallback }) {
  const scriptPath = path.join(variantDir, 'voiceover_script.json');
  const scriptData = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
  const rawVideoDir = path.join(variantDir, 'raw-video');
  fs.mkdirSync(rawVideoDir, { recursive: true });
  for (const f of fs.readdirSync(rawVideoDir)) {
    if (f.endsWith('.webm')) fs.rmSync(path.join(rawVideoDir, f), { force: true });
  }

  console.log(`[record:${path.basename(variantDir)}] Preparing fresh isolated SQLite database...`);
  execFileSync(process.execPath, [path.join(studioRoot, 'prepare_demo_db.mjs')], {
    cwd: repoRoot,
    stdio: 'inherit',
  });

  const demoDataDir = path.join(studioRoot, 'data');
  const backendProc = spawn(
    process.execPath,
    [path.join(repoRoot, 'packages/app-desktop/src/main/devBackendServer.mjs')],
    {
      cwd: repoRoot,
      env: { ...process.env, PM_DATA_DIR: demoDataDir, PM_BACKEND_PORT: '4299' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  const viteProc = spawn(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules/vite/bin/vite.js'),
      '--config',
      path.join(studioRoot, 'vite.demo.config.mjs'),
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

    browser = await chromium.launch({
      executablePath: resolveChromePath(),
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
      recordVideo: { dir: rawVideoDir, size: { width: 1920, height: 1080 } },
    });
    await context.addInitScript(CURSOR_INIT_SCRIPT);

    const videoEpochMs = Date.now();
    const page = await context.newPage();
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
      console.error(`[pageerror] ${err.message}`);
    });

    await page.addInitScript(() => {
      localStorage.setItem('pm_active_quiz_id', 'QUIZ_BVM_KBC_16_2026');
      localStorage.setItem('pm_theme_mode', 'HIGH_CONTRAST_DARK');
      localStorage.setItem('pm_accent_theme', 'bronze');
      localStorage.setItem('pm_sidebar_open', 'true');
      localStorage.setItem('pm_audio_routing_mode', 'CONDUCTOR_ONLY');
    });

    await page.goto('http://127.0.0.1:5299/#FULL_PROJECTOR', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.status-pill:has-text("SQLite")').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
    }, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(900);

    const dismissBtn = page.locator('button:has-text("Dismiss")');
    if (await dismissBtn.isVisible().catch(() => false)) {
      await dismissBtn.click();
      await page.waitForTimeout(250);
    }

    const trimStartMs = Date.now() - videoEpochMs;
    const sceneTimings = [];
    const ui = createCursorController();

    async function runScene(idx, fn) {
      const sc = scriptData.scenes[idx];
      const targetDurMs = sc.durationMs + (sc.bufferAfterMs ?? scriptData.defaultBufferMs ?? 600);
      const wallStart = Date.now();
      const start_ms = wallStart - videoEpochMs;
      console.log(`[record] >>> ${sc.id} START @ ${start_ms}ms (target ${targetDurMs}ms): ${sc.title}`);
      await fn(sc);
      const elapsed = Date.now() - wallStart;
      const padMs = Math.max(0, targetDurMs - elapsed);
      if (padMs > 0) await page.waitForTimeout(padMs);
      const end_ms = Date.now() - videoEpochMs;
      console.log(
        `[record] <<< ${sc.id} END @ ${end_ms}ms (visual=${end_ms - start_ms}ms, audio=${sc.durationMs}ms, pad=${padMs}ms)`
      );
      sceneTimings.push({
        id: sc.id,
        title: sc.title,
        audioFile: sc.audioFile,
        audioDurationMs: sc.durationMs,
        bufferAfterMs: sc.bufferAfterMs ?? 600,
        start_ms,
        end_ms,
        actualVisualDurationMs: end_ms - start_ms,
      });
    }

    await scenesCallback({ page, ui, runScene, scriptData });

    await page.waitForTimeout(1000);
    const rawVideoPath = await page.video().path();
    await context.close();
    await browser.close();

    const timingsFile = path.join(variantDir, 'scene_timings.json');
    fs.writeFileSync(
      timingsFile,
      JSON.stringify({ trimStartMs, rawVideoPath, recordedAtIso: new Date().toISOString(), pageErrors, scenes: sceneTimings }, null, 2) + '\n',
      'utf8'
    );
    console.log(`[record] DONE -> ${rawVideoPath} | Page errors: ${pageErrors.length}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    cleanup();
  }
}
