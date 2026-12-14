import type { LanguageCode, LocalizedText, QuestionRecord, QuizStageBranding, TeamRecord } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints, getQuestionTypeMeta } from '@quiz/ui-kit';
import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';

export type WrappedPersonaId =
  | 'LIGHTNING_STRIKER'
  | 'PRECISION_SNIPER'
  | 'BOUNCE_PREDATOR'
  | 'STREAK_MACHINE'
  | 'POLYMATH'
  | 'COMEBACK_WARRIOR'
  | 'RISING_CHALLENGER';

export interface WrappedPersonaInfo {
  id: WrappedPersonaId;
  icon: string;
  title: LocalizedText;
  tagline: LocalizedText;
  traits: LocalizedText[];
  accentHex: string;
}

export const WRAPPED_PERSONAS: Record<WrappedPersonaId, WrappedPersonaInfo> = {
  LIGHTNING_STRIKER: {
    id: 'LIGHTNING_STRIKER',
    icon: '⚡',
    title: { mr: 'विद्युतवेगी योद्धा', hi: 'विद्युतवेगी स्ट्राइकर', en: 'The Lightning Striker' },
    tagline: {
      mr: 'प्रश्न संपण्याआधीच अचूक उत्तर देणारा वेगवान संघ!',
      hi: 'प्रश्न समाप्त होते ही सटीक उत्तर देने वाली तेज़ टीम!',
      en: 'Fastest reflexes on stage with razor-sharp accuracy.',
    },
    traits: [
      { mr: 'अतिवेगवान प्रतिसाद', hi: 'तेज़ रिफ्लेक्स', en: 'Sub-6s Reflexes' },
      { mr: 'उच्च अचूकता', hi: 'उच्च सटीकता', en: 'High Precision' },
      { mr: 'तत्पर निर्णय', hi: 'त्वरित निर्णय', en: 'Decisive Instinct' },
    ],
    accentHex: '#F59E0B',
  },
  PRECISION_SNIPER: {
    id: 'PRECISION_SNIPER',
    icon: '🎯',
    title: { mr: 'अचूक नेमबाज', hi: 'सटीक निशानेबाज़', en: 'The Precision Sniper' },
    tagline: {
      mr: 'जवळजवळ प्रत्येक प्रश्नावर अचूक वेध घेणारा संघ!',
      hi: 'लगभग हर प्रश्न पर अचूक निशाना साधने वाली टीम!',
      en: 'Clinical accuracy — rarely misses when it matters most.',
    },
    traits: [
      { mr: '८५%+ अचूकता', hi: '८५%+ सटीकता', en: '85%+ Accuracy' },
      { mr: 'स्थिर एकाग्रता', hi: 'स्थिर एकाग्रता', en: 'Calm Under Pressure' },
      { mr: 'नगण्य चुका', hi: 'न्यूनतम त्रुटि', en: 'Zero-Waste Plays' },
    ],
    accentHex: '#10B981',
  },
  BOUNCE_PREDATOR: {
    id: 'BOUNCE_PREDATOR',
    icon: '🦅',
    title: { mr: 'पास-स्टील सम्राट', hi: 'बाउंस स्टील सम्राट', en: 'The Bounce Predator' },
    tagline: {
      mr: 'इतरांच्या पास प्रश्नांवर झडप घालून गुण मिळवणारे हुशार खेळाडू!',
      hi: 'पास किए गए प्रश्नों पर झपट्टा मारकर अंक बटोरने वाले चतुर खिलाड़ी!',
      en: 'Turned other teams’ missed chances into decisive points.',
    },
    traits: [
      { mr: 'पास स्टील तज्ज्ञ', hi: 'पास स्टील विशेषज्ञ', en: 'Bounce Specialist' },
      { mr: 'सतर्क श्रवण', hi: 'सतर्क ध्यान', en: 'Opportunistic' },
      { mr: 'रणनीतीक खेळ', hi: 'रणनीतिक खेल', en: 'Clutch Scorer' },
    ],
    accentHex: '#38BDF8',
  },
  STREAK_MACHINE: {
    id: 'STREAK_MACHINE',
    icon: '🔥',
    title: { mr: 'अविरत विजयी मालिका', hi: 'अजेय स्ट्रीक मशीन', en: 'The Streak Machine' },
    tagline: {
      mr: 'सलग अचूक उत्तरांची थरारक मालिका रचणारा संघ!',
      hi: 'लगातार सही उत्तरों की शानदार शृंखला रचने वाली टीम!',
      en: 'Once locked in, completely unstoppable on stage.',
    },
    traits: [
      { mr: 'सलग विजयी मालिका', hi: 'लगातार सही उत्तर', en: 'Unbroken Momentum' },
      { mr: 'आत्मविश्वासपूर्ण', hi: 'आत्मविश्वासी', en: 'High Rhythm' },
      { mr: 'दबावात अढळ', hi: 'दबाव में अडिग', en: 'Stage Presence' },
    ],
    accentHex: '#F97316',
  },
  POLYMATH: {
    id: 'POLYMATH',
    icon: '🧠',
    title: { mr: 'अष्टपैलू ज्ञानवंत', hi: 'बहुमुखी ज्ञानी', en: 'The All-Round Polymath' },
    tagline: {
      mr: 'अनेक विषयांमध्ये समान प्रभुत्व गाजवणारा अष्टपैलू संघ!',
      hi: 'अनेक विषयों में समान महारत दिखाने वाली ऑल-राउंड टीम!',
      en: 'Commanded high accuracy across multiple distinct subjects.',
    },
    traits: [
      { mr: 'बहुविषय प्रभुत्व', hi: 'बहुविषयक ज्ञान', en: 'Multi-Subject Range' },
      { mr: 'संतुलित संघ', hi: 'संतुलित टीम', en: 'Balanced Roster' },
      { mr: 'व्यापक वाचन', hi: 'गहन अध्ययन', en: 'Deep Knowledge' },
    ],
    accentHex: '#A78BFA',
  },
  COMEBACK_WARRIOR: {
    id: 'COMEBACK_WARRIOR',
    icon: '🛡️',
    title: { mr: 'अंतिम क्षणांचा लढवय्या', hi: 'कमबैक योद्धा', en: 'The Comeback Warrior' },
    tagline: {
      mr: 'उत्तरार्धात जोरदार मुसंडी मारून सामन्याचे चित्र पालटणारे!',
      hi: 'अंतिम चरणों में ज़बरदस्त वापसी कर खेल बदलने वाली टीम!',
      en: 'Saved their strongest surge for the decisive final stretch.',
    },
    traits: [
      { mr: 'अंतिम क्षणी मुसंडी', hi: 'मज़बूत समापन', en: 'Late-Stage Surge' },
      { mr: 'अपराजित जिद्द', hi: 'अटूट जज़्बा', en: 'Resilient Spirit' },
      { mr: 'दबाव हाताळणी', hi: 'दबाव प्रबंधन', en: 'Clutch Finisher' },
    ],
    accentHex: '#EC4899',
  },
  RISING_CHALLENGER: {
    id: 'RISING_CHALLENGER',
    icon: '🌟',
    title: { mr: 'उदयोन्मुख स्पर्धक', hi: 'उभरते हुए चैलेंजर', en: 'The Rising Challenger' },
    tagline: {
      mr: 'उत्साह, जिद्द आणि ज्ञानाच्या जोरावर लढलेला तेजस्वी संघ!',
      hi: 'उत्साह, लगन और ज्ञान के दम पर शानदार प्रदर्शन!',
      en: 'Brought fearless curiosity and strong team spirit to the stage.',
    },
    traits: [
      { mr: 'निर्भय सहभाग', hi: 'निर्भीक सहभागिता', en: 'Fearless Play' },
      { mr: 'संघभावना', hi: 'टीम भावना', en: 'Team Spirit' },
      { mr: 'भविष्याचे विजेते', hi: 'भविष्य के विजेता', en: 'Rising Potential' },
    ],
    accentHex: '#D0A468',
  },
};

export type WrappedCardKind =
  // 12 Quiz Wrapped Cards
  | 'EVENT_COVER'
  | 'CHAMPIONS_PODIUM'
  | 'ACCURACY_AND_HEAT'
  | 'SPEED_DEMONS'
  | 'STEAL_MASTERS'
  | 'SUBJECT_BATTLEFIELD'
  | 'STREAKS_AND_CLUTCH'
  | 'DIFFICULTY_CONQUEST'
  | 'FORMAT_AND_ROUNDS'
  | 'TEAM_ARCHETYPES_GALLERY'
  | 'SUPERLATIVE_AWARDS'
  | 'EVENT_HERO_POSTER'
  // 8 Team & Student Wrapped Cards
  | 'TEAM_STANDING'
  | 'TEAM_PERSONA'
  | 'TEAM_RADAR_SKILLS'
  | 'TEAM_SUPERPOWER'
  | 'TEAM_TELEMETRY'
  | 'TEAM_MOMENTUM'
  | 'TEAM_JOURNEY'
  | 'TEAM_HERO_CARD';

export interface WrappedBarItem {
  label: string;
  valuePct: number;
  valueText: string;
  subText?: string;
}

export interface WrappedPodiumItem {
  rank: number;
  teamName: string;
  schoolName: string;
  scoreHalfPoints: number;
}

export interface WrappedDonutViz {
  primaryPct: number;
  centerValue: string;
  centerLabel: LocalizedText;
  segments: Array<{ label: LocalizedText; value: number; color: string }>;
}

export interface WrappedRadarViz {
  axes: Array<{ label: string; teamPct: number; avgPct?: number }>;
  legendPrimary?: LocalizedText;
  legendSecondary?: LocalizedText;
}

export interface WrappedSparklineViz {
  points: Array<{ label: string; value: number }>;
  unit: string;
  peakLabel?: string;
}

export interface WrappedHistogramViz {
  bars: Array<{ label: string; value: number; displayValue: string; accent?: boolean }>;
}

export interface WrappedStreakOrb {
  hit: boolean;
  label: string;
  isPeakStreak?: boolean;
}

export interface WrappedAwardBadge {
  icon: string;
  title: LocalizedText;
  winner: string;
  metric: string;
}

export interface WrappedArchetypeCastItem {
  icon: string;
  teamName: string;
  personaTitle: LocalizedText;
  accentHex: string;
  stat: string;
}

export interface WrappedCardData {
  id: string;
  kind: WrappedCardKind;
  scope: 'QUIZ' | 'TEAM';
  order: number;
  categoryIcon: string;
  eyebrow: LocalizedText;
  headline: LocalizedText;
  subheadline: LocalizedText;
  heroMetric?: string;
  heroMetricLabel?: LocalizedText;
  editorialQuote?: LocalizedText;
  stats?: Array<{ label: LocalizedText; value: string }>;
  bars?: WrappedBarItem[];
  podium?: WrappedPodiumItem[];
  persona?: WrappedPersonaInfo;
  donut?: WrappedDonutViz;
  radar?: WrappedRadarViz;
  sparkline?: WrappedSparklineViz;
  histogram?: WrappedHistogramViz;
  streakOrbs?: WrappedStreakOrb[];
  awards?: WrappedAwardBadge[];
  archetypeCast?: WrappedArchetypeCastItem[];
  splitRing?: {
    leftLabel: LocalizedText;
    leftValue: number;
    rightLabel: LocalizedText;
    rightValue: number;
  };
  journeyRows?: Array<{ label: string; detail: string; badge: string }>;
  teamName?: string;
  schoolName?: string;
  memberNames?: string[];
  spotlightStudentName?: string;
  quizTitle: string;
  organizationName: string;
  venue?: string;
  year: number;
  branding?: QuizStageBranding;
}

export interface TeamWrappedBundle {
  team: TeamRecord;
  rank: number;
  totalTeams: number;
  percentileTop: number;
  scoreHalfPoints: number;
  accuracyPct: number | null;
  avgSpeedSec: number | null;
  fastestSec: number | null;
  bestStreak: number;
  directHits: number;
  passSteals: number;
  persona: WrappedPersonaInfo;
  topSubject: string;
  cards: WrappedCardData[];
}

export interface QuizWrappedHighlights {
  championName: string;
  championPoints: string;
  fastestSecText: string;
  fastestTeamName: string;
  topStealerName: string;
  topStealsCount: number;
  overallAccPct: number;
  totalPointsAwardedText: string;
}

export interface QuizWrappedResult {
  quizId: string;
  quizTitle: string;
  organizationName: string;
  year: number;
  totalAttempts: number;
  highlights: QuizWrappedHighlights;
  quizCards: WrappedCardData[];
  teamBundles: TeamWrappedBundle[];
}

function pickTeamScore(quiz: StoredQuizRecord, teamId: string): number {
  if (typeof quiz.teamScores?.[teamId] === 'number') return quiz.teamScores[teamId];
  return (quiz.attemptLog || [])
    .filter((a) => a.teamId === teamId)
    .reduce((sum, a) => sum + a.deltaHalfPoints, 0);
}

/**
 * Computes the complete Quiz Wrapped (12 art-directed cards) and per-Team Wrapped
 * (8 cards + Persona + 5-axis Radar + Momentum Wave each). 100% pure & safe for 0-attempt quizzes.
 */
export function computeQuizWrapped(
  quiz: StoredQuizRecord,
  questionLibrary: QuestionRecord[] = [],
  useDevanagari = false
): QuizWrappedResult {
  const qById = new Map<string, QuestionRecord>();
  for (const q of questionLibrary) qById.set(q.id, q);
  for (const q of quiz.questions || []) qById.set(q.id, q);

  const teams = quiz.teams || [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const attempts = quiz.attemptLog || [];
  const rounds = quiz.rounds || [];
  const totalMatches = rounds.reduce((s, r) => s + Math.max(1, r.matches?.length || 1), 0);

  const rankedTeams = [...teams]
    .map((t) => ({ team: t, scoreHalfPoints: pickTeamScore(quiz, t.id) }))
    .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints);

  const champion = rankedTeams[0];
  const runnerUp = rankedTeams[1];
  const marginHalf = champion && runnerUp ? champion.scoreHalfPoints - runnerUp.scoreHalfPoints : 0;

  const correctAttempts = attempts.filter((a) => a.outcome === 'CORRECT');
  const wrongAttempts = attempts.filter((a) => a.outcome === 'WRONG');
  const overallAccPct = attempts.length > 0 ? Math.round((correctAttempts.length / attempts.length) * 100) : 0;
  const totalPointsAwardedHalf = attempts.reduce((s, a) => s + Math.max(0, a.deltaHalfPoints), 0);
  const avgSpeedSec =
    attempts.length > 0
      ? Number((attempts.reduce((s, a) => s + (a.responseSec || 0), 0) / attempts.length).toFixed(1))
      : 0;
  const avgTeamScoreHalf =
    rankedTeams.length > 0
      ? Math.round(rankedTeams.reduce((s, r) => s + r.scoreHalfPoints, 0) / rankedTeams.length)
      : 0;

  const fmtN = (n: number | string) => formatNumerals(String(n), useDevanagari);
  const fmtPts = (half: number) => formatScoreHalfPoints(half, useDevanagari);

  const baseMeta = {
    quizTitle: quiz.title,
    organizationName: quiz.organizationName,
    venue: quiz.venue,
    year: quiz.year || new Date().getFullYear(),
    branding: quiz.stageBranding,
  };

  // --- Speed & Histogram Stats ---
  const timedCorrect = correctAttempts.filter((a) => typeof a.responseSec === 'number' && a.responseSec > 0);
  const fastestAttempt = [...timedCorrect].sort((a, b) => a.responseSec - b.responseSec)[0];
  const fastestTeam = fastestAttempt ? teamById.get(fastestAttempt.teamId) : undefined;

  const speedBuckets = [
    { label: '<5s', count: attempts.filter((a) => a.responseSec > 0 && a.responseSec < 5).length, accent: true },
    { label: '5–10s', count: attempts.filter((a) => a.responseSec >= 5 && a.responseSec < 10).length, accent: true },
    { label: '10–20s', count: attempts.filter((a) => a.responseSec >= 10 && a.responseSec < 20).length, accent: false },
    { label: '20s+', count: attempts.filter((a) => a.responseSec >= 20).length, accent: false },
  ];

  // --- Pass / Bounce Steals ---
  const passSteals = correctAttempts.filter((a) => a.isPassed);
  const directCorrects = correctAttempts.filter((a) => !a.isPassed);
  const stealsByTeam = new Map<string, number>();
  for (const a of passSteals) {
    stealsByTeam.set(a.teamId, (stealsByTeam.get(a.teamId) || 0) + 1);
  }
  const stealLeaderboard = [...stealsByTeam.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tid, cnt]) => ({
      teamName: teamById.get(tid)?.teamName || tid,
      cnt,
    }));
  const topStealer = stealLeaderboard[0];

  // --- Subject Battlefield ---
  const subjectStats = new Map<string, { total: number; correct: number }>();
  for (const a of attempts) {
    const q = qById.get(a.questionId);
    const subj = (q?.subjectTag || q?.tags?.[0] || 'General Knowledge').trim();
    const cur = subjectStats.get(subj) || { total: 0, correct: 0 };
    cur.total += 1;
    if (a.outcome === 'CORRECT') cur.correct += 1;
    subjectStats.set(subj, cur);
  }
  if (subjectStats.size === 0) {
    for (const q of quiz.questions || []) {
      const subj = (q.subjectTag || q.tags?.[0] || 'General Knowledge').trim();
      const cur = subjectStats.get(subj) || { total: 0, correct: 0 };
      cur.total += 1;
      subjectStats.set(subj, cur);
    }
  }
  const subjectRows = [...subjectStats.entries()]
    .map(([subj, st]) => ({
      subj,
      total: st.total,
      correct: st.correct,
      accPct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || b.accPct - a.accPct);
  const easiestSubject = [...subjectRows].filter((r) => r.total > 0).sort((a, b) => b.accPct - a.accPct)[0];
  const toughestSubject = [...subjectRows].filter((r) => r.total > 0).sort((a, b) => a.accPct - b.accPct)[0];

  // --- Difficulty Conquest ---
  const diffLevels: Array<'EASY' | 'MEDIUM' | 'HARD'> = ['EASY', 'MEDIUM', 'HARD'];
  const diffStats = diffLevels.map((lvl) => {
    const subAttempts = attempts.filter((a) => (qById.get(a.questionId)?.difficulty || 'MEDIUM') === lvl);
    const subCorrect = subAttempts.filter((a) => a.outcome === 'CORRECT').length;
    const acc = subAttempts.length > 0 ? Math.round((subCorrect / subAttempts.length) * 100) : 0;
    const bankCount = (quiz.questions || []).filter((q) => (q.difficulty || 'MEDIUM') === lvl).length;
    return { lvl, attempts: subAttempts.length, correct: subCorrect, acc, bankCount };
  });
  const hardCorrectByTeam = new Map<string, number>();
  for (const a of correctAttempts) {
    if ((qById.get(a.questionId)?.difficulty || 'MEDIUM') === 'HARD') {
      hardCorrectByTeam.set(a.teamId, (hardCorrectByTeam.get(a.teamId) || 0) + 1);
    }
  }
  const hardModeHeroEntry = [...hardCorrectByTeam.entries()].sort((a, b) => b[1] - a[1])[0];
  const hardModeHeroName = hardModeHeroEntry ? teamById.get(hardModeHeroEntry[0])?.teamName || hardModeHeroEntry[0] : champion?.team.teamName || '—';

  // --- Streaks & Clutch ---
  let bestGlobalStreak = 0;
  let bestStreakTeamId = '';
  let bestStreakOrbs: WrappedStreakOrb[] = [];
  const streakByTeam = new Map<string, number>();
  for (const t of teams) {
    const tAttempts = attempts.filter((a) => a.teamId === t.id);
    let cur = 0;
    let best = 0;
    let bestEndIdx = -1;
    tAttempts.forEach((a, idx) => {
      if (a.outcome === 'CORRECT') {
        cur += 1;
        if (cur > best) {
          best = cur;
          bestEndIdx = idx;
        }
      } else {
        cur = 0;
      }
    });
    streakByTeam.set(t.id, best);
    if (best > bestGlobalStreak) {
      bestGlobalStreak = best;
      bestStreakTeamId = t.id;
      const bestStartIdx = bestEndIdx - best + 1;
      bestStreakOrbs = tAttempts.slice(-12).map((a, idx) => {
        const origIdx = Math.max(0, tAttempts.length - 12) + idx;
        return {
          hit: a.outcome === 'CORRECT',
          label: `Q${origIdx + 1}`,
          isPeakStreak: origIdx >= bestStartIdx && origIdx <= bestEndIdx && best > 0,
        };
      });
    }
  }
  const bestStreakTeam = teamById.get(bestStreakTeamId);

  // --- Round-by-Round Momentum Sparkline ---
  const roundSparklinePoints =
    rounds.length > 0
      ? rounds.map((r, idx) => {
          const rAtt = attempts.filter((a) => a.roundId === r.id);
          const rPts = rAtt.reduce((s, a) => s + Math.max(0, a.deltaHalfPoints), 0) / 2;
          return { label: `R${r.index || idx + 1}`, value: rPts };
        })
      : [{ label: 'R1', value: totalPointsAwardedHalf / 2 }];

  // --- Format Breakdown ---
  const formatStats = new Map<string, { total: number; correct: number }>();
  for (const a of attempts) {
    const q = qById.get(a.questionId);
    const tid = q?.typeId || 'MCQ_SINGLE';
    const cur = formatStats.get(tid) || { total: 0, correct: 0 };
    cur.total += 1;
    if (a.outcome === 'CORRECT') cur.correct += 1;
    formatStats.set(tid, cur);
  }
  if (formatStats.size === 0) {
    for (const q of quiz.questions || []) {
      const cur = formatStats.get(q.typeId) || { total: 0, correct: 0 };
      cur.total += 1;
      formatStats.set(q.typeId, cur);
    }
  }
  const formatBars: WrappedBarItem[] = [...formatStats.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(([typeId, st]) => {
      const meta = getQuestionTypeMeta(typeId);
      const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
      return {
        label: meta.shortLabel || meta.label,
        valuePct: attempts.length > 0 ? pct : Math.min(100, Math.round((st.total / Math.max(1, quiz.questions?.length || 1)) * 100)),
        valueText: attempts.length > 0 ? `${fmtN(pct)}%` : `${fmtN(st.total)} Qs`,
        subText: `${fmtN(st.total)} ${attempts.length > 0 ? 'attempts' : 'queued'}`,
      };
    });

  // Compute shared competition ranks (1, 1, 3) on exact score ties!
  const competitionRanks: number[] = [];
  rankedTeams.forEach((r, idx) => {
    if (idx > 0 && r.scoreHalfPoints === rankedTeams[idx - 1].scoreHalfPoints) {
      competitionRanks.push(competitionRanks[idx - 1]);
    } else {
      competitionRanks.push(idx + 1);
    }
  });

  // --- Compute Per-Team Bundles FIRST so we can build Team Archetype Cast & Awards ---
  const teamBundles: TeamWrappedBundle[] = rankedTeams.map((entry, rankIdx) => {
    const team = entry.team;
    const rank = competitionRanks[rankIdx];
    const totalTeams = Math.max(1, rankedTeams.length);
    const percentileTop = Math.max(1, Math.round((rank / totalTeams) * 100));
    const tAttempts = attempts.filter((a) => a.teamId === team.id);
    const tCorrect = tAttempts.filter((a) => a.outcome === 'CORRECT');
    const tWrong = tAttempts.filter((a) => a.outcome === 'WRONG');
    const accuracyPct = tAttempts.length > 0 ? Math.round((tCorrect.length / tAttempts.length) * 100) : null;
    const tTimed = tAttempts.filter((a) => typeof a.responseSec === 'number' && a.responseSec > 0);
    const avgSpeed =
      tTimed.length > 0
        ? Number((tTimed.reduce((s, a) => s + a.responseSec, 0) / tTimed.length).toFixed(1))
        : null;
    const fastestSec =
      tTimed.length > 0 ? Number(Math.min(...tTimed.map((a) => a.responseSec)).toFixed(1)) : null;
    const bestStreak = streakByTeam.get(team.id) || 0;
    const directHits = tCorrect.filter((a) => !a.isPassed).length;
    const tPassSteals = tCorrect.filter((a) => a.isPassed).length;

    // Team subject breakdown
    const tSubj = new Map<string, { total: number; correct: number }>();
    for (const a of tAttempts) {
      const q = qById.get(a.questionId);
      const subj = (q?.subjectTag || q?.tags?.[0] || 'General Knowledge').trim();
      const cur = tSubj.get(subj) || { total: 0, correct: 0 };
      cur.total += 1;
      if (a.outcome === 'CORRECT') cur.correct += 1;
      tSubj.set(subj, cur);
    }
    const tSubjRows = [...tSubj.entries()]
      .map(([subj, st]) => ({
        subj,
        total: st.total,
        correct: st.correct,
        accPct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
      }))
      .sort((a, b) => b.accPct - a.accPct || b.correct - a.correct);
    const topSubject = tSubjRows[0]?.subj || 'General Knowledge';

    // Determine Persona Archetype
    const strongSubjects = tSubjRows.filter((s) => s.accPct >= 75 && s.total >= 1).length;
    const secondHalfPts = tAttempts
      .slice(Math.floor(tAttempts.length / 2))
      .reduce((s, a) => s + Math.max(0, a.deltaHalfPoints), 0);
    const firstHalfPts = tAttempts
      .slice(0, Math.floor(tAttempts.length / 2))
      .reduce((s, a) => s + Math.max(0, a.deltaHalfPoints), 0);

    let personaId: WrappedPersonaId = 'RISING_CHALLENGER';
    if (avgSpeed !== null && avgSpeed <= 6.0 && (accuracyPct ?? 0) >= 75) {
      personaId = 'LIGHTNING_STRIKER';
    } else if ((accuracyPct ?? 0) >= 85 && tAttempts.length >= 2) {
      personaId = 'PRECISION_SNIPER';
    } else if (tPassSteals >= 2) {
      personaId = 'BOUNCE_PREDATOR';
    } else if (bestStreak >= 3) {
      personaId = 'STREAK_MACHINE';
    } else if (strongSubjects >= 3) {
      personaId = 'POLYMATH';
    } else if (tAttempts.length >= 4 && secondHalfPts > firstHalfPts * 1.4) {
      personaId = 'COMEBACK_WARRIOR';
    }
    const persona = WRAPPED_PERSONAS[personaId];
    const memberNames = (team.members || []).map((m) => m.fullName).filter(Boolean);

    // 5-Axis Skill Radar Computation (0..100 scale)
    const speedScorePct = avgSpeed !== null ? Math.max(15, Math.min(100, Math.round(100 - (avgSpeed / 28) * 85))) : 50;
    const quizAvgSpeedScorePct = avgSpeedSec > 0 ? Math.max(15, Math.min(100, Math.round(100 - (avgSpeedSec / 28) * 85))) : 50;
    const stealScorePct = Math.min(100, tPassSteals * 30 + (directHits > 0 ? 20 : 0));
    const consistencyPct = Math.min(100, bestStreak * 22 + (accuracyPct ?? 0) * 0.25);
    const breadthPct = Math.min(100, tSubjRows.length * 24 + (strongSubjects * 10));

    const teamRadar: WrappedRadarViz = {
      axes: [
        { label: 'Accuracy', teamPct: accuracyPct ?? 50, avgPct: overallAccPct || 50 },
        { label: 'Speed', teamPct: speedScorePct, avgPct: quizAvgSpeedScorePct },
        { label: 'Steals', teamPct: stealScorePct, avgPct: 35 },
        { label: 'Streak', teamPct: Math.round(consistencyPct), avgPct: 45 },
        { label: 'Breadth', teamPct: Math.round(breadthPct), avgPct: 50 },
      ],
      legendPrimary: { mr: team.teamName, hi: team.teamName, en: team.teamName },
      legendSecondary: { mr: 'स्पर्धा सरासरी', hi: 'क्विज़ औसत', en: 'Quiz Average' },
    };

    // Attempt-by-Attempt Momentum Sparkline & Orbs (P2-4: true peak-streak window + accurate Q labels)
    let runningHalf = 0;
    const allCumulative = tAttempts.map((a, idx) => {
      runningHalf += a.deltaHalfPoints;
      return { label: `Q${idx + 1}`, value: Math.max(0, runningHalf / 2) };
    });
    const momentumPoints =
      allCumulative.length > 0
        ? allCumulative.slice(-14)
        : [
            { label: 'Start', value: 0 },
            { label: 'Stage', value: Math.max(0, entry.scoreHalfPoints / 2) },
          ];
    let tCur = 0;
    let tBest = 0;
    let tBestEnd = -1;
    tAttempts.forEach((a, idx) => {
      if (a.outcome === 'CORRECT') {
        tCur += 1;
        if (tCur > tBest) {
          tBest = tCur;
          tBestEnd = idx;
        }
      } else {
        tCur = 0;
      }
    });
    const tBestStart = tBestEnd - tBest + 1;
    const orbOffset = Math.max(0, tAttempts.length - 12);
    const teamOrbs: WrappedStreakOrb[] = tAttempts.slice(-12).map((a, idx) => {
      const origIdx = orbOffset + idx;
      return {
        hit: a.outcome === 'CORRECT',
        label: `Q${origIdx + 1}`,
        isPeakStreak: tBest > 0 && origIdx >= tBestStart && origIdx <= tBestEnd,
      };
    });

    // Round/Match Journey
    const journeyRows: Array<{ label: string; detail: string; badge: string }> = rounds.map((r, rIdx) => {
      const rAttempts = tAttempts.filter((a) => a.roundId === r.id);
      const rPts = rAttempts.reduce((s, a) => s + a.deltaHalfPoints, 0);
      const rHits = rAttempts.filter((a) => a.outcome === 'CORRECT').length;
      const rTitle = r.title.en || r.title.mr || `Round ${r.index || rIdx + 1}`;
      return {
        label: rTitle,
        detail: rAttempts.length > 0 ? `${fmtN(rHits)}/${fmtN(rAttempts.length)} correct` : 'Participated',
        badge: `${fmtPts(rPts)} pts`,
      };
    });

    const teamMeta = {
      ...baseMeta,
      scope: 'TEAM' as const,
      teamName: team.teamName,
      schoolName: team.schoolName,
      memberNames,
    };

    const teamCards: WrappedCardData[] = [
      // T1: Standing & Percentile
      {
        ...teamMeta,
        id: `team-${team.id}-1`,
        kind: 'TEAM_STANDING',
        order: 1,
        categoryIcon: '🏅',
        eyebrow: { mr: 'तुमचा अंतिम क्रमांक', hi: 'आपकी अंतिम रैंक', en: 'YOUR FINAL STANDING' },
        headline: { mr: team.teamName, hi: team.teamName, en: team.teamName },
        subheadline: {
          mr: `${team.schoolName} · शीर्ष ${fmtN(percentileTop)}% संघांमध्ये स्थान`,
          hi: `${team.schoolName} · शीर्ष ${fmtN(percentileTop)}% टीमों में स्थान`,
          en: `${team.schoolName} · Top ${fmtN(percentileTop)}% of all ${fmtN(totalTeams)} teams`,
        },
        heroMetric: `#${fmtN(rank)}`,
        heroMetricLabel: {
          mr: `एकूण ${fmtN(totalTeams)} संघांमधून · ${fmtPts(entry.scoreHalfPoints)} गुण`,
          hi: `कुल ${fmtN(totalTeams)} टीमों में से · ${fmtPts(entry.scoreHalfPoints)} अंक`,
          en: `Out of ${fmtN(totalTeams)} Teams · ${fmtPts(entry.scoreHalfPoints)} pts`,
        },
        bars: [
          {
            label: team.teamName,
            valuePct: Math.max(0, Math.min(100, Math.round((entry.scoreHalfPoints / Math.max(1, champion?.scoreHalfPoints || 20)) * 100))),
            valueText: `${fmtPts(entry.scoreHalfPoints)} pts`,
          },
          {
            label: 'Quiz Average',
            valuePct: Math.max(0, Math.min(100, Math.round((avgTeamScoreHalf / Math.max(1, champion?.scoreHalfPoints || 20)) * 100))),
            valueText: `${fmtPts(avgTeamScoreHalf)} pts`,
          },
        ],
        stats: [
          { label: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' }, value: accuracyPct !== null ? `${fmtN(accuracyPct)}%` : '—' },
          { label: { mr: 'सर्वोत्तम मालिका', hi: 'सर्वश्रेष्ठ स्ट्रीक', en: 'Best Streak' }, value: `${fmtN(bestStreak)}🔥` },
        ],
      },
      // T2: Persona Archetype Crest
      {
        ...teamMeta,
        id: `team-${team.id}-2`,
        kind: 'TEAM_PERSONA',
        order: 2,
        categoryIcon: persona.icon,
        eyebrow: { mr: 'तुमची स्पर्धा ओळख', hi: 'आपकी क्विज़ पहचान', en: 'YOUR QUIZ PERSONALITY' },
        headline: persona.title,
        subheadline: persona.tagline,
        persona,
        editorialQuote: persona.tagline,
        stats: [
          { label: { mr: 'प्रमुख विषय', hi: 'मुख्य विषय', en: 'Signature Subject' }, value: topSubject },
          { label: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' }, value: fmtN(tPassSteals) },
        ],
      },
      // T3: 5-Axis Skill Radar (Spider Web)
      {
        ...teamMeta,
        id: `team-${team.id}-3`,
        kind: 'TEAM_RADAR_SKILLS',
        order: 3,
        categoryIcon: '🕸️',
        eyebrow: { mr: 'पंचकोनी कौशल्य नकाशा', hi: '५-आयामी कौशल रडार', en: '5-AXIS SKILL RADAR' },
        headline: { mr: 'तुमची स्पर्धा क्षमता', hi: 'आपकी समग्र क्षमता', en: 'Your Competitive DNA' },
        subheadline: {
          mr: 'स्पर्धेच्या सरासरीशी तुमची ५ क्षेत्रांतील तुलना',
          hi: 'क्विज़ के औसत से आपके ५ प्रमुख कौशलों की तुलना',
          en: 'How your team stacked up against the tournament average across 5 dimensions',
        },
        radar: teamRadar,
        stats: [
          { label: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' }, value: accuracyPct !== null ? `${fmtN(accuracyPct)}%` : '—' },
          { label: { mr: 'सरासरी वेग', hi: 'औसत गति', en: 'Avg Speed' }, value: avgSpeed !== null ? `${fmtN(avgSpeed)}s` : '—' },
        ],
      },
      // T4: Subject Superpower
      {
        ...teamMeta,
        id: `team-${team.id}-4`,
        kind: 'TEAM_SUPERPOWER',
        order: 4,
        categoryIcon: '📚',
        eyebrow: { mr: 'तुमची विषयातील महाशक्ती', hi: 'आपकी विषय महाशक्ति', en: 'YOUR SUBJECT SUPERPOWER' },
        headline: { mr: topSubject, hi: topSubject, en: topSubject },
        subheadline: {
          mr: tSubjRows[0] ? `${fmtN(tSubjRows[0].accPct)}% अचूकतेसह या विषयावर वर्चस्व!` : 'सर्व विषयांमध्ये दमदार सहभाग!',
          hi: tSubjRows[0] ? `${fmtN(tSubjRows[0].accPct)}% सटीकता के साथ इस विषय पर दबदबा!` : 'सभी विषयों में शानदार सहभागिता!',
          en: tSubjRows[0] ? `Dominated with ${fmtN(tSubjRows[0].accPct)}% accuracy on stage!` : 'Strong engagement across quiz topics!',
        },
        bars: tSubjRows.slice(0, 5).map((r) => ({
          label: r.subj,
          valuePct: r.accPct,
          valueText: `${fmtN(r.accPct)}%`,
          subText: `${fmtN(r.correct)}/${fmtN(r.total)}`,
        })),
        stats: [
          { label: { mr: 'विषय खेळले', hi: 'विषय खेले', en: 'Subjects Faced' }, value: fmtN(Math.max(1, tSubjRows.length)) },
          { label: { mr: 'बरोबर उत्तरे', hi: 'सही उत्तर', en: 'Correct Hits' }, value: fmtN(tCorrect.length) },
        ],
      },
      // T5: Speed & Combat Telemetry (Donut + Speed)
      {
        ...teamMeta,
        id: `team-${team.id}-5`,
        kind: 'TEAM_TELEMETRY',
        order: 5,
        categoryIcon: '⚡',
        eyebrow: { mr: 'वेग आणि गुण-शैली', hi: 'गति और स्कोरिंग शैली', en: 'SPEED & SCORING TELEMETRY' },
        headline: {
          mr: avgSpeed !== null ? `सरासरी ${fmtN(avgSpeed)} सेकंदात उत्तर` : 'वेगवान स्पर्धा सहभाग',
          hi: avgSpeed !== null ? `औसत ${fmtN(avgSpeed)} सेकंड में उत्तर` : 'शानदार मंच सहभागिता',
          en: avgSpeed !== null ? `${fmtN(avgSpeed)}s Average Strike Time` : 'Stage Combat Telemetry',
        },
        subheadline: {
          mr: fastestSec !== null ? `सर्वात वेगवान अचूक उत्तर: ${fmtN(fastestSec)} सेकंद!` : 'थेट व पास प्रश्नांमधील कामगिरी',
          hi: fastestSec !== null ? `सबसे तेज़ सही उत्तर: ${fmtN(fastestSec)} सेकंड!` : 'सीधे बनाम पास प्रश्नों का प्रदर्शन',
          en: fastestSec !== null ? `Fastest single strike clocked in ${fmtN(fastestSec)}s!` : 'Direct hits vs Pass/Bounce steals breakdown',
        },
        donut: {
          primaryPct: accuracyPct ?? 0,
          centerValue: accuracyPct !== null ? `${fmtN(accuracyPct)}%` : '—',
          centerLabel: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' },
          segments: [
            { label: { mr: 'थेट अचूक', hi: 'सीधे सही', en: 'Direct Hits' }, value: Math.max(0, directHits), color: '#10B981' },
            { label: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' }, value: Math.max(0, tPassSteals), color: '#38BDF8' },
            { label: { mr: 'चूक', hi: 'गलत', en: 'Missed' }, value: Math.max(0, tWrong.length), color: '#F43F5E' },
          ],
        },
        stats: [
          { label: { mr: 'थेट अचूक', hi: 'सीधे सही', en: 'Direct Hits' }, value: fmtN(directHits) },
          { label: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' }, value: fmtN(tPassSteals) },
          { label: { mr: 'वेगवान उत्तर', hi: 'सबसे तेज़', en: 'Best Speed' }, value: fastestSec !== null ? `${fmtN(fastestSec)}s` : '—' },
          { label: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' }, value: accuracyPct !== null ? `${fmtN(accuracyPct)}%` : '—' },
        ],
      },
      // T6: Attempt-by-Attempt Momentum Wave
      {
        ...teamMeta,
        id: `team-${team.id}-6`,
        kind: 'TEAM_MOMENTUM',
        order: 6,
        categoryIcon: '📈',
        eyebrow: { mr: 'तुमचा स्कोर प्रवास', hi: 'आपकी स्कोर गति', en: 'SCORE MOMENTUM WAVE' },
        headline: {
          mr: `${fmtPts(entry.scoreHalfPoints)} गुणांचा चढता आलेख`,
          hi: `${fmtPts(entry.scoreHalfPoints)} अंकों की रोमांचक यात्रा`,
          en: `Rising to ${fmtPts(entry.scoreHalfPoints)} Points`,
        },
        subheadline: {
          mr: `सलग ${fmtN(bestStreak)} अचूक उत्तरांची सर्वोच्च मालिका!`,
          hi: `लगातार ${fmtN(bestStreak)} सही उत्तरों की सर्वोच्च स्ट्रीक!`,
          en: `Peak streak of ${fmtN(bestStreak)} consecutive correct strikes on stage`,
        },
        sparkline: {
          points: momentumPoints,
          unit: 'pts',
          peakLabel: `${fmtPts(entry.scoreHalfPoints)} pts`,
        },
        streakOrbs: teamOrbs,
        stats: [
          { label: { mr: 'एकूण प्रयत्न', hi: 'कुल प्रयास', en: 'Attempts' }, value: fmtN(tAttempts.length) },
          { label: { mr: 'सर्वोत्तम मालिका', hi: 'सर्वश्रेष्ठ स्ट्रीक', en: 'Best Streak' }, value: `${fmtN(bestStreak)}🔥` },
        ],
      },
      // T7: Round & Match Chronicle
      {
        ...teamMeta,
        id: `team-${team.id}-7`,
        kind: 'TEAM_JOURNEY',
        order: 7,
        categoryIcon: '🗺️',
        eyebrow: { mr: 'फेरीनिहाय प्रवास', hi: 'दौर-दर-दौर यात्रा', en: 'ROUND-BY-ROUND CHRONICLE' },
        headline: { mr: `${fmtN(rounds.length)} फेऱ्यांचा गौरवशाली प्रवास`, hi: `${fmtN(rounds.length)} दौर की गौरवशाली यात्रा`, en: `${fmtN(rounds.length)}-Round Stage Chronicle` },
        subheadline: { mr: team.schoolName, hi: team.schoolName, en: team.schoolName },
        journeyRows,
        stats: [
          { label: { mr: 'अंतिम गुण', hi: 'अंतिम अंक', en: 'Final Score' }, value: `${fmtPts(entry.scoreHalfPoints)} pts` },
          { label: { mr: 'अंतिम क्रमांक', hi: 'अंतिम रैंक', en: 'Final Rank' }, value: `#${fmtN(rank)}` },
        ],
      },
      // T8: Official Team / Student Souvenir Poster
      {
        ...teamMeta,
        id: `team-${team.id}-8`,
        kind: 'TEAM_HERO_CARD',
        order: 8,
        categoryIcon: '✨',
        eyebrow: {
          mr: `अधिकृत स्मृतिचिन्ह कार्ड · ${fmtN(baseMeta.year)}`,
          hi: `आधिकारिक स्मृति कार्ड · ${fmtN(baseMeta.year)}`,
          en: `OFFICIAL WRAPPED SOUVENIR · ${fmtN(baseMeta.year)}`,
        },
        headline: { mr: team.teamName, hi: team.teamName, en: team.teamName },
        subheadline: { mr: team.schoolName, hi: team.schoolName, en: team.schoolName },
        persona,
        radar: teamRadar,
        stats: [
          { label: { mr: 'क्रमांक', hi: 'रैंक', en: 'Rank' }, value: `#${fmtN(rank)} / ${fmtN(totalTeams)}` },
          { label: { mr: 'एकूण गुण', hi: 'कुल अंक', en: 'Score' }, value: `${fmtPts(entry.scoreHalfPoints)} pts` },
          { label: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' }, value: accuracyPct !== null ? `${fmtN(accuracyPct)}%` : '—' },
          { label: { mr: 'प्रमुख विषय', hi: 'सर्वश्रेष्ठ विषय', en: 'Top Subject' }, value: topSubject },
        ],
      },
    ];

    return {
      team,
      rank,
      totalTeams,
      percentileTop,
      scoreHalfPoints: entry.scoreHalfPoints,
      accuracyPct,
      avgSpeedSec: avgSpeed,
      fastestSec,
      bestStreak,
      directHits,
      passSteals: tPassSteals,
      persona,
      topSubject,
      cards: teamCards,
    };
  });

  // Top Accuracy Team for Awards
  const accuracyAce = [...teamBundles]
    .filter((tb) => tb.accuracyPct !== null)
    .sort((a, b) => (b.accuracyPct || 0) - (a.accuracyPct || 0))[0];

  // --- Build 12 Art-Directed Quiz Wrapped Cards ---
  const quizCards: WrappedCardData[] = [
    // 1. Grand Edition Cover
    {
      ...baseMeta,
      id: 'quiz-1-cover',
      kind: 'EVENT_COVER',
      scope: 'QUIZ',
      order: 1,
      categoryIcon: '✨',
      eyebrow: {
        mr: `प्रश्नमंजुषा रॅप्ड · ${fmtN(baseMeta.year)}`,
        hi: `प्रश्नमंजुषा रैप्ड · ${fmtN(baseMeta.year)}`,
        en: `PRASHNAMANJUSHA WRAPPED · ${fmtN(baseMeta.year)}`,
      },
      headline: { mr: quiz.title, hi: quiz.title, en: quiz.title },
      subheadline: {
        mr: `${quiz.organizationName}${quiz.venue ? ` · ${quiz.venue}` : ''}`,
        hi: `${quiz.organizationName}${quiz.venue ? ` · ${quiz.venue}` : ''}`,
        en: `${quiz.organizationName}${quiz.venue ? ` · ${quiz.venue}` : ''}`,
      },
      heroMetric: fmtN(quiz.questions?.length || 0),
      heroMetricLabel: { mr: 'प्रश्नांचा महासंग्राम', hi: 'प्रश्नों का महासंग्राम', en: 'Questions Curated for Stage' },
      editorialQuote: {
        mr: 'ज्ञान, वेग आणि संघभावनेचा अविस्मरणीय महोत्सव!',
        hi: 'ज्ञान, गति और टीम भावना का अविस्मरणीय उत्सव!',
        en: 'A celebration of curiosity, precision, and unforgettable stage brilliance.',
      },
      stats: [
        { label: { mr: 'सहभागी संघ', hi: 'प्रतिभागी टीमें', en: 'Teams' }, value: fmtN(teams.length) },
        { label: { mr: 'फेऱ्या / सामने', hi: 'दौर / मैच', en: 'Rounds · Matches' }, value: `${fmtN(rounds.length)} · ${fmtN(totalMatches)}` },
        { label: { mr: 'नोंदलेले प्रयत्न', hi: 'दर्ज प्रयास', en: 'Scored Attempts' }, value: fmtN(attempts.length) },
        { label: { mr: 'एकूण गुणदान', hi: 'कुल अंक', en: 'Points Awarded' }, value: fmtPts(totalPointsAwardedHalf) },
      ],
    },
    // 2. Champions & Podium Sculpture
    {
      ...baseMeta,
      id: 'quiz-2-podium',
      kind: 'CHAMPIONS_PODIUM',
      scope: 'QUIZ',
      order: 2,
      categoryIcon: '🏆',
      eyebrow: { mr: 'विजेते आणि अंतिम गौरव मंच', hi: 'विजेता और अंतिम पोडियम', en: 'CHAMPIONS & FINAL PODIUM' },
      headline: {
        mr: champion ? `🏆 ${champion.team.teamName}` : 'विजेते जाहीर होणे बाकी',
        hi: champion ? `🏆 ${champion.team.teamName}` : 'विजेता घोषित होना शेष',
        en: champion ? `🏆 ${champion.team.teamName}` : 'Awaiting Final Results',
      },
      subheadline: {
        mr: champion
          ? `${champion.team.schoolName} · ${fmtPts(champion.scoreHalfPoints)} गुण${marginHalf > 0 ? ` (+${fmtPts(marginHalf)} आघाडी)` : ''}`
          : 'सामने सुरू झाल्यावर येथे विजेते दिसतील.',
        hi: champion
          ? `${champion.team.schoolName} · ${fmtPts(champion.scoreHalfPoints)} अंक${marginHalf > 0 ? ` (+${fmtPts(marginHalf)} बढ़त)` : ''}`
          : 'मैच शुरू होने पर यहाँ विजेता दिखेंगे।',
        en: champion
          ? `${champion.team.schoolName} · ${fmtPts(champion.scoreHalfPoints)} pts${marginHalf > 0 ? ` (Won by +${fmtPts(marginHalf)})` : ''}`
          : 'Results will populate once scoring begins.',
      },
      podium: rankedTeams.slice(0, 5).map((r, i) => ({
        rank: competitionRanks[i],
        teamName: r.team.teamName,
        schoolName: r.team.schoolName,
        scoreHalfPoints: r.scoreHalfPoints,
      })),
      stats: [
        { label: { mr: 'विजेता गुण', hi: 'विजेता अंक', en: 'Winning Score' }, value: champion ? `${fmtPts(champion.scoreHalfPoints)} pts` : '—' },
        { label: { mr: 'विजयी फरक', hi: 'जीत का अंतर', en: 'Victory Margin' }, value: marginHalf > 0 ? `+${fmtPts(marginHalf)} pts` : 'Tie / —' },
      ],
    },
    // 3. Accuracy Gauge & Round Momentum
    {
      ...baseMeta,
      id: 'quiz-3-accuracy',
      kind: 'ACCURACY_AND_HEAT',
      scope: 'QUIZ',
      order: 3,
      categoryIcon: '🎯',
      eyebrow: { mr: 'अचूकता आणि फेरीनिहाय वेग', hi: 'सटीकता और दौर की गति', en: 'ACCURACY & SCORING PULSE' },
      headline: {
        mr: `संपूर्ण स्पर्धेची अचूकता ${fmtN(overallAccPct)}%`,
        hi: `संपूर्ण क्विज़ की सटीकता ${fmtN(overallAccPct)}%`,
        en: `${fmtN(overallAccPct)}% Tournament Accuracy`,
      },
      subheadline: {
        mr: `${fmtN(correctAttempts.length)} अचूक उत्तरे · ${fmtN(wrongAttempts.length)} चुका · ${fmtPts(totalPointsAwardedHalf)} एकूण गुण`,
        hi: `${fmtN(correctAttempts.length)} सही उत्तर · ${fmtN(wrongAttempts.length)} गलत · ${fmtPts(totalPointsAwardedHalf)} कुल अंक`,
        en: `${fmtN(correctAttempts.length)} correct strikes out of ${fmtN(attempts.length)} total attempts`,
      },
      donut: {
        primaryPct: overallAccPct,
        centerValue: `${fmtN(overallAccPct)}%`,
        centerLabel: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' },
        segments: [
          { label: { mr: 'थेट अचूक', hi: 'सीधे सही', en: 'Direct Hits' }, value: directCorrects.length, color: '#10B981' },
          { label: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' }, value: passSteals.length, color: '#38BDF8' },
          { label: { mr: 'चूक', hi: 'गलत', en: 'Missed' }, value: wrongAttempts.length, color: '#F43F5E' },
        ],
      },
      sparkline: {
        points: roundSparklinePoints,
        unit: 'pts',
        peakLabel: `${fmtPts(totalPointsAwardedHalf)} pts total`,
      },
    },
    // 4. Speed Demons & Histogram
    {
      ...baseMeta,
      id: 'quiz-4-speed',
      kind: 'SPEED_DEMONS',
      scope: 'QUIZ',
      order: 4,
      categoryIcon: '⚡',
      eyebrow: { mr: 'विद्युतवेगी प्रतिसाद', hi: 'सबसे तेज़ रिफ्लेक्स', en: 'SPEED DEMONS & REFLEXES' },
      headline: {
        mr: fastestAttempt ? `⚡ सर्वात वेगवान उत्तर ${fmtN(fastestAttempt.responseSec)} सेकंदांत!` : 'वेगवान प्रतिसाद विश्लेषण',
        hi: fastestAttempt ? `⚡ सबसे तेज़ उत्तर ${fmtN(fastestAttempt.responseSec)} सेकंड में!` : 'रिफ्लेक्स विश्लेषण',
        en: fastestAttempt ? `⚡ Fastest Strike in ${fmtN(fastestAttempt.responseSec)}s!` : 'Stage Reflex Telemetry',
      },
      subheadline: {
        mr: fastestTeam ? `${fastestTeam.teamName} (${fastestTeam.schoolName})` : 'सरासरी उत्तर वेळ विश्लेषण',
        hi: fastestTeam ? `${fastestTeam.teamName} (${fastestTeam.schoolName})` : 'औसत उत्तर समय विश्लेषण',
        en: fastestTeam ? `Clocked by ${fastestTeam.teamName} (${fastestTeam.schoolName})` : 'Response velocity distribution across stage',
      },
      heroMetric: fastestAttempt ? `${fmtN(fastestAttempt.responseSec)}s` : `${fmtN(avgSpeedSec)}s`,
      heroMetricLabel: { mr: 'सर्वात वेगवान अचूक उत्तर', hi: 'सबसे तेज़ सही उत्तर', en: 'Fastest Correct Answer' },
      histogram: {
        bars: speedBuckets.map((b) => ({
          label: b.label,
          value: b.count,
          displayValue: fmtN(b.count),
          accent: b.accent,
        })),
      },
      stats: [
        { label: { mr: 'सरासरी वेग', hi: 'औसत गति', en: 'Avg Response' }, value: `${fmtN(avgSpeedSec)}s` },
        { label: { mr: '५ से. पेक्षा कमी', hi: '५ से. से कम', en: 'Lightning (<5s)' }, value: fmtN(speedBuckets[0].count) },
      ],
    },
    // 5. Pass & Bounce Steal Masters
    {
      ...baseMeta,
      id: 'quiz-5-steals',
      kind: 'STEAL_MASTERS',
      scope: 'QUIZ',
      order: 5,
      categoryIcon: '🦅',
      eyebrow: { mr: 'पास आणि बाऊन्स थरार', hi: 'पास और बाउंस रोमांच', en: 'PASS & BOUNCE STEAL MASTERS' },
      headline: {
        mr: topStealer ? `🦅 ${topStealer.teamName}` : 'थेट उत्तरांचे वर्चस्व!',
        hi: topStealer ? `🦅 ${topStealer.teamName}` : 'सीधे उत्तरों का दबदबा!',
        en: topStealer ? `🦅 ${topStealer.teamName}` : 'Direct-Hit Dominance!',
      },
      subheadline: {
        mr: topStealer
          ? `${fmtN(topStealer.cnt)} पास प्रश्नांवर झडप घालून गुण मिळवले!`
          : 'संघांची स्वतःच्या प्रश्नांवर मजबूत पकड होती.',
        hi: topStealer
          ? `${fmtN(topStealer.cnt)} पास प्रश्नों पर झपट्टा मारकर अंक बटोरे!`
          : 'टीमों ने अपने सीधे प्रश्नों पर शानदार पकड़ बनाई।',
        en: topStealer
          ? `Mastered the bounce with ${fmtN(topStealer.cnt)} clutch pass steals!`
          : 'Teams converted their own direct turns with commanding precision.',
      },
      donut: {
        primaryPct: correctAttempts.length > 0 ? Math.round((passSteals.length / correctAttempts.length) * 100) : 0,
        centerValue: fmtN(passSteals.length),
        centerLabel: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' },
        segments: [
          { label: { mr: 'थेट अचूक', hi: 'सीधे सही', en: 'Direct Hits' }, value: directCorrects.length, color: '#D8AC6E' },
          { label: { mr: 'पास स्टील्स', hi: 'पास स्टील्स', en: 'Pass Steals' }, value: passSteals.length, color: '#38BDF8' },
        ],
      },
      bars: stealLeaderboard.map((s) => ({
        label: s.teamName,
        valuePct: Math.min(100, Math.round((s.cnt / Math.max(1, topStealer?.cnt || 1)) * 100)),
        valueText: `${fmtN(s.cnt)} steals`,
      })),
    },
    // 6. Subject Battlefield (Radar + Mastery Bars)
    {
      ...baseMeta,
      id: 'quiz-6-subjects',
      kind: 'SUBJECT_BATTLEFIELD',
      scope: 'QUIZ',
      order: 6,
      categoryIcon: '🧭',
      eyebrow: { mr: 'विषयांचे रणांगण', hi: 'विषयों का रणक्षेत्र', en: 'THE SUBJECT BATTLEFIELD' },
      headline: {
        mr: easiestSubject ? `सर्वाधिक वर्चस्व: ${easiestSubject.subj}` : 'विविध विषयांचा संगम',
        hi: easiestSubject ? `सर्वाधिक दबदबा: ${easiestSubject.subj}` : 'विविध विषयों का संगम',
        en: easiestSubject ? `Top Domain: ${easiestSubject.subj}` : 'Multi-Subject Arena',
      },
      subheadline: {
        mr: toughestSubject && toughestSubject.subj !== easiestSubject?.subj
          ? `सर्वात आव्हानात्मक विषय: ${toughestSubject.subj} (${fmtN(toughestSubject.accPct)}%)`
          : 'स्पर्धेतील प्रमुख विषयांमधील अचूकता विश्लेषण',
        hi: toughestSubject && toughestSubject.subj !== easiestSubject?.subj
          ? `सबसे चुनौतीपूर्ण विषय: ${toughestSubject.subj} (${fmtN(toughestSubject.accPct)}%)`
          : 'प्रतियोगिता के प्रमुख विषयों का सटीकता विश्लेषण',
        en: toughestSubject && toughestSubject.subj !== easiestSubject?.subj
          ? `Toughest gauntlet: ${toughestSubject.subj} (${fmtN(toughestSubject.accPct)}% accuracy)`
          : 'Accuracy mastery across core competition subjects',
      },
      radar: subjectRows.length >= 3
        ? {
            axes: subjectRows.slice(0, 6).map((r) => ({
              label: r.subj.slice(0, 12),
              teamPct: attempts.length > 0 ? r.accPct : Math.min(100, r.total * 12),
            })),
            legendPrimary: { mr: 'विषय अचूकता %', hi: 'विषय सटीकता %', en: 'Subject Accuracy %' },
          }
        : undefined,
      bars: subjectRows.slice(0, 5).map((r) => ({
        label: r.subj,
        valuePct: attempts.length > 0 ? r.accPct : Math.min(100, Math.round((r.total / Math.max(1, quiz.questions?.length || 1)) * 100)),
        valueText: attempts.length > 0 ? `${fmtN(r.accPct)}%` : `${fmtN(r.total)} Qs`,
        subText: `${fmtN(r.total)} Qs`,
      })),
    },
    // 7. Unstoppable Streaks & Timeline
    {
      ...baseMeta,
      id: 'quiz-7-streaks',
      kind: 'STREAKS_AND_CLUTCH',
      scope: 'QUIZ',
      order: 7,
      categoryIcon: '🔥',
      eyebrow: { mr: 'अविरत विजयी मालिका', hi: 'अजेय स्ट्रीक रिकॉर्ड', en: 'UNSTOPPABLE STREAKS' },
      headline: {
        mr: bestGlobalStreak > 0 ? `🔥 सलग ${fmtN(bestGlobalStreak)} अचूक उत्तरे!` : 'विजयी मालिका प्रतीक्षेत',
        hi: bestGlobalStreak > 0 ? `🔥 लगातार ${fmtN(bestGlobalStreak)} सही उत्तर!` : 'विजयी स्ट्रीक प्रतीक्षारत',
        en: bestGlobalStreak > 0 ? `🔥 ${fmtN(bestGlobalStreak)} Straight Correct!` : 'Streak Record Awaits',
      },
      subheadline: {
        mr: bestStreakTeam ? `${bestStreakTeam.teamName} (${bestStreakTeam.schoolName})` : 'स्पर्धेतील सर्वाधिक सलग अचूक उत्तरे',
        hi: bestStreakTeam ? `${bestStreakTeam.teamName} (${bestStreakTeam.schoolName})` : 'प्रतियोगिता की सबसे लंबी सही उत्तर शृंखला',
        en: bestStreakTeam ? `Unstoppable run by ${bestStreakTeam.teamName} (${bestStreakTeam.schoolName})` : 'Longest consecutive correct streak of the quiz',
      },
      heroMetric: `${fmtN(bestGlobalStreak)}🔥`,
      heroMetricLabel: { mr: 'सर्वात मोठी अचूक मालिका', hi: 'सबसे लंबी सही स्ट्रीक', en: 'Longest Winning Streak' },
      streakOrbs: bestStreakOrbs,
      stats: [
        { label: { mr: 'एकूण अचूक उत्तरे', hi: 'कुल सही उत्तर', en: 'Total Correct' }, value: fmtN(correctAttempts.length) },
        { label: { mr: 'एकूण अचूकता', hi: 'कुल सटीकता', en: 'Overall Accuracy' }, value: `${fmtN(overallAccPct)}%` },
      ],
    },
    // 8. Difficulty Conquest (Easy / Medium / Hard)
    {
      ...baseMeta,
      id: 'quiz-8-difficulty',
      kind: 'DIFFICULTY_CONQUEST',
      scope: 'QUIZ',
      order: 8,
      categoryIcon: '🏔️',
      eyebrow: { mr: 'कठिणतेचे शिखर', hi: 'कठिनाई स्तर विजय', en: 'DIFFICULTY CONQUEST' },
      headline: {
        mr: 'सोपे · मध्यम · कठीण प्रश्नांचा मुकाबला',
        hi: 'सरल · मध्यम · कठिन प्रश्नों का मुकाबला',
        en: 'Easy · Medium · Hard Mastery',
      },
      subheadline: {
        mr: `कठीण प्रश्नांचे महानायक: ${hardModeHeroName}`,
        hi: `कठिन प्रश्नों के महानायक: ${hardModeHeroName}`,
        en: `Hard-Mode Conqueror: ${hardModeHeroName}`,
      },
      histogram: {
        bars: diffStats.map((d) => ({
          label: d.lvl,
          value: attempts.length > 0 ? d.acc : d.bankCount,
          displayValue: attempts.length > 0 ? `${fmtN(d.acc)}%` : `${fmtN(d.bankCount)} Qs`,
          accent: d.lvl === 'HARD',
        })),
      },
      stats: [
        { label: { mr: 'कठीण प्रश्न बरोबर', hi: 'कठिन प्रश्न सही', en: 'Hard Qs Solved' }, value: fmtN(diffStats[2].correct) },
        { label: { mr: 'कठीण प्रश्न नायक', hi: 'कठिन स्तर नायक', en: 'Hard-Mode Hero' }, value: hardModeHeroName },
      ],
    },
    // 9. Formats & Round Drama
    {
      ...baseMeta,
      id: 'quiz-9-formats',
      kind: 'FORMAT_AND_ROUNDS',
      scope: 'QUIZ',
      order: 9,
      categoryIcon: '🧩',
      eyebrow: { mr: 'विविध प्रश्नप्रकार आणि फेऱ्या', hi: 'प्रश्न प्रारूप और दौर', en: 'FORMATS & ROUND DRAMA' },
      headline: { mr: `${fmtN(formatStats.size)} विविध प्रश्नप्रकारांचा थरार`, hi: `${fmtN(formatStats.size)} विविध प्रश्न प्रारूप`, en: `${fmtN(formatStats.size)} Distinct Question Formats` },
      subheadline: {
        mr: `${fmtN(rounds.length)} फेऱ्या · ${fmtN(totalMatches)} सामने · बहुआयामी प्रश्नमंजुषा`,
        hi: `${fmtN(rounds.length)} दौर · ${fmtN(totalMatches)} मैच · बहुआयामी प्रतियोगिता`,
        en: `${fmtN(rounds.length)} rounds across ${fmtN(totalMatches)} competitive matches`,
      },
      bars: formatBars,
      stats: [
        { label: { mr: 'एकूण फेऱ्या', hi: 'कुल दौर', en: 'Total Rounds' }, value: fmtN(rounds.length) },
        { label: { mr: 'एकूण सामने', hi: 'कुल मैच', en: 'Total Matches' }, value: fmtN(totalMatches) },
      ],
    },
    // 10. Cast of Team Personalities
    {
      ...baseMeta,
      id: 'quiz-10-archetypes',
      kind: 'TEAM_ARCHETYPES_GALLERY',
      scope: 'QUIZ',
      order: 10,
      categoryIcon: '🎭',
      eyebrow: { mr: 'संघांचे व्यक्तिमत्त्व गॅलरी', hi: 'टीम व्यक्तित्व गैलरी', en: 'CAST OF PERSONALITIES' },
      headline: { mr: 'प्रत्येक संघाची आगळीवेगळी ओळख', hi: 'हर टीम की अनोखी पहचान', en: 'Every Team Left Their Signature' },
      subheadline: {
        mr: `${fmtN(teamBundles.length)} सहभागी संघांचे स्पर्धा-व्यक्तिमत्त्व`,
        hi: `${fmtN(teamBundles.length)} प्रतिभागी टीमों के क्विज़ व्यक्तित्व`,
        en: `Unique Quiz Wrapped archetypes earned across ${fmtN(teamBundles.length)} teams`,
      },
      archetypeCast: teamBundles.slice(0, 6).map((tb) => ({
        icon: tb.persona.icon,
        teamName: tb.team.teamName,
        personaTitle: tb.persona.title,
        accentHex: tb.persona.accentHex,
        stat: `#${fmtN(tb.rank)} · ${fmtPts(tb.scoreHalfPoints)} pts`,
      })),
    },
    // 11. Official Stage Awards & Honors
    {
      ...baseMeta,
      id: 'quiz-11-awards',
      kind: 'SUPERLATIVE_AWARDS',
      scope: 'QUIZ',
      order: 11,
      categoryIcon: '🎖️',
      eyebrow: { mr: 'अधिकृत स्पर्धा पुरस्कार', hi: 'आधिकारिक मंच पुरस्कार', en: 'OFFICIAL STAGE HONORS' },
      headline: { mr: 'स्पर्धेचे ६ गौरवशाली मानकरी', hi: 'प्रतियोगिता के ६ गौरवशाली सम्मान', en: 'The Hall of Honors' },
      subheadline: {
        mr: 'प्रत्येक क्षेत्रातील सर्वोत्कृष्ट कामगिरीचा सन्मान',
        hi: 'प्रत्येक श्रेणी में सर्वश्रेष्ठ प्रदर्शन का सम्मान',
        en: 'Celebrating the standout record-holders of the entire tournament',
      },
      awards: [
        {
          icon: '🏆',
          title: { mr: 'महाविजेता', hi: 'महाविजेता', en: 'Grand Champion' },
          winner: champion?.team.teamName || '—',
          metric: champion ? `${fmtPts(champion.scoreHalfPoints)} pts` : '—',
        },
        {
          icon: '⚡',
          title: { mr: 'विद्युतवेगी', hi: 'सबसे तेज़', en: 'Fastest Finger' },
          winner: fastestTeam?.teamName || '—',
          metric: fastestAttempt ? `${fmtN(fastestAttempt.responseSec)}s` : '—',
        },
        {
          icon: '🎯',
          title: { mr: 'अचूक नेमबाज', hi: 'सटीकता सम्राट', en: 'Accuracy Ace' },
          winner: accuracyAce?.team.teamName || '—',
          metric: accuracyAce?.accuracyPct !== null && accuracyAce ? `${fmtN(accuracyAce.accuracyPct)}%` : '—',
        },
        {
          icon: '🦅',
          title: { mr: 'पास स्टील सम्राट', hi: 'स्टील सम्राट', en: 'Steal Monarch' },
          winner: topStealer?.teamName || '—',
          metric: topStealer ? `${fmtN(topStealer.cnt)} steals` : '—',
        },
        {
          icon: '🔥',
          title: { mr: 'सलग मालिका', hi: 'स्ट्रीक लीजेंड', en: 'Streak Legend' },
          winner: bestStreakTeam?.teamName || '—',
          metric: bestGlobalStreak > 0 ? `${fmtN(bestGlobalStreak)} in a row` : '—',
        },
        {
          icon: '🏔️',
          title: { mr: 'कठीण स्तर नायक', hi: 'कठिन स्तर नायक', en: 'Hard-Mode Hero' },
          winner: hardModeHeroName,
          metric: hardModeHeroEntry ? `${fmtN(hardModeHeroEntry[1])} hard Qs` : '—',
        },
      ],
    },
    // 12. Official Event Hero Poster (Magazine Keepsake)
    {
      ...baseMeta,
      id: 'quiz-12-hero',
      kind: 'EVENT_HERO_POSTER',
      scope: 'QUIZ',
      order: 12,
      categoryIcon: '🌟',
      eyebrow: {
        mr: `अधिकृत स्पर्धा स्मृतिपोस्टर · ${fmtN(baseMeta.year)}`,
        hi: `आधिकारिक प्रतियोगिता पोस्टर · ${fmtN(baseMeta.year)}`,
        en: `OFFICIAL EVENT WRAPPED POSTER · ${fmtN(baseMeta.year)}`,
      },
      headline: { mr: quiz.title, hi: quiz.title, en: quiz.title },
      subheadline: { mr: quiz.organizationName, hi: quiz.organizationName, en: quiz.organizationName },
      podium: rankedTeams.slice(0, 3).map((r, i) => ({
        rank: i + 1,
        teamName: r.team.teamName,
        schoolName: r.team.schoolName,
        scoreHalfPoints: r.scoreHalfPoints,
      })),
      donut: {
        primaryPct: overallAccPct,
        centerValue: `${fmtN(overallAccPct)}%`,
        centerLabel: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' },
        segments: [
          { label: { mr: 'बरोबर', hi: 'सही', en: 'Correct' }, value: correctAttempts.length, color: '#10B981' },
          { label: { mr: 'चूक', hi: 'गलत', en: 'Wrong' }, value: wrongAttempts.length, color: '#F43F5E' },
        ],
      },
      stats: [
        { label: { mr: 'संघ · फेऱ्या', hi: 'टीमें · दौर', en: 'Teams · Rounds' }, value: `${fmtN(teams.length)} · ${fmtN(rounds.length)}` },
        { label: { mr: 'अचूकता', hi: 'सटीकता', en: 'Accuracy' }, value: `${fmtN(overallAccPct)}%` },
        { label: { mr: 'वेगवान उत्तर', hi: 'सबसे तेज़', en: 'Fastest' }, value: fastestAttempt ? `${fmtN(fastestAttempt.responseSec)}s` : '—' },
        { label: { mr: 'प्रमुख विषय', hi: 'शीर्ष विषय', en: 'Top Subject' }, value: easiestSubject?.subj || 'General' },
      ],
    },
  ];

  return {
    quizId: quiz.id,
    quizTitle: quiz.title,
    organizationName: quiz.organizationName,
    year: baseMeta.year,
    totalAttempts: attempts.length,
    highlights: {
      championName: champion?.team.teamName || '—',
      championPoints: champion ? `${fmtPts(champion.scoreHalfPoints)} pts` : '—',
      fastestSecText: fastestAttempt ? `${fmtN(fastestAttempt.responseSec)}s` : '—',
      fastestTeamName: fastestTeam?.teamName || '—',
      topStealerName: topStealer?.teamName || '—',
      topStealsCount: topStealer?.cnt || 0,
      overallAccPct,
      totalPointsAwardedText: `${fmtPts(totalPointsAwardedHalf)} pts`,
    },
    quizCards,
    teamBundles,
  };
}
