import React, { useMemo, useState } from 'react';
import type { QuestionRecord, RoundConfig, TeamRecord } from '@quiz/contracts';
import { formatScoreHalfPoints, getQuestionTypeMeta } from '@quiz/ui-kit';
import {
  findSubroundForQuestion,
  hasExplicitSubrounds,
  isQuestionBuzzerInMatch,
} from '../../domain/MatchStructureEngine';
import type { AttemptRecord } from './LiveConductorView';
import type { StoredQuizRecord } from './QuizzesHubView';

export interface AnalyticsViewProps {
  teams: TeamRecord[];
  rounds?: RoundConfig[];
  questions: QuestionRecord[];
  teamScores: Record<string, number>;
  attemptLog: AttemptRecord[];
  quizzes?: StoredQuizRecord[];
  activeQuizId?: string;
  useDevanagariNumerals: boolean;
  onJumpToQuestion: (idx: number) => void;
}

type SectionKey = 'executive' | 'historical' | 'teams' | 'diagnostics' | 'telemetry' | 'explorer' | 'ledger';
type PivotDimension = 'QUIZ' | 'YEAR' | 'TEAM' | 'ROUND' | 'MATCH' | 'SUBROUND' | 'SUBJECT' | 'DIFFICULTY' | 'FORMAT' | 'ROUTE' | 'SPEED';
type PivotMetric = 'POINTS' | 'ACCURACY' | 'ATTEMPTS' | 'AVG_TIME' | 'CORRECT' | 'WRONG' | 'PASS_STEALS';

interface EnrichedAttempt {
  quizId: string;
  quizTitle: string;
  quizYear: number;
  quizStatus: string;
  attempt: AttemptRecord;
  question: QuestionRecord | undefined;
  roundId: string;
  roundIndex: number;
  roundLabel: string;
  matchId?: string;
  matchTitle?: string;
  subroundId?: string;
  subroundTitle?: string;
  isBuzzer?: boolean;
  teamName: string;
  teamBadge: string;
  subject: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  formatLabel: string;
  speedBucket: string;
}

interface ScopedQuestionItem {
  quizId: string;
  quizTitle: string;
  quizYear: number;
  globalIdx: number;
  question: QuestionRecord;
  roundId: string;
  roundIndex: number;
  roundLabel: string;
  matchId?: string;
  matchTitle?: string;
  subroundId?: string;
  subroundTitle?: string;
  attempt: AttemptRecord | undefined;
}

const SPEED_BUCKETS = [
  { label: '0–5s', min: 0, max: 5 },
  { label: '6–10s', min: 6, max: 10 },
  { label: '11–20s', min: 11, max: 20 },
  { label: '21–30s', min: 21, max: 30 },
  { label: '31s+', min: 31, max: 9999 },
];

function getSpeedBucket(sec: number): string {
  const found = SPEED_BUCKETS.find((b) => sec >= b.min && sec <= b.max);
  return found ? found.label : '31s+';
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  teams: activeTeams,
  rounds: activeRounds = [],
  questions: activeQuestions,
  teamScores: activeTeamScores,
  attemptLog: activeAttemptLog,
  quizzes = [],
  activeQuizId = '',
  useDevanagariNumerals,
  onJumpToQuestion,
}) => {
  // Scope selector — DEFAULT is ALL_QUIZZES (Historical + Active Combined!)
  const [selectedQuizScope, setSelectedQuizScope] = useState<string>('ALL_QUIZZES');
  const [quizStatusFilter, setQuizStatusFilter] = useState<'ALL' | 'COMPLETED' | 'ACTIVE_ONLY'>('ALL');

  // Build authoritative list of all quizzes (injecting freshest live state for activeQuizId)
  const allQuizzes = useMemo<StoredQuizRecord[]>(() => {
    if (quizzes.length === 0) {
      return [
        {
          id: activeQuizId || 'ACTIVE',
          title: 'Current Competition',
          organizationName: '',
          year: new Date().getFullYear(),
          quizType: 'LIVE',
          status: 'LIVE',
          teams: activeTeams,
          rounds: activeRounds,
          questions: activeQuestions,
          teamScores: activeTeamScores,
          attemptLog: activeAttemptLog,
        },
      ];
    }
    return quizzes.map((q) =>
      q.id === activeQuizId
        ? {
            ...q,
            teams: activeTeams,
            rounds: activeRounds,
            questions: activeQuestions,
            teamScores: activeTeamScores,
            attemptLog: activeAttemptLog,
          }
        : q
    );
  }, [quizzes, activeQuizId, activeTeams, activeRounds, activeQuestions, activeTeamScores, activeAttemptLog]);

  const scopedQuizzes = useMemo(() => {
    let list =
      selectedQuizScope === 'ALL_QUIZZES'
        ? allQuizzes
        : allQuizzes.filter((q) => q.id === selectedQuizScope);
    if (selectedQuizScope === 'ALL_QUIZZES') {
      if (quizStatusFilter === 'COMPLETED') {
        list = list.filter((q) => (q.status || 'OPEN') === 'COMPLETED');
      } else if (quizStatusFilter === 'ACTIVE_ONLY') {
        list = list.filter((q) => (q.status || 'OPEN') !== 'COMPLETED');
      }
    }
    return list;
  }, [allQuizzes, selectedQuizScope, quizStatusFilter]);

  const isMultiQuizScope = selectedQuizScope === 'ALL_QUIZZES' && scopedQuizzes.length > 1;
  const isViewingSingleActiveQuiz = scopedQuizzes.length === 1 && scopedQuizzes[0].id === activeQuizId;

  // Aggregated Teams, Scores, Rounds, Questions, and Attempts across scopedQuizzes
  const teams = useMemo(() => {
    const map = new Map<string, TeamRecord>();
    scopedQuizzes.forEach((q) => {
      (q.teams || []).forEach((t) => {
        if (!map.has(t.id)) map.set(t.id, t);
      });
    });
    return Array.from(map.values());
  }, [scopedQuizzes]);

  const teamScores = useMemo(() => {
    const sums: Record<string, number> = {};
    scopedQuizzes.forEach((q) => {
      Object.entries(q.teamScores || {}).forEach(([tId, pts]) => {
        sums[tId] = (sums[tId] || 0) + pts;
      });
    });
    return sums;
  }, [scopedQuizzes]);

  // Unified Rounds by round index (R1, R2, R3, R4...) across scoped quizzes
  const rounds = useMemo(() => {
    if (scopedQuizzes.length === 1) return scopedQuizzes[0].rounds || [];
    const byIdx = new Map<number, RoundConfig>();
    scopedQuizzes.forEach((q) => {
      (q.rounds || []).forEach((r) => {
        if (!byIdx.has(r.index)) {
          byIdx.set(r.index, {
            ...r,
            id: `ROUND_IDX_${r.index}`,
            questionIds: [...(r.questionIds || [])],
          });
        } else {
          const existing = byIdx.get(r.index)!;
          existing.questionIds = [...(existing.questionIds || []), ...(r.questionIds || [])];
        }
      });
    });
    return Array.from(byIdx.values()).sort((a, b) => a.index - b.index);
  }, [scopedQuizzes]);

  // Flattened Scoped Question Items (preserves quiz, match, and subround context for every question)
  const scopedQuestionItems = useMemo<ScopedQuestionItem[]>(() => {
    const list: ScopedQuestionItem[] = [];
    scopedQuizzes.forEach((q) => {
      const rMap = new Map<
        string,
        { id: string; index: number; label: string; matchId?: string; matchTitle?: string; subroundId?: string; subroundTitle?: string }
      >();
      (q.rounds || []).forEach((r) => {
        const label = `R${r.index}: ${r.title.en?.split(':')[1]?.trim() || r.title.mr || `Round ${r.index}`}`;
        const normId = scopedQuizzes.length === 1 ? r.id : `ROUND_IDX_${r.index}`;
        if (r.matches && r.matches.length > 0) {
          r.matches.forEach((m) => {
            (m.questionIds || []).forEach((qId) => {
              const sr = findSubroundForQuestion(r, m, qId);
              rMap.set(qId, {
                id: normId,
                index: r.index,
                label,
                matchId: m.id,
                matchTitle: m.title,
                subroundId: sr?.id,
                subroundTitle: sr ? sr.title?.en || sr.title?.mr || `Subround ${sr.index}` : undefined,
              });
            });
          });
        } else {
          (r.questionIds || []).forEach((qId) => rMap.set(qId, { id: normId, index: r.index, label }));
        }
      });
      (q.questions || []).forEach((question, idx) => {
        const r = rMap.get(question.id);
        const att = (q.attemptLog || []).find((a) => a.questionId === question.id);
        list.push({
          quizId: q.id,
          quizTitle: q.title,
          quizYear: q.year,
          globalIdx: idx,
          question,
          roundId: r?.id ?? 'UNASSIGNED',
          roundIndex: r?.index ?? 0,
          roundLabel: r?.label ?? 'Unassigned Round',
          matchId: r?.matchId,
          matchTitle: r?.matchTitle,
          subroundId: r?.subroundId,
          subroundTitle: r?.subroundTitle,
          attempt: att,
        });
      });
    });
    return list;
  }, [scopedQuizzes]);

  const attemptLog = useMemo(() => scopedQuizzes.flatMap((q) => q.attemptLog || []), [scopedQuizzes]);

  // Global Cross-Filters
  const [roundFilter, setRoundFilter] = useState<string>('ALL');
  const [matchFilter, setMatchFilter] = useState<string>('ALL');
  const [subroundFilter, setSubroundFilter] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | 'EASY' | 'MEDIUM' | 'HARD'>('ALL');
  const [routeFilter, setRouteFilter] = useState<'ALL' | 'DIRECT' | 'PASS' | 'BUZZER'>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<'ALL' | 'SCORED' | 'PENDING'>('ALL');
  const [showFilters, setShowFilters] = useState(true);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerPageSize, setLedgerPageSize] = useState<number>(10);

  const jumpToSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: true }));
    setTimeout(() => {
      document.getElementById(`analytics-sec-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  // Interactive Focus & Head-to-Head State
  const [highlightedTeamId, setHighlightedTeamId] = useState<string | null>(null);
  const [compareTeamA, setCompareTeamA] = useState<string>('');
  const [compareTeamB, setCompareTeamB] = useState<string>('');

  // Self-Service Pivot Explorer State
  const [pivotDim, setPivotDim] = useState<PivotDimension>('QUIZ');
  const [pivotMetric, setPivotMetric] = useState<PivotMetric>('ACCURACY');
  const [pivotSort, setPivotSort] = useState<'DESC' | 'ASC'>('DESC');
  const [pivotView, setPivotView] = useState<'BAR' | 'TABLE'>('BAR');

  const [copiedSummary, setCopiedSummary] = useState(false);
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    executive: true,
    historical: true,
    teams: true,
    diagnostics: true,
    telemetry: true,
    explorer: true,
    ledger: true,
  });

  const toggleSection = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const allExpanded = Object.values(openSections).every(Boolean);
  const toggleAllSections = () => {
    const next = !allExpanded;
    setOpenSections({
      executive: next,
      historical: next,
      teams: next,
      diagnostics: next,
      telemetry: next,
      explorer: next,
      ledger: next,
    });
  };

  const activeFilterCount =
    (quizStatusFilter !== 'ALL' && selectedQuizScope === 'ALL_QUIZZES' ? 1 : 0) +
    (roundFilter !== 'ALL' ? 1 : 0) +
    (matchFilter !== 'ALL' ? 1 : 0) +
    (subroundFilter !== 'ALL' ? 1 : 0) +
    (teamFilter !== 'ALL' ? 1 : 0) +
    (subjectFilter !== 'ALL' ? 1 : 0) +
    (difficultyFilter !== 'ALL' ? 1 : 0) +
    (routeFilter !== 'ALL' ? 1 : 0);

  const resetAllFilters = () => {
    setQuizStatusFilter('ALL');
    setRoundFilter('ALL');
    setMatchFilter('ALL');
    setSubroundFilter('ALL');
    setTeamFilter('ALL');
    setSubjectFilter('ALL');
    setDifficultyFilter('ALL');
    setRouteFilter('ALL');
    setHighlightedTeamId(null);
  };

  // Unique Matches & Subrounds across scopedQuizzes (for dynamic cross-filters & diagnostics)
  const availableMatchOptions = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    const seen = new Set<string>();
    scopedQuizzes.forEach((qz) => {
      (qz.rounds || []).forEach((r) => {
        (r.matches || []).forEach((m) => {
          if (!seen.has(m.id)) {
            seen.add(m.id);
            out.push({ id: m.id, label: `R${r.index} · ${m.title}` });
          }
        });
      });
    });
    return out;
  }, [scopedQuizzes]);

  const availableSubroundOptions = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    scopedQuizzes.forEach((qz) => {
      (qz.rounds || []).forEach((r) => {
        if (!hasExplicitSubrounds(r)) return;
        (r.subrounds || []).forEach((sr) => {
          const title = sr.title?.en || sr.title?.mr || `Subround ${sr.index}`;
          if (!seen.has(title)) {
            seen.add(title);
            out.push(title);
          }
        });
      });
    });
    return out;
  }, [scopedQuizzes]);

  // Lookup Maps
  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  // All Unique Subjects
  const allSubjects = useMemo(
    () => Array.from(new Set(scopedQuestionItems.map((i) => i.question.subjectTag ?? 'General'))).sort(),
    [scopedQuestionItems]
  );

  // Filtered Question Items (for composition & ledger)
  const filteredQuestionItems = useMemo(() => {
    return scopedQuestionItems.filter((item) => {
      if (roundFilter !== 'ALL' && item.roundId !== roundFilter) return false;
      if (matchFilter !== 'ALL' && item.matchId !== matchFilter) return false;
      if (subroundFilter !== 'ALL' && item.subroundTitle !== subroundFilter) return false;
      if (subjectFilter !== 'ALL' && (item.question.subjectTag ?? 'General') !== subjectFilter) return false;
      if (difficultyFilter !== 'ALL' && (item.question.difficulty ?? 'MEDIUM') !== difficultyFilter) return false;
      return true;
    });
  }, [scopedQuestionItems, roundFilter, matchFilter, subroundFilter, subjectFilter, difficultyFilter]);

  // Enriched & Cross-Filtered Attempts across ALL scoped quizzes
  const enrichedAttempts = useMemo<EnrichedAttempt[]>(() => {
    const out: EnrichedAttempt[] = [];
    scopedQuizzes.forEach((qz) => {
      const qById = new Map((qz.questions || []).map((q) => [q.id, q]));
      const tById = new Map((qz.teams || []).map((t) => [t.id, t]));
      const rById = new Map((qz.rounds || []).map((r) => [r.id, r]));
      const rByQ = new Map<
        string,
        { id: string; index: number; label: string; matchId?: string; matchTitle?: string; subroundId?: string; subroundTitle?: string; isBuzzer?: boolean }
      >();
      (qz.rounds || []).forEach((r) => {
        const label = `R${r.index}: ${r.title.en?.split(':')[1]?.trim() || r.title.mr || `Round ${r.index}`}`;
        const normId = scopedQuizzes.length === 1 ? r.id : `ROUND_IDX_${r.index}`;
        if (r.matches && r.matches.length > 0) {
          r.matches.forEach((m) => {
            (m.questionIds || []).forEach((qId) => {
              const sr = findSubroundForQuestion(r, m, qId);
              rByQ.set(qId, {
                id: normId,
                index: r.index,
                label,
                matchId: m.id,
                matchTitle: m.title,
                subroundId: sr?.id,
                subroundTitle: sr ? sr.title?.en || sr.title?.mr || `Subround ${sr.index}` : undefined,
                isBuzzer: isQuestionBuzzerInMatch(r, m, qId),
              });
            });
          });
        } else {
          (r.questionIds || []).forEach((qId) => rByQ.set(qId, { id: normId, index: r.index, label }));
        }
      });
      (qz.attemptLog || []).forEach((a) => {
        const q = qById.get(a.questionId);
        const t = tById.get(a.teamId) || teamById.get(a.teamId);
        const rInfo = rByQ.get(a.questionId);
        const rObj = a.roundId ? rById.get(a.roundId) : undefined;
        const mObj = rObj?.matches?.find((mt) => mt.id === a.matchId);
        const srObj = a.subroundId && rObj?.subrounds
          ? rObj.subrounds.find((s) => s.id === a.subroundId)
          : findSubroundForQuestion(rObj, mObj, a.questionId);
        const srTitle = srObj
          ? srObj.title?.en || srObj.title?.mr || `Subround ${srObj.index}`
          : rInfo?.subroundTitle;
        const isBuzz = rObj ? isQuestionBuzzerInMatch(rObj, mObj, a.questionId) : Boolean(rInfo?.isBuzzer);

        const entry: EnrichedAttempt = {
          quizId: qz.id,
          quizTitle: qz.title,
          quizYear: qz.year,
          quizStatus: qz.status || 'OPEN',
          attempt: a,
          question: q,
          roundId: rInfo?.id ?? 'UNASSIGNED',
          roundIndex: rInfo?.index ?? 0,
          roundLabel: rInfo?.label ?? 'Unassigned Round',
          matchId: a.matchId || rInfo?.matchId,
          matchTitle: mObj?.title || rInfo?.matchTitle,
          subroundId: srObj?.id || a.subroundId || rInfo?.subroundId,
          subroundTitle: srTitle,
          isBuzzer: isBuzz,
          teamName: t?.teamName ?? a.teamId,
          teamBadge: t?.tableBadge ?? a.teamId,
          subject: q?.subjectTag ?? 'General',
          difficulty: (q?.difficulty ?? 'MEDIUM') as 'EASY' | 'MEDIUM' | 'HARD',
          formatLabel: q ? getQuestionTypeMeta(q.typeId).shortLabel : 'Unknown',
          speedBucket: getSpeedBucket(a.responseSec),
        };
        if (roundFilter !== 'ALL' && entry.roundId !== roundFilter) return;
        if (matchFilter !== 'ALL' && entry.matchId !== matchFilter) return;
        if (subroundFilter !== 'ALL' && entry.subroundTitle !== subroundFilter) return;
        if (teamFilter !== 'ALL' && entry.attempt.teamId !== teamFilter) return;
        if (subjectFilter !== 'ALL' && entry.subject !== subjectFilter) return;
        if (difficultyFilter !== 'ALL' && entry.difficulty !== difficultyFilter) return;
        if (routeFilter === 'DIRECT' && (entry.attempt.isPassed || entry.isBuzzer)) return;
        if (routeFilter === 'PASS' && !entry.attempt.isPassed) return;
        if (routeFilter === 'BUZZER' && !entry.isBuzzer) return;
        out.push(entry);
      });
    });
    return out;
  }, [scopedQuizzes, teamById, roundFilter, matchFilter, subroundFilter, teamFilter, subjectFilter, difficultyFilter, routeFilter]);

  // Cross-Quiz Historical Comparison Summary (one row per stored quiz)
  const crossQuizSummary = useMemo(() => {
    return allQuizzes.map((qz) => {
      const atts = qz.attemptLog || [];
      const corr = atts.filter((a) => a.outcome === 'CORRECT').length;
      const acc = atts.length > 0 ? Math.round((corr / atts.length) * 100) : null;
      const avgTime = atts.length > 0 ? (atts.reduce((s, a) => s + a.responseSec, 0) / atts.length).toFixed(1) : '—';
      const totalHalfPts = Object.values(qz.teamScores || {}).reduce((s, v) => s + v, 0);
      const leader = [...(qz.teams || [])]
        .map((t) => ({ name: t.teamName, score: qz.teamScores?.[t.id] ?? 0 }))
        .sort((a, b) => b.score - a.score)[0];
      return {
        id: qz.id,
        title: qz.title,
        year: qz.year,
        status: qz.status || 'OPEN',
        teamCount: (qz.teams || []).length,
        scored: atts.length,
        totalQ: (qz.questions || []).length,
        acc,
        avgTime,
        totalHalfPts,
        leaderName: leader?.name || '—',
        leaderScore: leader?.score ?? 0,
      };
    });
  }, [allQuizzes]);

  // Sorted Leaderboard
  const sortedLeaderboard = useMemo(() => {
    return [...teams]
      .map((t) => ({
        teamId: t.id,
        teamName: t.teamName,
        schoolName: t.schoolName,
        tableBadge: t.tableBadge ?? t.id,
        scoreHalfPoints: teamScores[t.id] ?? 0,
      }))
      .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints)
      .map((t, i) => ({ ...t, rank: i + 1 }));
  }, [teams, teamScores]);

  // Initialize default Head-to-Head pair
  const effTeamA = compareTeamA && teamById.has(compareTeamA) ? compareTeamA : sortedLeaderboard[0]?.teamId || '';
  const effTeamB = compareTeamB && teamById.has(compareTeamB) ? compareTeamB : sortedLeaderboard[1]?.teamId || '';

  // Core KPIs (react to filters!)
  const totalQCount = filteredQuestionItems.length;
  const scoredCount = enrichedAttempts.length;
  const correctCount = enrichedAttempts.filter((e) => e.attempt.outcome === 'CORRECT').length;
  const wrongCount = scoredCount - correctCount;
  const accuracyPct = scoredCount > 0 ? Math.round((correctCount / scoredCount) * 100) : null;
  const passedList = enrichedAttempts.filter((e) => e.attempt.isPassed);
  const passSteals = passedList.filter((e) => e.attempt.outcome === 'CORRECT').length;
  const passStealPct = passedList.length > 0 ? Math.round((passSteals / passedList.length) * 100) : null;
  const avgSec =
    scoredCount > 0
      ? (enrichedAttempts.reduce((s, e) => s + e.attempt.responseSec, 0) / scoredCount).toFixed(1)
      : null;
  const fastestSec = scoredCount > 0 ? Math.min(...enrichedAttempts.map((e) => e.attempt.responseSec)) : null;
  const slowestSec = scoredCount > 0 ? Math.max(...enrichedAttempts.map((e) => e.attempt.responseSec)) : null;
  const totalAwardedHalfPts = enrichedAttempts.reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
  const directAwardedHalfPts = enrichedAttempts
    .filter((e) => !e.attempt.isPassed)
    .reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
  const passAwardedHalfPts = totalAwardedHalfPts - directAwardedHalfPts;

  // Team Matrix (with per-round scores & streaks)
  const teamMatrix = useMemo(() => {
    return sortedLeaderboard.map((t) => {
      const atts = enrichedAttempts.filter((e) => e.attempt.teamId === t.teamId);
      const directHits = atts.filter((e) => !e.attempt.isPassed && e.attempt.outcome === 'CORRECT').length;
      const steals = atts.filter((e) => e.attempt.isPassed && e.attempt.outcome === 'CORRECT').length;
      const wrongs = atts.filter((e) => e.attempt.outcome === 'WRONG').length;
      const filteredHalfPts = atts.reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
      const acc = atts.length > 0 ? Math.round(((directHits + steals) / atts.length) * 100) : null;
      const avgTime = atts.length > 0 ? (atts.reduce((s, e) => s + e.attempt.responseSec, 0) / atts.length).toFixed(1) : '—';
      let bestStreak = 0;
      let curStreak = 0;
      atts.forEach((e) => {
        if (e.attempt.outcome === 'CORRECT') {
          curStreak += 1;
          if (curStreak > bestStreak) bestStreak = curStreak;
        } else {
          curStreak = 0;
        }
      });
      const perRoundHalfPts: Record<string, number> = {};
      rounds.forEach((r) => {
        perRoundHalfPts[r.id] = atts
          .filter((e) => e.roundId === r.id)
          .reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
      });
      return {
        ...t,
        attempts: atts.length,
        directHits,
        passHits: steals,
        wrongs,
        filteredHalfPts,
        acc,
        avgTime,
        bestStreak,
        perRoundHalfPts,
      };
    });
  }, [sortedLeaderboard, enrichedAttempts, rounds]);

  // Score Trajectory Series (Full match progression)
  const trajectorySeries = useMemo(() => {
    const palette = [
      'var(--color-accent)',
      'var(--color-cool)',
      'var(--color-ok)',
      'var(--color-warn)',
      'var(--color-bad)',
      'var(--color-ink-2)',
    ];
    return sortedLeaderboard.map((t, idx) => {
      const net = attemptLog.filter((a) => a.teamId === t.teamId).reduce((s, a) => s + a.deltaHalfPoints, 0);
      let running = t.scoreHalfPoints - net;
      const pts: number[] = [running / 2];
      for (const a of attemptLog) {
        if (a.teamId === t.teamId) running += a.deltaHalfPoints;
        pts.push(running / 2);
      }
      return { teamId: t.teamId, teamName: t.teamName, color: palette[idx % palette.length], points: pts };
    });
  }, [sortedLeaderboard, attemptLog]);

  const maxTrajectoryY = Math.max(10, ...trajectorySeries.flatMap((s) => s.points));

  // Round Diagnostics
  const roundDiagnostics = useMemo(() => {
    return rounds.map((r) => {
      const qIds = r.questionIds ?? [];
      const atts = enrichedAttempts.filter((e) => e.roundId === r.id);
      const corr = atts.filter((e) => e.attempt.outcome === 'CORRECT').length;
      const halfPts = atts.reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
      const rAvg = atts.length > 0 ? (atts.reduce((s, e) => s + e.attempt.responseSec, 0) / atts.length).toFixed(1) : '—';
      return {
        id: r.id,
        index: r.index,
        title: r.title.en?.split(':')[1]?.trim() || r.title.mr || `Round ${r.index}`,
        mode: r.mode,
        totalQ: qIds.length,
        scored: atts.length,
        acc: atts.length > 0 ? Math.round((corr / atts.length) * 100) : null,
        halfPts,
        avgSec: rAvg,
      };
    });
  }, [rounds, enrichedAttempts]);

  // Subject Mastery & Difficulty Matrix
  const subjectStats = useMemo(() => {
    const map = new Map<
      string,
      { total: number; easy: number; medium: number; hard: number; scored: number; correct: number; avgSecSum: number }
    >();
    filteredQuestionItems.forEach(({ question: q }) => {
      const subj = q.subjectTag ?? 'General';
      const row = map.get(subj) ?? { total: 0, easy: 0, medium: 0, hard: 0, scored: 0, correct: 0, avgSecSum: 0 };
      row.total += 1;
      if (q.difficulty === 'EASY') row.easy += 1;
      else if (q.difficulty === 'HARD') row.hard += 1;
      else row.medium += 1;
      map.set(subj, row);
    });
    enrichedAttempts.forEach((e) => {
      const row = map.get(e.subject) ?? { total: 0, easy: 0, medium: 0, hard: 0, scored: 0, correct: 0, avgSecSum: 0 };
      row.scored += 1;
      if (e.attempt.outcome === 'CORRECT') row.correct += 1;
      row.avgSecSum += e.attempt.responseSec;
      map.set(e.subject, row);
    });
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [filteredQuestionItems, enrichedAttempts]);

  // Format Breakdown
  const formatStats = useMemo(() => {
    const map = new Map<string, { label: string; total: number; scored: number; correct: number }>();
    filteredQuestionItems.forEach(({ question: q }) => {
      const label = getQuestionTypeMeta(q.typeId).shortLabel;
      const row = map.get(q.typeId) ?? { label, total: 0, scored: 0, correct: 0 };
      row.total += 1;
      map.set(q.typeId, row);
    });
    enrichedAttempts.forEach((e) => {
      const key = e.question?.typeId ?? 'UNKNOWN';
      const row = map.get(key) ?? { label: e.formatLabel, total: 0, scored: 0, correct: 0 };
      row.scored += 1;
      if (e.attempt.outcome === 'CORRECT') row.correct += 1;
      map.set(key, row);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredQuestionItems, enrichedAttempts]);

  // Latency Histogram (Correct vs Wrong stacked!)
  const latencyHistogram = useMemo(() => {
    return SPEED_BUCKETS.map((b) => {
      const inB = enrichedAttempts.filter((e) => e.attempt.responseSec >= b.min && e.attempt.responseSec <= b.max);
      const corr = inB.filter((e) => e.attempt.outcome === 'CORRECT').length;
      const wrong = inB.length - corr;
      return { label: b.label, total: inB.length, correct: corr, wrong };
    });
  }, [enrichedAttempts]);
  const maxLatencyCount = Math.max(1, ...latencyHistogram.map((b) => b.total));

  // Self-Service Pivot Explorer Engine (7 Dimensions × 7 Metrics = 49+ dynamic views!)
  const pivotRows = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; attempts: number; correct: number; wrong: number; halfPts: number; secSum: number; passSteals: number }
    >();

    const getKey = (e: EnrichedAttempt): string => {
      switch (pivotDim) {
        case 'QUIZ':
          return `${e.quizYear} · ${e.quizTitle}`;
        case 'YEAR':
          return String(e.quizYear);
        case 'TEAM':
          return `${e.teamBadge} · ${e.teamName}`;
        case 'ROUND':
          return e.roundLabel;
        case 'MATCH':
          return e.matchTitle ? `R${e.roundIndex} · ${e.matchTitle}` : e.roundLabel;
        case 'SUBROUND':
          return e.subroundTitle || 'Standard (Flat)';
        case 'SUBJECT':
          return e.subject;
        case 'DIFFICULTY':
          return e.difficulty;
        case 'FORMAT':
          return e.formatLabel;
        case 'ROUTE':
          return e.isBuzzer ? '⚡ Buzzer' : e.attempt.isPassed ? 'Passed / Bounced' : 'Direct Turn';
        case 'SPEED':
          return e.speedBucket;
      }
    };

    enrichedAttempts.forEach((e) => {
      const k = getKey(e);
      const g = groups.get(k) ?? { key: k, attempts: 0, correct: 0, wrong: 0, halfPts: 0, secSum: 0, passSteals: 0 };
      g.attempts += 1;
      if (e.attempt.outcome === 'CORRECT') {
        g.correct += 1;
        if (e.attempt.isPassed) g.passSteals += 1;
      } else {
        g.wrong += 1;
      }
      g.halfPts += e.attempt.deltaHalfPoints;
      g.secSum += e.attempt.responseSec;
      groups.set(k, g);
    });

    const rows = Array.from(groups.values()).map((g) => {
      const acc = g.attempts > 0 ? Math.round((g.correct / g.attempts) * 100) : 0;
      const avgT = g.attempts > 0 ? Number((g.secSum / g.attempts).toFixed(1)) : 0;
      const metricValue =
        pivotMetric === 'POINTS'
          ? g.halfPts / 2
          : pivotMetric === 'ACCURACY'
          ? acc
          : pivotMetric === 'ATTEMPTS'
          ? g.attempts
          : pivotMetric === 'AVG_TIME'
          ? avgT
          : pivotMetric === 'CORRECT'
          ? g.correct
          : pivotMetric === 'WRONG'
          ? g.wrong
          : g.passSteals;
      const formattedValue =
        pivotMetric === 'POINTS'
          ? `${formatScoreHalfPoints(g.halfPts, useDevanagariNumerals)} pts`
          : pivotMetric === 'ACCURACY'
          ? `${acc}%`
          : pivotMetric === 'AVG_TIME'
          ? `${avgT}s`
          : String(metricValue);
      return { ...g, acc, avgT, metricValue, formattedValue };
    });

    rows.sort((a, b) => (pivotSort === 'DESC' ? b.metricValue - a.metricValue : a.metricValue - b.metricValue));
    return rows;
  }, [enrichedAttempts, pivotDim, pivotMetric, pivotSort, useDevanagariNumerals]);

  const maxPivotVal = Math.max(1, ...pivotRows.map((r) => Math.abs(r.metricValue)));

  // Auto-Generated Executive Insights
  const smartInsights = useMemo(() => {
    const cards: Array<{ tag: string; title: string; detail: string; tone: 'ok' | 'warn' | 'cool' | 'accent' }> = [];

    if (sortedLeaderboard.length >= 2) {
      const lead = sortedLeaderboard[0];
      const runner = sortedLeaderboard[1];
      const gap = lead.scoreHalfPoints - runner.scoreHalfPoints;
      cards.push({
        tag: 'Standings',
        title: gap === 0 ? `Tied at #1` : `${lead.teamName} leads by ${formatScoreHalfPoints(gap, useDevanagariNumerals)} pts`,
        detail: `${lead.tableBadge} (${formatScoreHalfPoints(lead.scoreHalfPoints, useDevanagariNumerals)} pts) vs ${runner.teamName} (${formatScoreHalfPoints(runner.scoreHalfPoints, useDevanagariNumerals)} pts).`,
        tone: 'accent',
      });
    }

    const fastestTeam = [...teamMatrix]
      .filter((t) => t.attempts > 0)
      .sort((a, b) => Number(a.avgTime) - Number(b.avgTime))[0];
    if (fastestTeam) {
      cards.push({
        tag: 'Speed Ace',
        title: `${fastestTeam.teamName} · ${fastestTeam.avgTime}s avg`,
        detail: `Fastest average response across ${fastestTeam.attempts} scored attempt(s) (${fastestTeam.acc ?? 0}% accuracy).`,
        tone: 'cool',
      });
    }

    const stealSpecialist = [...teamMatrix].filter((t) => t.passHits > 0).sort((a, b) => b.passHits - a.passHits)[0];
    if (stealSpecialist) {
      cards.push({
        tag: 'Pass Specialist',
        title: `${stealSpecialist.teamName} · ${stealSpecialist.passHits} steal(s)`,
        detail: `Highest points converted from bounced/passed questions in the current slice.`,
        tone: 'ok',
      });
    }

    const scoredSubjects = subjectStats.filter(([, s]) => s.scored > 0);
    if (scoredSubjects.length > 0) {
      const hardest = [...scoredSubjects].sort((a, b) => a[1].correct / a[1].scored - b[1].correct / b[1].scored)[0];
      const pct = Math.round((hardest[1].correct / hardest[1].scored) * 100);
      cards.push({
        tag: 'Toughest Subject',
        title: `${hardest[0]} · ${pct}% accuracy`,
        detail: `${hardest[1].correct}/${hardest[1].scored} correct across ${hardest[1].total} question(s).`,
        tone: 'warn',
      });
    }

    const streakLeader = [...teamMatrix].filter((t) => t.bestStreak >= 2).sort((a, b) => b.bestStreak - a.bestStreak)[0];
    if (streakLeader) {
      cards.push({
        tag: 'Hot Streak',
        title: `${streakLeader.teamName} · ${streakLeader.bestStreak} in a row`,
        detail: `Longest consecutive correct answer streak in the filtered view.`,
        tone: 'ok',
      });
    }

    return cards;
  }, [sortedLeaderboard, teamMatrix, subjectStats, useDevanagariNumerals]);

  // Ledger Rows
  const ledgerRows = useMemo(() => {
    const s = ledgerSearch.trim().toLowerCase();
    return filteredQuestionItems
      .filter(({ question: q, attempt: rawAtt }) => {
        if (ledgerStatusFilter === 'SCORED' && !rawAtt) return false;
        if (ledgerStatusFilter === 'PENDING' && rawAtt) return false;
        if (teamFilter !== 'ALL' && rawAtt && rawAtt.teamId !== teamFilter) return false;
        if (routeFilter === 'DIRECT' && rawAtt && rawAtt.isPassed) return false;
        if (routeFilter === 'PASS' && rawAtt && !rawAtt.isPassed) return false;
        if (s) {
          return (
            (q.prompt.mr ?? '').toLowerCase().includes(s) ||
            (q.prompt.en ?? '').toLowerCase().includes(s) ||
            (q.subjectTag ?? '').toLowerCase().includes(s) ||
            getQuestionTypeMeta(q.typeId).label.toLowerCase().includes(s)
          );
        }
        return true;
      });
  }, [filteredQuestionItems, ledgerSearch, ledgerStatusFilter, teamFilter, routeFilter]);

  // Head-to-Head Metrics
  const h2hA = teamMatrix.find((t) => t.teamId === effTeamA);
  const h2hB = teamMatrix.find((t) => t.teamId === effTeamB);

  const handleCopySummary = () => {
    const scopeTitle =
      selectedQuizScope === 'ALL_QUIZZES'
        ? `All Quizzes Combined (${scopedQuizzes.length})`
        : scopedQuizzes[0]?.title || 'Active Quiz';
    const lines = [
      `PrashnaManjusha Analytics Brief — ${scopeTitle}`,
      `Progress: ${scoredCount}/${totalQCount} scored | Accuracy: ${accuracyPct ?? '—'}% | Avg Speed: ${avgSec ?? '—'}s`,
      `Standings: ${sortedLeaderboard
        .map((t) => `#${t.rank} ${t.teamName} (${formatScoreHalfPoints(t.scoreHalfPoints, false)} pts)`)
        .join(' | ')}`,
      ...smartInsights.map((i) => `- [${i.tag}] ${i.title}: ${i.detail}`),
    ].join('\n');
    navigator.clipboard?.writeText(lines).catch(() => {});
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2200);
  };

  const handleExportCsv = () => {
    const header = 'Quiz,Year,Q#,Round,Format,Subject,Difficulty,Status,Team,Route,Outcome,PointsDelta,ResponseSec\n';
    const body = ledgerRows
      .map(({ quizTitle, quizYear, question: q, globalIdx, attempt: rawAtt, roundLabel }) => {
        const teamName = rawAtt ? teamById.get(rawAtt.teamId)?.teamName ?? rawAtt.teamId : '';
        return [
          `"${quizTitle.replace(/"/g, '""')}"`,
          quizYear,
          globalIdx + 1,
          `"${roundLabel.replace(/"/g, '""')}"`,
          `"${getQuestionTypeMeta(q.typeId).shortLabel}"`,
          `"${(q.subjectTag ?? 'General').replace(/"/g, '""')}"`,
          q.difficulty ?? 'MEDIUM',
          rawAtt ? 'SCORED' : 'PENDING',
          `"${teamName.replace(/"/g, '""')}"`,
          rawAtt ? (rawAtt.isPassed ? 'PASS' : 'DIRECT') : '',
          rawAtt?.outcome ?? '',
          rawAtt ? rawAtt.deltaHalfPoints / 2 : '',
          rawAtt?.responseSec ?? '',
        ].join(',');
      })
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prashnamanjusha-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const SectionHeader: React.FC<{ id: SectionKey; title: string; subtitle: string; badge?: string }> = ({
    id,
    title,
    subtitle,
    badge,
  }) => (
    <button
      type="button"
      onClick={() => toggleSection(id)}
      aria-expanded={openSections[id]}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        background: 'transparent',
        border: 'none',
        padding: 0,
        cursor: 'pointer',
        textAlign: 'left',
        color: 'var(--color-ink)',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>
            {openSections[id] ? '▾ ' : '▸ '}
            {title}
          </span>
          {badge && <span className="status-pill cool">{badge}</span>}
        </div>
        <div className="panel-subtext" style={{ marginTop: '2px' }}>{subtitle}</div>
      </div>
      <span className="tool-btn" style={{ pointerEvents: 'none', padding: '3px 8px', fontSize: '0.72rem' }}>
        {openSections[id] ? 'Collapse' : 'Expand'}
      </span>
    </button>
  );

  return (
    <div className="section-container" style={{ maxWidth: '1360px', gap: 'var(--space-md)' }}>
      {/* Top Studio Header */}
      <div className="panel-card" style={{ gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Analytics & Insights Studio</h2>
            <div className="panel-subtext">
              Slice by quiz, round, team, subject, difficulty, or attempt route. Every chart and KPI updates live.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="tool-btn" onClick={() => setShowFilters((p) => !p)}>
              {showFilters ? '▾ Hide Filters' : `▸ Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            </button>
            <button type="button" className="tool-btn" onClick={toggleAllSections}>
              {allExpanded ? 'Collapse All' : 'Expand All'}
            </button>
            <button type="button" className="tool-btn" onClick={handleCopySummary}>
              {copiedSummary ? 'Copied Brief' : 'Copy Brief'}
            </button>
            <button type="button" className="tool-btn" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button type="button" className="tool-btn accent" onClick={() => window.print()}>
              Print Report
            </button>
          </div>
        </div>

        {/* Quick Section Jump Pills */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          {(
            [
              { key: 'executive' as const, label: 'Executive' },
              ...(allQuizzes.length > 1 ? [{ key: 'historical' as const, label: 'Historical' }] : []),
              { key: 'teams' as const, label: 'Teams & H2H' },
              { key: 'diagnostics' as const, label: 'Rounds & Subjects' },
              { key: 'telemetry' as const, label: 'Speed & Pacing' },
              { key: 'explorer' as const, label: 'Pivot Explorer' },
              { key: 'ledger' as const, label: 'Audit Ledger' },
            ]
          ).map((sec) => (
            <button
              key={sec.key}
              type="button"
              className="tool-btn"
              style={{ padding: '3px 9px', fontSize: '0.72rem' }}
              onClick={() => jumpToSection(sec.key)}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* Universal Scope & Cross-Filter Ribbon (Collapsible, Balanced 4-Column Grid) */}
        {showFilters && (
        <div
          className="quiet-well"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '8px',
            padding: '10px 12px',
          }}
        >
          <label className="form-field">
            <span className="form-label">Quiz Scope</span>
            <select
              className="form-select"
              style={{ height: '32px' }}
              value={selectedQuizScope}
              onChange={(e) => {
                setSelectedQuizScope(e.target.value);
                resetAllFilters();
              }}
            >
              <option value="ALL_QUIZZES">All Quizzes Combined ({allQuizzes.length})</option>
              {allQuizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.year} · {q.title} ({q.status || 'OPEN'})
                </option>
              ))}
            </select>
          </label>

          {selectedQuizScope === 'ALL_QUIZZES' && (
            <label className="form-field">
              <span className="form-label">History Filter</span>
              <select
                className="form-select"
                style={{ height: '32px' }}
                value={quizStatusFilter}
                onChange={(e) => setQuizStatusFilter(e.target.value as any)}
              >
                <option value="ALL">All (Historical + Live)</option>
                <option value="COMPLETED">Completed Historical Only</option>
                <option value="ACTIVE_ONLY">Live / Open / Paused Only</option>
              </select>
            </label>
          )}

          <label className="form-field">
            <span className="form-label">Round</span>
            <select className="form-select" style={{ height: '32px' }} value={roundFilter} onChange={(e) => setRoundFilter(e.target.value)}>
              <option value="ALL">All Rounds ({rounds.length})</option>
              {rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  R{r.index}: {r.title.en?.split(':')[1]?.trim() || r.title.mr}
                </option>
              ))}
            </select>
          </label>

          {availableMatchOptions.length > 1 && (
            <label className="form-field">
              <span className="form-label">Match</span>
              <select className="form-select" style={{ height: '32px' }} value={matchFilter} onChange={(e) => setMatchFilter(e.target.value)}>
                <option value="ALL">All Matches ({availableMatchOptions.length})</option>
                {availableMatchOptions.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
          )}

          {availableSubroundOptions.length > 0 && (
            <label className="form-field">
              <span className="form-label">Subround</span>
              <select className="form-select" style={{ height: '32px' }} value={subroundFilter} onChange={(e) => setSubroundFilter(e.target.value)}>
                <option value="ALL">All Subrounds ({availableSubroundOptions.length})</option>
                {availableSubroundOptions.map((sr) => (
                  <option key={sr} value={sr}>{sr}</option>
                ))}
              </select>
            </label>
          )}

          <label className="form-field">
            <span className="form-label">Team</span>
            <select className="form-select" style={{ height: '32px' }} value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
              <option value="ALL">All Teams ({teams.length})</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tableBadge}: {t.teamName}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span className="form-label">Subject</span>
            <select className="form-select" style={{ height: '32px' }} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
              <option value="ALL">All Subjects ({allSubjects.length})</option>
              {allSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span className="form-label">Difficulty</span>
            <select
              className="form-select"
              style={{ height: '32px' }}
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as any)}
            >
              <option value="ALL">All Difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </label>

          <label className="form-field">
            <span className="form-label">Attempt Route</span>
            <select
              className="form-select"
              style={{ height: '32px' }}
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value as any)}
            >
              <option value="ALL">All Routes</option>
              <option value="DIRECT">Direct Turn Only</option>
              <option value="PASS">Passed / Bounce Only</option>
              <option value="BUZZER">⚡ Buzzer Only</option>
            </select>
          </label>
        </div>
        )}

        {activeFilterCount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span className="panel-subtext">
              Showing filtered slice: <strong>{scoredCount}</strong> scored attempt(s) across <strong>{totalQCount}</strong> question(s) ({activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active).
            </span>
            <button type="button" className="tool-btn danger" style={{ padding: '3px 10px' }} onClick={resetAllFilters}>
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* SECTION 1: EXECUTIVE SUMMARY & SMART INSIGHTS */}
      <div id="analytics-sec-executive" className="panel-card" style={{ gap: '14px' }}>
        <SectionHeader
          id="executive"
          title="1. Executive Summary & Smart Insights"
          subtitle="High-level competition health, scoring distribution, and automatically detected highlights."
          badge={`${scoredCount} / ${totalQCount} scored`}
        />
        {openSections.executive && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Completion</span>
                <span className="num" style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>
                  {totalQCount > 0 ? Math.round((scoredCount / totalQCount) * 100) : 0}%
                </span>
                <span className="panel-subtext">{scoredCount} of {totalQCount} questions</span>
              </div>

              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Live Accuracy</span>
                <span className="num" style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--color-ok)' }}>
                  {accuracyPct !== null ? `${accuracyPct}%` : '—'}
                </span>
                <span className="panel-subtext">{correctCount} correct · {wrongCount} wrong</span>
              </div>

              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Pass / Steal Rate</span>
                <span className="num" style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--color-cool)' }}>
                  {passStealPct !== null ? `${passStealPct}%` : '—'}
                </span>
                <span className="panel-subtext">{passSteals} / {passedList.length} passed</span>
              </div>

              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Avg Response Speed</span>
                <span className="num" style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>
                  {avgSec !== null ? `${avgSec}s` : '—'}
                </span>
                <span className="panel-subtext">
                  {fastestSec !== null ? `Range: ${fastestSec}s – ${slowestSec}s` : 'No attempts yet'}
                </span>
              </div>

              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Points Awarded (Slice)</span>
                <span className="num" style={{ fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--color-accent)' }}>
                  {formatScoreHalfPoints(totalAwardedHalfPts, useDevanagariNumerals)}
                </span>
                <span className="panel-subtext">
                  Direct {formatScoreHalfPoints(directAwardedHalfPts, useDevanagariNumerals)} · Pass {formatScoreHalfPoints(passAwardedHalfPts, useDevanagariNumerals)}
                </span>
              </div>

              <div className="quiet-well" style={{ gap: '4px' }}>
                <span className="panel-subtext">Current #1 Leader</span>
                <span style={{ fontSize: 'var(--text-md)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {sortedLeaderboard[0]?.teamName || '—'}
                </span>
                <span className="panel-subtext">
                  {sortedLeaderboard[0]
                    ? `${formatScoreHalfPoints(sortedLeaderboard[0].scoreHalfPoints, useDevanagariNumerals)} pts total`
                    : 'No teams'}
                </span>
              </div>
            </div>

            {smartInsights.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, smartInsights.length)}, minmax(0, 1fr))`, gap: '10px' }}>
                {smartInsights.slice(0, 4).map((ins, i) => (
                  <div
                    key={i}
                    className="quiet-well"
                    style={{
                      borderLeft: `3px solid var(--color-${ins.tone})`,
                      gap: '4px',
                      padding: '10px 12px',
                    }}
                  >
                    <span className="form-label" style={{ color: `var(--color-${ins.tone})` }}>{ins.tag}</span>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{ins.title}</div>
                    <div className="panel-subtext">{ins.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* CROSS-QUIZ HISTORICAL COMPARISON */}
      {allQuizzes.length > 1 && (
        <div id="analytics-sec-historical" className="panel-card" style={{ gap: '12px' }}>
          <SectionHeader
            id="historical"
            title="Historical & Cross-Quiz Comparison"
            subtitle="Compare accuracy, pacing, completion, and winners across all historical and active competitions."
            badge={`${allQuizzes.length} Competitions`}
          />
          {openSections.historical && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col">Competition</th>
                    <th scope="col">Status</th>
                    <th scope="col">Teams</th>
                    <th scope="col">Scored / Qs</th>
                    <th scope="col">Accuracy</th>
                    <th scope="col">Avg Speed</th>
                    <th scope="col">Leader / Winner</th>
                    <th scope="col">Scope</th>
                  </tr>
                </thead>
                <tbody>
                  {crossQuizSummary.map((q) => {
                    const isFocused = selectedQuizScope === q.id;
                    return (
                      <tr
                        key={q.id}
                        style={{ backgroundColor: isFocused ? 'var(--color-accent-soft)' : undefined }}
                      >
                        <td className="num" style={{ fontWeight: 700 }}>{q.year}</td>
                        <td style={{ fontWeight: 600 }}>{q.title}</td>
                        <td>
                          <span className={`status-pill ${q.status === 'LIVE' ? 'ok' : q.status === 'PAUSED' ? 'warn' : q.status === 'OPEN' ? 'cool' : ''}`}>
                            {q.status}
                          </span>
                        </td>
                        <td className="num">{q.teamCount}</td>
                        <td className="num">{q.scored} / {q.totalQ}</td>
                        <td className="num" style={{ color: q.acc !== null && q.acc >= 60 ? 'var(--color-ok)' : 'var(--color-ink)' }}>
                          {q.acc !== null ? `${q.acc}%` : '—'}
                        </td>
                        <td className="num">{q.avgTime !== '—' ? `${q.avgTime}s` : '—'}</td>
                        <td>
                          <span style={{ fontWeight: 600 }}>{q.leaderName}</span>
                          <span className="panel-subtext"> ({formatScoreHalfPoints(q.leaderScore, useDevanagariNumerals)} pts)</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`tool-btn ${isFocused ? 'accent' : ''}`}
                            onClick={() => setSelectedQuizScope(isFocused ? 'ALL_QUIZZES' : q.id)}
                          >
                            {isFocused ? 'Showing' : 'Focus'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: TEAM PERFORMANCE, TRAJECTORY & HEAD-TO-HEAD */}
      <div id="analytics-sec-teams" className="panel-card" style={{ gap: '14px' }}>
        <SectionHeader
          id="teams"
          title="2. Team Standings, Score Trajectory & Head-to-Head"
          subtitle="Track momentum over time, inspect per-round scoring, and compare any two teams side by side."
          badge={`${teams.length} Teams`}
        />
        {openSections.teams && (
          <>
            <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
              {/* Interactive Multi-Line Score Trajectory */}
              <div className="quiet-well" style={{ gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Score Progression Over Match</span>
                  {highlightedTeamId && (
                    <button type="button" className="tool-btn" style={{ padding: '2px 8px', fontSize: '0.7rem' }} onClick={() => setHighlightedTeamId(null)}>
                      Show All Lines
                    </button>
                  )}
                </div>

                <svg viewBox="0 0 460 190" style={{ width: '100%', height: '190px', overflow: 'visible' }}>
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                    const y = 165 - f * 145;
                    return (
                      <g key={f}>
                        <line x1={32} y1={y} x2={448} y2={y} stroke="var(--color-rule)" strokeDasharray="2 3" />
                        <text x={28} y={y + 3} textAnchor="end" fontSize="9" fill="var(--color-muted)">
                          {Math.round(maxTrajectoryY * f)}
                        </text>
                      </g>
                    );
                  })}
                  {trajectorySeries.map((s) => {
                    const isDimmed = highlightedTeamId !== null && highlightedTeamId !== s.teamId;
                    const stepX = s.points.length > 1 ? 416 / (s.points.length - 1) : 0;
                    const poly = s.points
                      .map((v, i) => `${32 + i * stepX},${165 - (v / maxTrajectoryY) * 145}`)
                      .join(' ');
                    return (
                      <g key={s.teamId} opacity={isDimmed ? 0.18 : 1}>
                        <polyline fill="none" stroke={s.color} strokeWidth={highlightedTeamId === s.teamId ? 3 : 2} points={poly} />
                        {s.points.map((v, i) => (
                          <circle
                            key={i}
                            cx={32 + i * stepX}
                            cy={165 - (v / maxTrajectoryY) * 145}
                            r={highlightedTeamId === s.teamId ? 3.5 : 2.5}
                            fill={s.color}
                          />
                        ))}
                      </g>
                    );
                  })}
                </svg>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {trajectorySeries.map((s) => (
                    <button
                      key={s.teamId}
                      type="button"
                      className={`tool-btn ${highlightedTeamId === s.teamId ? 'accent' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                      onClick={() => setHighlightedTeamId((prev) => (prev === s.teamId ? null : s.teamId))}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          width: '8px',
                          height: '8px',
                          borderRadius: '2px',
                          backgroundColor: s.color,
                          marginRight: '6px',
                        }}
                      />
                      {s.teamName}
                    </button>
                  ))}
                </div>
              </div>

              {/* Head-to-Head Team Comparator */}
              <div className="quiet-well" style={{ gap: '10px' }}>
                <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Head-to-Head Comparator</span>
                <div className="form-grid-2">
                  <select className="form-select" style={{ height: '32px' }} value={effTeamA} onChange={(e) => setCompareTeamA(e.target.value)}>
                    {sortedLeaderboard.map((t) => (
                      <option key={t.teamId} value={t.teamId}>
                        {t.tableBadge}: {t.teamName}
                      </option>
                    ))}
                  </select>
                  <select className="form-select" style={{ height: '32px' }} value={effTeamB} onChange={(e) => setCompareTeamB(e.target.value)}>
                    {sortedLeaderboard.map((t) => (
                      <option key={t.teamId} value={t.teamId}>
                        {t.tableBadge}: {t.teamName}
                      </option>
                    ))}
                  </select>
                </div>

                {h2hA && h2hB ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[
                      {
                        label: 'Total Score',
                        a: formatScoreHalfPoints(h2hA.scoreHalfPoints, useDevanagariNumerals),
                        b: formatScoreHalfPoints(h2hB.scoreHalfPoints, useDevanagariNumerals),
                        aWins: h2hA.scoreHalfPoints > h2hB.scoreHalfPoints,
                        bWins: h2hB.scoreHalfPoints > h2hA.scoreHalfPoints,
                      },
                      {
                        label: 'Accuracy %',
                        a: h2hA.acc !== null ? `${h2hA.acc}%` : '—',
                        b: h2hB.acc !== null ? `${h2hB.acc}%` : '—',
                        aWins: (h2hA.acc ?? -1) > (h2hB.acc ?? -1),
                        bWins: (h2hB.acc ?? -1) > (h2hA.acc ?? -1),
                      },
                      {
                        label: 'Direct / Pass Hits',
                        a: `${h2hA.directHits} / ${h2hA.passHits}`,
                        b: `${h2hB.directHits} / ${h2hB.passHits}`,
                        aWins: h2hA.directHits + h2hA.passHits > h2hB.directHits + h2hB.passHits,
                        bWins: h2hB.directHits + h2hB.passHits > h2hA.directHits + h2hA.passHits,
                      },
                      {
                        label: 'Avg Speed',
                        a: h2hA.avgTime !== '—' ? `${h2hA.avgTime}s` : '—',
                        b: h2hB.avgTime !== '—' ? `${h2hB.avgTime}s` : '—',
                        aWins: h2hA.avgTime !== '—' && h2hB.avgTime !== '—' && Number(h2hA.avgTime) < Number(h2hB.avgTime),
                        bWins: h2hA.avgTime !== '—' && h2hB.avgTime !== '—' && Number(h2hB.avgTime) < Number(h2hA.avgTime),
                      },
                      {
                        label: 'Best Streak',
                        a: `${h2hA.bestStreak}`,
                        b: `${h2hB.bestStreak}`,
                        aWins: h2hA.bestStreak > h2hB.bestStreak,
                        bWins: h2hB.bestStreak > h2hA.bestStreak,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr auto 1fr',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 8px',
                          backgroundColor: 'var(--color-paper)',
                          border: '1px solid var(--color-rule)',
                          borderRadius: 'var(--radius-badge)',
                        }}
                      >
                        <span className="num" style={{ fontWeight: row.aWins ? 700 : 500, color: row.aWins ? 'var(--color-ok)' : 'var(--color-ink)' }}>
                          {row.a}
                        </span>
                        <span className="panel-subtext" style={{ textAlign: 'center', fontWeight: 600 }}>{row.label}</span>
                        <span className="num" style={{ textAlign: 'right', fontWeight: row.bWins ? 700 : 500, color: row.bWins ? 'var(--color-ok)' : 'var(--color-ink)' }}>
                          {row.b}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="panel-subtext">Enroll at least 2 teams to compare head-to-head.</div>
                )}
              </div>
            </div>

            {/* Full Team × Round Matrix Table */}
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Team</th>
                    <th scope="col">Total Pts</th>
                    {rounds.map((r) => (
                      <th key={r.id} scope="col">R{r.index}</th>
                    ))}
                    <th scope="col">Direct</th>
                    <th scope="col">Steals</th>
                    <th scope="col">Wrong</th>
                    <th scope="col">Accuracy</th>
                    <th scope="col">Avg Speed</th>
                    <th scope="col">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {teamMatrix.map((t) => (
                    <tr
                      key={t.teamId}
                      className="table-row-clickable"
                      onClick={() => setTeamFilter((prev) => (prev === t.teamId ? 'ALL' : t.teamId))}
                      title="Click to cross-filter by this team"
                      style={{
                        backgroundColor: teamFilter === t.teamId ? 'var(--color-accent-soft)' : undefined,
                      }}
                    >
                      <td className="num" style={{ fontWeight: 700 }}>#{t.rank}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{t.teamName}</div>
                        <div className="panel-subtext">{t.tableBadge}</div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, color: 'var(--color-accent)' }}>
                        {formatScoreHalfPoints(t.scoreHalfPoints, useDevanagariNumerals)}
                      </td>
                      {rounds.map((r) => (
                        <td key={r.id} className="num">
                          {formatScoreHalfPoints(t.perRoundHalfPts[r.id] ?? 0, useDevanagariNumerals)}
                        </td>
                      ))}
                      <td className="num" style={{ color: 'var(--color-ok)' }}>{t.directHits}</td>
                      <td className="num" style={{ color: 'var(--color-cool)' }}>{t.passHits}</td>
                      <td className="num" style={{ color: 'var(--color-bad)' }}>{t.wrongs}</td>
                      <td className="num">{t.acc !== null ? `${t.acc}%` : '—'}</td>
                      <td className="num">{t.avgTime !== '—' ? `${t.avgTime}s` : '—'}</td>
                      <td className="num">{t.bestStreak}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* SECTION 3: ROUND, SUBJECT & FORMAT DIAGNOSTICS */}
      <div id="analytics-sec-diagnostics" className="panel-card" style={{ gap: '14px' }}>
        <SectionHeader
          id="diagnostics"
          title="3. Round, Subject & Question Format Diagnostics"
          subtitle="Inspect round pacing, subject difficulty balance, and accuracy across all question formats."
          badge={`${rounds.length} Rounds · ${subjectStats.length} Subjects`}
        />
        {openSections.diagnostics && (
          <>
            {availableSubroundOptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--color-accent)' }}>
                  Subround Performance Diagnostics (Click to Cross-Filter)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  {availableSubroundOptions.map((srName) => {
                    const srQs = scopedQuestionItems.filter((i) => i.subroundTitle === srName);
                    const srAtts = enrichedAttempts.filter((e) => e.subroundTitle === srName);
                    const corr = srAtts.filter((e) => e.attempt.outcome === 'CORRECT').length;
                    const acc = srAtts.length > 0 ? Math.round((corr / srAtts.length) * 100) : null;
                    const avgS = srAtts.length > 0 ? (srAtts.reduce((s, e) => s + e.attempt.responseSec, 0) / srAtts.length).toFixed(1) : '—';
                    const netHalf = srAtts.reduce((s, e) => s + e.attempt.deltaHalfPoints, 0);
                    const penHalf = srAtts.reduce((s, e) => s + (e.attempt.deltaHalfPoints < 0 ? e.attempt.deltaHalfPoints : 0), 0);
                    const isSel = subroundFilter === srName;
                    return (
                      <button
                        key={srName}
                        type="button"
                        className="quiet-well"
                        onClick={() => setSubroundFilter((prev) => (prev === srName ? 'ALL' : srName))}
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          border: `1.5px solid ${isSel ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                          backgroundColor: isSel ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                          <strong style={{ fontSize: 'var(--text-sm)' }}>{srName}</strong>
                          <span className="num" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                            {formatScoreHalfPoints(netHalf, useDevanagariNumerals)} pts
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 'var(--text-xs)' }}>
                          <span>Scored: <strong>{srAtts.length}/{srQs.length}</strong></span>
                          <span>Acc: <strong>{acc !== null ? `${acc}%` : '—'}</strong></span>
                          <span>Avg: <strong>{avgS}s</strong></span>
                        </div>
                        {penHalf < 0 && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--color-bad)', fontWeight: 600 }}>
                            Penalties deducted: {formatScoreHalfPoints(penHalf, useDevanagariNumerals)} pts
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {roundDiagnostics.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                {roundDiagnostics.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="quiet-well"
                    onClick={() => setRoundFilter((prev) => (prev === r.id ? 'ALL' : r.id))}
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: `1px solid ${roundFilter === r.id ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                      backgroundColor: roundFilter === r.id ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <span className="status-pill cool">Round {r.index}</span>
                      <span className="panel-subtext">{r.mode}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{r.title}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 'var(--text-xs)' }}>
                      <span>Scored: <strong>{r.scored}/{r.totalQ}</strong></span>
                      <span>Acc: <strong>{r.acc !== null ? `${r.acc}%` : '—'}</strong></span>
                      <span>Avg: <strong>{r.avgSec}s</strong></span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
              {/* Subject Mastery & Difficulty Stack (Matched Height) */}
              <div className="quiet-well" style={{ gap: '10px' }}>
                <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Subject Difficulty Mix & Live Accuracy</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto', paddingRight: '4px' }}>
                  {subjectStats.map(([subj, st]) => {
                    const acc = st.scored > 0 ? Math.round((st.correct / st.scored) * 100) : null;
                    const tot = Math.max(1, st.total);
                    return (
                      <div key={subj} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                          <button
                            type="button"
                            onClick={() => setSubjectFilter((p) => (p === subj ? 'ALL' : subj))}
                            style={{ background: 'none', border: 'none', padding: 0, fontWeight: 600, color: 'var(--color-ink)', cursor: 'pointer' }}
                          >
                            {subj} ({st.total} Qs)
                          </button>
                          <span className="num" style={{ color: acc !== null && acc >= 60 ? 'var(--color-ok)' : 'var(--color-warn)' }}>
                            {acc !== null ? `${acc}% acc (${st.correct}/${st.scored})` : 'Unscored'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', height: '8px', width: '100%', borderRadius: '4px', overflow: 'hidden', backgroundColor: 'var(--color-paper-3)' }}>
                          <div style={{ width: `${(st.easy / tot) * 100}%`, backgroundColor: 'var(--color-ok)' }} title={`Easy: ${st.easy}`} />
                          <div style={{ width: `${(st.medium / tot) * 100}%`, backgroundColor: 'var(--color-warn)' }} title={`Medium: ${st.medium}`} />
                          <div style={{ width: `${(st.hard / tot) * 100}%`, backgroundColor: 'var(--color-bad)' }} title={`Hard: ${st.hard}`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="panel-subtext" style={{ display: 'flex', gap: '12px' }}>
                  <span style={{ color: 'var(--color-ok)' }}>■ Easy</span>
                  <span style={{ color: 'var(--color-warn)' }}>■ Medium</span>
                  <span style={{ color: 'var(--color-bad)' }}>■ Hard</span>
                </div>
              </div>

              {/* Format Accuracy Breakdown */}
              <div className="quiet-well" style={{ gap: '10px' }}>
                <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Question Format Distribution & Accuracy</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '260px', overflowY: 'auto' }}>
                  {formatStats.map((f) => {
                    const acc = f.scored > 0 ? Math.round((f.correct / f.scored) * 100) : null;
                    return (
                      <div
                        key={f.label}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr auto auto',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '6px 8px',
                          backgroundColor: 'var(--color-paper)',
                          border: '1px solid var(--color-rule)',
                          borderRadius: 'var(--radius-badge)',
                          fontSize: 'var(--text-xs)',
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>{f.label}</span>
                        <span className="num panel-subtext">{f.scored}/{f.total} scored</span>
                        <span className="num" style={{ fontWeight: 700, minWidth: '46px', textAlign: 'right', color: acc !== null ? 'var(--color-ok)' : 'var(--color-muted)' }}>
                          {acc !== null ? `${acc}%` : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* SECTION 4: SPEED, PACING & LATENCY TELEMETRY */}
      <div id="analytics-sec-telemetry" className="panel-card" style={{ gap: '14px' }}>
        <SectionHeader
          id="telemetry"
          title="4. Speed, Pacing & Accuracy Telemetry"
          subtitle="Analyze whether faster responses correlate with higher accuracy or rushed errors."
          badge={avgSec ? `Avg ${avgSec}s` : 'Awaiting Data'}
        />
        {openSections.telemetry && (
          <div className="analytics-grid-2" style={{ alignItems: 'start' }}>
            {/* Stacked Correct vs Wrong Latency Histogram */}
            <div className="quiet-well" style={{ gap: '10px' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Response Time Distribution (Correct vs Wrong)</span>
              <svg viewBox="0 0 400 175" style={{ width: '100%', height: '175px' }}>
                {latencyHistogram.map((b, i) => {
                  const x = 22 + i * 74;
                  const totalH = (b.total / maxLatencyCount) * 120;
                  const corrH = b.total > 0 ? (b.correct / b.total) * totalH : 0;
                  const wrongH = totalH - corrH;
                  return (
                    <g key={b.label}>
                      <rect x={x} y={140 - totalH} width={48} height={wrongH} fill="var(--color-bad)" rx={2} />
                      <rect x={x} y={140 - corrH} width={48} height={corrH} fill="var(--color-ok)" rx={2} />
                      <text x={x + 24} y={134 - totalH} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--color-ink)">
                        {b.total}
                      </text>
                      <text x={x + 24} y={158} textAnchor="middle" fontSize="10" fill="var(--color-muted)">
                        {b.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="panel-subtext" style={{ display: 'flex', gap: '12px' }}>
                <span style={{ color: 'var(--color-ok)' }}>■ Correct</span>
                <span style={{ color: 'var(--color-bad)' }}>■ Wrong</span>
              </div>
            </div>

            {/* Speed vs Outcome Scatter Plot */}
            <div className="quiet-well" style={{ gap: '10px' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Attempt Speed vs. Points Scatter</span>
              {enrichedAttempts.length === 0 ? (
                <div className="panel-subtext" style={{ padding: '40px 0', textAlign: 'center' }}>
                  No scored attempts in this filter slice yet.
                </div>
              ) : (
                <svg viewBox="0 0 420 175" style={{ width: '100%', height: '175px' }}>
                  <line x1={32} y1={145} x2={405} y2={145} stroke="var(--color-rule)" />
                  <line x1={32} y1={20} x2={32} y2={145} stroke="var(--color-rule)" />
                  <text x={218} y={166} textAnchor="middle" fontSize="9" fill="var(--color-muted)">Response Time (seconds)</text>
                  <text x={14} y={85} textAnchor="middle" fontSize="9" fill="var(--color-muted)" transform="rotate(-90 14 85)">Pts</text>
                  {enrichedAttempts.map((e, idx) => {
                    const maxSecPlot = Math.max(30, slowestSec ?? 30);
                    const maxPtsPlot = Math.max(20, ...enrichedAttempts.map((x) => Math.abs(x.attempt.deltaHalfPoints / 2)));
                    const cx = 36 + (Math.min(e.attempt.responseSec, maxSecPlot) / maxSecPlot) * 362;
                    const cy = 140 - (Math.max(0, e.attempt.deltaHalfPoints / 2) / maxPtsPlot) * 112;
                    return (
                      <circle
                        key={`${e.attempt.questionId}_${idx}`}
                        cx={cx}
                        cy={cy}
                        r={5}
                        fill={e.attempt.outcome === 'CORRECT' ? 'var(--color-ok)' : 'var(--color-bad)'}
                        fillOpacity={0.85}
                      >
                        <title>
                          {`${e.teamName} · ${e.subject} · ${e.attempt.responseSec}s · ${e.attempt.outcome} (${e.attempt.deltaHalfPoints / 2} pts)`}
                        </title>
                      </circle>
                    );
                  })}
                </svg>
              )}
              <div className="panel-subtext">Hover any dot to inspect team, subject, speed, and points awarded.</div>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 5: SELF-SERVICE PIVOT & CUSTOM INSIGHTS EXPLORER */}
      <div id="analytics-sec-explorer" className="panel-card" style={{ gap: '14px' }}>
        <SectionHeader
          id="explorer"
          title="5. Custom Pivot & Insights Explorer"
          subtitle="Build 63+ custom views on the fly: combine any grouping dimension with any performance metric."
          badge={`${pivotRows.length} Groups`}
        />
        {openSections.explorer && (
          <>
            <div
              className="quiet-well"
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(180px, 1fr) minmax(180px, 1fr) auto auto',
                gap: '10px',
                alignItems: 'end',
                padding: '10px 12px',
              }}
            >
              <label className="form-field">
                <span className="form-label">Group By (Dimension)</span>
                <select className="form-select" style={{ height: '32px' }} value={pivotDim} onChange={(e) => setPivotDim(e.target.value as PivotDimension)}>
                  <option value="QUIZ">Competition / Quiz</option>
                  <option value="YEAR">Season / Year</option>
                  <option value="TEAM">Team (Career)</option>
                  <option value="ROUND">Round</option>
                  <option value="MATCH">Match</option>
                  <option value="SUBROUND">Subround</option>
                  <option value="SUBJECT">Subject</option>
                  <option value="DIFFICULTY">Difficulty</option>
                  <option value="FORMAT">Question Format</option>
                  <option value="ROUTE">Attempt Route (Direct vs Pass)</option>
                  <option value="SPEED">Response Speed Bracket</option>
                </select>
              </label>

              <label className="form-field" style={{ flex: 1, minWidth: '150px' }}>
                <span className="form-label">Measure (Metric)</span>
                <select className="form-select" style={{ height: '32px' }} value={pivotMetric} onChange={(e) => setPivotMetric(e.target.value as PivotMetric)}>
                  <option value="ACCURACY">Accuracy (%)</option>
                  <option value="POINTS">Total Points Awarded</option>
                  <option value="ATTEMPTS">Scored Attempts</option>
                  <option value="AVG_TIME">Average Response Time (s)</option>
                  <option value="CORRECT">Correct Answers</option>
                  <option value="WRONG">Wrong Answers</option>
                  <option value="PASS_STEALS">Pass / Bounce Steals</option>
                </select>
              </label>

              <div className="segmented-group">
                <button type="button" className={`segmented-btn ${pivotSort === 'DESC' ? 'active' : ''}`} onClick={() => setPivotSort('DESC')}>
                  High → Low
                </button>
                <button type="button" className={`segmented-btn ${pivotSort === 'ASC' ? 'active' : ''}`} onClick={() => setPivotSort('ASC')}>
                  Low → High
                </button>
              </div>

              <div className="segmented-group">
                <button type="button" className={`segmented-btn ${pivotView === 'BAR' ? 'active' : ''}`} onClick={() => setPivotView('BAR')}>
                  Bars
                </button>
                <button type="button" className={`segmented-btn ${pivotView === 'TABLE' ? 'active' : ''}`} onClick={() => setPivotView('TABLE')}>
                  Table
                </button>
              </div>
            </div>

            {pivotRows.length === 0 ? (
              <div className="quiet-well" style={{ textAlign: 'center', padding: '24px' }}>
                <span className="panel-subtext">No scored attempts match the current filter slice.</span>
              </div>
            ) : pivotView === 'BAR' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pivotRows.map((row) => (
                  <div key={row.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(160px, 240px) 1fr 90px', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.key}>
                      {row.key}
                    </span>
                    <div style={{ height: '14px', backgroundColor: 'var(--color-paper-3)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(2, (Math.abs(row.metricValue) / maxPivotVal) * 100)}%`,
                          height: '100%',
                          backgroundColor: pivotMetric === 'WRONG' ? 'var(--color-bad)' : 'var(--color-accent)',
                        }}
                      />
                    </div>
                    <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, textAlign: 'right' }}>
                      {row.formattedValue}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">{pivotDim}</th>
                      <th scope="col">Attempts</th>
                      <th scope="col">Correct</th>
                      <th scope="col">Wrong</th>
                      <th scope="col">Pass Steals</th>
                      <th scope="col">Accuracy</th>
                      <th scope="col">Avg Speed</th>
                      <th scope="col">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pivotRows.map((row) => (
                      <tr key={row.key}>
                        <td style={{ fontWeight: 600 }}>{row.key}</td>
                        <td className="num">{row.attempts}</td>
                        <td className="num" style={{ color: 'var(--color-ok)' }}>{row.correct}</td>
                        <td className="num" style={{ color: 'var(--color-bad)' }}>{row.wrong}</td>
                        <td className="num" style={{ color: 'var(--color-cool)' }}>{row.passSteals}</td>
                        <td className="num">{row.acc}%</td>
                        <td className="num">{row.avgT}s</td>
                        <td className="num" style={{ fontWeight: 700 }}>{formatScoreHalfPoints(row.halfPts, useDevanagariNumerals)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* SECTION 6: QUESTION-BY-QUESTION AUDIT LEDGER (PAGINATED) */}
      <div id="analytics-sec-ledger" className="panel-card" style={{ gap: '12px' }}>
        <SectionHeader
          id="ledger"
          title="6. Question-by-Question Audit Ledger"
          subtitle="Complete question telemetry with search, pagination, status filter, and 1-click jump to Live Conductor."
          badge={`${ledgerRows.length} Questions`}
        />
        {openSections.ledger && (() => {
          const totalPages = Math.max(1, Math.ceil(ledgerRows.length / ledgerPageSize));
          const safePage = Math.min(ledgerPage, totalPages);
          const pageSlice = ledgerRows.slice((safePage - 1) * ledgerPageSize, safePage * ledgerPageSize);
          return (
          <>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                className="form-input"
                style={{ flex: 1, minWidth: '200px', height: '34px' }}
                value={ledgerSearch}
                onChange={(e) => {
                  setLedgerSearch(e.target.value);
                  setLedgerPage(1);
                }}
                placeholder="Search question prompt, subject, or format..."
              />
              <div className="segmented-group">
                {(['ALL', 'SCORED', 'PENDING'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`segmented-btn ${ledgerStatusFilter === st ? 'active' : ''}`}
                    onClick={() => {
                      setLedgerStatusFilter(st);
                      setLedgerPage(1);
                    }}
                  >
                    {st === 'ALL' ? 'All' : st === 'SCORED' ? 'Scored' : 'Pending'}
                  </button>
                ))}
              </div>
              <select
                className="form-select"
                aria-label="Rows per page"
                style={{ width: 'auto', height: '32px', fontSize: 'var(--text-xs)' }}
                value={ledgerPageSize}
                onChange={(e) => {
                  setLedgerPageSize(Number(e.target.value));
                  setLedgerPage(1);
                }}
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={500}>All ({ledgerRows.length})</option>
              </select>
            </div>

            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    {isMultiQuizScope && <th scope="col">Quiz</th>}
                    <th scope="col">#</th>
                    <th scope="col">Round</th>
                    <th scope="col">Format & Subject</th>
                    <th scope="col">Difficulty</th>
                    <th scope="col">Team & Route</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Speed</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map(({ quizId, quizTitle, quizYear, question: q, globalIdx, attempt: rawAtt, roundIndex }) => {
                    const team = rawAtt ? teamById.get(rawAtt.teamId) : null;
                    const canInspect = quizId === activeQuizId && isViewingSingleActiveQuiz;
                    return (
                      <tr key={`${quizId}_${q.id}_${globalIdx}`}>
                        {isMultiQuizScope && (
                          <td className="num" title={quizTitle} style={{ fontWeight: 600 }}>
                            {quizYear}
                          </td>
                        )}
                        <td className="num" style={{ fontWeight: 600 }}>Q{globalIdx + 1}</td>
                        <td className="num">
                          {roundIndex > 0 ? `R${roundIndex}` : '—'}
                          {rawAtt?.matchId ? (
                            <span className="panel-subtext" style={{ display: 'block', fontSize: '0.66rem' }}>
                              {rawAtt.matchId.split('_').slice(-1)[0]}
                            </span>
                          ) : null}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 'var(--text-xs)' }}>
                            {getQuestionTypeMeta(q.typeId).shortLabel} · {q.subjectTag ?? 'General'}
                          </div>
                          <div className="panel-subtext" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {q.prompt.mr || q.prompt.en}
                          </div>
                        </td>
                        <td>
                          <span className={`status-pill ${q.difficulty === 'HARD' ? 'bad' : q.difficulty === 'EASY' ? 'ok' : 'warn'}`}>
                            {q.difficulty ?? 'MEDIUM'}
                          </span>
                        </td>
                        <td style={{ fontSize: 'var(--text-xs)' }}>
                          {rawAtt ? (
                            <>
                              <strong>{team?.teamName ?? rawAtt.teamId}</strong>
                              <span className="panel-subtext"> · {rawAtt.isPassed ? 'Pass' : 'Direct'}</span>
                            </>
                          ) : (
                            <span className="panel-subtext">Pending</span>
                          )}
                        </td>
                        <td>
                          {rawAtt ? (
                            <span className={`status-pill ${rawAtt.outcome === 'CORRECT' ? 'ok' : 'bad'}`}>
                              {rawAtt.outcome} ({rawAtt.deltaHalfPoints >= 0 ? '+' : ''}{rawAtt.deltaHalfPoints / 2})
                            </span>
                          ) : (
                            <span className="status-pill">—</span>
                          )}
                        </td>
                        <td className="num">{rawAtt ? `${rawAtt.responseSec}s` : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="tool-btn"
                            disabled={!canInspect}
                            title={canInspect ? 'Jump to this question in Live Conductor' : 'Focus Active Quiz to jump'}
                            onClick={() => onJumpToQuestion(globalIdx)}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="panel-subtext">
                  Showing {(safePage - 1) * ledgerPageSize + 1}–{Math.min(safePage * ledgerPageSize, ledgerRows.length)} of {ledgerRows.length} questions
                </span>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button type="button" className="tool-btn" disabled={safePage <= 1} onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}>
                    ← Prev
                  </button>
                  <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                    Page {safePage} / {totalPages}
                  </span>
                  <button type="button" className="tool-btn" disabled={safePage >= totalPages} onClick={() => setLedgerPage((p) => Math.min(totalPages, p + 1))}>
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
          );
        })()}
      </div>
    </div>
  );
};
