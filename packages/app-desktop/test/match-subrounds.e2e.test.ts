import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { RoundConfig, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';
import {
  computeMatchQuestionTurnAssignments,
  computeTournamentStandingsOrder,
  createStandardSubroundPresets,
  isQuestionBuzzerInMatch,
  resolveEffectiveSubroundRules,
  resolveSubroundContextForQuestion,
  syncMatchQuestionOrderFromSubrounds,
  validateQuizMatchIntegrity,
} from '../src/domain/MatchStructureEngine';
import {
  buildAllMatchesMatrixWorkbookBytes,
  computeMatrixScoresheet,
} from '../src/domain/MatrixScoresheetEngine';
import { appendAuditEvent, verifyAuditChain } from '../src/domain/AuditEventService';
import {
  buildCommitteeReportExcelBytes,
  computeCommitteeReportBundle,
} from '../src/domain/CommitteeReportEngine';
import {
  buildCompleteQuizZipArchive,
  inspectZipPackageBuffer,
} from '../src/domain/UniversalPackageService';

function makeSubroundTournament(): StoredQuizRecord {
  const r1Srs = createStandardSubroundPresets('OBJ_SUBJ_BUZZ', 'R1');
  const r2Srs = createStandardSubroundPresets('OBJ_SUBJ_BUZZ', 'R2');

  const mkIds = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) => `${prefix}_Q${i + 1}`);

  const m1Obj = mkIds('M1O', 12);
  const m1Subj = mkIds('M1S', 12);
  const m1Buzz = mkIds('M1B', 12);

  const m2Obj = mkIds('M2O', 12);
  const m2Subj = mkIds('M2S', 12);
  const m2Buzz = mkIds('M2B', 12);

  const finObj = mkIds('FO', 12);
  const finSubj = mkIds('FS', 12);
  const finBuzz = mkIds('FB', 12);

  const teams: TeamRecord[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((c, idx) => ({
    id: `T_${c}`,
    teamName: `Team ${c}`,
    schoolName: `School ${c}`,
    fixtureSlotCode: c,
    tableBadge: `Table ${(idx % 4) + 1}`,
    members: [],
  }));

  const fixtureSlots = teams.map((t, idx) => ({
    slotId: `SLOT_${t.fixtureSlotCode}`,
    slotCode: t.fixtureSlotCode!,
    slotLabel: `Team ${t.fixtureSlotCode}`,
    mappedTeamId: t.id,
    tableBadge: `Table ${(idx % 4) + 1}`,
  }));

  const allQIds = [
    ...m1Obj, ...m1Subj, ...m1Buzz,
    ...m2Obj, ...m2Subj, ...m2Buzz,
    ...finObj, ...finSubj, ...finBuzz,
  ];

  const questions = allQIds.map((id) => ({
    id,
    typeId: id.includes('S_') ? ('OPEN_ENDED' as const) : ('MCQ_SINGLE' as const),
    prompt: { en: `Prompt ${id}`, mr: `प्रश्न ${id}` },
    subjectTag: 'Science',
    difficulty: 'MEDIUM' as const,
    options: id.includes('S_')
      ? []
      : [
          { optionId: 'A', displayKey: 'A', label: { en: 'Opt A' } },
          { optionId: 'B', displayKey: 'B', label: { en: 'Opt B' } },
        ],
    secretPayload: { correctOptionIds: ['A'] },
  }));

  const r1: RoundConfig = {
    id: 'R1',
    index: 1,
    title: { mr: 'फेरी १', en: 'Round 1' },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    timerDurationSeconds: 30,
    subrounds: r1Srs,
    scoringRule: {
      directCorrectHalfPoints: 20,
      directWrongHalfPoints: 0,
      passBounceCorrectHalfPoints: 0,
      passBounceWrongHalfPoints: 0,
      maxPasses: 0,
    },
    advancementRule: {
      mode: 'TOP_X_PER_MATCH',
      advanceCount: 2,
      scoreCarryOver: 'RESET_PER_ROUND',
    },
    questionIds: [...m1Obj, ...m1Subj, ...m1Buzz, ...m2Obj, ...m2Subj, ...m2Buzz],
    matches: [
      {
        id: 'R1_M1',
        index: 1,
        title: 'Match 1',
        status: 'COMPLETED',
        participantSlotIds: ['SLOT_A', 'SLOT_B', 'SLOT_C', 'SLOT_D'],
        questionIds: [...m1Obj, ...m1Subj, ...m1Buzz],
        subroundQuestionIds: {
          [r1Srs[0].id]: m1Obj,
          [r1Srs[1].id]: m1Subj,
          [r1Srs[2].id]: m1Buzz,
        },
        scoresBySlot: { SLOT_A: 200, SLOT_B: 40, SLOT_C: 20, SLOT_D: 0 },
        advancingSlotIds: ['SLOT_A', 'SLOT_B'],
      },
      {
        id: 'R1_M2',
        index: 2,
        title: 'Match 2',
        status: 'COMPLETED',
        participantSlotIds: ['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H'],
        questionIds: [...m2Obj, ...m2Subj, ...m2Buzz],
        subroundQuestionIds: {
          [r1Srs[0].id]: m2Obj,
          [r1Srs[1].id]: m2Subj,
          [r1Srs[2].id]: m2Buzz,
        },
        scoresBySlot: { SLOT_E: 60, SLOT_F: 40, SLOT_G: 10, SLOT_H: 0 },
        advancingSlotIds: ['SLOT_E', 'SLOT_F'],
      },
    ],
  };

  const r2: RoundConfig = {
    id: 'R2',
    index: 2,
    title: { mr: 'फेरी २: अंतिम', en: 'Round 2: Finale' },
    mode: 'DIRECT_ONLY',
    allocationMode: 'TURN_BASED',
    timerDurationSeconds: 30,
    subrounds: r2Srs,
    scoringRule: {
      directCorrectHalfPoints: 20,
      directWrongHalfPoints: 0,
      passBounceCorrectHalfPoints: 0,
      passBounceWrongHalfPoints: 0,
      maxPasses: 0,
    },
    advancementRule: {
      mode: 'FINAL_WINNERS',
      advanceCount: 1,
      scoreCarryOver: 'RESET_PER_ROUND',
    },
    questionIds: [...finObj, ...finSubj, ...finBuzz],
    matches: [
      {
        id: 'R2_M1',
        index: 1,
        title: 'Grand Finale',
        status: 'LIVE',
        participantSlotIds: ['SLOT_A', 'SLOT_B', 'SLOT_E', 'SLOT_F'],
        questionIds: [...finObj, ...finSubj, ...finBuzz],
        subroundQuestionIds: {
          [r2Srs[0].id]: finObj,
          [r2Srs[1].id]: finSubj,
          [r2Srs[2].id]: finBuzz,
        },
        // Team B wins Finale (20 pts) even though Team A had 100 pts in R1!
        scoresBySlot: { SLOT_A: 0, SLOT_B: 40, SLOT_E: 20, SLOT_F: 0 },
      },
    ],
  };

  return {
    id: 'QUIZ_SUBROUND_TEST',
    title: 'Subround Test Tournament',
    organizationName: 'BVM Parbhani',
    year: 2026,
    quizType: 'LIVE',
    status: 'LIVE',
    fixtureSlots,
    teams,
    questions,
    rounds: [r1, r2],
    // Global cumulative totals: Team A = 200 (100 pts from R1), Team B = 80 (40 pts total, 20 pts in Finale!)
    teamScores: {
      T_A: 200,
      T_B: 80,
      T_C: 20,
      T_D: 0,
      T_E: 80,
      T_F: 40,
      T_G: 10,
      T_H: 0,
    },
    attemptLog: [
      // R1 Match 1 attempts
      { questionId: m1Obj[0], teamId: 'T_A', roundId: 'R1', matchId: 'R1_M1', subroundId: r1Srs[0].id, outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 },
      { questionId: m1Subj[0], teamId: 'T_A', roundId: 'R1', matchId: 'R1_M1', subroundId: r1Srs[1].id, outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 6 },
      { questionId: m1Buzz[0], teamId: 'T_B', roundId: 'R1', matchId: 'R1_M1', subroundId: r1Srs[2].id, outcome: 'WRONG', deltaHalfPoints: -10, isPassed: false, responseSec: 3 },
      // Tie-breaker attempt in R1 Match 1
      { questionId: 'TIE_Q_99', teamId: 'T_A', roundId: 'R1', matchId: 'R1_M1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 5 },
      // R2 Finale attempts (only T_B and T_E scored!)
      { questionId: finObj[1], teamId: 'T_B', roundId: 'R2', matchId: 'R2_M1', subroundId: r2Srs[0].id, outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 5 },
      { questionId: finSubj[1], teamId: 'T_B', roundId: 'R2', matchId: 'R2_M1', subroundId: r2Srs[1].id, outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 7 },
      { questionId: finObj[2], teamId: 'T_E', roundId: 'R2', matchId: 'R2_M1', subroundId: r2Srs[0].id, outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 6 },
    ],
  };
}

describe('Match Subrounds & Match-Scoped Matrix Scoresheet', () => {
  it('enforces Subround -> Round rule precedence, buzzer inheritance, and turn-reset per subround', () => {
    const qz = makeSubroundTournament();
    const r1 = qz.rounds[0];
    const m1 = r1.matches![0];
    const [objSr, subjSr, buzzSr] = r1.subrounds!;

    expect(isQuestionBuzzerInMatch(r1, m1, m1.subroundQuestionIds![objSr.id][0])).toBe(false);
    expect(isQuestionBuzzerInMatch(r1, m1, m1.subroundQuestionIds![buzzSr.id][0])).toBe(true);

    const buzzRules = resolveEffectiveSubroundRules(r1, m1, m1.subroundQuestionIds![buzzSr.id][0]);
    expect(buzzRules.mode).toBe('BUZZER');
    expect(buzzRules.timerDurationSeconds).toBe(20);
    expect(buzzRules.buzzerWrongPenaltyHalfPoints).toBe(10);
    expect(buzzRules.maxPasses).toBe(0);

    const ctx = resolveSubroundContextForQuestion(r1, m1, m1.subroundQuestionIds![objSr.id][11]);
    expect(ctx?.subroundIndex).toBe(1);
    expect(ctx?.isLastInSubround).toBe(true);
    expect(ctx?.nextSubround?.id).toBe(subjSr.id);

    const turns = computeMatchQuestionTurnAssignments(r1, m1, m1.participantSlotIds);
    expect(turns[0].assignedSlotId).toBe('SLOT_A');
    expect(turns[12].assignedSlotId).toBe('SLOT_A'); // Reset to Team A at start of Subjective!
    expect(turns[24].isBuzzer).toBe(true);
    expect(turns[24].assignedSlotId).toBeNull();

    const synced = syncMatchQuestionOrderFromSubrounds(r1, m1);
    expect(synced.questionIds.length).toBe(36);
    const errors = validateQuizMatchIntegrity({ rounds: qz.rounds, fixtureSlots: qz.fixtureSlots! }).filter((w) => w.severity === 'ERROR');
    expect(errors).toHaveLength(0);
  });

  it('scopes Matrix Scoresheet strictly to one Match with zero Round-1 leakage into Round-2 Finale', () => {
    const qz = makeSubroundTournament();

    const r1m1 = computeMatrixScoresheet(qz, { language: 'mr', matchId: 'R1_M1', useDevanagariNumerals: true });
    expect(r1m1.mode).toBe('MATCH_SUBROUNDS');
    expect(r1m1.columns.map((c) => c.code)).toEqual(['A', 'B', 'C', 'D']);
    expect(r1m1.rounds).toHaveLength(3);
    expect(r1m1.rounds[0].turns).toHaveLength(3); // 12 Qs / 4 teams = 3 turns
    expect(r1m1.rounds[2].turns).toHaveLength(3); // 12 Buzzer Qs / 4 teams = 3 cycles
    expect(r1m1.rounds[1].cumulativeRow?.label).toBe('एकूण :- १ व २');
    expect(r1m1.rounds[2].cumulativeRow?.label).toBe('एकूण :- १, २ व ३');
    expect(r1m1.tieBreakerRow).toBeDefined();
    expect(r1m1.tieBreakerRow?.cellsHalf.T_A).toBe(20);

    // Round 2 Finale must NOT leak Team A's Round 1 points (200 half-pts)!
    const fin = computeMatrixScoresheet(qz, { language: 'en', matchId: 'R2_M1' });
    expect(fin.mode).toBe('MATCH_SUBROUNDS');
    expect(fin.columns.find((c) => c.teamId === 'T_A')?.grandTotalHalf).toBe(0);
    expect(fin.columns.find((c) => c.teamId === 'T_B')?.grandTotalHalf).toBe(40);
    expect(fin.manualAdjustmentRow).toBeUndefined(); // Reconciles 100% cleanly!

    // Multi-sheet All-Matches Matrix Excel workbook
    const xlsxBytes = buildAllMatchesMatrixWorkbookBytes(qz, { language: 'en' });
    const wb = XLSX.read(xlsxBytes, { type: 'array' });
    expect(wb.SheetNames[0]).toBe('Tournament_Overview');
    expect(wb.SheetNames.length).toBe(4); // Overview + R1_M1 + R1_M2 + R2_M1
    expect(wb.Sheets[wb.SheetNames[1]]['!merges']?.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps SHA-256 audit chains valid for both legacy events (no subroundId) and new subround events', () => {
    let log: ReturnType<typeof appendAuditEvent>['nextLog'] = [];
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: 'Q1',
      category: 'LIFECYCLE',
      actionType: 'QUIZ_STARTED',
      summary: 'Legacy event without subroundId',
    }));
    ({ nextLog: log } = appendAuditEvent(log, {
      quizId: 'Q1',
      category: 'ANSWER_SCORING',
      actionType: 'ANSWER_SCORED_CORRECT',
      subroundId: 'R1_SR1_OBJ',
      subroundLabel: 'Objective (MCQ)',
      summary: 'New subround event',
    }));
    const check = verifyAuditChain(log);
    expect(check.valid).toBe(true);
    expect(check.totalEvents).toBe(2);
  });

  it('ranks Grand Finale winner #1 in Committee Reports on RESET_PER_ROUND tournaments & adds Subround Analytics Excel sheet', () => {
    const qz = makeSubroundTournament();
    const order = computeTournamentStandingsOrder(qz);
    expect(order[0].teamId).toBe('T_B'); // Finale winner (20 pts), NOT T_A (100 R1 pts)!
    expect(order[0].rank).toBe(1);

    const bundle = computeCommitteeReportBundle(qz, qz.questions, 'en');
    expect(bundle.standings[0].team.id).toBe('T_B');
    expect(bundle.subroundBreakdown.length).toBe(6); // 3 in R1 + 3 in R2

    const excelBytes = buildCommitteeReportExcelBytes(bundle);
    const wb = XLSX.read(excelBytes, { type: 'array' });
    expect(wb.SheetNames).toContain('Subround Analytics');
  });

  it('round-trips round.subrounds and match.subroundQuestionIds losslessly through .pmquiz.zip', async () => {
    const qz = makeSubroundTournament();
    const zipBytes = await buildCompleteQuizZipArchive({
      quiz: qz,
      questions: qz.questions,
      teams: qz.teams,
      stageTemplates: [],
      selection: {
        includeQuiz: true,
        includeQuestions: true,
        includeTeams: true,
        includeScorecard: true,
        includeStageTemplates: false,
        includePrintTemplates: false,
        includeAssets: false,
      },
    });
    const parsed = await inspectZipPackageBuffer(zipBytes);
    expect(parsed.quiz?.rounds[0].subrounds).toHaveLength(3);
    const firstSrId = parsed.quiz!.rounds[0].subrounds![0].id;
    expect(parsed.quiz?.rounds[0].matches?.[0].subroundQuestionIds?.[firstSrId]).toHaveLength(12);
  });
});
