import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const srcDataDir = path.join(repoRoot, 'data');
const srcDbPath = path.join(srcDataDir, 'prashnamanjusha.sqlite');
const demoDataDir = path.join(__dirname, 'data');
const demoDbPath = path.join(demoDataDir, 'prashnamanjusha.sqlite');

// 1. Verify required teacher branding assets exist
const portraitAsset = path.join(repoRoot, 'public', 'assets', 'bvm-president-portrait.jpg');
const emblemAsset = path.join(repoRoot, 'public', 'assets', 'bvm-emblem.jpg');
for (const assetPath of [portraitAsset, emblemAsset]) {
  if (!fs.existsSync(assetPath)) {
    throw new Error(`Missing required branding asset: ${assetPath}`);
  }
}
console.log(
  `[demo-db] Verified assets: portrait=${fs.statSync(portraitAsset).size}B, emblem=${fs.statSync(emblemAsset).size}B`
);

// 2. Create clean isolated data directory (never mutates live ./data)
fs.mkdirSync(path.join(demoDataDir, 'uploads'), { recursive: true });
fs.mkdirSync(path.join(demoDataDir, 'backups'), { recursive: true });
fs.mkdirSync(path.join(demoDataDir, 'logs'), { recursive: true });

// Remove stale WAL/SHM files before copying fresh DB snapshot
for (const suffix of ['', '-wal', '-shm']) {
  const target = `${demoDbPath}${suffix}`;
  if (fs.existsSync(target)) fs.rmSync(target, { force: true });
}

// Copy live SQLite file cleanly via SQLite VACUUM INTO (safe even if WAL has uncheckpointed frames)
const srcDb = new DatabaseSync(srcDbPath, { readOnly: true });
srcDb.exec(`VACUUM INTO '${demoDbPath.replace(/'/g, "''")}'`);
srcDb.close();

// Copy uploads directory (including bvm-president-portrait.jpg)
const srcUploads = path.join(srcDataDir, 'uploads');
if (fs.existsSync(srcUploads)) {
  for (const entry of fs.readdirSync(srcUploads)) {
    const from = path.join(srcUploads, entry);
    const to = path.join(demoDataDir, 'uploads', entry);
    if (fs.statSync(from).isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

const db = new DatabaseSync(demoDbPath);
db.exec('PRAGMA journal_mode = WAL;');

const nowIso = new Date().toISOString();

// 3. Remove test clutter quiz ("My Test Quiz")
const deleted = db.prepare(`DELETE FROM quizzes WHERE id = 'quiz_1797164080841'`).run();
console.log(`[demo-db] Removed test quiz clutter: ${deleted.changes} row(s)`);

// Shared canonical BVM Stage Branding (using teacher-provided president portrait)
const canonicalBvmBranding = {
  schoolLogoUrl: '/assets/bvm-emblem.jpg',
  schoolLogoScale: 1.1,
  schoolNameScale: 1.1,
  presidentPortraitUrl: '/assets/bvm-president-portrait.jpg',
  presidentPortraitScale: 1.15,
  tributeTextScale: 1.1,
  presidentTributeName: 'कै. डॉ. पांडुरंग नावंदर',
  presidentTributeSubtitle: 'माजी अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था',
  presidentTributeNameLocalized: {
    mr: 'कै. डॉ. पांडुरंग नावंदर',
    hi: 'स्व. डॉ. पांडुरंग नावंदर',
    en: 'Late Dr. Pandurang Navandar',
  },
  presidentTributeSubtitleLocalized: {
    mr: 'माजी अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था',
    hi: 'पूर्व अध्यक्ष, बाल विद्यामंदिर शिक्षण संस्था',
    en: 'Former President, Bal Vidyamandir Shikshan Sanstha',
  },
  placement: 'TOP_RIBBON',
  footerText: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी — आंतरशालेय प्रश्नमंजुषा २०२६',
};

// 4. Clean & prepare primary showcase quiz: QUIZ_BVM_KBC_16_2026
const kbcRow = db.prepare(`SELECT quiz_json FROM quizzes WHERE id = 'QUIZ_BVM_KBC_16_2026'`).get();
if (!kbcRow) {
  throw new Error('QUIZ_BVM_KBC_16_2026 not found in database! Run scripts/import-teacher-archive-quiz.mjs first.');
}
const kbcQuiz = JSON.parse(kbcRow.quiz_json);
kbcQuiz.status = 'LIVE';
kbcQuiz.stageTemplateId = 'tpl-kbc-classic';
kbcQuiz.stageBranding = canonicalBvmBranding;
kbcQuiz.updatedAtIso = nowIso;

// Ensure Match 1 (SLOT_A..D) is fresh LIVE for on-camera gameplay; pre-populate Match 2 as COMPLETED for realistic tournament state
const r1 = kbcQuiz.rounds[0];
const m1 = r1.matches[0];
const m2 = r1.matches[1];

m1.status = 'LIVE';
m1.scoresBySlot = { SLOT_A: 0, SLOT_B: 0, SLOT_C: 0, SLOT_D: 0 };
delete m1.winnerSlotIds;

// Build realistic completed attemptLog for Match 2 (Teams E, F, G, H = BVM_T05..BVM_T08)
const m2Slots = ['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H'];
const m2TeamIds = ['BVM_T05', 'BVM_T06', 'BVM_T07', 'BVM_T08'];
const m2Outcomes = [
  { teamIdx: 0, outcome: 'CORRECT', delta: 20, passed: false, sec: 7 },
  { teamIdx: 1, outcome: 'CORRECT', delta: 20, passed: false, sec: 9 },
  { teamIdx: 2, outcome: 'WRONG', delta: 0, passed: false, sec: 19 },
  { teamIdx: 3, outcome: 'CORRECT', delta: 10, passed: true, sec: 8 },
  { teamIdx: 0, outcome: 'CORRECT', delta: 20, passed: false, sec: 6 },
  { teamIdx: 1, outcome: 'CORRECT', delta: 20, passed: false, sec: 11 },
  { teamIdx: 2, outcome: 'CORRECT', delta: 20, passed: false, sec: 12 },
  { teamIdx: 3, outcome: 'WRONG', delta: 0, passed: false, sec: 22 },
  { teamIdx: 0, outcome: 'CORRECT', delta: 20, passed: false, sec: 5 },
  { teamIdx: 1, outcome: 'CORRECT', delta: 10, passed: true, sec: 10 },
  { teamIdx: 2, outcome: 'CORRECT', delta: 20, passed: false, sec: 14 },
  { teamIdx: 3, outcome: 'CORRECT', delta: 20, passed: false, sec: 9 },
];

const m2Attempts = [];
const m2ScoresBySlot = { SLOT_E: 0, SLOT_F: 0, SLOT_G: 0, SLOT_H: 0 };
const teamScores = Object.fromEntries(kbcQuiz.teams.map((t) => [t.id, 0]));

(m2.questionIds || []).slice(0, m2Outcomes.length).forEach((qid, idx) => {
  const o = m2Outcomes[idx];
  const slotId = m2Slots[o.teamIdx];
  const teamId = m2TeamIds[o.teamIdx];
  m2Attempts.push({
    questionId: qid,
    teamId,
    roundId: r1.id,
    matchId: m2.id,
    slotId,
    outcome: o.outcome,
    deltaHalfPoints: o.delta,
    isPassed: o.passed,
    responseSec: o.sec,
  });
  m2ScoresBySlot[slotId] += o.delta;
  teamScores[teamId] = (teamScores[teamId] || 0) + o.delta;
});

m2.status = 'COMPLETED';
m2.scoresBySlot = m2ScoresBySlot;
m2.winnerSlotIds = ['SLOT_E', 'SLOT_F'];

kbcQuiz.teamScores = teamScores;
kbcQuiz.attemptLog = m2Attempts;

db.prepare(`UPDATE quizzes SET quiz_json = ?, updated_at_iso = ? WHERE id = ?`).run(
  JSON.stringify(kbcQuiz),
  nowIso,
  kbcQuiz.id
);

// 5. Enrich BVM_QUIZ_2026_MAIN as a COMPLETED 2025 championship archive with president branding & rich attempt history
const mainRow = db.prepare(`SELECT quiz_json FROM quizzes WHERE id = 'BVM_QUIZ_2026_MAIN'`).get();
if (mainRow) {
  const archiveQuiz = JSON.parse(mainRow.quiz_json);
  archiveQuiz.title = 'बाल विद्यामंदिर आंतरशालेय प्रश्नमंजुषा २०२५ (अंतिम फेरी)';
  archiveQuiz.year = 2025;
  archiveQuiz.status = 'COMPLETED';
  archiveQuiz.stageTemplateId = 'tpl-kbc-classic';
  archiveQuiz.stageBranding = {
    ...canonicalBvmBranding,
    footerText: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी — वार्षिक प्रश्नमंजुषा २०२५',
  };
  archiveQuiz.officials = [
    { id: 'off_1', name: 'प्रा. देशमुख', role: 'मुख्य प्रश्नसंचालक (Quizmaster)' },
    { id: 'off_2', name: 'श्रीमती कुलकर्णी', role: 'गुणलेखक (Scorekeeper)' },
    { id: 'off_3', name: 'श्री. मोरे सर', role: 'समिती निरीक्षक (Committee Observer)' },
    { id: 'off_4', name: 'प्राचार्य महोदय', role: 'अंतिम मंजुरी (Principal)' },
  ];

  // Build 24 rich attempts across the 6 teams so Wrapped, Analytics & Committee Reports shine
  const tIds = (archiveQuiz.teams || []).map((t) => t.id);
  const qIds = (archiveQuiz.questions || []).map((q) => q.id);
  const pattern = [
    { t: 0, ok: true, d: 20, p: false, s: 5 },
    { t: 1, ok: true, d: 20, p: false, s: 7 },
    { t: 2, ok: false, d: 0, p: false, s: 19 },
    { t: 3, ok: true, d: 10, p: true, s: 6 },
    { t: 4, ok: true, d: 20, p: false, s: 8 },
    { t: 5, ok: true, d: 20, p: false, s: 11 },
    { t: 0, ok: true, d: 20, p: false, s: 6 },
    { t: 1, ok: true, d: 20, p: false, s: 8 },
    { t: 2, ok: true, d: 20, p: false, s: 10 },
    { t: 3, ok: true, d: 20, p: false, s: 9 },
    { t: 4, ok: false, d: 0, p: false, s: 23 },
    { t: 5, ok: true, d: 10, p: true, s: 12 },
    { t: 0, ok: true, d: 30, p: false, s: 4 },
    { t: 1, ok: true, d: 30, p: false, s: 7 },
    { t: 2, ok: true, d: 15, p: true, s: 11 },
    { t: 3, ok: true, d: 30, p: false, s: 8 },
    { t: 4, ok: true, d: 30, p: false, s: 10 },
    { t: 5, ok: false, d: 0, p: false, s: 25 },
    { t: 0, ok: true, d: 40, p: false, s: 6 },
    { t: 1, ok: false, d: 0, p: false, s: 18 },
    { t: 2, ok: true, d: 20, p: true, s: 9 },
    { t: 3, ok: true, d: 40, p: false, s: 7 },
    { t: 4, ok: true, d: 40, p: false, s: 12 },
    { t: 5, ok: true, d: 40, p: false, s: 10 },
  ];
  const cleanScores = Object.fromEntries(tIds.map((id) => [id, 0]));
  const richAttempts = [];
  pattern.forEach((item, idx) => {
    const teamId = tIds[item.t % tIds.length];
    const questionId = qIds[idx % qIds.length];
    if (!teamId || !questionId) return;
    richAttempts.push({
      questionId,
      teamId,
      outcome: item.ok ? 'CORRECT' : 'WRONG',
      deltaHalfPoints: item.d,
      isPassed: item.p,
      responseSec: item.s,
    });
    cleanScores[teamId] = (cleanScores[teamId] || 0) + item.d;
  });

  archiveQuiz.teamScores = cleanScores;
  archiveQuiz.attemptLog = richAttempts;
  archiveQuiz.updatedAtIso = nowIso;

  db.prepare(`UPDATE quizzes SET quiz_json = ?, updated_at_iso = ? WHERE id = ?`).run(
    JSON.stringify(archiveQuiz),
    nowIso,
    archiveQuiz.id
  );
}

// 6. Seed clean initial live_session_state for Scene 01 (WELCOME stage with BVM Emblem + President Ribbon)
const initialLiveState = {
  quizId: 'QUIZ_BVM_KBC_16_2026',
  activeRoundIdx: 0,
  activeMatchId: 'BVM16_R1_M1',
  rulesViewScope: 'ROUND',
  currentQuestionIdx: 0,
  activeTeamIdx: 0,
  passedToTeamIdx: null,
  passCount: 0,
  screenMode: 'WELCOME',
  wrappedSlideIdx: 0,
  selectedOptionIds: [],
  isSelectionLocked: false,
  revealedPhase: 'SHOWN',
  timerRemainingMs: 30000,
  timerTotalDurationMs: 30000,
  timerEndsAtEpochMs: null,
  timerStatus: 'IDLE',
  audioRoutingMode: 'CONDUCTOR_ONLY',
  showDidYouKnowOnAudience: false,
  openEndedAnswerText: '',
  openEndedOutcome: null,
  revealedCluesCount: 1,
  revealedTiles: [0, 4],
  revealedGraphemes: [],
  language: 'en',
  useDevanagariNumerals: false,
  themeMode: 'HIGH_CONTRAST_DARK',
  projectorScoreBadge: null,
  buzzerState: { status: 'OPEN', lockedOutTeamIds: [] },
  stageBranding: canonicalBvmBranding,
  teamScores: kbcQuiz.teamScores,
  attemptLog: kbcQuiz.attemptLog,
  seq: 1,
  clientId: 'demo_bootstrap',
  timerSyncedAtMs: Date.now(),
};

db.prepare(
  `INSERT INTO live_session_state (session_id, state_json, updated_at_iso)
   VALUES ('active_competition', ?, ?)
   ON CONFLICT(session_id) DO UPDATE SET state_json = excluded.state_json, updated_at_iso = excluded.updated_at_iso`
).run(JSON.stringify(initialLiveState), nowIso);

// Prune bloated historical snapshot audit rows and compact isolated demo DB (~1 MB)
db.exec('DELETE FROM live_audit_log;');
db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
db.exec('VACUUM;');
db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

const finalQuizzes = db.prepare(`SELECT id, quiz_json FROM quizzes`).all();
console.log(`[demo-db] Prepared isolated demo SQLite at: ${demoDbPath}`);
for (const row of finalQuizzes) {
  const q = JSON.parse(row.quiz_json);
  console.log(
    `  - ${row.id} | status=${q.status} | teams=${q.teams?.length} | qs=${q.questions?.length} | attempts=${q.attemptLog?.length} | portrait=${q.stageBranding?.presidentPortraitUrl}`
  );
}
db.close();
