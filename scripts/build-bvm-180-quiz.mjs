import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { GEOGRAPHY_MCQS, SCIENCE_MCQS, HISTORY_MCQS } from './bvm-180-quiz/data-mcq.mjs';
import { MATH_OPEN, IQ_OPEN, SOCIAL_OPEN } from './bvm-180-quiz/data-open.mjs';
import { HERITAGE_BUZZER, SCIENCE_BUZZER, INDIA_BUZZER } from './bvm-180-quiz/data-buzzer-media.mjs';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const XLSX = require('xlsx');

const repoRoot = path.resolve(import.meta.dirname, '..');
const publicDir = path.join(repoRoot, 'public');
const releaseDir = path.join(repoRoot, 'release');
fs.mkdirSync(releaseDir, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Deterministically distribute answer keys evenly across A / B / C / D
//    so teams can never guess the answer position on MCQ or Buzzer rounds!
// ---------------------------------------------------------------------------
const KEYS = ['A', 'B', 'C', 'D'];

function rotateOptionsEvenly(questionsList) {
  return questionsList.map((q, idx) => {
    if (!q.options || q.options.length !== 4) return q;
    const origOpts = q.options.map((o) => ({ ...o }));
    const origCorrectSet = new Set(q.secretPayload?.correctOptionIds || []);
    // Rotate array so correct answer spreads across A, B, C, D cyclically
    const shift = (idx * 3 + 1) % 4;
    const rotated = origOpts.map((_, i) => origOpts[(i + shift) % 4]);
    const nextCorrect = [];
    const nextOptions = rotated.map((o, i) => {
      const newKey = KEYS[i];
      if (origCorrectSet.has(o.optionId)) nextCorrect.push(newKey);
      return {
        optionId: newKey,
        displayKey: newKey,
        label: o.label,
      };
    });
    return {
      ...q,
      options: nextOptions,
      secretPayload: {
        ...q.secretPayload,
        correctOptionIds: nextCorrect,
      },
    };
  });
}

const geoQs = rotateOptionsEvenly(GEOGRAPHY_MCQS);
const sciQs = rotateOptionsEvenly(SCIENCE_MCQS);
const hisQs = rotateOptionsEvenly(HISTORY_MCQS);
const mathQs = [...MATH_OPEN];
const iqQs = [...IQ_OPEN];
const socQs = [...SOCIAL_OPEN];
const bzHerQs = rotateOptionsEvenly(HERITAGE_BUZZER);
const bzSciQs = rotateOptionsEvenly(SCIENCE_BUZZER);
const bzIndQs = rotateOptionsEvenly(INDIA_BUZZER);

// ---------------------------------------------------------------------------
// 2. Assemble 5 matches × 36 questions = 180 strictly unique questions
//    Every match has EXACT subject balance:
//      Q1–Q4   Block 1 (MCQ, Regular, No Pass): Geography (1/team)
//      Q5–Q8   Block 1 (MCQ, Regular, No Pass): General Science (1/team)
//      Q9–Q12  Block 1 (MCQ, Regular, No Pass): History (1/team)
//      Q13–Q16 Block 2 (Open-Ended, Regular, No Pass): Mathematics (1/team)
//      Q17–Q20 Block 2 (Open-Ended, Regular, No Pass): IQ & Reasoning (1/team)
//      Q21–Q24 Block 2 (Open-Ended, Regular, No Pass): Social Science & Civics (1/team)
//      Q25–Q28 Block 3 (Buzzer Image/Video, No Pass): Heritage & Monuments
//      Q29–Q32 Block 3 (Buzzer Image/Video, No Pass): Science, Space & Nature
//      Q33–Q36 Block 3 (Buzzer Image/Video, No Pass): India & Landmarks
// ---------------------------------------------------------------------------
const MATCH_DEFS = [
  { roundId: 'R1_HEATS', matchId: 'R1_M1', label: 'Round 1 · Match 1', teams: ['A', 'B', 'C', 'D'] },
  { roundId: 'R1_HEATS', matchId: 'R1_M2', label: 'Round 1 · Match 2', teams: ['E', 'F', 'G', 'H'] },
  { roundId: 'R1_HEATS', matchId: 'R1_M3', label: 'Round 1 · Match 3', teams: ['I', 'J', 'K', 'L'] },
  { roundId: 'R1_HEATS', matchId: 'R1_M4', label: 'Round 1 · Match 4', teams: ['M', 'N', 'O', 'P'] },
  { roundId: 'R2_FINALE', matchId: 'R2_M1', label: 'Round 2 · Grand Finale', teams: ['W1', 'W2', 'W3', 'W4'] },
];

const all180 = [];
const matchAssignments = []; // { matchId, questionIds, questionDeliveryModes, metaByQId }

for (let m = 0; m < 5; m++) {
  const def = MATCH_DEFS[m];
  const s = m * 4;
  const e = s + 4;
  const blocks = [
    { block: 'Block 1: MCQ (No Pass)', mode: 'REGULAR', qs: geoQs.slice(s, e) },
    { block: 'Block 1: MCQ (No Pass)', mode: 'REGULAR', qs: sciQs.slice(s, e) },
    { block: 'Block 1: MCQ (No Pass)', mode: 'REGULAR', qs: hisQs.slice(s, e) },
    { block: 'Block 2: Open Answer (No Options)', mode: 'REGULAR', qs: mathQs.slice(s, e) },
    { block: 'Block 2: Open Answer (No Options)', mode: 'REGULAR', qs: iqQs.slice(s, e) },
    { block: 'Block 2: Open Answer (No Options)', mode: 'REGULAR', qs: socQs.slice(s, e) },
    { block: 'Block 3: Buzzer (Image/Video)', mode: 'BUZZER', qs: bzHerQs.slice(s, e) },
    { block: 'Block 3: Buzzer (Image/Video)', mode: 'BUZZER', qs: bzSciQs.slice(s, e) },
    { block: 'Block 3: Buzzer (Image/Video)', mode: 'BUZZER', qs: bzIndQs.slice(s, e) },
  ];

  const qIds = [];
  const deliveryModes = {};
  const metaRows = [];
  let qNo = 0;
  for (const b of blocks) {
    b.qs.forEach((q, tIdx) => {
      qNo += 1;
      qIds.push(q.id);
      if (b.mode === 'BUZZER') deliveryModes[q.id] = 'BUZZER';
      const turnTeam = b.mode === 'BUZZER' ? 'ALL TEAMS (BUZZER)' : `Team ${def.teams[tIdx]}`;
      metaRows.push({ qNo, matchLabel: def.label, block: b.block, deliveryMode: b.mode, turnTeam, q });
      all180.push(q);
    });
  }
  matchAssignments.push({ ...def, qIds, deliveryModes, metaRows });
}

// ---------------------------------------------------------------------------
// 3. Strict Programmatic Integrity Validation (Fail-Fast on any flaw!)
// ---------------------------------------------------------------------------
const seenIds = new Set();
const seenEnPrompts = new Set();
const seenMrPrompts = new Set();
const keyDist = { A: 0, B: 0, C: 0, D: 0 };
const mediaSet = new Set();
let videoCount = 0;
let imageCount = 0;

if (all180.length !== 180) throw new Error(`Expected 180 questions, got ${all180.length}`);

for (const q of all180) {
  if (seenIds.has(q.id)) throw new Error(`Duplicate ID: ${q.id}`);
  seenIds.add(q.id);

  const enNorm = (q.prompt?.en || '').trim().toLowerCase();
  const mrNorm = (q.prompt?.mr || '').trim();
  const hiNorm = (q.prompt?.hi || '').trim();
  if (!enNorm || !mrNorm || !hiNorm) throw new Error(`Missing trilingual prompt in ${q.id}`);
  if (seenEnPrompts.has(enNorm)) throw new Error(`Duplicate EN prompt in ${q.id}: ${enNorm}`);
  if (seenMrPrompts.has(mrNorm)) throw new Error(`Duplicate MR prompt in ${q.id}: ${mrNorm}`);
  seenEnPrompts.add(enNorm);
  seenMrPrompts.add(mrNorm);

  if (q.typeId === 'OPEN_ENDED') {
    if (q.options.length !== 0) throw new Error(`OPEN_ENDED must have 0 options: ${q.id}`);
    if (!q.secretPayload?.officialAnswerDisplay?.mr || !q.secretPayload?.officialAnswerDisplay?.en) {
      throw new Error(`Missing answer key in ${q.id}`);
    }
  } else {
    if (q.options.length !== 4) throw new Error(`Expected 4 options for ${q.id}`);
    const corr = q.secretPayload?.correctOptionIds || [];
    if (corr.length === 0) throw new Error(`Missing correctOptionIds in ${q.id}`);
    if (q.typeId === 'MCQ_MULTI' && corr.length < 2) throw new Error(`MCQ_MULTI needs >=2 correct keys: ${q.id}`);
    for (const k of corr) {
      if (!q.options.some((o) => o.optionId === k)) throw new Error(`Invalid key ${k} in ${q.id}`);
      keyDist[k] = (keyDist[k] || 0) + 1;
    }
  }

  if (q.mediaAssetId) {
    const rel = q.mediaAssetId.replace(/^\//, '');
    const disk = path.join(publicDir, rel);
    if (!fs.existsSync(disk) || fs.statSync(disk).size < 5000) {
      throw new Error(`Missing or empty media asset for ${q.id}: ${disk}`);
    }
    mediaSet.add(q.mediaAssetId);
    if (/\.(mp4|webm|mov)$/i.test(q.mediaAssetId)) videoCount += 1;
    else imageCount += 1;
  }
}

console.log('VALIDATION_PASSED:', {
  totalQuestions: all180.length,
  uniqueIds: seenIds.size,
  uniqueMediaFiles: mediaSet.size,
  imageBuzzerQs: imageCount,
  videoBuzzerQs: videoCount,
  answerKeyDistribution: keyDist,
  multiCorrectCount: all180.filter((q) => q.typeId === 'MCQ_MULTI').length,
  openEndedCount: all180.filter((q) => q.typeId === 'OPEN_ENDED').length,
  buzzerCount: matchAssignments.reduce((s, m) => s + Object.keys(m.deliveryModes).length, 0),
});

// ---------------------------------------------------------------------------
// 4. Build Complete 16-Team, 2-Round, 5-Match, NO-PASS, KBC BVM Quiz Record
// ---------------------------------------------------------------------------
const FORT_NAMES = [
  ['शिवनेरी (Shivneri)', 'बाल विद्यामंदिर हायस्कूल, परभणी'],
  ['रायगड (Raigad)', 'श्री शिवाजी हायस्कूल, परभणी'],
  ['प्रतापगड (Pratapgad)', 'सरस्वती विद्यालय, परभणी'],
  ['सिंहगड (Sinhagad)', 'ज्ञानप्रबोधिनी प्रशाला, परभणी'],
  ['तोरणा (Torna)', 'नूतन विद्यालय, सेलू'],
  ['पुरंदर (Purandar)', 'जिल्हा परिषद प्रशाला, परभणी'],
  ['पन्हाळा (Panhala)', 'गांधी विद्यालय, परभणी'],
  ['सिंधुदुर्ग (Sindhudurg)', 'शारदा विद्यालय, जिंतूर'],
  ['देवगिरी (Devgiri)', 'मॉडेल हायस्कूल, परभणी'],
  ['राजगड (Rajgad)', 'नेताजी सुभाष विद्यालय, गंगाखेड'],
  ['विजयदुर्ग (Vijaydurg)', 'स्वामी विवेकानंद विद्यालय, परभणी'],
  ['जंजिरा (Janjira)', 'सेंट अ‍ॅन्स हायस्कूल, परभणी'],
  ['लोहगड (Lohgad)', 'कन्या प्रशाला, परभणी'],
  ['सज्जनगड (Sajjangad)', 'लोकमान्य टिळक विद्यालय, पूर्णा'],
  ['विशाळगड (Vishalgad)', 'संस्कार भारती विद्यालय, परभणी'],
  ['अजिंक्यतारा (Ajinkyatara)', 'महाराष्ट्र विद्या मंदिर, परभणी'],
];

const fixtureSlots = [];
const quizTeams = [];
for (let i = 0; i < 16; i++) {
  const code = String.fromCharCode(65 + i);
  const [name, school] = FORT_NAMES[i];
  const teamId = `BVM180_T_${code}`;
  fixtureSlots.push({
    slotId: `SLOT_${code}`,
    slotCode: code,
    slotLabel: `Team ${code}`,
    mappedTeamId: teamId,
    tableBadge: `Table ${(i % 4) + 1}`,
  });
  quizTeams.push({
    id: teamId,
    teamName: `Team ${code} — ${name}`,
    schoolName: school,
    fixtureSlotCode: code,
    tableBadge: `Table ${(i % 4) + 1}`,
    seatingOrder: (i % 4) + 1,
    buzzerNumber: (i % 4) + 1,
    members: [],
  });
}

const nowIso = new Date().toISOString();
const QUIZ_ID = 'QUIZ_BVM_2026_16T_2R_180Q_KBC';

const makeSubrounds = (prefix) => [
  {
    id: `${prefix}_SR1_OBJ`,
    index: 1,
    title: {
      mr: 'बहुपर्यायी प्रश्न फेरी (Objective)',
      hi: 'वस्तुनिष्ठ (MCQ) चरण',
      en: 'Objective (MCQ)',
    },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    timerDurationSeconds: 30,
    targetQuestionsPerTeam: 3,
    promptMatrixAfter: true,
    scoringRule: {
      directCorrectHalfPoints: 20,
      directWrongHalfPoints: 0,
      passBounceCorrectHalfPoints: 0,
      passBounceWrongHalfPoints: 0,
      maxPasses: 0,
    },
    rules: {
      mr: 'प्रत्येक संघाला ३ बहुपर्यायी (MCQ) प्रश्न — भूगोल, विज्ञान व इतिहास.\nपास करता येणार नाही.\nअचूक उत्तर: +१० गुण · वेळ: ३० सेकंद.',
      hi: 'प्रत्येक टीम को 3 बहुविकल्पीय (MCQ) प्रश्न — भूगोल, विज्ञान व इतिहास।\nपास नहीं किया जाएगा।\nसही उत्तर: +10 अंक · समय: 30 सेकंड।',
      en: 'Each team receives 3 MCQs — Geography, General Science & History.\nNo passing allowed.\nCorrect: +10 pts · Timer: 30s.',
    },
  },
  {
    id: `${prefix}_SR2_SUBJ`,
    index: 2,
    title: {
      mr: 'वस्तुनिष्ठ (मुक्त उत्तर) फेरी',
      hi: 'वर्णनात्मक (मुक्त उत्तर) चरण',
      en: 'Subjective (Open-Ended)',
    },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    timerDurationSeconds: 30,
    targetQuestionsPerTeam: 3,
    promptMatrixAfter: true,
    scoringRule: {
      directCorrectHalfPoints: 20,
      directWrongHalfPoints: 0,
      passBounceCorrectHalfPoints: 0,
      passBounceWrongHalfPoints: 0,
      maxPasses: 0,
    },
    rules: {
      mr: 'प्रत्येक संघाला ३ पर्यायविरहित मुक्त उत्तरे — गणित, बुद्धिमत्ता व नागरिकशास्त्र.\nपास करता येणार नाही.\nअचूक उत्तर: +१० गुण · संचालकांचा निर्णय अंतिम राहील.',
      hi: 'प्रत्येक टीम को 3 बिना विकल्प मुक्त उत्तर — गणित, तर्कशक्ति व नागरिकशास्त्र।\nपास नहीं किया जाएगा।\nसही उत्तर: +10 अंक · संचालक का निर्णय अंतिम।',
      en: 'Each team receives 3 open-ended no-option questions — Math, IQ & Civics.\nNo passing allowed.\nCorrect: +10 pts · Quizmaster decision is final.',
    },
  },
  {
    id: `${prefix}_SR3_BUZZ`,
    index: 3,
    title: {
      mr: 'बझर राउंड (नाद फेरी)',
      hi: 'बज़र राउंड (नाद चरण)',
      en: 'Buzzer (Image & Video)',
    },
    mode: 'BUZZER',
    allocationMode: 'BUZZER',
    timerDurationSeconds: 20,
    targetQuestionsPerTeam: 3,
    promptMatrixAfter: true,
    buzzerCorrectHalfPoints: 20,
    buzzerWrongPenaltyHalfPoints: 10,
    allowRebuzzOnWrong: true,
    scoringRule: {
      directCorrectHalfPoints: 20,
      directWrongHalfPoints: 10,
      passBounceCorrectHalfPoints: 0,
      passBounceWrongHalfPoints: 0,
      maxPasses: 0,
    },
    rules: {
      mr: '१२ चित्र व व्हिडिओ आधारित खुले बझर प्रश्न.\nप्रथम बझर दाबणाऱ्या संघाला संधी; चुकीच्या उत्तरास −५ गुण.\nअचूक उत्तर: +१० गुण · वेळ: २० सेकंद.',
      hi: '12 चित्र और वीडियो आधारित खुले बज़र प्रश्न।\nपहले बज़र दबाने वाली टीम को अवसर; गलत उत्तर पर −5 अंक।\nसही उत्तर: +10 अंक · समय: 20 सेकंड।',
      en: '12 image & video open buzzer questions.\nFirst team to buzz answers; wrong penalty: −5 pts (re-buzz ON).\nCorrect: +10 pts · Timer: 20s.',
    },
  },
];

const splitInto3Buckets = (prefix, qIds) => ({
  [`${prefix}_SR1_OBJ`]: qIds.slice(0, 12),
  [`${prefix}_SR2_SUBJ`]: qIds.slice(12, 24),
  [`${prefix}_SR3_BUZZ`]: qIds.slice(24, 36),
});

const quizRecord = {
  id: QUIZ_ID,
  title: 'बाल विद्यामंदिर आंतरशालेय प्रश्नमंजुषा २०२६ (१६ संघ · ३६ प्रश्न/सामना · १८० प्रश्न · KBC)',
  organizationName: 'बाल विद्यामंदिर शिक्षण संस्था, परभणी',
  year: 2026,
  venue: 'बाल विद्यामंदिर सभागृह, परभणी',
  quizType: 'LIVE',
  status: 'OPEN',
  conductorLayout: 'STANDARD',
  stageTemplateId: 'tpl-kbc-classic',
  officials: [
    { id: 'OFF_PRINCIPAL', name: 'Mr. A. Borade Sir', role: 'Principal' },
    { id: 'OFF_CONDUCTOR', name: 'Mr. N. Tiwtankar Sir', role: 'Quiz Conductor' },
  ],
  prizeDetails: {
    firstPrize: 'प्रथम पारितोषिक · चषक व प्रमाणपत्र (1st Prize Trophy & Certificate)',
    secondPrize: 'द्वितीय पारितोषिक · चषक व प्रमाणपत्र (2nd Prize Trophy & Certificate)',
    thirdPrize: 'तृतीय पारितोषिक · चषक व प्रमाणपत्र (3rd Prize Trophy & Certificate)',
    consolationPrize: 'सर्व सहभागींसाठी प्रमाणपत्र (Participation Certificates)',
  },
  stageBranding: {
    schoolLogoUrl: '/assets/bvm-emblem.jpg',
    presidentPortraitUrl: '/assets/bvm-president-portrait.jpg',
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
    schoolLogoScale: 1.1,
    schoolNameScale: 1.1,
    presidentPortraitScale: 1.15,
    tributeTextScale: 1.1,
  },
  soundCueToggles: {
    round_intro: true,
    question_display: true,
    drumroll: true,
    option_lock: true,
    timer_tick: true,
    time_up: true,
    correct_answer: true,
    wrong_answer: true,
    rapid_fire_start: true,
    round_end: true,
    podium_fanfare: true,
  },
  rules: {
    mr: '१. कोणत्याही प्रश्नाला पास (Pass) करता येणार नाही.\n२. प्रत्येक सामन्यात ३ उपफेऱ्या (एकूण ३६ प्रश्न): बहुपर्यायी (१२ MCQ), वस्तुनिष्ठ मुक्त उत्तरे (१२ No Options) व बझर (१२ चित्र/व्हिडिओ).\n३. प्राथमिक फेरीत ४ सामने (४ संघ/सामना); प्रत्येक सामन्यातून फक्त अव्वल १ संघ अंतिम फेरीत जाईल.\n४. बझर प्रश्नासाठी अचूक उत्तरास +१० गुण व चुकीच्या उत्तरास −५ गुण. संचालकांचा निर्णय अंतिम राहील.',
    hi: '१. किसी भी प्रश्न को पास (Pass) नहीं किया जा सकेगा।\n२. प्रत्येक मैच में ३ उप-राउंड (कुल ३६ प्रश्न): बहुविकल्पीय (१२ MCQ), मुक्त उत्तर (१२) और बज़र (१२ चित्र/वीडियो)।\n३. प्रारंभिक राउंड में ४ मैच (४ टीमें/मैच); प्रत्येक मैच से केवल शीर्ष १ टीम फाइनल में जाएगी।\n४. बज़र प्रश्न पर सही उत्तर के +१० अंक और गलत उत्तर पर −५ अंक। संचालक का निर्णय अंतिम होगा।',
    en: '1. NO question is passable anywhere in this quiz.\n2. Each match has 3 Subrounds (36 Qs total): Objective (12 MCQs), Subjective (12 Open-Ended), and Buzzer (12 Image/Video).\n3. Round 1 has 4 matches of 4 teams each; ONLY Top 1 team per match advances to Round 2 (Grand Finale).\n4. Scoring: Objective & Subjective +10 / 0 pts · Buzzer +10 / −5 pts (re-buzz enabled). Conductor decision is final.',
  },
  fixtureSlots,
  teams: quizTeams,
  questions: all180,
  teamScores: {},
  attemptLog: [],
  auditLog: [],
  rounds: [
    {
      id: 'R1_HEATS',
      index: 1,
      title: {
        mr: 'फेरी १: प्राथमिक फेरी (४ सामने · पास नाही)',
        hi: 'राउंड १: प्रारंभिक हीट्स (४ मैच · नो पास)',
        en: 'Round 1: Primary Heats (4 Matches · No Pass)',
      },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      isEliminationRound: true,
      keepTopN: 4,
      timerDurationSeconds: 30,
      buzzerCorrectHalfPoints: 20, // +10 pts
      buzzerWrongPenaltyHalfPoints: 10, // -5 pts
      allowRebuzzOnWrong: true,
      scoringRule: {
        directCorrectHalfPoints: 20, // +10 pts
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 0,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0, // Strictly NO PASS!
      },
      advancementRule: {
        mode: 'TOP_X_PER_MATCH',
        advanceCount: 1, // Strictly Top 1 per match!
        scoreCarryOver: 'RESET_PER_ROUND',
        groupingMode: 'SEQUENTIAL',
      },
      subrounds: makeSubrounds('R1'),
      questionIds: matchAssignments.slice(0, 4).flatMap((m) => m.qIds),
      matches: matchAssignments.slice(0, 4).map((m, idx) => ({
        id: m.matchId,
        index: idx + 1,
        title: `Match ${idx + 1}`,
        status: 'PENDING',
        participantSlotIds: m.teams.map((c) => `SLOT_${c}`),
        seatMapBySlot: Object.fromEntries(m.teams.map((c, ti) => [`SLOT_${c}`, ti + 1])),
        questionIds: m.qIds,
        subroundQuestionIds: splitInto3Buckets('R1', m.qIds),
        questionDeliveryModes: m.deliveryModes,
        scoresBySlot: Object.fromEntries(m.teams.map((c) => [`SLOT_${c}`, 0])),
      })),
    },
    {
      id: 'R2_FINALE',
      index: 2,
      title: {
        mr: 'फेरी २: अंतिम महाफेरी (Grand Finale · पास नाही)',
        hi: 'राउंड २: ग्रैंड फिनाले (नो पास)',
        en: 'Round 2: Grand Finale (No Pass)',
      },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      isEliminationRound: false,
      keepTopN: 1,
      timerDurationSeconds: 30,
      buzzerCorrectHalfPoints: 20, // +10 pts
      buzzerWrongPenaltyHalfPoints: 10, // -5 pts
      allowRebuzzOnWrong: true,
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 0,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0, // Strictly NO PASS!
      },
      advancementRule: {
        mode: 'FINAL_WINNERS',
        advanceCount: 1,
        scoreCarryOver: 'RESET_PER_ROUND',
        groupingMode: 'SEQUENTIAL',
      },
      subrounds: makeSubrounds('R2'),
      questionIds: [...matchAssignments[4].qIds],
      matches: [
        {
          id: 'R2_M1',
          index: 1,
          title: 'Grand Finale',
          status: 'PENDING',
          participantSlotIds: [],
          seedSources: [
            { fromRoundId: 'R1_HEATS', fromMatchId: 'R1_M1', rank: 1, label: 'R1 Match 1 · #1' },
            { fromRoundId: 'R1_HEATS', fromMatchId: 'R1_M2', rank: 1, label: 'R1 Match 2 · #1' },
            { fromRoundId: 'R1_HEATS', fromMatchId: 'R1_M3', rank: 1, label: 'R1 Match 3 · #1' },
            { fromRoundId: 'R1_HEATS', fromMatchId: 'R1_M4', rank: 1, label: 'R1 Match 4 · #1' },
          ],
          questionIds: matchAssignments[4].qIds,
          subroundQuestionIds: splitInto3Buckets('R2', matchAssignments[4].qIds),
          questionDeliveryModes: matchAssignments[4].deliveryModes,
          scoresBySlot: {},
        },
      ],
    },
  ],
  updatedAtIso: nowIso,
};

// ---------------------------------------------------------------------------
// 5. Save all 180 questions + Quiz into live SQLite backend
// ---------------------------------------------------------------------------
for (const q of all180) {
  const res = await fetch(`http://127.0.0.1:4200/api/v1/questions/${encodeURIComponent(q.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(q),
  });
  if (!res.ok) throw new Error(`Failed saving question ${q.id}: HTTP ${res.status}`);
}

const putQuizRes = await fetch(`http://127.0.0.1:4200/api/v1/quizzes/${encodeURIComponent(QUIZ_ID)}`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(quizRecord),
});
if (!putQuizRes.ok) throw new Error(`Failed saving quiz: HTTP ${putQuizRes.status}`);
console.log('SAVED_TO_SQLITE:', QUIZ_ID, '(180 questions + quiz record)');

// ---------------------------------------------------------------------------
// 6. Export Excel Workbook (Sheet 1: Questions, Sheet 2: Quiz_Blueprint)
// ---------------------------------------------------------------------------
const excelRows = [];
for (const m of matchAssignments) {
  for (const row of m.metaRows) {
    const q = row.q;
    const opt = (i) => q.options?.[i];
    excelRows.push({
      ID: q.id,
      Match: row.matchLabel,
      MatchQNo: row.qNo,
      Block: row.block,
      DeliveryMode: row.deliveryMode,
      TurnTeam: row.turnTeam,
      Type: q.typeId,
      Subject: q.subjectTag,
      Difficulty: q.difficulty,
      TimerSec: q.timerDurationSeconds,
      AutoStart: false,
      MediaAsset: q.mediaAssetId ?? '',
      Prompt_MR: q.prompt.mr ?? '',
      Prompt_HI: q.prompt.hi ?? '',
      Prompt_EN: q.prompt.en ?? '',
      OptA_MR: opt(0)?.label?.mr ?? '',
      OptA_EN: opt(0)?.label?.en ?? '',
      OptB_MR: opt(1)?.label?.mr ?? '',
      OptB_EN: opt(1)?.label?.en ?? '',
      OptC_MR: opt(2)?.label?.mr ?? '',
      OptC_EN: opt(2)?.label?.en ?? '',
      OptD_MR: opt(3)?.label?.mr ?? '',
      OptD_EN: opt(3)?.label?.en ?? '',
      CorrectKeys: (q.secretPayload?.correctOptionIds ?? []).join('|'),
      AnswerKey_MR: q.secretPayload?.officialAnswerDisplay?.mr ?? '',
      AnswerKey_EN: q.secretPayload?.officialAnswerDisplay?.en ?? '',
      HostNotes: q.secretPayload?.hostNotes?.mr ?? '',
      DidYouKnow: q.secretPayload?.didYouKnow?.mr ?? '',
    });
  }
}

const blueprintRows = [
  { Setting: 'Quiz Title', Value: quizRecord.title },
  { Setting: 'Organization', Value: quizRecord.organizationName },
  { Setting: 'Principal', Value: 'Mr. A. Borade Sir' },
  { Setting: 'Quiz Conductor', Value: 'Mr. N. Tiwtankar Sir' },
  { Setting: 'Stage Theme', Value: 'KBC Midnight Gold (Official BVM Branding + Late Dr. Pandurang Navandar Tribute)' },
  { Setting: 'Total Teams', Value: '16 Teams (4 Teams/Match · 4 Matches in Round 1)' },
  { Setting: 'Advancement Rule', Value: 'Top 1 per Match in Round 1 → 4 Finalists in Round 2 (Grand Finale)' },
  { Setting: 'Pass / Bounce Rule', Value: 'STRICTLY NO PASS in entire quiz (DIRECT_ONLY, maxPasses = 0)' },
  { Setting: 'Questions Per Match', Value: '36 Questions (12 MCQ + 12 Open Answer + 12 Image/Video Buzzer)' },
  { Setting: 'Total Unique Questions', Value: '180 Unique Trilingual Questions (mr / hi / en)' },
  { Setting: 'Block 1 — Regular MCQ (Q1–Q12)', Value: '1 Geography + 1 General Science + 1 History per team (includes Multi-Correct MCQs)' },
  { Setting: 'Block 2 — Open Answer (Q13–Q24)', Value: '1 Mathematics + 1 IQ & Reasoning + 1 Social Science & Civics per team (NO OPTIONS)' },
  { Setting: 'Block 3 — Buzzer (Q25–Q36)', Value: '4 Heritage & Monuments + 4 Science/Space/Nature + 4 India & Landmarks (Real Photos + 10 MP4 Videos)' },
  { Setting: 'Scoring', Value: 'Regular: +10 / 0 pts · Buzzer: +10 / −5 pts (Re-buzz Enabled)' },
];

const wb = XLSX.utils.book_new();
const wsQ = XLSX.utils.json_to_sheet(excelRows);
wsQ['!cols'] = [
  { wch: 16 }, { wch: 22 }, { wch: 9 }, { wch: 28 }, { wch: 12 }, { wch: 18 },
  { wch: 13 }, { wch: 22 }, { wch: 10 }, { wch: 8 }, { wch: 9 }, { wch: 30 },
  { wch: 46 }, { wch: 44 }, { wch: 44 },
];
const wsB = XLSX.utils.json_to_sheet(blueprintRows);
wsB['!cols'] = [{ wch: 32 }, { wch: 84 }];
XLSX.utils.book_append_sheet(wb, wsQ, 'Questions');
XLSX.utils.book_append_sheet(wb, wsB, 'Quiz_Blueprint');

const xlsxOutPath = path.join(releaseDir, 'BVM_2026_16T_2R_180Q_Questions.xlsx');
XLSX.writeFile(wb, xlsxOutPath);
console.log('EXPORTED_XLSX:', xlsxOutPath, `(${Math.round(fs.statSync(xlsxOutPath).size / 1024)} KB)`);

// ---------------------------------------------------------------------------
// 7. Export Complete Offline Quiz Package (.pmquiz.zip) with ALL 60 media assets!
// ---------------------------------------------------------------------------
const zip = new JSZip();
const assetManifest = [];

const embedFile = (originalUrl) => {
  const rel = originalUrl.replace(/^\//, '');
  const disk = path.join(publicDir, rel);
  if (!fs.existsSync(disk)) throw new Error(`Asset missing on disk: ${disk}`);
  const zipPath = rel.startsWith('assets/') ? rel : `assets/${rel}`;
  zip.file(zipPath, fs.readFileSync(disk));
  assetManifest.push({ originalUrl, zipPath });
};

embedFile('/assets/bvm-emblem.jpg');
embedFile('/assets/bvm-president-portrait.jpg');
for (const url of Array.from(mediaSet).sort()) {
  embedFile(url);
}

const bvmPrintTemplate = {
  id: 'pt_bvm_2026_180q_official',
  name: 'BVM Official Inter-School Certificate (2026)',
  docType: 'CERTIFICATE',
  certHeading: 'प्रशस्तीपत्र (Certificate of Achievement)',
  citationText: 'In recognition of outstanding performance in Bal Vidyamandir Inter-School Quiz Competition 2026.',
  eventDate: '२०२६',
  venue: 'बाल विद्यामंदिर सभागृह, परभणी',
  borderStyle: 'double',
  accentHex: '#8F6532',
  orientation: 'landscape',
  showRank: true,
  showScore: true,
  showSchool: true,
  showMembers: true,
  signatories: [
    { name: 'Mr. A. Borade Sir', role: 'Principal (मुख्याध्यापक)' },
    { name: 'Mr. N. Tiwtankar Sir', role: 'Quiz Conductor (स्पर्धा संचालक)' },
  ],
  createdAtIso: nowIso,
};

const manifest = {
  schemaVersion: '2.0',
  app: 'PrashnaManjusha',
  exportedAtIso: nowIso,
  scope: 'COMPLETE_QUIZ',
  includedEntities: {
    quiz: true,
    questions: true,
    teams: true,
    scorecard: false,
    stageTemplates: false,
    printTemplates: true,
    assets: true,
  },
  counts: {
    quizzes: 1,
    questions: all180.length,
    teams: quizTeams.length,
    stageTemplates: 0,
    printTemplates: 1,
    assets: assetManifest.length,
  },
  assetManifest,
};

zip.file('manifest.json', JSON.stringify(manifest, null, 2));
zip.file('quiz.json', JSON.stringify(quizRecord, null, 2));
zip.file('questions.json', JSON.stringify(all180, null, 2));
zip.file('teams.json', JSON.stringify(quizTeams, null, 2));
zip.file('stage_templates.json', JSON.stringify([], null, 2));
zip.file('print_templates.json', JSON.stringify([bvmPrintTemplate], null, 2));

const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
const zipOutPath = path.join(releaseDir, 'BVM_2026_16T_2R_180Q_KBC.pmquiz.zip');
fs.writeFileSync(zipOutPath, zipBytes);
console.log('EXPORTED_PMQUIZ_ZIP:', zipOutPath, `(${(zipBytes.byteLength / (1024 * 1024)).toFixed(2)} MB, ${assetManifest.length} embedded media files)`);
