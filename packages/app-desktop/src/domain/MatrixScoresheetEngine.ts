import * as XLSX from 'xlsx';
import type { LanguageCode, LocalizedText, PublicAudienceProjection, TeamRecord } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints } from '@quiz/ui-kit';
import type { StoredQuizRecord } from '../renderer/views/QuizzesHubView';
import {
  getMatchSubroundBuckets,
  hasExplicitSubrounds,
  isQuestionBuzzerInMatch,
} from './MatchStructureEngine';

export type MatrixScoresheetData = NonNullable<PublicAudienceProjection['matrixScoresheet']>;

export interface MatrixScoresheetComputeOptions {
  language: LanguageCode;
  useDevanagariNumerals?: boolean;
  /** Optional specific matchId (e.g. active live match) to scope team columns & round questions cleanly. */
  matchId?: string;
  /** Optional explicit ordered team list (e.g. liveStageTeams in Conductor). */
  scopedTeams?: TeamRecord[];
  /** Optional active round index (0-based) for accurate in-progress labeling. */
  activeRoundIdx?: number;
  /** Optional active subround ID to highlight in-progress subround on stage. */
  activeSubroundId?: string;
}

const LABELS: Record<
  LanguageCode,
  {
    sheetTitle: string;
    roundCol: string;
    turnCol: string;
    turnPrefix: string;
    subtotal: string;
    ptsUnit: string;
    inProgress: string;
    completed: string;
    manualAdj: string;
    tieBreaker: string;
    teamLegendHeading: string;
    inMemoryPrefix: string;
    allTeamsScope: string;
  }
> = {
  mr: {
    sheetTitle: 'गुणतालिका तक्ता',
    roundCol: 'फेरी',
    turnCol: 'प्रश्न.क्र.',
    turnPrefix: 'फेरी-',
    subtotal: 'एकूण',
    ptsUnit: 'गुण',
    inProgress: 'थेट स्पर्धा सुरू · अद्ययावत गुणतालिका',
    completed: 'अंतिम अधिकृत गुणतालिका',
    manualAdj: 'अतिरिक्त / समायोजन',
    tieBreaker: '⚖ टाय-ब्रेकर',
    teamLegendHeading: 'सहभागी संघ यादी',
    inMemoryPrefix: 'यांच्या स्मृतिप्रित्यर्थ',
    allTeamsScope: 'सर्व सहभागी संघ',
  },
  hi: {
    sheetTitle: 'अंकतालिका तक्ता',
    roundCol: 'राउंड',
    turnCol: 'प्रश्न क्र.',
    turnPrefix: 'चरण-',
    subtotal: 'कुल',
    ptsUnit: 'अंक',
    inProgress: 'लाइव प्रतियोगिता जारी · अद्यतन अंकतालिका',
    completed: 'अंतिम आधिकारिक अंकतालिका',
    manualAdj: 'मैन्युअल समायोजन',
    tieBreaker: '⚖ टाई-ब्रेकर',
    teamLegendHeading: 'प्रतिभागी टीम सूची',
    inMemoryPrefix: 'की स्मृति में',
    allTeamsScope: 'सभी प्रतिभागी टीमें',
  },
  en: {
    sheetTitle: 'Official Matrix Scoresheet',
    roundCol: 'Round',
    turnCol: 'Turn / Q#',
    turnPrefix: 'Turn-',
    subtotal: 'Total',
    ptsUnit: 'pts',
    inProgress: 'Live Competition · In-Progress Scoresheet',
    completed: 'Final Official Scoresheet',
    manualAdj: 'Manual Adjustment',
    tieBreaker: '⚖ Tie-Breaker',
    teamLegendHeading: 'Participating Teams Legend',
    inMemoryPrefix: 'In Memory of',
    allTeamsScope: 'All Enrolled Teams',
  },
};

function pickLocalized(lt: LocalizedText | string | undefined, lang: LanguageCode): string {
  if (!lt) return '';
  if (typeof lt === 'string') return lt;
  return (lt[lang] && lt[lang]!.trim()) || lt.mr || lt.en || lt.hi || '';
}

function formatCumulativeLabel(roundCount: number, lang: LanguageCode, devanagari: boolean): string {
  const nums = Array.from({ length: roundCount }, (_, i) => formatNumerals(i + 1, devanagari));
  if (lang === 'mr') {
    const joined = nums.length <= 2 ? nums.join(' व ') : `${nums.slice(0, -1).join(', ')} व ${nums[nums.length - 1]}`;
    return `एकूण :- ${joined}`;
  }
  if (lang === 'hi') {
    const joined = nums.length <= 2 ? nums.join(' व ') : `${nums.slice(0, -1).join(', ')} व ${nums[nums.length - 1]}`;
    return `कुल :- ${joined}`;
  }
  const joined = nums.length <= 2 ? nums.join(' & ') : `${nums.slice(0, -1).join(', ')} & ${nums[nums.length - 1]}`;
  return `Total: Rounds ${joined}`;
}

function resolveTeamCode(team: TeamRecord, idx: number): string {
  if (team.fixtureSlotCode && team.fixtureSlotCode.trim()) {
    return team.fixtureSlotCode.trim().toUpperCase();
  }
  const m = team.teamName?.match(/\bTeam\s+([A-Z0-9]+)\b/i);
  if (m) return m[1].toUpperCase();
  if (idx < 26) return String.fromCharCode(65 + idx);
  return `T${idx + 1}`;
}

function assignCompetitionRanks(items: Array<{ teamId: string; grandTotalHalf: number }>): Map<string, number> {
  const sorted = [...items].sort((a, b) => b.grandTotalHalf - a.grandTotalHalf);
  const rankMap = new Map<string, number>();
  let prevScore: number | null = null;
  let currentRank = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (prevScore === null || sorted[i].grandTotalHalf !== prevScore) {
      currentRank = i + 1;
      prevScore = sorted[i].grandTotalHalf;
    }
    rankMap.set(sorted[i].teamId, currentRank);
  }
  return rankMap;
}

/**
 * Computes the classic teacher's Round × Turn × Team Matrix Scoresheet (`गुणतालिका तक्ता`).
 * Handles all edge cases cleanly:
 * - In-progress quizzes (unplayed turns/rounds stay null/blank instead of misleading 0s)
 * - Pass/Bounce & Buzzer attempts summed into their exact turn cycle so subtotals always reconcile
 * - Multi-match quizzes scoped cleanly to the selected/active match's teams (A, B, C, D)
 * - Optional manual score adjustment row when `teamScores` differs from `attemptLog` sum
 */
export function computeMatrixScoresheet(
  quiz: StoredQuizRecord,
  options: MatrixScoresheetComputeOptions
): MatrixScoresheetData {
  const lang = options.language || 'mr';
  const devanagari = lang === 'en' ? false : Boolean(options.useDevanagariNumerals);
  const L = LABELS[lang] ?? LABELS.mr;

  const allRounds = quiz.rounds || [];
  const allTeams = quiz.teams || [];
  const attempts = quiz.attemptLog || [];
  const teamScores = quiz.teamScores || {};
  const fixtureSlots = quiz.fixtureSlots || [];

  // 1. Resolve scoped teams & optional match context
  let scopedTeams: TeamRecord[] = options.scopedTeams && options.scopedTeams.length > 0 ? options.scopedTeams : [];
  let scopeLabel = L.allTeamsScope;
  let scopedMatchId: string | undefined = options.matchId;

  if (scopedTeams.length === 0 && scopedMatchId) {
    for (const r of allRounds) {
      const m = r.matches?.find((mt) => mt.id === scopedMatchId);
      if (m) {
        const slotSet = new Set(m.participantSlotIds || []);
        const teamIdBySlot = new Map<string, string>();
        for (const s of fixtureSlots) {
          if (s.mappedTeamId) teamIdBySlot.set(s.slotId, s.mappedTeamId);
        }
        const matchedIds = new Set<string>();
        for (const sid of slotSet) {
          const tid = teamIdBySlot.get(sid);
          if (tid) matchedIds.add(tid);
        }
        scopedTeams = allTeams.filter((t) => matchedIds.has(t.id));
        const rName = pickLocalized(r.title, lang) || `${L.roundCol} ${formatNumerals(r.index, devanagari)}`;
        scopeLabel = `${rName} · ${m.title}`;
        break;
      }
    }
  }

  if (scopedTeams.length === 0) {
    scopedTeams = allTeams;
  } else if (options.scopedTeams && options.matchId) {
    for (const r of allRounds) {
      const m = r.matches?.find((mt) => mt.id === options.matchId);
      if (m) {
        const rName = pickLocalized(r.title, lang) || `${L.roundCol} ${formatNumerals(r.index, devanagari)}`;
        scopeLabel = `${rName} · ${m.title}`;
        break;
      }
    }
  }

  const scopedTeamIds = new Set(scopedTeams.map((t) => t.id));
  const teamCount = Math.max(1, scopedTeams.length);

  // Locate target Round + Match when scopedMatchId is provided (or fallback to first round with explicit subrounds)
  let targetRoundForSubrounds = scopedMatchId
    ? allRounds.find((r) => r.matches?.some((m) => m.id === scopedMatchId))
    : undefined;
  let targetMatchForSubrounds = targetRoundForSubrounds?.matches?.find((m) => m.id === scopedMatchId);
  if (!targetRoundForSubrounds && options.activeRoundIdx !== undefined) {
    const r = allRounds[options.activeRoundIdx];
    if (r && hasExplicitSubrounds(r) && r.matches && r.matches.length > 0) {
      targetRoundForSubrounds = r;
      targetMatchForSubrounds = r.matches[0];
      scopedMatchId = targetMatchForSubrounds.id;
    }
  }

  // -------------------------------------------------------------------------
  // MODE A: MATCH_SUBROUNDS — Exact match-scoped teacher गुणतालिका तक्ता!
  // -------------------------------------------------------------------------
  if (targetRoundForSubrounds && targetMatchForSubrounds && hasExplicitSubrounds(targetRoundForSubrounds)) {
    const r = targetRoundForSubrounds;
    const m = targetMatchForSubrounds;
    const buckets = getMatchSubroundBuckets(r, m);

    const teamIdBySlot = new Map<string, string>();
    const slotIdByTeamId = new Map<string, string>();
    for (const s of fixtureSlots) {
      if (s.mappedTeamId) {
        teamIdBySlot.set(s.slotId, s.mappedTeamId);
        slotIdByTeamId.set(s.mappedTeamId, s.slotId);
      }
    }

    // Filter attempts strictly to THIS Match! (Prevents Round 1 leakage into Round 2 Finale!)
    const matchQSet = new Set(buckets.flatMap((b) => b.questionIds));
    const matchAttempts = attempts.filter((a) => {
      if (!scopedTeamIds.has(a.teamId)) return false;
      if (a.matchId) return a.matchId === m.id;
      // Legacy attempts without matchId: only include if question belongs to this match
      return matchQSet.has(a.questionId);
    });

    const cumulativeRunning: Record<string, number> = {};
    const cumulativeHasAny: Record<string, boolean> = {};
    const attemptSumByTeam: Record<string, number> = {};
    for (const tm of scopedTeams) {
      cumulativeRunning[tm.id] = 0;
      cumulativeHasAny[tm.id] = false;
      attemptSumByTeam[tm.id] = 0;
    }

    const assignedQIds = new Set<string>();
    const completedSubroundIds: string[] = [];
    const computedRounds: MatrixScoresheetData['rounds'] = [];

    for (let bIdx = 0; bIdx < buckets.length; bIdx++) {
      const { subround: sr, questionIds: srQIds } = buckets[bIdx];
      srQIds.forEach((qid) => assignedQIds.add(qid));
      const srQSet = new Set(srQIds);
      const isWholeSrBuzzer = sr.mode === 'BUZZER' || sr.allocationMode === 'BUZZER';
      const buzzerQIdsInSr = !isWholeSrBuzzer
        ? srQIds.filter((qid) => isQuestionBuzzerInMatch(r, m, qid))
        : [];
      const regularQIdsInSr = !isWholeSrBuzzer
        ? srQIds.filter((qid) => !isQuestionBuzzerInMatch(r, m, qid))
        : srQIds;
      const buzzerQSet = new Set(buzzerQIdsInSr);

      const srAttempts = matchAttempts.filter((a) => srQSet.has(a.questionId));
      const srHasAny = srAttempts.length > 0;
      const uniqueScoredInSr = new Set(srAttempts.map((a) => a.questionId)).size;
      if (srQIds.length > 0 && uniqueScoredInSr >= srQIds.length) {
        completedSubroundIds.push(sr.id);
      }

      const srSubtotal: Record<string, number | null> = {};
      for (const tm of scopedTeams) {
        srSubtotal[tm.id] = srHasAny ? 0 : null;
      }

      const turns: MatrixScoresheetData['rounds'][number]['turns'] = [];
      // Buzzer row grouping: <= 6 Qs => 1 row/Q; > 6 Qs => ceil(qCount / teamCount) cycles
      const numRows = isWholeSrBuzzer
        ? regularQIdsInSr.length <= 6
          ? Math.max(1, regularQIdsInSr.length)
          : Math.max(1, Math.min(8, Math.ceil(regularQIdsInSr.length / teamCount)))
        : Math.max(1, Math.min(8, Math.ceil(Math.max(1, regularQIdsInSr.length) / teamCount)));
      const qPerRow = Math.max(1, Math.ceil(Math.max(1, regularQIdsInSr.length) / numRows));

      for (let tIdx = 0; tIdx < numRows; tIdx++) {
        const slice = regularQIdsInSr.slice(tIdx * qPerRow, (tIdx + 1) * qPerRow);
        const sliceSet = new Set(slice);
        const rowAttempts = srAttempts.filter(
          (a) => !buzzerQSet.has(a.questionId) && sliceSet.has(a.questionId)
        );
        const cellsHalf: Record<string, number | null> = {};
        for (const tm of scopedTeams) {
          const tmAtts = rowAttempts.filter((a) => a.teamId === tm.id);
          if (tmAtts.length > 0) {
            const sumHalf = tmAtts.reduce((acc, a) => acc + (a.deltaHalfPoints || 0), 0);
            cellsHalf[tm.id] = sumHalf;
            srSubtotal[tm.id] = (srSubtotal[tm.id] ?? 0) + sumHalf;
            attemptSumByTeam[tm.id] = (attemptSumByTeam[tm.id] ?? 0) + sumHalf;
          } else {
            cellsHalf[tm.id] = null;
          }
        }
        turns.push({
          turnIndex: tIdx + 1,
          label: `${L.turnPrefix} ${formatNumerals(tIdx + 1, devanagari)}`,
          hasAnyAttempt: rowAttempts.length > 0,
          cellsHalf,
        });
      }

      // Dedicated Buzzer row when a turn-based subround contains ad-hoc buzzer overrides
      if (buzzerQIdsInSr.length > 0) {
        const buzzAtts = srAttempts.filter((a) => buzzerQSet.has(a.questionId));
        const cellsHalf: Record<string, number | null> = {};
        for (const tm of scopedTeams) {
          const tmBuzz = buzzAtts.filter((a) => a.teamId === tm.id);
          if (tmBuzz.length > 0) {
            const sumHalf = tmBuzz.reduce((acc, a) => acc + (a.deltaHalfPoints || 0), 0);
            cellsHalf[tm.id] = sumHalf;
            srSubtotal[tm.id] = (srSubtotal[tm.id] ?? 0) + sumHalf;
            attemptSumByTeam[tm.id] = (attemptSumByTeam[tm.id] ?? 0) + sumHalf;
          } else {
            cellsHalf[tm.id] = null;
          }
        }
        turns.push({
          turnIndex: numRows + 1,
          label: lang === 'mr' ? '⚡ बझर' : lang === 'hi' ? '⚡ बज़र' : '⚡ Buzzer',
          hasAnyAttempt: buzzAtts.length > 0,
          cellsHalf,
        });
      }

      for (const tm of scopedTeams) {
        if (srSubtotal[tm.id] !== null) {
          cumulativeRunning[tm.id] += srSubtotal[tm.id]!;
          cumulativeHasAny[tm.id] = true;
        }
      }

      const directHalf = isWholeSrBuzzer
        ? sr.buzzerCorrectHalfPoints ?? sr.scoringRule?.directCorrectHalfPoints ?? r.buzzerCorrectHalfPoints ?? r.scoringRule?.directCorrectHalfPoints ?? 20
        : sr.scoringRule?.directCorrectHalfPoints ?? r.scoringRule?.directCorrectHalfPoints ?? 20;
      const wrongHalf = isWholeSrBuzzer
        ? sr.buzzerWrongPenaltyHalfPoints ?? sr.scoringRule?.directWrongHalfPoints ?? r.buzzerWrongPenaltyHalfPoints ?? 0
        : sr.scoringRule?.directWrongHalfPoints ?? r.scoringRule?.directWrongHalfPoints ?? 0;
      const ptsLabel =
        wrongHalf > 0
          ? `+${formatScoreHalfPoints(directHalf, devanagari)} / -${formatScoreHalfPoints(wrongHalf, devanagari)} ${L.ptsUnit}`
          : `${formatScoreHalfPoints(directHalf, devanagari)} ${L.ptsUnit}`;

      const srTitle = pickLocalized(sr.title, lang) || `${L.roundCol} ${formatNumerals(sr.index, devanagari)}`;
      const cumulativeRow =
        bIdx >= 1
          ? {
              label: formatCumulativeLabel(bIdx + 1, lang, devanagari),
              totalsHalf: Object.fromEntries(
                scopedTeams.map((tm) => [tm.id, cumulativeHasAny[tm.id] ? cumulativeRunning[tm.id] : null])
              ),
            }
          : undefined;

      computedRounds.push({
        roundId: sr.id,
        roundIndex: sr.index ?? bIdx + 1,
        roundLabel: srTitle,
        pointsPerQuestionLabel: ptsLabel,
        hasAnyAttempt: srHasAny,
        turns,
        subtotalHalf: srSubtotal,
        cumulativeRow,
      });
    }

    // Any out-of-bucket attempts inside this match (e.g. sudden-death tie-breaker) get a dedicated row
    const tieAttempts = matchAttempts.filter((a) => !assignedQIds.has(a.questionId));
    let tieBreakerRow: MatrixScoresheetData['tieBreakerRow'];
    if (tieAttempts.length > 0) {
      const cellsHalf: Record<string, number | null> = {};
      for (const tm of scopedTeams) {
        const tmTie = tieAttempts.filter((a) => a.teamId === tm.id);
        if (tmTie.length > 0) {
          const sumHalf = tmTie.reduce((acc, a) => acc + (a.deltaHalfPoints || 0), 0);
          cellsHalf[tm.id] = sumHalf;
          attemptSumByTeam[tm.id] = (attemptSumByTeam[tm.id] ?? 0) + sumHalf;
        } else {
          cellsHalf[tm.id] = null;
        }
      }
      tieBreakerRow = { label: L.tieBreaker, cellsHalf };
    }

    // Reconcile STRICTLY against match.scoresBySlot (never global quiz.teamScores!)
    const manualDeltas: Record<string, number> = {};
    let hasManualDelta = false;
    const matchTotalByTeam: Record<string, number> = {};
    for (const tm of scopedTeams) {
      const sid = slotIdByTeamId.get(tm.id) || tm.id;
      const officialMatchHalf =
        m.scoresBySlot && typeof m.scoresBySlot[sid] === 'number'
          ? m.scoresBySlot[sid]
          : attemptSumByTeam[tm.id] ?? 0;
      matchTotalByTeam[tm.id] = officialMatchHalf;
      const diff = officialMatchHalf - (attemptSumByTeam[tm.id] ?? 0);
      manualDeltas[tm.id] = diff;
      if (diff !== 0) hasManualDelta = true;
    }

    const colRaw = scopedTeams.map((tm, idx) => ({
      teamId: tm.id,
      code: resolveTeamCode(tm, idx),
      teamName: tm.teamName,
      schoolName: tm.schoolName || '',
      grandTotalHalf: matchTotalByTeam[tm.id] ?? 0,
    }));
    const rankMap = assignCompetitionRanks(colRaw);
    const columns = colRaw.map((c) => ({ ...c, rank: rankMap.get(c.teamId) ?? 1 }));

    const isInProgress = m.status !== 'COMPLETED' && quiz.status !== 'COMPLETED';
    const rName = pickLocalized(r.title, lang) || `${L.roundCol} ${formatNumerals(r.index, devanagari)}`;
    const matchScopeLabel = `${rName} · ${m.title}`;
    const branding = quiz.stageBranding || {};
    const rawTribute =
      branding.presidentTributeNameLocalized?.[lang] ||
      branding.presidentTributeName ||
      branding.presidentTributeNameLocalized?.mr ||
      branding.presidentTributeNameLocalized?.en ||
      '';
    const tributeLine = rawTribute
      ? lang === 'mr' || lang === 'hi'
        ? `${rawTribute} ${L.inMemoryPrefix}`
        : `${L.inMemoryPrefix} ${rawTribute}`
      : undefined;

    return {
      mode: 'MATCH_SUBROUNDS',
      matchId: m.id,
      activeSubroundId: options.activeSubroundId,
      completedSubroundIds,
      quizTitle: quiz.title,
      organizationName: quiz.organizationName || 'PrashnaManjusha',
      tributeLine,
      scopeLabel: matchScopeLabel,
      isInProgress,
      statusLabel: isInProgress ? L.inProgress : L.completed,
      sheetTitle: L.sheetTitle,
      roundHeaderLabel: L.roundCol,
      turnHeaderLabel: L.turnCol,
      totalRowLabel: L.subtotal,
      columns,
      rounds: computedRounds,
      tieBreakerRow,
      manualAdjustmentRow: hasManualDelta
        ? { label: L.manualAdj, deltasHalf: manualDeltas }
        : undefined,
    };
  }

  // -------------------------------------------------------------------------
  // MODE B: Legacy QUIZ_ROUNDS fallback (100% unchanged for flat quizzes!)
  // -------------------------------------------------------------------------

  // 2. Build rounds → turn cycles → cells + subtotals + cumulative running totals
  const cumulativeRunning: Record<string, number> = {};
  const cumulativeHasAny: Record<string, boolean> = {};
  const attemptSumByTeam: Record<string, number> = {};
  for (const t of scopedTeams) {
    cumulativeRunning[t.id] = 0;
    cumulativeHasAny[t.id] = false;
    attemptSumByTeam[t.id] = 0;
  }

  const computedRounds: MatrixScoresheetData['rounds'] = [];

  for (let rIdx = 0; rIdx < allRounds.length; rIdx++) {
    const r = allRounds[rIdx];
    // Pick question list for this round: if matchId belongs to this round, use that match's questions;
    // otherwise if any match in this round contains our scoped teams, prefer that match's questions!
    let roundQIds: string[] = [];
    let matchedMatchIdInRound: string | undefined;

    if (r.matches && r.matches.length > 0) {
      const directMatch = scopedMatchId ? r.matches.find((m) => m.id === scopedMatchId) : undefined;
      if (directMatch) {
        roundQIds = directMatch.questionIds || [];
        matchedMatchIdInRound = directMatch.id;
      } else {
        // Find match in this round that overlaps with our scoped teams (if any)
        const teamIdBySlot = new Map<string, string>();
        for (const s of fixtureSlots) {
          if (s.mappedTeamId) teamIdBySlot.set(s.slotId, s.mappedTeamId);
        }
        const overlappingMatch = r.matches.find((m) =>
          (m.participantSlotIds || []).some((sid) => {
            const tid = teamIdBySlot.get(sid);
            return tid && scopedTeamIds.has(tid);
          })
        );
        if (overlappingMatch && scopedTeams.length < allTeams.length) {
          roundQIds = overlappingMatch.questionIds || [];
          matchedMatchIdInRound = overlappingMatch.id;
        } else {
          roundQIds = Array.from(new Set(r.matches.flatMap((m) => m.questionIds || [])));
        }
      }
    } else {
      roundQIds = r.questionIds || [];
    }

    const roundQSet = new Set(roundQIds);
    const roundAttempts = attempts.filter(
      (a) =>
        scopedTeamIds.has(a.teamId) &&
        ((a.roundId && a.roundId === r.id) || roundQSet.has(a.questionId)) &&
        (!matchedMatchIdInRound || !a.matchId || a.matchId === matchedMatchIdInRound)
    );

    // Check if this is a mixed round (Regular round with per-question Buzzer overrides)
    const matchedMatchObj = matchedMatchIdInRound
      ? r.matches?.find((m) => m.id === matchedMatchIdInRound)
      : r.matches?.[0];
    const isWholeRoundBuzzer = r.mode === 'BUZZER' || r.allocationMode === 'BUZZER';
    const buzzerQIdsInRound = !isWholeRoundBuzzer
      ? roundQIds.filter((qid) => isQuestionBuzzerInMatch(r, matchedMatchObj, qid))
      : [];
    const regularQIdsInRound = !isWholeRoundBuzzer
      ? roundQIds.filter((qid) => !isQuestionBuzzerInMatch(r, matchedMatchObj, qid))
      : roundQIds;
    const buzzerQSet = new Set(buzzerQIdsInRound);

    const numTurns = Math.max(1, Math.min(8, Math.ceil(Math.max(1, regularQIdsInRound.length) / teamCount)));
    const qPerTurn = Math.max(1, Math.ceil(Math.max(1, regularQIdsInRound.length) / numTurns));

    const turns: MatrixScoresheetData['rounds'][number]['turns'] = [];
    const roundSubtotal: Record<string, number | null> = {};
    const roundHasAnyAttempt = roundAttempts.length > 0;

    for (const t of scopedTeams) {
      roundSubtotal[t.id] = roundHasAnyAttempt ? 0 : null;
    }

    // Track which questions were assigned to turns so any tie-breaker/extra round attempt is folded into the last turn
    const assignedQIds = new Set<string>(buzzerQIdsInRound);

    for (let tIdx = 0; tIdx < numTurns; tIdx++) {
      const slice = regularQIdsInRound.slice(tIdx * qPerTurn, (tIdx + 1) * qPerTurn);
      for (const qid of slice) assignedQIds.add(qid);
      const sliceSet = new Set(slice);
      const isLastTurn = tIdx === numTurns - 1;

      const turnAttempts = roundAttempts.filter(
        (a) =>
          !buzzerQSet.has(a.questionId) &&
          (sliceSet.has(a.questionId) || (isLastTurn && !assignedQIds.has(a.questionId)))
      );
      const turnHasAny = turnAttempts.length > 0;

      const cellsHalf: Record<string, number | null> = {};
      for (const tm of scopedTeams) {
        const tmTurnAttempts = turnAttempts.filter((a) => a.teamId === tm.id);
        if (tmTurnAttempts.length > 0) {
          const sumHalf = tmTurnAttempts.reduce((acc, a) => acc + (a.deltaHalfPoints || 0), 0);
          cellsHalf[tm.id] = sumHalf;
          roundSubtotal[tm.id] = (roundSubtotal[tm.id] ?? 0) + sumHalf;
          attemptSumByTeam[tm.id] = (attemptSumByTeam[tm.id] ?? 0) + sumHalf;
        } else {
          // Leave unplayed turns as null (blank/dash) so in-progress sheets look clean and accurate!
          cellsHalf[tm.id] = null;
        }
      }

      turns.push({
        turnIndex: tIdx + 1,
        label: `${L.turnPrefix} ${formatNumerals(tIdx + 1, devanagari)}`,
        hasAnyAttempt: turnHasAny,
        cellsHalf,
      });
    }

    // Dedicated Buzzer row right above Round Subtotal whenever a Regular round contains mixed Buzzer questions!
    if (buzzerQIdsInRound.length > 0) {
      const buzzerAttempts = roundAttempts.filter((a) => buzzerQSet.has(a.questionId));
      const cellsHalf: Record<string, number | null> = {};
      for (const tm of scopedTeams) {
        const tmBuzzerAttempts = buzzerAttempts.filter((a) => a.teamId === tm.id);
        if (tmBuzzerAttempts.length > 0) {
          const sumHalf = tmBuzzerAttempts.reduce((acc, a) => acc + (a.deltaHalfPoints || 0), 0);
          cellsHalf[tm.id] = sumHalf;
          roundSubtotal[tm.id] = (roundSubtotal[tm.id] ?? 0) + sumHalf;
          attemptSumByTeam[tm.id] = (attemptSumByTeam[tm.id] ?? 0) + sumHalf;
        } else {
          cellsHalf[tm.id] = null;
        }
      }
      turns.push({
        turnIndex: numTurns + 1,
        label: lang === 'mr' ? '⚡ बझर' : lang === 'hi' ? '⚡ बज़र' : '⚡ Buzzer',
        hasAnyAttempt: buzzerAttempts.length > 0,
        cellsHalf,
      });
    }

    // Update cumulative running totals
    for (const tm of scopedTeams) {
      if (roundSubtotal[tm.id] !== null) {
        cumulativeRunning[tm.id] += roundSubtotal[tm.id]!;
        cumulativeHasAny[tm.id] = true;
      }
    }

    const directPts = (r.scoringRule?.directCorrectHalfPoints ?? 20) / 2;
    const ptsLabel = `${formatNumerals(directPts, devanagari)} ${L.ptsUnit}`;
    const roundTitle = pickLocalized(r.title, lang) || `${L.roundCol} ${formatNumerals(r.index, devanagari)}`;

    const cumulativeRow =
      rIdx >= 1
        ? {
            label: formatCumulativeLabel(rIdx + 1, lang, devanagari),
            totalsHalf: Object.fromEntries(
              scopedTeams.map((tm) => [tm.id, cumulativeHasAny[tm.id] ? cumulativeRunning[tm.id] : null])
            ),
          }
        : undefined;

    computedRounds.push({
      roundId: r.id,
      roundIndex: r.index ?? rIdx + 1,
      roundLabel: roundTitle,
      pointsPerQuestionLabel: ptsLabel,
      hasAnyAttempt: roundHasAnyAttempt,
      turns,
      subtotalHalf: roundSubtotal,
      cumulativeRow,
    });
  }

  // 3. Reconcile any manual score adjustments (e.g. if teamScores has manual edits outside attemptLog)
  const manualDeltas: Record<string, number> = {};
  let hasManualDelta = false;
  for (const tm of scopedTeams) {
    const officialHalf = teamScores[tm.id] ?? attemptSumByTeam[tm.id] ?? 0;
    const diff = officialHalf - (attemptSumByTeam[tm.id] ?? 0);
    manualDeltas[tm.id] = diff;
    if (diff !== 0) hasManualDelta = true;
  }

  // 4. Build final team column metadata with accurate competition ranks
  const colRaw = scopedTeams.map((tm, idx) => ({
    teamId: tm.id,
    code: resolveTeamCode(tm, idx),
    teamName: tm.teamName,
    schoolName: tm.schoolName || '',
    grandTotalHalf: teamScores[tm.id] ?? attemptSumByTeam[tm.id] ?? 0,
  }));
  const rankMap = assignCompetitionRanks(colRaw);
  const columns = colRaw.map((c) => ({ ...c, rank: rankMap.get(c.teamId) ?? 1 }));

  const isInProgress = quiz.status !== 'COMPLETED';
  const branding = quiz.stageBranding || {};
  const rawTribute =
    branding.presidentTributeNameLocalized?.[lang] ||
    branding.presidentTributeName ||
    branding.presidentTributeNameLocalized?.mr ||
    branding.presidentTributeNameLocalized?.en ||
    '';
  const tributeLine = rawTribute
    ? lang === 'mr'
      ? `${rawTribute} ${L.inMemoryPrefix}`
      : lang === 'hi'
      ? `${rawTribute} ${L.inMemoryPrefix}`
      : `${L.inMemoryPrefix} ${rawTribute}`
    : undefined;

  return {
    quizTitle: quiz.title,
    organizationName: quiz.organizationName || 'PrashnaManjusha',
    tributeLine,
    scopeLabel,
    isInProgress,
    statusLabel: isInProgress ? L.inProgress : L.completed,
    sheetTitle: L.sheetTitle,
    roundHeaderLabel: L.roundCol,
    turnHeaderLabel: L.turnCol,
    totalRowLabel: L.subtotal,
    columns,
    rounds: computedRounds,
    manualAdjustmentRow: hasManualDelta
      ? { label: L.manualAdj, deltasHalf: manualDeltas }
      : undefined,
  };
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates an A4 print-ready HTML document matching the teacher's exact `गुणतालिका तक्ता`
 * merged-cell structure (supports Marathi, Hindi, and English with optional signature block).
 */
export function buildMatrixScoresheetHtml(
  data: MatrixScoresheetData,
  options: {
    language: LanguageCode;
    useDevanagariNumerals?: boolean;
    schoolLogoUrl?: string;
    customRemarks?: string;
    signatories?: Array<{ name: string; role: string }>;
  }
): string {
  const lang = options.language || 'mr';
  const devanagari = lang === 'en' ? false : Boolean(options.useDevanagariNumerals);
  const L = LABELS[lang] ?? LABELS.mr;
  const colSpanAll = 2 + data.columns.length;

  const fmtCell = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return '';
    return formatScoreHalfPoints(val, devanagari);
  };

  const bodyRows: string[] = [];

  for (const r of data.rounds) {
    const rowSpan = r.turns.length + 1; // turns + subtotal row
    r.turns.forEach((turn, tIdx) => {
      const roundTd =
        tIdx === 0
          ? `<td rowspan="${rowSpan}" class="round-cell">
               <div class="round-name">${escapeHtml(r.roundLabel)}</div>
               <div class="round-pts">${escapeHtml(r.pointsPerQuestionLabel)}</div>
             </td>`
          : '';
      const scoreTds = data.columns
        .map((c) => `<td class="num-cell">${escapeHtml(fmtCell(turn.cellsHalf[c.teamId]))}</td>`)
        .join('');
      bodyRows.push(`<tr>${roundTd}<td class="turn-cell">${escapeHtml(turn.label)}</td>${scoreTds}</tr>`);
    });

    const subTds = data.columns
      .map((c) => `<td class="num-cell subtotal-num">${escapeHtml(fmtCell(r.subtotalHalf[c.teamId]))}</td>`)
      .join('');
    bodyRows.push(`<tr class="subtotal-row"><td class="turn-cell subtotal-label">${escapeHtml(data.totalRowLabel)}</td>${subTds}</tr>`);

    if (r.cumulativeRow) {
      const cumTds = data.columns
        .map((c) => `<td class="num-cell cum-num">${escapeHtml(fmtCell(r.cumulativeRow!.totalsHalf[c.teamId]))}</td>`)
        .join('');
      bodyRows.push(`<tr class="cum-row"><td colspan="2" class="cum-label">${escapeHtml(r.cumulativeRow.label)}</td>${cumTds}</tr>`);
    }
  }

  if (data.tieBreakerRow) {
    const tieTds = data.columns
      .map((c) => `<td class="num-cell">${escapeHtml(fmtCell(data.tieBreakerRow!.cellsHalf[c.teamId]))}</td>`)
      .join('');
    bodyRows.push(`<tr class="subtotal-row"><td colspan="2" class="cum-label">${escapeHtml(data.tieBreakerRow.label)}</td>${tieTds}</tr>`);
  }

  if (data.manualAdjustmentRow) {
    const adjTds = data.columns
      .map((c) => {
        const d = data.manualAdjustmentRow!.deltasHalf[c.teamId] ?? 0;
        const txt = d === 0 ? '—' : `${d > 0 ? '+' : ''}${formatScoreHalfPoints(d, devanagari)}`;
        return `<td class="num-cell">${escapeHtml(txt)}</td>`;
      })
      .join('');
    bodyRows.push(`<tr class="subtotal-row"><td colspan="2" class="cum-label">${escapeHtml(data.manualAdjustmentRow.label)}</td>${adjTds}</tr>`);
  }

  const legendRows = data.columns
    .map(
      (c) => `
      <div class="legend-box">
        <span class="legend-code">${escapeHtml(c.code)} —</span>
        <span class="legend-name">${escapeHtml(c.teamName)}</span>
        ${c.schoolName ? `<span class="legend-school">(${escapeHtml(c.schoolName)})</span>` : ''}
        <span class="legend-total">#${escapeHtml(formatNumerals(c.rank, devanagari))} · ${escapeHtml(formatScoreHalfPoints(c.grandTotalHalf, devanagari))} ${escapeHtml(L.ptsUnit)}</span>
      </div>`
    )
    .join('');

  const sigHtml =
    options.signatories && options.signatories.length > 0
      ? `<div class="sig-grid">${options.signatories
          .map(
            (s) => `
          <div class="sig-item">
            <div class="sig-line"></div>
            <div class="sig-name">${escapeHtml(s.name)}</div>
            <div class="sig-role">${escapeHtml(s.role)}</div>
          </div>`
          )
          .join('')}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(data.sheetTitle)} — ${escapeHtml(data.quizTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Noto Sans Devanagari', 'Anek Devanagari', 'Inter', system-ui, sans-serif;
    color: #111827;
    background: #ffffff;
    margin: 0;
    padding: 18px;
    line-height: 1.45;
  }
  .sheet-wrap { max-width: 820px; margin: 0 auto; }
  .banner {
    border: 2px solid #1e293b;
    padding: 12px 16px;
    text-align: center;
    background: #f8fafc;
    margin-bottom: -2px;
  }
  .banner-top { display: flex; align-items: center; justify-content: center; gap: 12px; }
  .banner-logo { width: 48px; height: 48px; object-fit: contain; border-radius: 6px; }
  .org-name { font-size: 17px; font-weight: 800; color: #0f172a; }
  .tribute { font-size: 13px; font-weight: 600; color: #475569; margin-top: 2px; }
  .quiz-title { font-size: 15px; font-weight: 800; color: #1e293b; margin-top: 3px; }
  .sheet-sub {
    display: inline-block;
    margin-top: 6px;
    padding: 3px 14px;
    border-radius: 999px;
    background: #1e293b;
    color: #ffffff;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.03em;
  }
  .status-meta { font-size: 11px; color: #475569; margin-top: 5px; font-weight: 600; }
  table.matrix {
    width: 100%;
    border-collapse: collapse;
    border: 2px solid #1e293b;
    table-layout: fixed;
  }
  table.matrix th, table.matrix td {
    border: 1px solid #334155;
    padding: 7px 8px;
    vertical-align: middle;
  }
  table.matrix thead th {
    background: #e2e8f0;
    font-weight: 800;
    font-size: 13px;
    text-align: center;
    color: #0f172a;
  }
  .round-cell {
    text-align: center;
    font-weight: 800;
    background: #f8fafc;
    width: 28%;
  }
  .round-name { font-size: 13px; color: #0f172a; }
  .round-pts { font-size: 11px; color: #475569; margin-top: 4px; font-weight: 700; }
  .turn-cell { text-align: center; font-weight: 600; font-size: 12px; width: 16%; }
  .num-cell { text-align: center; font-weight: 700; font-size: 13px; font-variant-numeric: tabular-nums; }
  .subtotal-row td { background: #f1f5f9; font-weight: 800; }
  .cum-row td { background: #fef3c7; font-weight: 900; border-top: 1.5px solid #1e293b; border-bottom: 1.5px solid #1e293b; }
  .cum-label { text-align: center; font-size: 13px; color: #0f172a; }
  .cum-num { font-size: 14px; color: #92400e; }
  .legend-wrap { margin-top: 14px; display: flex; flex-direction: column; gap: 6px; }
  .legend-heading { font-size: 12px; font-weight: 800; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; }
  .legend-box {
    border: 1.5px solid #334155;
    padding: 8px 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    background: #ffffff;
  }
  .legend-code { font-weight: 900; min-width: 34px; color: #0f172a; }
  .legend-name { font-weight: 800; color: #0f172a; }
  .legend-school { color: #475569; font-size: 12px; }
  .legend-total { margin-left: auto; font-weight: 800; color: #1e293b; font-variant-numeric: tabular-nums; }
  .remarks { margin-top: 12px; padding: 8px 12px; border: 1px dashed #64748b; font-size: 12px; color: #334155; }
  .sig-grid { margin-top: 26px; display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 18px; text-align: center; }
  .sig-line { border-bottom: 1px solid #334155; height: 28px; margin-bottom: 5px; }
  .sig-name { font-size: 12px; font-weight: 800; }
  .sig-role { font-size: 11px; color: #475569; }
</style>
</head>
<body>
  <div class="sheet-wrap">
    <div class="banner">
      <div class="banner-top">
        ${options.schoolLogoUrl ? `<img class="banner-logo" src="${escapeHtml(options.schoolLogoUrl)}" alt="" />` : ''}
        <div>
          <div class="org-name">${escapeHtml(data.organizationName)}</div>
          ${data.tributeLine ? `<div class="tribute">${escapeHtml(data.tributeLine)}</div>` : ''}
          <div class="quiz-title">${escapeHtml(data.quizTitle)}</div>
        </div>
      </div>
      <div class="sheet-sub">${escapeHtml(data.sheetTitle)}</div>
      <div class="status-meta">${escapeHtml(data.statusLabel)}${data.scopeLabel ? ` · ${escapeHtml(data.scopeLabel)}` : ''}</div>
    </div>

    <table class="matrix">
      <thead>
        <tr>
          <th style="width:28%;">${escapeHtml(data.roundHeaderLabel)}</th>
          <th style="width:16%;">${escapeHtml(data.turnHeaderLabel)}</th>
          ${data.columns.map((c) => `<th>${escapeHtml(c.code)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${bodyRows.length > 0 ? bodyRows.join('\n') : `<tr><td colspan="${colSpanAll}" style="text-align:center;padding:18px;">—</td></tr>`}
      </tbody>
    </table>

    <div class="legend-wrap">
      <div class="legend-heading">${escapeHtml(L.teamLegendHeading)}</div>
      ${legendRows}
    </div>

    ${options.customRemarks ? `<div class="remarks">${escapeHtml(options.customRemarks)}</div>` : ''}
    ${sigHtml}
  </div>
</body>
</html>`;
}

/**
 * Exports a formatted Excel workbook (`.xlsx`) with real cell merges (`!merges`)
 * matching the teacher's classic `गुणतालिका तक्ता` spreadsheet layout.
 */
export function buildMatrixScoresheetExcelBytes(
  data: MatrixScoresheetData,
  useDevanagariNumerals = false
): Uint8Array {
  const numCols = 2 + data.columns.length;
  const lastColIdx = Math.max(2, numCols - 1);
  const aoa: Array<Array<string | number>> = [];
  const merges: XLSX.Range[] = [];

  const padRow = (cells: Array<string | number>): Array<string | number> => {
    const out = [...cells];
    while (out.length < numCols) out.push('');
    return out;
  };

  // Row 0: Institutional Title Banner (merged across all columns)
  const bannerLines = [
    data.organizationName,
    data.tributeLine || '',
    data.quizTitle,
    `${data.sheetTitle}${data.scopeLabel ? ` (${data.scopeLabel})` : ''}`,
  ].filter(Boolean);
  aoa.push(padRow([bannerLines.join('\n')]));
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: lastColIdx } });

  // Row 1: Column Headers (Round | Turn | A | B | C | D ...)
  aoa.push([data.roundHeaderLabel, data.turnHeaderLabel, ...data.columns.map((c) => c.code)]);

  const fmtNum = (val: number | null | undefined): string | number => {
    if (val === null || val === undefined) return '';
    return useDevanagariNumerals ? formatScoreHalfPoints(val, true) : val / 2;
  };

  // Rounds + Turns + Subtotals + Cumulative rows
  for (const r of data.rounds) {
    const startRow = aoa.length;
    r.turns.forEach((turn, tIdx) => {
      const roundText = tIdx === 0 ? `${r.roundLabel}\n${r.pointsPerQuestionLabel}` : '';
      aoa.push([roundText, turn.label, ...data.columns.map((c) => fmtNum(turn.cellsHalf[c.teamId]))]);
    });
    // Subtotal row for round
    aoa.push(['', data.totalRowLabel, ...data.columns.map((c) => fmtNum(r.subtotalHalf[c.teamId]))]);
    const endRow = aoa.length - 1;
    if (endRow > startRow) {
      merges.push({ s: { r: startRow, c: 0 }, e: { r: endRow, c: 0 } });
    }

    // Cumulative row after Round 2, 3, ...
    if (r.cumulativeRow) {
      const cumRowIdx = aoa.length;
      aoa.push([
        r.cumulativeRow.label,
        '',
        ...data.columns.map((c) => fmtNum(r.cumulativeRow!.totalsHalf[c.teamId])),
      ]);
      merges.push({ s: { r: cumRowIdx, c: 0 }, e: { r: cumRowIdx, c: 1 } });
    }
  }

  if (data.tieBreakerRow) {
    const tieRowIdx = aoa.length;
    aoa.push([
      data.tieBreakerRow.label,
      '',
      ...data.columns.map((c) => fmtNum(data.tieBreakerRow!.cellsHalf[c.teamId])),
    ]);
    merges.push({ s: { r: tieRowIdx, c: 0 }, e: { r: tieRowIdx, c: 1 } });
  }

  if (data.manualAdjustmentRow) {
    const adjRowIdx = aoa.length;
    aoa.push([
      data.manualAdjustmentRow.label,
      '',
      ...data.columns.map((c) => fmtNum(data.manualAdjustmentRow!.deltasHalf[c.teamId])),
    ]);
    merges.push({ s: { r: adjRowIdx, c: 0 }, e: { r: adjRowIdx, c: 1 } });
  }

  // Blank spacer row
  aoa.push(padRow([]));

  // Team Legend Rows (A - ..., B - ..., C - ..., D - ...) merged across full width
  for (const c of data.columns) {
    const legIdx = aoa.length;
    const totalStr = formatScoreHalfPoints(c.grandTotalHalf, useDevanagariNumerals);
    const line = `${c.code} - ${c.teamName}${c.schoolName ? ` (${c.schoolName})` : ''}  [Total: ${totalStr}]`;
    aoa.push(padRow([line]));
    merges.push({ s: { r: legIdx, c: 0 }, e: { r: legIdx, c: lastColIdx } });
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 28 },
    { wch: 14 },
    ...data.columns.map(() => ({ wch: 12 })),
  ];
  ws['!rows'] = [{ hpt: 68 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Matrix Scoresheet');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Uint8Array(out);
}

function appendMatrixSheetToWorkbook(
  wb: XLSX.WorkBook,
  data: MatrixScoresheetData,
  sheetName: string,
  useDevanagariNumerals: boolean
) {
  const numCols = 2 + Math.max(1, data.columns.length);
  const lastColIdx = Math.max(2, numCols - 1);
  const aoa: Array<Array<string | number>> = [];
  const merges: XLSX.Range[] = [];
  const padRow = (cells: Array<string | number>): Array<string | number> => {
    const out = [...cells];
    while (out.length < numCols) out.push('');
    return out;
  };
  const bannerLines = [
    data.organizationName,
    data.tributeLine || '',
    data.quizTitle,
    `${data.sheetTitle}${data.scopeLabel ? ` (${data.scopeLabel})` : ''}`,
  ].filter(Boolean);
  aoa.push(padRow([bannerLines.join('\n')]));
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: lastColIdx } });
  aoa.push([data.roundHeaderLabel, data.turnHeaderLabel, ...data.columns.map((c) => c.code)]);
  const fmtNum = (val: number | null | undefined): string | number => {
    if (val === null || val === undefined) return '';
    return useDevanagariNumerals ? formatScoreHalfPoints(val, true) : val / 2;
  };
  for (const r of data.rounds) {
    const startRow = aoa.length;
    r.turns.forEach((turn, tIdx) => {
      const roundText = tIdx === 0 ? `${r.roundLabel}\n${r.pointsPerQuestionLabel}` : '';
      aoa.push([roundText, turn.label, ...data.columns.map((c) => fmtNum(turn.cellsHalf[c.teamId]))]);
    });
    aoa.push(['', data.totalRowLabel, ...data.columns.map((c) => fmtNum(r.subtotalHalf[c.teamId]))]);
    const endRow = aoa.length - 1;
    if (endRow > startRow) merges.push({ s: { r: startRow, c: 0 }, e: { r: endRow, c: 0 } });
    if (r.cumulativeRow) {
      const cumRowIdx = aoa.length;
      aoa.push([r.cumulativeRow.label, '', ...data.columns.map((c) => fmtNum(r.cumulativeRow!.totalsHalf[c.teamId]))]);
      merges.push({ s: { r: cumRowIdx, c: 0 }, e: { r: cumRowIdx, c: 1 } });
    }
  }
  if (data.tieBreakerRow) {
    const tieRowIdx = aoa.length;
    aoa.push([data.tieBreakerRow.label, '', ...data.columns.map((c) => fmtNum(data.tieBreakerRow!.cellsHalf[c.teamId]))]);
    merges.push({ s: { r: tieRowIdx, c: 0 }, e: { r: tieRowIdx, c: 1 } });
  }
  if (data.manualAdjustmentRow) {
    const adjRowIdx = aoa.length;
    aoa.push([data.manualAdjustmentRow.label, '', ...data.columns.map((c) => fmtNum(data.manualAdjustmentRow!.deltasHalf[c.teamId]))]);
    merges.push({ s: { r: adjRowIdx, c: 0 }, e: { r: adjRowIdx, c: 1 } });
  }
  aoa.push(padRow([]));
  for (const c of data.columns) {
    const legIdx = aoa.length;
    const totalStr = formatScoreHalfPoints(c.grandTotalHalf, useDevanagariNumerals);
    aoa.push(padRow([`${c.code} - ${c.teamName}${c.schoolName ? ` (${c.schoolName})` : ''}  [Total: ${totalStr}]`]));
    merges.push({ s: { r: legIdx, c: 0 }, e: { r: legIdx, c: lastColIdx } });
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges;
  ws['!cols'] = [{ wch: 28 }, { wch: 14 }, ...data.columns.map(() => ({ wch: 12 }))];
  ws['!rows'] = [{ hpt: 68 }];
  const safeName = sheetName.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Match';
  XLSX.utils.book_append_sheet(wb, ws, safeName);
}

/**
 * Exports a single multi-sheet `.xlsx` workbook containing ONE merged-cell Matrix Scoresheet tab
 * per Match (R1_Match_1, R1_Match_2, ..., R2_Grand_Finale) plus a `Tournament_Overview` index sheet.
 */
export function buildAllMatchesMatrixWorkbookBytes(
  quiz: StoredQuizRecord,
  options: { language: LanguageCode; useDevanagariNumerals?: boolean }
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const devanagari = options.language === 'en' ? false : Boolean(options.useDevanagariNumerals);
  const overviewRows: Array<Record<string, string | number>> = [];

  for (const r of quiz.rounds || []) {
    const matches = r.matches || [];
    for (const m of matches) {
      const sheetData = computeMatrixScoresheet(quiz, {
        language: options.language,
        useDevanagariNumerals: devanagari,
        matchId: m.id,
      });
      const leader = [...sheetData.columns].sort((a, b) => b.grandTotalHalf - a.grandTotalHalf)[0];
      overviewRows.push({
        Round: `R${r.index} · ${r.title?.[options.language] || r.title?.en || r.title?.mr || ''}`,
        Match: m.title,
        Status: m.status,
        Teams: sheetData.columns.map((c) => `${c.code}:${c.teamName}`).join(', '),
        Subrounds: sheetData.rounds.length,
        Leader: leader ? `${leader.teamName} (${leader.grandTotalHalf / 2} pts)` : '—',
      });
      appendMatrixSheetToWorkbook(wb, sheetData, `R${r.index}_${m.title}`, devanagari);
    }
  }

  if (overviewRows.length === 0) {
    const fallback = computeMatrixScoresheet(quiz, {
      language: options.language,
      useDevanagariNumerals: devanagari,
    });
    appendMatrixSheetToWorkbook(wb, fallback, 'Matrix Scoresheet', devanagari);
  } else {
    const overviewWs = XLSX.utils.json_to_sheet(overviewRows);
    XLSX.utils.book_append_sheet(wb, overviewWs, 'Tournament_Overview');
    // Move Tournament_Overview to front
    wb.SheetNames = [
      'Tournament_Overview',
      ...wb.SheetNames.filter((n) => n !== 'Tournament_Overview'),
    ];
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Uint8Array(out);
}

/**
 * Exports a single A4 print-ready HTML booklet containing ONE Matrix Scoresheet page per Match.
 */
export function buildAllMatchesMatrixPrintHtml(
  quiz: StoredQuizRecord,
  options: {
    language: LanguageCode;
    useDevanagariNumerals?: boolean;
    schoolLogoUrl?: string;
    customRemarks?: string;
    signatories?: Array<{ name: string; role: string }>;
  }
): string {
  const pages: string[] = [];
  for (const r of quiz.rounds || []) {
    for (const m of r.matches || []) {
      const sheetData = computeMatrixScoresheet(quiz, {
        language: options.language,
        useDevanagariNumerals: options.useDevanagariNumerals,
        matchId: m.id,
      });
      const fullHtml = buildMatrixScoresheetHtml(sheetData, options);
      const bodyMatch = fullHtml.match(/<body>([\s\S]*)<\/body>/i);
      if (bodyMatch) {
        pages.push(`<div class="page-break-wrap">${bodyMatch[1]}</div>`);
      }
    }
  }
  if (pages.length === 0) {
    const fallback = computeMatrixScoresheet(quiz, {
      language: options.language,
      useDevanagariNumerals: options.useDevanagariNumerals,
    });
    return buildMatrixScoresheetHtml(fallback, options);
  }
  const templateHtml = buildMatrixScoresheetHtml(
    computeMatrixScoresheet(quiz, {
      language: options.language,
      useDevanagariNumerals: options.useDevanagariNumerals,
    }),
    options
  );
  return templateHtml
    .replace('</style>', '.page-break-wrap { page-break-after: always; } .page-break-wrap:last-child { page-break-after: auto; }\n</style>')
    .replace(/<body>[\s\S]*<\/body>/i, `<body>${pages.join('\n')}</body>`);
}
