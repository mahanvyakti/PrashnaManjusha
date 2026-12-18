import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runRecordedSession } from '../demo_helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

await runRecordedSession({
  variantDir: __dirname,
  scenesCallback: async ({ page, ui, runScene }) => {
    // =========================================================================
    // hl_01 (20.5s): Hook — Offline KBC Stage & 16-Team Bracket
    // =========================================================================
    await runScene(0, async () => {
      await page.waitForTimeout(1800);
      await ui.moveTo(page, 540, 210, 900);
      await page.waitForTimeout(900);
      await ui.moveTo(page, 1520, 210, 1000);
      await page.waitForTimeout(1400);
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Quizzes & Builder")'), { moveMs: 450, postClickMs: 450 });
      await ui.clickEl(page, page.locator('button:has-text("2. Rounds & Bracket Canvas")'), { moveMs: 450, postClickMs: 500 });
      await ui.smoothScroll(page, 400, 900);
      await ui.hoverEl(page, page.locator('[data-testid="tournament-bracket-canvas"]'), 600);
    });

    // =========================================================================
    // hl_02 (20.9s): Trilingual Question Bank & Custom Stage Branding
    // =========================================================================
    await runScene(1, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Question Studio")'), { moveMs: 450, postClickMs: 450 });
      await ui.smoothScroll(page, 0, 250);
      const searchBox = page.locator('main input[type="text"], main input[type="search"]').first();
      await ui.humanType(page, searchBox, 'Kingdom', { moveMs: 380, postClickMs: 150 });
      await page.waitForTimeout(1500);

      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Question Templates")'), { moveMs: 480, postClickMs: 550 });
      await ui.smoothScroll(page, 280, 900);
      await ui.moveTo(page, 1380, 500, 750);
    });

    // =========================================================================
    // hl_03 (25.0s): Live KBC Stage Conducting & Synced Projector
    // =========================================================================
    await runScene(2, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 420, postClickMs: 350 });
      await ui.smoothScroll(page, 0, 200);
      if (!(await ui.tryClick(page, page.locator('[data-testid="conductor-begin-round-q1-btn"]'), { moveMs: 360, postClickMs: 350 }))) {
        await ui.clickEl(page, page.locator('.mode-grid button:text-is("Question")'), { moveMs: 360, postClickMs: 350 });
      }
      await ui.clickEl(page, page.locator('header .segmented-btn:text-is("मराठी")'), { moveMs: 320, postClickMs: 900 });
      await ui.clickEl(page, page.locator('header .segmented-btn:text-is("En")'), { moveMs: 280, postClickMs: 350 });

      const startBtn = page.locator('button:has-text("Start Timer"), button.tool-btn:text-is("Start")').first();
      await ui.clickEl(page, startBtn, { moveMs: 340, postClickMs: 900 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-opt-btn-A"]'), { moveMs: 320, postClickMs: 350 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 300, postClickMs: 450 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 300, postClickMs: 650 });
      await ui.tryClick(page, page.locator('[data-testid="conductor-toggle-fact-audience-btn"]'), { moveMs: 340, postClickMs: 650 });

      // Crisp Pass/Bounce + Synced Fullscreen Leaderboard
      await ui.clickEl(page, page.locator('button.tool-btn:text-is("Next")'), { moveMs: 300, postClickMs: 300 });
      await ui.clickEl(page, startBtn, { moveMs: 280, postClickMs: 350 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-pass-bounce-btn"]'), { moveMs: 300, postClickMs: 350 });
      await ui.tryClick(page, startBtn, { moveMs: 260, postClickMs: 300 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-opt-btn-B"]'), { moveMs: 280, postClickMs: 280 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 260, postClickMs: 320 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 260, postClickMs: 550 });
      await ui.tryClick(page, page.locator('.mode-grid button:text-is("Leaderboard")'), { moveMs: 300, postClickMs: 350 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 360, postClickMs: 900 });
    });

    // =========================================================================
    // hl_04 (16.1s): PrashnaManjusha Wrapped & Live Projector Showcase
    // =========================================================================
    await runScene(3, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Quiz Wrapped")'), { moveMs: 400, postClickMs: 450 });
      await ui.smoothScroll(page, 0, 200);
      await ui.selectSmooth(page, page.locator('select[aria-label="Select Quiz for Wrapped"]'), 'BVM_QUIZ_2026_MAIN');
      await page.waitForTimeout(900);
      await ui.tryClick(page, page.locator('button:has-text("KBC Midnight Gold")'), { moveMs: 360, postClickMs: 900 });
      await ui.tryClick(page, page.locator('button:has-text("Next ▶")'), { moveMs: 320, postClickMs: 900 });
      if (await ui.tryClick(page, page.locator('[data-testid="wrapped-send-to-projector-btn"]'), { moveMs: 360, postClickMs: 450 })) {
        await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 380, postClickMs: 1200 });
      }
    });

    // =========================================================================
    // hl_05 (16.4s): SHA-256 Committee Reports, Certificates & SQLite Vault
    // =========================================================================
    await runScene(4, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Committee Reports")'), { moveMs: 400, postClickMs: 500 });
      await ui.tryClick(page, page.locator('button:has-text("Forensic Audit Report")'), { moveMs: 360, postClickMs: 1200 });
      await ui.smoothScroll(page, 320, 700);
      await page.waitForTimeout(600);

      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Print & Certificates")'), { moveMs: 400, postClickMs: 1400 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Import & Export")'), { moveMs: 400, postClickMs: 400 });
      await ui.clickEl(page, page.locator('button:has-text("Database Vault")'), { moveMs: 360, postClickMs: 1200 });
    });

    // =========================================================================
    // hl_06 (8.2s): Championship Podium Wrap-Up
    // =========================================================================
    await runScene(5, async () => {
      await ui.selectSmooth(page, page.locator('select[aria-label="Active Quiz"]'), 'BVM_QUIZ_2026_MAIN');
      await page.waitForTimeout(300);
      await ui.tryClick(page, page.locator('[role="dialog"] button:has-text("Switch to")'), { moveMs: 320, postClickMs: 400 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 340, postClickMs: 350 });
      await ui.tryClick(page, page.locator('button:has-text("Show Final Podium")'), { moveMs: 340, postClickMs: 350 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 360, postClickMs: 650 });
      await ui.moveTo(page, 1840, 1020, 500);
    });
  },
});
