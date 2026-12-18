import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runRecordedSession } from '../demo_helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

await runRecordedSession({
  variantDir: __dirname,
  scenesCallback: async ({ page, ui, runScene }) => {
    // =========================================================================
    // ex_01: Opening Hook & Offline Architecture
    // =========================================================================
    await runScene(0, async () => {
      await page.waitForTimeout(2400);
      await ui.moveTo(page, 540, 210, 1400); // BVM Emblem
      await page.waitForTimeout(2000);
      await ui.moveTo(page, 1520, 210, 1800); // Late Dr. Pandurang Navandar portrait
      await page.waitForTimeout(2600);
      await ui.moveTo(page, 1080, 560, 1400);
      await page.waitForTimeout(2200);
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 650, postClickMs: 800 });
      await ui.moveTo(page, 1400, 420, 1200);
    });

    // =========================================================================
    // ex_02: Quiz Lifecycle — Creation, Metadata & Rules
    // =========================================================================
    await runScene(1, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Quizzes & Builder")'), { moveMs: 550, postClickMs: 600 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(1000);
      // Open "+ New Quiz" modal to showcase quiz creation lifecycle
      if (await ui.tryClick(page, page.locator('button:has-text("+ New Quiz")'), { moveMs: 550, postClickMs: 1400 })) {
        await ui.moveTo(page, 960, 420, 900);
        await page.waitForTimeout(2400);
        await ui.moveTo(page, 960, 680, 900);
        await page.waitForTimeout(1800);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
      // Inspect 1. Overview, Theme & Audio (Rules, Officials, Sound Cues)
      await ui.tryClick(page, page.locator('button:has-text("1. Overview")'), { moveMs: 500, postClickMs: 500 });
      await ui.smoothScroll(page, 380, 1500);
      await page.waitForTimeout(1800);
      await ui.smoothScroll(page, 780, 1500);
    });

    // =========================================================================
    // ex_03: Tournament Architecture — Bracket, Mindmap & Fixtures
    // =========================================================================
    await runScene(2, async () => {
      await ui.smoothScroll(page, 0, 500);
      await ui.clickEl(page, page.locator('button:has-text("2. Rounds & Bracket Canvas")'), { moveMs: 550, postClickMs: 600 });
      await page.waitForTimeout(1200);
      await ui.smoothScroll(page, 420, 1300);
      await ui.hoverEl(page, page.locator('[data-testid="tournament-bracket-canvas"]'), 850);
      await page.waitForTimeout(2200);

      // Tab 3: Round Questions & Mindmap Canvas + Subject Fairness
      await ui.smoothScroll(page, 0, 600);
      await ui.clickEl(page, page.locator('button:has-text("3. Round Questions")'), { moveMs: 550, postClickMs: 600 });
      await page.waitForTimeout(900);
      if (await ui.tryClick(page, page.locator('button:has-text("Mindmap Canvas")'), { moveMs: 500, postClickMs: 900 })) {
        await ui.smoothScroll(page, 240, 1000);
        await page.waitForTimeout(2200);
      }

      // Tab 4: Fixtures & Team Mapping (16 Schools -> Slots A..P)
      await ui.smoothScroll(page, 0, 600);
      await ui.clickEl(page, page.locator('button:has-text("4. Fixtures & Team Mapping")'), { moveMs: 550, postClickMs: 700 });
      await ui.smoothScroll(page, 280, 1200);
    });

    // =========================================================================
    // ex_04: Question Lifecycle — Authoring, Versioning & Grouping
    // =========================================================================
    await runScene(3, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Question Studio")'), { moveMs: 550, postClickMs: 600 });
      await ui.smoothScroll(page, 0, 350);

      // Open "+ New Question" drawer to show authoring lifecycle
      if (await ui.tryClick(page, page.locator('button:has-text("+ New Question")'), { moveMs: 500, postClickMs: 600 })) {
        // Switch to English prompt tab if present & type a realistic Science question
        await ui.tryClick(page, page.locator('button:text-is("English"), button:text-is("EN")'), { moveMs: 380, postClickMs: 300 });
        const promptArea = page.locator('textarea').first();
        if (await promptArea.isVisible().catch(() => false)) {
          await ui.humanType(page, promptArea, 'What is the SI unit of electric current?', { moveMs: 420, postClickMs: 300 });
        }
        await page.waitForTimeout(1000);
        // Close drawer without polluting curated bank, then open existing teacher question to show Version History
        await ui.tryClick(page, page.locator('button:has-text("Close"), button[aria-label*="Close"]'), { moveMs: 400, postClickMs: 400 });
      }

      // Filter by "Kingdom" & open Edit + History tab
      const searchBox = page.locator('main input[type="text"], main input[type="search"]').first();
      await ui.humanType(page, searchBox, 'Kingdom');
      await page.waitForTimeout(1200);
      if (await ui.tryClick(page, page.locator('main button:has-text("Edit")'), { moveMs: 500, postClickMs: 600 })) {
        await ui.tryClick(page, page.locator('button:has-text("History")'), { moveMs: 480, postClickMs: 1800 });
        await ui.tryClick(page, page.locator('button:has-text("Close"), button[aria-label*="Close"]'), { moveMs: 400, postClickMs: 400 });
      }

      // Clear search & demonstrate Grouping by Subject
      await ui.humanType(page, searchBox, '');
      const groupSel = page.locator('main select:has(option[value="SUBJECT"])').first();
      if (await groupSel.isVisible().catch(() => false)) {
        await ui.selectSmooth(page, groupSel, 'SUBJECT');
      }
      await ui.smoothScroll(page, 220, 1000);
    });

    // =========================================================================
    // ex_05: Teams 360 Hub & Pre-Flight Readiness
    // =========================================================================
    await runScene(4, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Teams & POCs")'), { moveMs: 550, postClickMs: 700 });
      await ui.smoothScroll(page, 0, 350);
      // Select Team A — Red House (rich 360° analytics: 100% accuracy, 55 pts, history!)
      await ui.tryClick(page, page.locator('main button:has-text("Red House")'), { moveMs: 550, postClickMs: 1400 });
      await ui.smoothScroll(page, 280, 1200);
      await page.waitForTimeout(1600);
      await ui.smoothScroll(page, 0, 700);
      // Briefly open inline Edit Team & POCs
      if (await ui.tryClick(page, page.locator('button:has-text("Edit Team")'), { moveMs: 500, postClickMs: 1600 })) {
        await ui.tryClick(page, page.locator('button:has-text("Cancel")'), { moveMs: 420, postClickMs: 400 });
      }
      // Switch to Pre-Flight Check
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Pre-Flight Check")'), { moveMs: 550, postClickMs: 700 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(1400);
      await ui.smoothScroll(page, 340, 1300);
    });

    // =========================================================================
    // ex_06: Stage Themes, Branding Sliders & UI Color Modes
    // =========================================================================
    await runScene(5, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Question Templates")'), { moveMs: 550, postClickMs: 700 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(900);

      // Cycle Stage Templates: School Classic -> Heritage Tribute (Daylight) -> KBC Studio
      const tplButtons = page.locator('main button:has-text("Use for Quiz")');
      if (await tplButtons.nth(0).isVisible().catch(() => false)) {
        await ui.clickEl(page, tplButtons.nth(0), { moveMs: 500, postClickMs: 1500 });
      }
      const heritageBtn = page.locator('div:has(> div:has-text("Heritage Tribute")) button:has-text("Use for Quiz")').first();
      if (await heritageBtn.isVisible().catch(() => false)) {
        await ui.clickEl(page, heritageBtn, { moveMs: 500, postClickMs: 1800 });
      }
      const kbcBtn = page.locator('div:has(> div:has-text("Kaun Banega Crorepati")) button:has-text("Use for Quiz")').first();
      if (await kbcBtn.isVisible().catch(() => false)) {
        await ui.clickEl(page, kbcBtn, { moveMs: 500, postClickMs: 1400 });
      }

      // Highlight Top Ribbon branding sliders + Live 16:9 preview
      await ui.smoothScroll(page, 300, 1200);
      await ui.moveTo(page, 580, 560, 800);
      await page.waitForTimeout(1400);
      await ui.moveTo(page, 1380, 500, 800);
      await page.waitForTimeout(1400);

      // Open Display & LAN to showcase Light Mode -> Mono -> Bronze -> Dark Mode UI themes!
      await ui.clickEl(page, page.locator('header button:has-text("Display & LAN")'), { moveMs: 500, postClickMs: 700 });
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Light")'), { moveMs: 420, postClickMs: 1400 });
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Mono")'), { moveMs: 380, postClickMs: 900 });
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Bronze")'), { moveMs: 380, postClickMs: 600 });
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Dark")'), { moveMs: 380, postClickMs: 700 });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);
    });

    // =========================================================================
    // ex_07: Pre-Stage Ritual — Rules, Graphical Stage Seating & Round Intro
    // =========================================================================
    await runScene(6, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 550, postClickMs: 600 });
      await ui.smoothScroll(page, 0, 350);
      // Show Rules Screen on mirror
      await ui.tryClick(page, page.locator('.mode-grid button:text-is("Rules")'), { moveMs: 500, postClickMs: 2200 });
      // Open Stage Table Seating modal (Graphical Venue Layout -> Swap Tables -> Project Stage Seating)
      if (await ui.tryClick(page, page.locator('button:has-text("Tables")'), { moveMs: 550, postClickMs: 1800 })) {
        await ui.tryClick(page, page.locator('button:has-text("Swap Tables")'), { moveMs: 480, postClickMs: 1400 });
        await ui.tryClick(page, page.locator('button:has-text("Graphical Venue")'), { moveMs: 450, postClickMs: 1400 });
        await ui.tryClick(page, page.locator('button:has-text("Project Stage Seating")'), { moveMs: 500, postClickMs: 2000 });
      }
      // Switch to Round Intro banner
      await ui.tryClick(page, page.locator('.mode-grid button:text-is("Round Intro")'), { moveMs: 500, postClickMs: 1400 });
      await ui.moveTo(page, 1440, 420, 900);
    });

    // =========================================================================
    // ex_08: Live KBC Conducting — Trilingual Switch & 4-Step Rhythm
    // =========================================================================
    await runScene(7, async () => {
      if (!(await ui.tryClick(page, page.locator('[data-testid="conductor-begin-round-q1-btn"]'), { moveMs: 500, postClickMs: 700 }))) {
        await ui.clickEl(page, page.locator('.mode-grid button:text-is("Question")'), { moveMs: 500, postClickMs: 700 });
      }
      await page.waitForTimeout(1000);
      // Live Trilingual Switch: Marathi -> Hindi -> English
      await ui.clickEl(page, page.locator('header .segmented-btn:text-is("मराठी")'), { moveMs: 480, postClickMs: 1800 });
      await ui.clickEl(page, page.locator('header .segmented-btn:text-is("हिं")'), { moveMs: 400, postClickMs: 1400 });
      await ui.clickEl(page, page.locator('header .segmented-btn:text-is("En")'), { moveMs: 400, postClickMs: 900 });

      // 4-step KBC Rhythm: Start -> Select A -> Lock -> Reveal -> Did You Know
      const startBtn = page.locator('button:has-text("Start Timer"), button.tool-btn:text-is("Start")').first();
      await ui.clickEl(page, startBtn, { moveMs: 500, postClickMs: 2200 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-opt-btn-A"]'), { moveMs: 500, postClickMs: 1000 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 480, postClickMs: 1300 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 480, postClickMs: 1600 });
      await ui.tryClick(page, page.locator('[data-testid="conductor-toggle-fact-audience-btn"]'), { moveMs: 520, postClickMs: 1400 });
      await ui.moveTo(page, 1460, 440, 850);
    });

    // =========================================================================
    // ex_09: Pass/Bounce, Atomic Undo & Pause/Resume Lifecycle
    // =========================================================================
    await runScene(8, async () => {
      await ui.clickEl(page, page.locator('button.tool-btn:text-is("Next")'), { moveMs: 500, postClickMs: 600 });
      const startBtn = page.locator('button:has-text("Start Timer"), button.tool-btn:text-is("Start")').first();
      await ui.clickEl(page, startBtn, { moveMs: 450, postClickMs: 1100 });
      // Pass/Bounce to next table (+5 pts)
      await ui.clickEl(page, page.locator('[data-testid="conductor-pass-bounce-btn"]'), { moveMs: 500, postClickMs: 900 });
      await ui.tryClick(page, startBtn, { moveMs: 360, postClickMs: 700 });
      // Score Option B -> Demonstrate Atomic Undo -> Re-score cleanly!
      await ui.clickEl(page, page.locator('[data-testid="conductor-opt-btn-B"]'), { moveMs: 450, postClickMs: 550 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 400, postClickMs: 650 });
      await ui.clickEl(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 400, postClickMs: 1200 });

      // Atomic Undo demonstration!
      if (await ui.tryClick(page, page.locator('[data-testid="conductor-tx-undo-btn"]'), { moveMs: 480, postClickMs: 1400 })) {
        await ui.tryClick(page, startBtn, { moveMs: 360, postClickMs: 500 });
        await ui.tryClick(page, page.locator('[data-testid="conductor-opt-btn-B"]'), { moveMs: 400, postClickMs: 450 });
        await ui.tryClick(page, page.locator('[data-testid="conductor-lock-btn"]'), { moveMs: 360, postClickMs: 450 });
        await ui.tryClick(page, page.locator('[data-testid="conductor-auto-score-btn"]'), { moveMs: 360, postClickMs: 1000 });
      }

      // Demonstrate Quiz Lifecycle: LIVE -> PAUSED -> Resume Live!
      await ui.selectSmooth(page, page.locator('select[aria-label="Active Quiz Lifecycle Status"]'), 'PAUSED');
      await page.waitForTimeout(2200);
      await ui.tryClick(page, page.locator('button:has-text("Resume Live")'), { moveMs: 500, postClickMs: 900 });
    });

    // =========================================================================
    // ex_10: Sound Cues, Simplified Mode, Synced Projector & LAN Buzzer
    // =========================================================================
    await runScene(9, async () => {
      // Open Sound Cues drawer & show Stage Audio Routing
      if (await ui.tryClick(page, page.locator('button:has-text("Sounds")'), { moveMs: 480, postClickMs: 2200 })) {
        await ui.tryClick(page, page.locator('button:has-text("Sounds")'), { moveMs: 420, postClickMs: 450 });
      }
      // Toggle Simplified vs Standard conductor layout
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Simplified")'), { moveMs: 450, postClickMs: 1700 });
      await ui.tryClick(page, page.locator('button.segmented-btn:text-is("Standard")'), { moveMs: 420, postClickMs: 650 });

      // Project Leaderboard & open Synced Fullscreen Audience Projector
      await ui.tryClick(page, page.locator('.mode-grid button:text-is("Leaderboard")'), { moveMs: 450, postClickMs: 600 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 520, postClickMs: 2000 });

      // Open Display & LAN -> LAN Session & Role modal
      await ui.clickEl(page, page.locator('header button:has-text("Display & LAN")'), { moveMs: 480, postClickMs: 600 });
      if (await ui.tryClick(page, page.locator('button:has-text("LAN Session")'), { moveMs: 450, postClickMs: 2200 })) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
      }
      // Briefly preview live Mobile Team Buzzer view (#BUZZER)
      await page.evaluate(() => { window.location.hash = 'BUZZER'; });
      await ui.waitLazySettled(page);
      await page.waitForTimeout(2200);
    });

    // =========================================================================
    // ex_11: Universal Import/Export, Excel Dedupe & SQLite Vault
    // =========================================================================
    await runScene(10, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Import & Export")'), { moveMs: 550, postClickMs: 1800 });
      await ui.smoothScroll(page, 260, 1000);
      await page.waitForTimeout(1600);
      await ui.smoothScroll(page, 0, 600);

      await ui.clickEl(page, page.locator('button:has-text("Import & Dedupe")'), { moveMs: 500, postClickMs: 2200 });
      await ui.clickEl(page, page.locator('button:has-text("Database Vault")'), { moveMs: 500, postClickMs: 2600 });
      await ui.smoothScroll(page, 260, 1200);
    });

    // =========================================================================
    // ex_12: Multi-Year Analytics Engine
    // =========================================================================
    await runScene(11, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Analytics")'), { moveMs: 550, postClickMs: 900 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(1800);
      await ui.smoothScroll(page, 460, 1400);
      await page.waitForTimeout(2200);
      await ui.smoothScroll(page, 940, 1500);
      await page.waitForTimeout(2000);
      await ui.smoothScroll(page, 1400, 1400);
    });

    // =========================================================================
    // ex_13: PrashnaManjusha Wrapped Studio & Live Projector Showcase
    // =========================================================================
    await runScene(12, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Quiz Wrapped")'), { moveMs: 550, postClickMs: 700 });
      await ui.smoothScroll(page, 0, 350);
      await ui.selectSmooth(page, page.locator('select[aria-label="Select Quiz for Wrapped"]'), 'BVM_QUIZ_2026_MAIN');
      await page.waitForTimeout(1600);
      // Switch palette to KBC Midnight Gold & cycle cards
      await ui.tryClick(page, page.locator('button:has-text("KBC Midnight Gold")'), { moveMs: 480, postClickMs: 1400 });
      await ui.tryClick(page, page.locator('button:has-text("Next ▶")'), { moveMs: 450, postClickMs: 1600 });
      await ui.tryClick(page, page.locator('button:has-text("Next ▶")'), { moveMs: 400, postClickMs: 1400 });
      // Team & Student scope + 16:9 Slide
      await ui.tryClick(page, page.locator('button:has-text("Team & Student")'), { moveMs: 480, postClickMs: 1600 });
      await ui.tryClick(page, page.locator('button:has-text("16:9 Slide")'), { moveMs: 450, postClickMs: 1500 });
      // Project Quiz Wrapped live onto the 16:9 Audience Projector!
      if (await ui.tryClick(page, page.locator('[data-testid="wrapped-send-to-projector-btn"]'), { moveMs: 500, postClickMs: 800 })) {
        await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 500, postClickMs: 2400 });
      }
    });

    // =========================================================================
    // ex_14: School Committee Reports & Tamper-Evident SHA-256 Audit
    // =========================================================================
    await runScene(13, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Committee Reports")'), { moveMs: 550, postClickMs: 800 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(1600);
      // Switch through all 4 Committee Dossier formats!
      await ui.tryClick(page, page.locator('button:has-text("Forensic Audit Report")'), { moveMs: 500, postClickMs: 1600 });
      await ui.smoothScroll(page, 380, 1200);
      await page.waitForTimeout(2000);
      await ui.smoothScroll(page, 0, 600);
      await ui.tryClick(page, page.locator('button:has-text("Question Item Analysis")'), { moveMs: 480, postClickMs: 1800 });
      await ui.tryClick(page, page.locator('button:has-text("Fairness Clearance")'), { moveMs: 480, postClickMs: 1800 });
      await ui.smoothScroll(page, 340, 1200);
    });

    // =========================================================================
    // ex_15: Print & Certificate Studio — All Four Print Formats
    // =========================================================================
    await runScene(14, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Print & Certificates")'), { moveMs: 550, postClickMs: 1600 });
      await ui.smoothScroll(page, 0, 350);
      await page.waitForTimeout(1600);
      await ui.tryClick(page, page.locator('button.segmented-btn:has-text("16:9 Slide Deck")'), { moveMs: 480, postClickMs: 2200 });
      await ui.tryClick(page, page.locator('button.segmented-btn:has-text("Conductor Booklet")'), { moveMs: 480, postClickMs: 2200 });
      await ui.tryClick(page, page.locator('button.segmented-btn:has-text("Score Sheet")'), { moveMs: 480, postClickMs: 2000 });
      await ui.tryClick(page, page.locator('button.segmented-btn:has-text("Certificates")'), { moveMs: 450, postClickMs: 1200 });
    });

    // =========================================================================
    // ex_16: Bilingual User Manual & Championship Final Podium
    // =========================================================================
    await runScene(15, async () => {
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("User Manual")'), { moveMs: 550, postClickMs: 1400 });
      await ui.smoothScroll(page, 0, 350);
      await ui.tryClick(page, page.locator('main button:has-text("मराठी")'), { moveMs: 450, postClickMs: 1400 });
      await ui.tryClick(page, page.locator('main button:has-text("English")'), { moveMs: 420, postClickMs: 900 });
      await ui.smoothScroll(page, 320, 1100);
      await page.waitForTimeout(1400);

      // Switch Active Quiz -> Completed 2025 Championship (confirm RiskConfirmDialog!) -> Launch Final Podium!
      await ui.selectSmooth(page, page.locator('select[aria-label="Active Quiz"]'), 'BVM_QUIZ_2026_MAIN');
      await page.waitForTimeout(450);
      await ui.tryClick(page, page.locator('[role="dialog"] button:has-text("Switch to")'), { moveMs: 420, postClickMs: 650 });

      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Live Conductor")'), { moveMs: 480, postClickMs: 600 });
      await ui.tryClick(page, page.locator('button:has-text("Show Final Podium")'), { moveMs: 480, postClickMs: 650 });
      await ui.clickEl(page, page.locator('.sidebar-nav-btn:has-text("Audience Projector")'), { moveMs: 520, postClickMs: 900 });
      await ui.moveTo(page, 1840, 1020, 800);
    });
  },
});
