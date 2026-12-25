import * as XLSX from 'xlsx';
import type { LanguageCode, QuestionRecord, TeamRecord } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints, getQuestionTypeMeta } from '@quiz/ui-kit';
import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';
import {
  resolveOrSynthesizeAuditLog,
  verifyAuditChain,
  type AuditChainVerificationResult,
  type QuizAuditEvent,
} from './AuditEventService';
import {
  computeTournamentStandingsOrder,
  findSubroundForQuestion,
  hasExplicitSubrounds,
  isQuestionBuzzerInMatch,
  resolveSlotDisplayLabel,
} from './MatchStructureEngine';

export type CommitteeReportType =
  | 'AUDIT_REPORT'
  | 'SUMMARY_REPORT'
  | 'ITEM_ANALYSIS_REPORT'
  | 'FAIRNESS_CERTIFICATE';

export interface CommitteeSignatory {
  name: string;
  role: string;
}

export interface CommitteeReportOptions {
  language: LanguageCode;
  useDevanagariNumerals: boolean;
  includePocContacts: boolean;
  includeSvgCharts: boolean;
  includeFullAuditLedger: boolean;
  includeSchoolLogo: boolean;
  includePresidentTribute: boolean;
  customRemarks?: string;
  signatories: CommitteeSignatory[];
}

export interface TeamStandingSummaryRow {
  rank: number;
  team: TeamRecord;
  scoreHalfPoints: number;
  attempts: number;
  correct: number;
  accuracyPct: number | null;
  avgSpeedSec: number | null;
  bestStreak: number;
  passSteals: number;
  prizeLabel: string;
}

export interface RoundMatchSummaryRow {
  roundIndex: number;
  roundTitle: string;
  roundMode: string;
  matchTitle: string;
  matchStatus: string;
  participants: string[];
  tableAssignments: string[];
  advancingTeams: string[];
  questionsCount: number;
}

export interface SubroundSummaryBreakdownRow {
  roundIndex: number;
  subroundIndex: number;
  subroundTitle: string;
  mode: string;
  totalQuestions: number;
  attempts: number;
  correct: number;
  accPct: number;
  avgSpeedSec: number;
  netPointsHalf: number;
  penaltiesHalf: number;
}

export interface ItemAnalysisRow {
  index: number;
  roundTitle: string;
  matchTitle?: string;
  subroundTitle?: string;
  isBuzzer?: boolean;
  questionId: string;
  promptText: string;
  subject: string;
  difficulty: string;
  formatLabel: string;
  teamName: string;
  isPassed: boolean;
  responseSec: number;
  outcome: 'CORRECT' | 'WRONG';
  deltaHalfPoints: number;
  submittedAnswerText?: string;
  officialAnswerText: string;
}

export interface CommitteeReportDataBundle {
  quiz: StoredQuizRecord;
  generatedAtIso: string;
  auditEvents: QuizAuditEvent[];
  exceptionEvents: QuizAuditEvent[];
  chainVerification: AuditChainVerificationResult;
  standings: TeamStandingSummaryRow[];
  roundMatches: RoundMatchSummaryRow[];
  itemAnalysis: ItemAnalysisRow[];
  subjectBreakdown: Array<{ subject: string; total: number; correct: number; accPct: number }>;
  subroundBreakdown: SubroundSummaryBreakdownRow[];
  difficultyBreakdown: Array<{ level: 'EASY' | 'MEDIUM' | 'HARD'; total: number; correct: number; accPct: number }>;
  formatBreakdown: Array<{ format: string; total: number; correct: number; accPct: number }>;
  kpis: {
    uniqueSchools: number;
    totalTeams: number;
    totalStudents: number;
    totalRounds: number;
    totalMatches: number;
    totalQuestionsPrepared: number;
    totalAttempts: number;
    overallAccPct: number;
    totalPointsAwardedHalf: number;
    avgResponseSec: number;
    totalPassSteals: number;
    totalUndos: number;
    totalReopens: number;
    durationMinutes: number;
  };
  superlatives: {
    champion: string;
    fastestStrike: string;
    accuracyAce: string;
    stealMonarch: string;
    longestStreak: string;
  };
}

function escHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtIsoDisplay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function fmtTimeOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function pickPrompt(q: QuestionRecord | undefined, lang: LanguageCode): string {
  if (!q) return '—';
  return (q.prompt[lang] && q.prompt[lang]!.trim()) || q.prompt.mr || q.prompt.en || q.prompt.hi || q.id;
}

function pickOfficialAnswer(q: QuestionRecord | undefined, lang: LanguageCode): string {
  if (!q) return '—';
  const disp = q.secretPayload?.officialAnswerDisplay;
  if (disp) {
    const s = (disp[lang] && disp[lang]!.trim()) || disp.mr || disp.en || disp.hi;
    if (s) return s;
  }
  const correctIds = q.secretPayload?.correctOptionIds || [];
  if (correctIds.length > 0 && q.options?.length) {
    return correctIds
      .map((cid) => {
        const opt = q.options.find((o) => o.optionId === cid);
        if (!opt) return cid;
        const lbl = (opt.label[lang] && opt.label[lang]!.trim()) || opt.label.mr || opt.label.en || '';
        return `${opt.displayKey}: ${lbl}`;
      })
      .join(', ');
  }
  return q.secretPayload?.acceptedTexts?.[0] || '—';
}

export function computeCommitteeReportBundle(
  quiz: StoredQuizRecord,
  questionLibrary: QuestionRecord[] = [],
  lang: LanguageCode = 'en'
): CommitteeReportDataBundle {
  const generatedAtIso = new Date().toISOString();
  const auditEvents = resolveOrSynthesizeAuditLog(quiz);
  const chainVerification = verifyAuditChain(auditEvents);
  const exceptionEvents = auditEvents.filter((e) => e.severity === 'EXCEPTION');

  const qById = new Map<string, QuestionRecord>();
  for (const q of questionLibrary) qById.set(q.id, q);
  for (const q of quiz.questions || []) qById.set(q.id, q);

  const teams = quiz.teams || [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const rounds = quiz.rounds || [];
  const roundById = new Map(rounds.map((r) => [r.id, r]));
  const attempts = quiz.attemptLog || [];
  const fixtureSlots = quiz.fixtureSlots || [];

  const getScore = (tid: string): number => {
    if (typeof quiz.teamScores?.[tid] === 'number') return quiz.teamScores[tid];
    return attempts.filter((a) => a.teamId === tid).reduce((s, a) => s + a.deltaHalfPoints, 0);
  };

  const prizeForRank = (rank: number): string => {
    const p = quiz.prizeDetails;
    if (!p) return rank === 1 ? '1st Prize' : rank === 2 ? '2nd Prize' : rank === 3 ? '3rd Prize' : '—';
    if (rank === 1) return p.first || '1st Prize';
    if (rank === 2) return p.second || '2nd Prize';
    if (rank === 3) return p.third || '3rd Prize';
    return p.consolation || '—';
  };

  // Compute Team Standings using authoritative Finale-first ranking for RESET_PER_ROUND tournaments!
  const rankedOrder = computeTournamentStandingsOrder(quiz);
  const rankByTeamId = new Map(rankedOrder.map((r) => [r.teamId, r]));
  const rawStandings = teams.map((t) => {
    const tAtt = attempts.filter((a) => a.teamId === t.id);
    const tCor = tAtt.filter((a) => a.outcome === 'CORRECT');
    const tTimed = tAtt.filter((a) => a.responseSec > 0);
    let cur = 0;
    let bestStreak = 0;
    for (const a of tAtt) {
      if (a.outcome === 'CORRECT') {
        cur += 1;
        if (cur > bestStreak) bestStreak = cur;
      } else {
        cur = 0;
      }
    }
    const authRank = rankByTeamId.get(t.id);
    return {
      team: t,
      scoreHalfPoints: authRank?.isFinalist ? authRank.stageScoreHalf : getScore(t.id),
      attempts: tAtt.length,
      correct: tCor.length,
      accuracyPct: tAtt.length > 0 ? Math.round((tCor.length / tAtt.length) * 100) : null,
      avgSpeedSec: tTimed.length > 0 ? Number((tTimed.reduce((s, a) => s + a.responseSec, 0) / tTimed.length).toFixed(1)) : null,
      bestStreak,
      passSteals: tCor.filter((a) => a.isPassed).length,
      authRankNum: authRank?.rank ?? 999,
    };
  });
  rawStandings.sort(
    (a, b) =>
      a.authRankNum - b.authRankNum ||
      b.scoreHalfPoints - a.scoreHalfPoints ||
      (b.accuracyPct ?? 0) - (a.accuracyPct ?? 0)
  );

  const standings: TeamStandingSummaryRow[] = rawStandings.map((r, idx) => {
    const rank = r.authRankNum < 999 ? r.authRankNum : idx + 1;
    return {
      team: r.team,
      scoreHalfPoints: r.scoreHalfPoints,
      attempts: r.attempts,
      correct: r.correct,
      accuracyPct: r.accuracyPct,
      avgSpeedSec: r.avgSpeedSec,
      bestStreak: r.bestStreak,
      passSteals: r.passSteals,
      rank,
      prizeLabel: prizeForRank(rank),
    };
  });

  // Round & Match Progression Matrix
  const roundMatches: RoundMatchSummaryRow[] = [];
  for (const r of rounds) {
    const rTitle = (r.title[lang] && r.title[lang]!.trim()) || r.title.en || r.title.mr || `Round ${r.index}`;
    if (r.matches && r.matches.length > 0) {
      for (const m of r.matches) {
        const participants = (m.participantSlotIds || []).map((sid) => resolveSlotDisplayLabel(sid, fixtureSlots, teams));
        const tableAssignments = (m.participantSlotIds || []).map((sid) => {
          const tbl = m.seatMapBySlot?.[sid];
          const lbl = resolveSlotDisplayLabel(sid, fixtureSlots, teams);
          return tbl ? `T${tbl}: ${lbl}` : lbl;
        });
        const advancingTeams = (m.advancingSlotIds || []).map((sid) => resolveSlotDisplayLabel(sid, fixtureSlots, teams));
        roundMatches.push({
          roundIndex: r.index,
          roundTitle: rTitle,
          roundMode: r.mode,
          matchTitle: m.title || `Match ${m.index}`,
          matchStatus: m.status || 'PENDING',
          participants,
          tableAssignments,
          advancingTeams,
          questionsCount: m.questionIds?.length || 0,
        });
      }
    } else {
      roundMatches.push({
        roundIndex: r.index,
        roundTitle: rTitle,
        roundMode: r.mode,
        matchTitle: 'Main Stage',
        matchStatus: quiz.status === 'COMPLETED' ? 'COMPLETED' : 'LIVE',
        participants: teams.map((t) => t.teamName),
        tableAssignments: teams.map((t, i) => `T${i + 1}: ${t.teamName}`),
        advancingTeams: [],
        questionsCount: r.questionIds?.length || 0,
      });
    }
  }

  // Question-by-Question Item Analysis (with Match & Subround provenance!)
  const itemAnalysis: ItemAnalysisRow[] = attempts.map((att, idx) => {
    const q = qById.get(att.questionId);
    const r = att.roundId ? roundById.get(att.roundId) : undefined;
    const m = r?.matches?.find((mt) => mt.id === att.matchId);
    const sr = findSubroundForQuestion(r, m, att.questionId);
    const t = teamById.get(att.teamId);
    const meta = getQuestionTypeMeta(q?.typeId || 'MCQ_SINGLE');
    return {
      index: idx + 1,
      roundTitle: r ? r.title[lang] || r.title.en || r.title.mr || `R${r.index}` : 'R1',
      matchTitle: m?.title,
      subroundTitle: sr ? sr.title?.[lang] || sr.title?.en || sr.title?.mr || `SR${sr.index}` : undefined,
      isBuzzer: isQuestionBuzzerInMatch(r, m, att.questionId),
      questionId: att.questionId,
      promptText: pickPrompt(q, lang),
      subject: (q?.subjectTag || q?.tags?.[0] || 'General Knowledge').trim(),
      difficulty: q?.difficulty || 'MEDIUM',
      formatLabel: meta.shortLabel || meta.label,
      teamName: t?.teamName || att.teamId,
      isPassed: att.isPassed,
      responseSec: att.responseSec || 0,
      outcome: att.outcome,
      deltaHalfPoints: att.deltaHalfPoints,
      submittedAnswerText: att.submittedAnswerText,
      officialAnswerText: pickOfficialAnswer(q, lang),
    };
  });

  // Subround Breakdown Aggregation across all rounds defining explicit subrounds
  const subroundBreakdown: SubroundSummaryBreakdownRow[] = [];
  for (const r of rounds) {
    if (!hasExplicitSubrounds(r)) continue;
    for (const sr of r.subrounds || []) {
      const srTitle = sr.title?.[lang] || sr.title?.en || sr.title?.mr || `Subround ${sr.index}`;
      const srQIds = new Set<string>();
      for (const m of r.matches || []) {
        for (const qid of m.subroundQuestionIds?.[sr.id] || []) srQIds.add(qid);
      }
      const srAtts = attempts.filter((a) => a.subroundId === sr.id || srQIds.has(a.questionId));
      const srCor = srAtts.filter((a) => a.outcome === 'CORRECT').length;
      const srTimed = srAtts.filter((a) => a.responseSec > 0);
      const netPointsHalf = srAtts.reduce((s, a) => s + a.deltaHalfPoints, 0);
      const penaltiesHalf = srAtts.reduce((s, a) => s + (a.deltaHalfPoints < 0 ? a.deltaHalfPoints : 0), 0);
      subroundBreakdown.push({
        roundIndex: r.index,
        subroundIndex: sr.index,
        subroundTitle: srTitle,
        mode: sr.mode,
        totalQuestions: srQIds.size,
        attempts: srAtts.length,
        correct: srCor,
        accPct: srAtts.length > 0 ? Math.round((srCor / srAtts.length) * 100) : 0,
        avgSpeedSec:
          srTimed.length > 0
            ? Number((srTimed.reduce((s, a) => s + a.responseSec, 0) / srTimed.length).toFixed(1))
            : 0,
        netPointsHalf,
        penaltiesHalf,
      });
    }
  }

  // Subject, Difficulty & Format Breakdowns
  const subjMap = new Map<string, { total: number; correct: number }>();
  const fmtMap = new Map<string, { total: number; correct: number }>();
  for (const row of itemAnalysis) {
    const s = subjMap.get(row.subject) || { total: 0, correct: 0 };
    s.total += 1;
    if (row.outcome === 'CORRECT') s.correct += 1;
    subjMap.set(row.subject, s);

    const f = fmtMap.get(row.formatLabel) || { total: 0, correct: 0 };
    f.total += 1;
    if (row.outcome === 'CORRECT') f.correct += 1;
    fmtMap.set(row.formatLabel, f);
  }
  const subjectBreakdown = [...subjMap.entries()]
    .map(([subject, st]) => ({ subject, ...st, accPct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
  const formatBreakdown = [...fmtMap.entries()]
    .map(([format, st]) => ({ format, ...st, accPct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
  const difficultyBreakdown = (['EASY', 'MEDIUM', 'HARD'] as const).map((level) => {
    const rows = itemAnalysis.filter((r) => r.difficulty === level);
    const correct = rows.filter((r) => r.outcome === 'CORRECT').length;
    return { level, total: rows.length, correct, accPct: rows.length > 0 ? Math.round((correct / rows.length) * 100) : 0 };
  });

  // KPIs & Superlatives
  const uniqueSchools = new Set(teams.map((t) => (t.schoolName || '').trim()).filter(Boolean)).size;
  const totalStudents = teams.reduce((s, t) => s + (t.members?.length || 0), 0);
  const correctAttempts = attempts.filter((a) => a.outcome === 'CORRECT');
  const overallAccPct = attempts.length > 0 ? Math.round((correctAttempts.length / attempts.length) * 100) : 0;
  const totalPointsAwardedHalf = attempts.reduce((s, a) => s + Math.max(0, a.deltaHalfPoints), 0);
  const avgResponseSec =
    attempts.length > 0 ? Number((attempts.reduce((s, a) => s + (a.responseSec || 0), 0) / attempts.length).toFixed(1)) : 0;
  const totalPassSteals = correctAttempts.filter((a) => a.isPassed).length;
  const totalUndos = auditEvents.filter((e) => e.actionType === 'SCORE_UNDONE').length;
  const totalReopens = auditEvents.filter((e) => e.actionType === 'QUIZ_REOPENED').length;

  let durationMinutes = 0;
  if (auditEvents.length >= 2) {
    const t0 = Date.parse(auditEvents[0].timestampIso);
    const t1 = Date.parse(auditEvents[auditEvents.length - 1].timestampIso);
    if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 >= t0) {
      durationMinutes = Math.max(1, Math.round((t1 - t0) / 60_000));
    }
  }

  const fastestAtt = [...correctAttempts].filter((a) => a.responseSec > 0).sort((a, b) => a.responseSec - b.responseSec)[0];
  const accAce = [...standings].filter((s) => s.accuracyPct !== null).sort((a, b) => (b.accuracyPct || 0) - (a.accuracyPct || 0))[0];
  const stealKing = [...standings].sort((a, b) => b.passSteals - a.passSteals)[0];
  const streakKing = [...standings].sort((a, b) => b.bestStreak - a.bestStreak)[0];

  return {
    quiz,
    generatedAtIso,
    auditEvents,
    exceptionEvents,
    chainVerification,
    standings,
    roundMatches,
    itemAnalysis,
    subjectBreakdown,
    subroundBreakdown,
    difficultyBreakdown,
    formatBreakdown,
    kpis: {
      uniqueSchools,
      totalTeams: teams.length,
      totalStudents,
      totalRounds: rounds.length,
      totalMatches: roundMatches.length,
      totalQuestionsPrepared: quiz.questions?.length || 0,
      totalAttempts: attempts.length,
      overallAccPct,
      totalPointsAwardedHalf,
      avgResponseSec,
      totalPassSteals,
      totalUndos,
      totalReopens,
      durationMinutes,
    },
    superlatives: {
      champion: standings[0] ? `${standings[0].team.teamName} (${formatScoreHalfPoints(standings[0].scoreHalfPoints, false)} pts)` : '—',
      fastestStrike: fastestAtt ? `${teamById.get(fastestAtt.teamId)?.teamName || fastestAtt.teamId} (${fastestAtt.responseSec}s)` : '—',
      accuracyAce: accAce ? `${accAce.team.teamName} (${accAce.accuracyPct}%)` : '—',
      stealMonarch: stealKing && stealKing.passSteals > 0 ? `${stealKing.team.teamName} (${stealKing.passSteals} steals)` : '—',
      longestStreak: streakKing && streakKing.bestStreak > 0 ? `${streakKing.team.teamName} (${streakKing.bestStreak} in a row)` : '—',
    },
  };
}

function buildSvgBarChart(
  title: string,
  items: Array<{ label: string; pct: number; rightText: string }>,
  accentHex = '#8F6532'
): string {
  if (items.length === 0) return '';
  const rowH = 30;
  const h = 36 + items.length * rowH + 12;
  const rowsSvg = items
    .slice(0, 8)
    .map((it, idx) => {
      const y = 34 + idx * rowH;
      const barW = Math.max(4, Math.round((Math.min(100, Math.max(0, it.pct)) / 100) * 280));
      return `
        <text x="0" y="${y + 15}" font-size="11.5" font-weight="600" fill="#1E293B">${escHtml(it.label.slice(0, 26))}</text>
        <rect x="180" y="${y + 4}" width="280" height="14" rx="7" fill="#E2E8F0" />
        <rect x="180" y="${y + 4}" width="${barW}" height="14" rx="7" fill="${accentHex}" />
        <text x="472" y="${y + 15}" font-size="11" font-family="JetBrains Mono, monospace" font-weight="700" fill="#334155">${escHtml(it.rightText)}</text>
      `;
    })
    .join('');

  return `
    <div style="border:1px solid #CBD5E1;border-radius:8px;padding:12px 14px;background:#FAFAFA;break-inside:avoid;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin-bottom:6px;">${escHtml(title)}</div>
      <svg viewBox="0 0 560 ${h}" width="100%" style="max-height:260px;display:block;" xmlns="http://www.w3.org/2000/svg">
        ${rowsSvg}
      </svg>
    </div>
  `;
}

/**
 * Generates an A4 print-ready, ink-friendly, self-contained HTML dossier for any of the 4 Committee Report types.
 */
export function buildCommitteeReportHtml(
  bundle: CommitteeReportDataBundle,
  reportType: CommitteeReportType,
  options: CommitteeReportOptions
): string {
  const { quiz, chainVerification, standings, roundMatches, itemAnalysis, auditEvents, exceptionEvents, kpis, superlatives } = bundle;
  const lang = options.language;
  const useDev = lang === 'en' ? false : options.useDevanagariNumerals;
  const fn = (v: number | string) => formatNumerals(String(v), useDev);
  const fp = (half: number) => formatScoreHalfPoints(half, useDev);

  const reportTitles: Record<CommitteeReportType, Record<LanguageCode, string>> = {
    AUDIT_REPORT: {
      mr: 'अधिकृत स्पर्धा लेखापरीक्षण अहवाल (Official Quiz Audit Report)',
      hi: 'आधिकारिक क्विज़ ऑडिट रिपोर्ट (Official Quiz Audit Report)',
      en: 'Official Quiz Conduction Audit Report',
    },
    SUMMARY_REPORT: {
      mr: 'शाळा समिती कार्यकारी सारांश अहवाल (Executive Summary Report)',
      hi: 'विद्यालय समिति कार्यकारी सारांश रिपोर्ट (Executive Summary Report)',
      en: 'Executive School Committee Summary Report',
    },
    ITEM_ANALYSIS_REPORT: {
      mr: 'प्रश्ननिहाय शैक्षणिक विश्लेषण अहवाल (Item Analysis Report)',
      hi: 'प्रश्न-वार शैक्षणिक विश्लेषण रिपोर्ट (Item Analysis Report)',
      en: 'Question-by-Question Item Analysis Report',
    },
    FAIRNESS_CERTIFICATE: {
      mr: 'निष्पक्षता व अखंडता प्रमाणपत्र (Fairness & Integrity Certificate)',
      hi: 'निष्पक्षता एवं अखंडता प्रमाणपत्र (Fairness & Integrity Certificate)',
      en: 'Quiz Integrity & Fairness Clearance Certificate',
    },
  };

  const titleText = reportTitles[reportType][lang] || reportTitles[reportType].en;
  const logoHtml =
    options.includeSchoolLogo && quiz.stageBranding?.schoolLogoUrl
      ? `<img src="${escHtml(quiz.stageBranding.schoolLogoUrl)}" alt="School Emblem" style="width:62px;height:62px;border-radius:50%;object-fit:cover;border:2px solid #8F6532;" />`
      : '';
  const tributeName =
    lang === 'mr' ? 'कै. डॉ. पांडुरंग नावंदर' : lang === 'hi' ? 'स्व. डॉ. पांडुरंग नावंदर' : 'Late Dr. Pandurang Navandar';
  const tributeHtml =
    options.includePresidentTribute && quiz.stageBranding?.presidentPortraitUrl
      ? `<div style="text-align:right;display:flex;align-items:center;gap:8px;">
           <div style="font-size:10.5px;color:#475569;font-weight:600;">${escHtml(tributeName)}</div>
           <img src="${escHtml(quiz.stageBranding.presidentPortraitUrl)}" alt="Tribute" style="width:52px;height:52px;border-radius:50%;object-fit:cover;border:1.5px solid #8F6532;" />
         </div>`
      : '';

  const integrityBadge = chainVerification.valid
    ? chainVerification.reconstructedCount > 0
      ? `<span class="badge warn">Reconstructed from Attempt Log · ${fn(chainVerification.totalEvents)} Events · SHA-256 Valid</span>`
      : `<span class="badge ok">✓ Tamper-Evident SHA-256 Chain Verified · ${fn(chainVerification.totalEvents)} Events</span>`
    : `<span class="badge bad">⚠ Integrity Warning: Chain Broken at Seq #${chainVerification.brokenAtSeq}</span>`;

  const officialsHtml = (quiz.officials || []).length
    ? (quiz.officials || []).map((o) => `<strong>${escHtml(o.role)}:</strong> ${escHtml(o.name)}`).join(' &nbsp;|&nbsp; ')
    : 'Primary Quiz Conductor';

  const headerBlock = `
    <header class="doc-header">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
        <div style="display:flex;align-items:center;gap:14px;">
          ${logoHtml}
          <div>
            <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#8F6532;">${escHtml(quiz.organizationName)}</div>
            <h1 style="margin:2px 0;font-size:20px;font-weight:800;color:#0F172A;">${escHtml(titleText)}</h1>
            <div style="font-size:12.5px;color:#334155;font-weight:600;">${escHtml(quiz.title)} · ${fn(quiz.year)}${quiz.venue ? ` · ${escHtml(quiz.venue)}` : ''}</div>
          </div>
        </div>
        ${tributeHtml}
      </div>
      <div class="meta-bar">
        <div><strong>Quiz ID:</strong> <span class="mono">${escHtml(quiz.id)}</span></div>
        <div><strong>Status:</strong> ${escHtml(quiz.status || 'OPEN')}</div>
        <div><strong>Event Date:</strong> ${escHtml(quiz.eventStartDate || String(quiz.year))}</div>
        <div><strong>Generated:</strong> ${escHtml(fmtIsoDisplay(bundle.generatedAtIso))}</div>
      </div>
      <div style="margin-top:8px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
        <div style="font-size:11.5px;color:#334155;">${officialsHtml}</div>
        <div>${integrityBadge}</div>
      </div>
    </header>
  `;

  const signatoriesBlock = `
    <section class="sign-block">
      ${options.customRemarks?.trim() ? `<div class="remarks-box"><strong>Committee Remarks / Notes:</strong> ${escHtml(options.customRemarks.trim())}</div>` : ''}
      <div class="sign-grid">
        ${(options.signatories.length > 0
          ? options.signatories
          : [
              { name: 'Quiz Conductor', role: 'Conducting Officer' },
              { name: 'Chief Scorer', role: 'Score Verification' },
              { name: 'Committee Observer', role: 'School Management' },
              { name: 'Principal / President', role: 'Final Approval' },
            ]
        )
          .map(
            (sig) => `
          <div class="sign-cell">
            <div class="sign-line"></div>
            <div class="sign-name">${escHtml(sig.name)}</div>
            <div class="sign-role">${escHtml(sig.role)}</div>
          </div>`
          )
          .join('')}
      </div>
      <div class="doc-footer">
        <span>PrashnaManjusha Official Governance Archive · Head Hash: <span class="mono">${escHtml(chainVerification.headHash.slice(0, 16))}…</span></span>
        <span>Generated offline · Verified Print Edition</span>
      </div>
    </section>
  `;

  let bodyHtml = '';

  if (reportType === 'AUDIT_REPORT') {
    bodyHtml = `
      <section class="kpi-grid">
        <div class="kpi"><div class="kpi-l">Total Audit Events</div><div class="kpi-v">${fn(auditEvents.length)}</div></div>
        <div class="kpi"><div class="kpi-l">Scored Attempts</div><div class="kpi-v">${fn(kpis.totalAttempts)}</div></div>
        <div class="kpi"><div class="kpi-l">Score Undos / Reversals</div><div class="kpi-v" style="color:${kpis.totalUndos > 0 ? '#B45309' : '#047857'}">${fn(kpis.totalUndos)}</div></div>
        <div class="kpi"><div class="kpi-l">Exceptions / Overrides</div><div class="kpi-v" style="color:${exceptionEvents.length > 0 ? '#B91C1C' : '#047857'}">${fn(exceptionEvents.length)}</div></div>
        <div class="kpi"><div class="kpi-l">Pass / Bounce Steals</div><div class="kpi-v">${fn(kpis.totalPassSteals)}</div></div>
        <div class="kpi"><div class="kpi-l">Session Duration</div><div class="kpi-v">${fn(kpis.durationMinutes)} min</div></div>
      </section>

      <h2>1. Exceptions, Score Reversals &amp; Governance Alerts</h2>
      ${
        exceptionEvents.length === 0
          ? `<div class="callout-ok">✓ Zero exceptions, score reversals, or post-completion reopens occurred during this quiz session.</div>`
          : `<table>
              <thead><tr><th>Seq</th><th>Timestamp</th><th>Actor (Role)</th><th>Action</th><th>Team</th><th>Score Δ</th><th>Details &amp; Reason</th></tr></thead>
              <tbody>
                ${exceptionEvents
                  .map(
                    (ev) => `
                  <tr class="row-exc">
                    <td class="mono">#${fn(ev.seq)}</td>
                    <td class="mono">${escHtml(fmtTimeOnly(ev.timestampIso))}</td>
                    <td><strong>${escHtml(ev.actorName)}</strong> <span class="pill">${escHtml(ev.actorRole)}</span></td>
                    <td><span class="mono">${escHtml(ev.actionType)}</span></td>
                    <td>${escHtml(ev.teamLabel || '—')}</td>
                    <td class="mono">${ev.deltaHalfPoints !== undefined ? `${ev.deltaHalfPoints >= 0 ? '+' : ''}${fp(ev.deltaHalfPoints)}` : '—'}</td>
                    <td>${escHtml(ev.summary)}${ev.reason ? `<br/><em>Reason: ${escHtml(ev.reason)}</em>` : ''}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
      }

      ${
        options.includeFullAuditLedger
          ? `
        <h2>2. Complete Chronological Conduction Audit Ledger (${fn(auditEvents.length)} Events)</h2>
        <table>
          <thead>
            <tr>
              <th>Seq</th>
              <th>Timestamp</th>
              <th>Actor &amp; Role</th>
              <th>Round / Match / Q#</th>
              <th>Action</th>
              <th>Team</th>
              <th>Score (Before → After)</th>
              <th>Event Summary &amp; Hash</th>
            </tr>
          </thead>
          <tbody>
            ${auditEvents
              .map(
                (ev) => `
              <tr class="${ev.severity === 'EXCEPTION' ? 'row-exc' : ''}">
                <td class="mono">#${fn(ev.seq)}</td>
                <td class="mono">${escHtml(fmtTimeOnly(ev.timestampIso))}</td>
                <td>${escHtml(ev.actorName)}<br/><span class="muted">${escHtml(ev.actorRole)}</span></td>
                <td>${escHtml([ev.roundLabel, ev.matchLabel, ev.subroundLabel, ev.questionLabel].filter(Boolean).join(' · ') || '—')}</td>
                <td class="mono" style="font-size:10px;">${escHtml(ev.actionType)}</td>
                <td>${escHtml(ev.teamLabel || '—')}</td>
                <td class="mono">${
                  ev.scoreBeforeHalf !== undefined && ev.scoreAfterHalf !== undefined
                    ? `${fp(ev.scoreBeforeHalf)} → <strong>${fp(ev.scoreAfterHalf)}</strong> (${ev.deltaHalfPoints! >= 0 ? '+' : ''}${fp(ev.deltaHalfPoints!)})`
                    : '—'
                }</td>
                <td>${escHtml(ev.summary)}<div class="muted mono" style="font-size:9px;">sha256:${escHtml(ev.eventHash.slice(0, 12))}</div></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
          : ''
      }
    `;
  } else if (reportType === 'SUMMARY_REPORT') {
    const subjChart = options.includeSvgCharts
      ? buildSvgBarChart(
          'Subject-Wise Accuracy (%)',
          bundle.subjectBreakdown.map((s) => ({ label: s.subject, pct: s.accPct, rightText: `${fn(s.accPct)}% (${fn(s.correct)}/${fn(s.total)})` })),
          '#8F6532'
        )
      : '';
    const diffChart = options.includeSvgCharts
      ? buildSvgBarChart(
          'Difficulty Mastery (Easy · Medium · Hard)',
          bundle.difficultyBreakdown.map((d) => ({ label: d.level, pct: d.accPct, rightText: `${fn(d.accPct)}% (${fn(d.correct)}/${fn(d.total)})` })),
          '#2B4A78'
        )
      : '';

    bodyHtml = `
      <section class="kpi-grid">
        <div class="kpi"><div class="kpi-l">Schools Represented</div><div class="kpi-v">${fn(kpis.uniqueSchools)}</div></div>
        <div class="kpi"><div class="kpi-l">Participating Teams</div><div class="kpi-v">${fn(kpis.totalTeams)}</div></div>
        <div class="kpi"><div class="kpi-l">Total Students</div><div class="kpi-v">${fn(kpis.totalStudents)}</div></div>
        <div class="kpi"><div class="kpi-l">Rounds · Matches</div><div class="kpi-v">${fn(kpis.totalRounds)} · ${fn(kpis.totalMatches)}</div></div>
        <div class="kpi"><div class="kpi-l">Overall Accuracy</div><div class="kpi-v">${fn(kpis.overallAccPct)}%</div></div>
        <div class="kpi"><div class="kpi-l">Total Points Awarded</div><div class="kpi-v">${fp(kpis.totalPointsAwardedHalf)}</div></div>
      </section>

      <h2>1. Official Winners, Podium &amp; Prize Allocation</h2>
      <table>
        <thead><tr><th>Rank</th><th>Team Name</th><th>School / Institution</th><th>Student Members</th><th>Score</th><th>Award / Prize</th></tr></thead>
        <tbody>
          ${standings
            .slice(0, 4)
            .map(
              (s) => `
            <tr class="${s.rank === 1 ? 'row-gold' : ''}">
              <td class="mono"><strong>#${fn(s.rank)}</strong></td>
              <td><strong>${escHtml(s.team.teamName)}</strong></td>
              <td>${escHtml(s.team.schoolName)}</td>
              <td>${escHtml((s.team.members || []).map((m) => m.fullName).join(', ') || '—')}</td>
              <td class="mono"><strong>${fp(s.scoreHalfPoints)} pts</strong></td>
              <td>${escHtml(s.prizeLabel)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <h2>2. Stage Highlights &amp; Superlative Honors</h2>
      <div class="super-grid">
        <div><strong>🏆 Grand Champion:</strong> ${escHtml(superlatives.champion)}</div>
        <div><strong>⚡ Fastest Strike:</strong> ${escHtml(superlatives.fastestStrike)}</div>
        <div><strong>🎯 Accuracy Ace:</strong> ${escHtml(superlatives.accuracyAce)}</div>
        <div><strong>🦅 Steal Monarch:</strong> ${escHtml(superlatives.stealMonarch)}</div>
        <div><strong>🔥 Longest Streak:</strong> ${escHtml(superlatives.longestStreak)}</div>
        <div><strong>⏱ Avg Response:</strong> ${fn(kpis.avgResponseSec)}s</div>
      </div>

      ${
        options.includeSvgCharts && (subjChart || diffChart)
          ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0;">${subjChart}${diffChart}</div>`
          : ''
      }

      ${
        bundle.subroundBreakdown.length > 0
          ? `
        <h2>Subround Performance Breakdown (Objective · Subjective · Buzzer)</h2>
        ${
          options.includeSvgCharts
            ? buildSvgBarChart(
                'Subround Accuracy Comparison (%)',
                bundle.subroundBreakdown.map((sb) => ({
                  label: `R${sb.roundIndex} · ${sb.subroundTitle}`,
                  pct: sb.accPct,
                  rightText: `${fn(sb.accPct)}% (${fn(sb.correct)}/${fn(sb.attempts)})`,
                })),
                '#1F6345'
              )
            : ''
        }
        <table>
          <thead><tr><th>Round</th><th>Subround</th><th>Mode</th><th>Qs</th><th>Attempts</th><th>Accuracy</th><th>Avg Speed</th><th>Net Pts</th><th>Penalties</th></tr></thead>
          <tbody>
            ${bundle.subroundBreakdown
              .map(
                (sb) => `
              <tr>
                <td class="mono">R${fn(sb.roundIndex)}</td>
                <td><strong>${escHtml(sb.subroundTitle)}</strong></td>
                <td class="mono" style="font-size:10px;">${escHtml(sb.mode)}</td>
                <td class="mono">${fn(sb.totalQuestions)}</td>
                <td class="mono">${fn(sb.attempts)}</td>
                <td class="mono">${fn(sb.accPct)}%</td>
                <td class="mono">${fn(sb.avgSpeedSec)}s</td>
                <td class="mono"><strong>${fp(sb.netPointsHalf)}</strong></td>
                <td class="mono" style="color:${sb.penaltiesHalf < 0 ? '#B91C1C' : '#64748B'}">${sb.penaltiesHalf < 0 ? fp(sb.penaltiesHalf) : '0'}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
          : ''
      }

      <h2>3. Round-by-Round &amp; Match Progression Summary</h2>
      <table>
        <thead><tr><th>Round</th><th>Match</th><th>Mode</th><th>Status</th><th>Stage Tables &amp; Participants</th><th>Advancing Winners</th></tr></thead>
        <tbody>
          ${roundMatches
            .map(
              (rm) => `
            <tr>
              <td><strong>R${fn(rm.roundIndex)}</strong> · ${escHtml(rm.roundTitle)}</td>
              <td>${escHtml(rm.matchTitle)}</td>
              <td class="mono" style="font-size:10px;">${escHtml(rm.roundMode)}</td>
              <td>${escHtml(rm.matchStatus)}</td>
              <td>${escHtml(rm.tableAssignments.join(' · ') || '—')}</td>
              <td>${escHtml(rm.advancingTeams.join(', ') || '—')}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <h2>4. Complete Participating Teams, Students &amp; Performance Directory</h2>
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Team &amp; School</th>
            <th>Students</th>
            ${options.includePocContacts ? '<th>Teacher / POC Contact</th>' : ''}
            <th>Score</th>
            <th>Accuracy</th>
            <th>Avg Speed</th>
            <th>Streak</th>
          </tr>
        </thead>
        <tbody>
          ${standings
            .map((s) => {
              const poc = s.team.pocs?.[0]
                ? `${s.team.pocs[0].name} (${s.team.pocs[0].mobile})`
                : s.team.contactTeacher
                  ? `${s.team.contactTeacher}${s.team.contactPhone ? ` (${s.team.contactPhone})` : ''}`
                  : '—';
              return `
                <tr>
                  <td class="mono">#${fn(s.rank)}</td>
                  <td><strong>${escHtml(s.team.teamName)}</strong><br/><span class="muted">${escHtml(s.team.schoolName)}</span></td>
                  <td>${escHtml((s.team.members || []).map((m) => m.fullName).join(', ') || '—')}</td>
                  ${options.includePocContacts ? `<td>${escHtml(poc)}</td>` : ''}
                  <td class="mono"><strong>${fp(s.scoreHalfPoints)}</strong></td>
                  <td class="mono">${s.accuracyPct !== null ? `${fn(s.accuracyPct)}%` : '—'}</td>
                  <td class="mono">${s.avgSpeedSec !== null ? `${fn(s.avgSpeedSec)}s` : '—'}</td>
                  <td class="mono">${fn(s.bestStreak)}</td>
                </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    `;
  } else if (reportType === 'ITEM_ANALYSIS_REPORT') {
    bodyHtml = `
      <h2>Question-by-Question Academic Item Analysis (${fn(itemAnalysis.length)} Attempts)</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Round</th>
            <th>Subject · Diff · Format</th>
            <th>Question Prompt</th>
            <th>Team</th>
            <th>Outcome &amp; Pts</th>
            <th>Time</th>
            <th>Submitted / Official Answer</th>
          </tr>
        </thead>
        <tbody>
          ${itemAnalysis
            .map(
              (row) => `
            <tr>
              <td class="mono">${fn(row.index)}</td>
              <td>${escHtml([row.roundTitle, row.matchTitle, row.subroundTitle].filter(Boolean).join(' · '))}${row.isBuzzer ? '<br/><span class="pill">⚡ Buzzer</span>' : ''}</td>
              <td><strong>${escHtml(row.subject)}</strong><br/><span class="muted">${escHtml(row.difficulty)} · ${escHtml(row.formatLabel)}</span></td>
              <td>${escHtml(row.promptText)}</td>
              <td>${escHtml(row.teamName)}${row.isPassed ? '<br/><span class="pill">Pass/Bounce</span>' : ''}</td>
              <td class="mono" style="color:${row.outcome === 'CORRECT' ? '#047857' : '#B91C1C'}"><strong>${escHtml(row.outcome)}</strong><br/>${row.deltaHalfPoints >= 0 ? '+' : ''}${fp(row.deltaHalfPoints)} pts</td>
              <td class="mono">${fn(row.responseSec)}s</td>
              <td>${row.submittedAnswerText ? `<em>Team:</em> ${escHtml(row.submittedAnswerText)}<br/>` : ''}<strong>Key:</strong> ${escHtml(row.officialAnswerText)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  } else {
    // FAIRNESS_CERTIFICATE (1-Page Clearance Sheet)
    bodyHtml = `
      <div style="border:2px solid #8F6532;border-radius:10px;padding:18px 20px;margin:14px 0;background:#FFFDF8;">
        <h2 style="margin-top:0;border:none;color:#8F6532;">Official Integrity &amp; Fairness Certification</h2>
        <p style="font-size:13px;line-height:1.65;color:#1E293B;">
          This certifies that <strong>${escHtml(quiz.title)}</strong> organized by <strong>${escHtml(quiz.organizationName)}</strong>
          was conducted on PrashnaManjusha with cryptographic audit tracking. All ${fn(auditEvents.length)} recorded conduction events
          have been verified against the SHA-256 chain (Head Hash: <span class="mono">${escHtml(chainVerification.headHash.slice(0, 24))}…</span>).
        </p>
        <section class="kpi-grid" style="margin-top:12px;">
          <div class="kpi"><div class="kpi-l">Hash Chain Status</div><div class="kpi-v" style="font-size:14px;color:${chainVerification.valid ? '#047857' : '#B91C1C'}">${chainVerification.valid ? 'VERIFIED ✓' : 'BROKEN ⚠'}</div></div>
          <div class="kpi"><div class="kpi-l">Total Score Undos</div><div class="kpi-v">${fn(kpis.totalUndos)}</div></div>
          <div class="kpi"><div class="kpi-l">Post-Completion Reopens</div><div class="kpi-v">${fn(kpis.totalReopens)}</div></div>
          <div class="kpi"><div class="kpi-l">Certified Teams</div><div class="kpi-v">${fn(kpis.totalTeams)}</div></div>
        </section>
      </div>

      <h2>Certified Final Top 3 Standings</h2>
      <table>
        <thead><tr><th>Rank</th><th>Team Name</th><th>School</th><th>Final Score</th><th>Prize / Honor</th></tr></thead>
        <tbody>
          ${standings
            .slice(0, 3)
            .map(
              (s) => `
            <tr class="${s.rank === 1 ? 'row-gold' : ''}">
              <td class="mono"><strong>#${fn(s.rank)}</strong></td>
              <td><strong>${escHtml(s.team.teamName)}</strong></td>
              <td>${escHtml(s.team.schoolName)}</td>
              <td class="mono"><strong>${fp(s.scoreHalfPoints)} pts</strong></td>
              <td>${escHtml(s.prizeLabel)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  return `<!DOCTYPE html>
<html lang="${escHtml(lang)}">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(titleText)} — ${escHtml(quiz.title)}</title>
  <style>
    @page { size: A4 portrait; margin: 13mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 20px 24px;
      font-family: 'Inter', 'Anek Devanagari', 'Segoe UI', sans-serif;
      color: #0F172A; background: #FFFFFF; font-size: 11.5px; line-height: 1.45;
    }
    .mono { font-family: 'JetBrains Mono', 'Consolas', monospace; }
    .muted { color: #64748B; font-size: 10.5px; }
    .doc-header { border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 16px; }
    .meta-bar {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
      margin-top: 10px; padding: 8px 10px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; font-size: 11px;
    }
    .badge { display: inline-block; padding: 3px 9px; border-radius: 99px; font-size: 10.5px; font-weight: 700; }
    .badge.ok { background: #ECFDF5; color: #047857; border: 1px solid #6EE7B7; }
    .badge.warn { background: #FFFBEB; color: #B45309; border: 1px solid #FCD34D; }
    .badge.bad { background: #FEF2F2; color: #B91C1C; border: 1px solid #FCA5A5; }
    .pill { display: inline-block; padding: 1px 6px; border-radius: 4px; background: #E2E8F0; font-size: 9.5px; font-weight: 700; }
    h2 { font-size: 13.5px; font-weight: 800; color: #0F172A; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; margin: 18px 0 8px; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: 12px 0; }
    .kpi { border: 1px solid #CBD5E1; border-radius: 6px; padding: 8px 10px; background: #F8FAFC; }
    .kpi-l { font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: #64748B; }
    .kpi-v { font-size: 17px; font-weight: 800; color: #0F172A; margin-top: 2px; font-family: 'JetBrains Mono', monospace; }
    .super-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 10px 12px; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 6px; font-size: 11.5px; }
    .callout-ok { padding: 10px 14px; background: #ECFDF5; border: 1px solid #6EE7B7; border-radius: 6px; color: #065F46; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px; }
    th { background: #F1F5F9; color: #0F172A; font-weight: 700; text-align: left; padding: 6px 7px; border: 1px solid #CBD5E1; }
    td { padding: 6px 7px; border: 1px solid #E2E8F0; vertical-align: top; }
    tr.row-gold td { background: #FFFBEB; }
    tr.row-exc td { background: #FEF2F2; }
    .remarks-box { padding: 10px 12px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; margin-bottom: 16px; }
    .sign-block { margin-top: 26px; break-inside: avoid; }
    .sign-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; margin-top: 32px; }
    .sign-cell { text-align: center; }
    .sign-line { border-bottom: 1px solid #334155; height: 28px; margin-bottom: 6px; }
    .sign-name { font-weight: 700; font-size: 11.5px; }
    .sign-role { font-size: 10px; color: #64748B; }
    .doc-footer { margin-top: 20px; padding-top: 8px; border-top: 1px solid #CBD5E1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748B; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  ${headerBlock}
  ${bodyHtml}
  ${signatoriesBlock}
</body>
</html>`;
}

/**
 * Generates a Multi-Sheet School Committee Audit & Summary Excel Workbook (.xlsx).
 */
export function buildCommitteeReportExcelBytes(bundle: CommitteeReportDataBundle): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary
  const summaryRows = [
    { Field: 'Quiz Title', Value: bundle.quiz.title },
    { Field: 'Organization', Value: bundle.quiz.organizationName },
    { Field: 'Venue', Value: bundle.quiz.venue || '—' },
    { Field: 'Status', Value: bundle.quiz.status || 'OPEN' },
    { Field: 'Generated At', Value: bundle.generatedAtIso },
    { Field: 'SHA-256 Chain Verified', Value: bundle.chainVerification.valid ? 'YES' : `BROKEN AT #${bundle.chainVerification.brokenAtSeq}` },
    { Field: 'Total Audit Events', Value: bundle.auditEvents.length },
    { Field: 'Total Exceptions / Undos', Value: bundle.exceptionEvents.length },
    { Field: 'Unique Schools', Value: bundle.kpis.uniqueSchools },
    { Field: 'Participating Teams', Value: bundle.kpis.totalTeams },
    { Field: 'Total Students', Value: bundle.kpis.totalStudents },
    { Field: 'Overall Accuracy %', Value: bundle.kpis.overallAccPct },
    { Field: 'Champion', Value: bundle.superlatives.champion },
    { Field: 'Fastest Strike', Value: bundle.superlatives.fastestStrike },
    { Field: 'Accuracy Ace', Value: bundle.superlatives.accuracyAce },
    { Field: 'Steal Monarch', Value: bundle.superlatives.stealMonarch },
    { Field: 'Longest Streak', Value: bundle.superlatives.longestStreak },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Executive Summary');

  // Sheet 2: Winners & Teams
  const teamRows = bundle.standings.map((s) => ({
    Rank: s.rank,
    Team: s.team.teamName,
    School: s.team.schoolName,
    Students: (s.team.members || []).map((m) => m.fullName).join(', '),
    POC: s.team.pocs?.[0] ? `${s.team.pocs[0].name} (${s.team.pocs[0].mobile})` : s.team.contactTeacher || '',
    ScorePoints: s.scoreHalfPoints / 2,
    Attempts: s.attempts,
    Correct: s.correct,
    AccuracyPct: s.accuracyPct ?? '',
    AvgSpeedSec: s.avgSpeedSec ?? '',
    BestStreak: s.bestStreak,
    PassSteals: s.passSteals,
    Prize: s.prizeLabel,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(teamRows.length ? teamRows : [{ Info: 'No teams' }]), 'Winners & Teams');

  // Sheet 3: Round & Match Matrix
  const rmRows = bundle.roundMatches.map((rm) => ({
    Round: `R${rm.roundIndex} - ${rm.roundTitle}`,
    Match: rm.matchTitle,
    Mode: rm.roundMode,
    Status: rm.matchStatus,
    TablesAndParticipants: rm.tableAssignments.join(' | '),
    AdvancingWinners: rm.advancingTeams.join(', '),
    QuestionsCount: rm.questionsCount,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rmRows.length ? rmRows : [{ Info: 'No rounds' }]), 'Round & Match Matrix');

  // Sheet 4: Subround Analytics (when subrounds exist)
  if (bundle.subroundBreakdown.length > 0) {
    const srRows = bundle.subroundBreakdown.map((sb) => ({
      Round: `R${sb.roundIndex}`,
      Subround: sb.subroundTitle,
      Mode: sb.mode,
      TotalQuestions: sb.totalQuestions,
      Attempts: sb.attempts,
      Correct: sb.correct,
      AccuracyPct: sb.accPct,
      AvgSpeedSec: sb.avgSpeedSec,
      NetPoints: sb.netPointsHalf / 2,
      Penalties: sb.penaltiesHalf / 2,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(srRows), 'Subround Analytics');
  }

  // Sheet 5: Item Analysis
  const itemRows = bundle.itemAnalysis.map((r) => ({
    Seq: r.index,
    Round: r.roundTitle,
    Match: r.matchTitle || '',
    Subround: r.subroundTitle || '',
    Buzzer: r.isBuzzer ? 'Yes' : 'No',
    Subject: r.subject,
    Difficulty: r.difficulty,
    Format: r.formatLabel,
    Question: r.promptText,
    Team: r.teamName,
    PassBounce: r.isPassed ? 'Yes' : 'No',
    ResponseSec: r.responseSec,
    Outcome: r.outcome,
    PointsDelta: r.deltaHalfPoints / 2,
    SubmittedAnswer: r.submittedAnswerText || '',
    OfficialAnswer: r.officialAnswerText,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemRows.length ? itemRows : [{ Info: 'No attempts' }]), 'Item Analysis');

  // Sheet 5: Full Audit Ledger
  const auditRows = bundle.auditEvents.map((ev) => ({
    Seq: ev.seq,
    TimestampISO: ev.timestampIso,
    Severity: ev.severity,
    Category: ev.category,
    ActionType: ev.actionType,
    ActorRole: ev.actorRole,
    ActorName: ev.actorName,
    Round: ev.roundLabel || '',
    Match: ev.matchLabel || '',
    Subround: ev.subroundLabel || '',
    Question: ev.questionLabel || '',
    Team: ev.teamLabel || '',
    ScoreBefore: ev.scoreBeforeHalf !== undefined ? ev.scoreBeforeHalf / 2 : '',
    ScoreAfter: ev.scoreAfterHalf !== undefined ? ev.scoreAfterHalf / 2 : '',
    DeltaPts: ev.deltaHalfPoints !== undefined ? ev.deltaHalfPoints / 2 : '',
    Summary: ev.summary,
    Reason: ev.reason || '',
    EventHash: ev.eventHash,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(auditRows.length ? auditRows : [{ Info: 'No events' }]), 'Full Audit Ledger');

  // Sheet 6: Exceptions & Overrides
  const excRows = bundle.exceptionEvents.map((ev) => ({
    Seq: ev.seq,
    TimestampISO: ev.timestampIso,
    ActionType: ev.actionType,
    ActorName: ev.actorName,
    Team: ev.teamLabel || '',
    DeltaPts: ev.deltaHalfPoints !== undefined ? ev.deltaHalfPoints / 2 : '',
    Summary: ev.summary,
    Reason: ev.reason || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(excRows.length ? excRows : [{ Info: 'Zero exceptions recorded' }]), 'Exceptions & Overrides');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(out);
}

/**
 * Generates a UTF-8 BOM CSV of the chronological audit ledger.
 */
export function buildAuditCsvBytes(events: QuizAuditEvent[]): Uint8Array {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Seq',
    'TimestampISO',
    'Severity',
    'Category',
    'ActionType',
    'ActorRole',
    'ActorName',
    'Round',
    'Match',
    'Subround',
    'Question',
    'Team',
    'ScoreBeforePts',
    'ScoreAfterPts',
    'DeltaPts',
    'Summary',
    'Reason',
    'EventHash',
  ];
  const lines = [headers.map(esc).join(',')];
  for (const ev of events) {
    lines.push(
      [
        ev.seq,
        ev.timestampIso,
        ev.severity,
        ev.category,
        ev.actionType,
        ev.actorRole,
        ev.actorName,
        ev.roundLabel || '',
        ev.matchLabel || '',
        ev.subroundLabel || '',
        ev.questionLabel || '',
        ev.teamLabel || '',
        ev.scoreBeforeHalf !== undefined ? ev.scoreBeforeHalf / 2 : '',
        ev.scoreAfterHalf !== undefined ? ev.scoreAfterHalf / 2 : '',
        ev.deltaHalfPoints !== undefined ? ev.deltaHalfPoints / 2 : '',
        ev.summary,
        ev.reason || '',
        ev.eventHash,
      ]
        .map(esc)
        .join(',')
    );
  }
  return new TextEncoder().encode(`\uFEFF${lines.join('\r\n')}`);
}
