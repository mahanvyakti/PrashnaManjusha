import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { QuestionRecord, RoundConfig, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';
import {
  advanceRoundWinnersToNextRound,
  buildMatchesForRounds,
} from '../src/domain/MatchStructureEngine';
import { generateFixtureSlots } from '../src/domain/FixtureSlotService';
import {
  applyDeduplicatedImport,
  buildExcelWorkbookBuffer,
  parseExcelQuestionsBuffer,
} from '../src/domain/ExcelAndDedupeService';
import {
  analyzePackageImportDiff,
  buildCompleteQuizZipArchive,
  buildPrintableQuestionPaperHtml,
  inspectZipPackageBuffer,
} from '../src/domain/UniversalPackageService';
import { computeCommitteeReportBundle } from '../src/domain/CommitteeReportEngine';
import { computeQuizWrapped } from '../src/domain/WrappedAnalyticsEngine';

function makeRoundsForOverallTest(): RoundConfig[] {
  return [
    {
      id: 'R1',
      index: 1,
      title: { en: 'Round 1 Heats' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'],
      timerDurationSeconds: 30,
      advancementRule: {
        mode: 'TOP_X_OVERALL',
        advanceCount: 2,
        scoreCarryOver: 'RESET_PER_ROUND',
      },
    },
    {
      id: 'R2',
      index: 2,
      title: { en: 'Grand Finale' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: ['Q7', 'Q8'],
      timerDurationSeconds: 30,
      advancementRule: {
        mode: 'FINAL_WINNERS',
        advanceCount: 1,
        scoreCarryOver: 'RESET_PER_ROUND',
      },
    },
  ];
}

describe('BugBot Audit Regression Suite (P0 / P1 / P2 Fixes)', () => {
  it('P0-8 & P2-3: TOP_X_OVERALL pools across all Round 1 matches, detects cross-match ties, and protects LIVE Round 2', () => {
    const slots = generateFixtureSlots(6);
    const built = buildMatchesForRounds({
      rounds: makeRoundsForOverallTest(),
      fixtureSlots: slots,
      teamsPerMatch: 3,
      advancePerMatch: 1,
    });
    // Switch Round 1 advancement mode to TOP_X_OVERALL (2 overall winners across both matches)
    built[0].advancementRule = {
      mode: 'TOP_X_OVERALL',
      advanceCount: 2,
      scoreCarryOver: 'RESET_PER_ROUND',
    };
    expect(built[0].matches).toHaveLength(2);
    expect(built[0].matches![0].participantSlotIds).toEqual(['SLOT_A', 'SLOT_B', 'SLOT_C']);
    expect(built[0].matches![1].participantSlotIds).toEqual(['SLOT_D', 'SLOT_E', 'SLOT_F']);

    // Match 1 has scores: A=40, B=30, C=10; Match 2 has scores: D=20, E=10, F=0.
    // Under TOP_X_OVERALL (advanceCount = 2), BOTH SLOT_A (40) and SLOT_B (30) from Match 1 must advance!
    built[0].matches![0].status = 'COMPLETED';
    built[0].matches![0].scoresBySlot = { SLOT_A: 40, SLOT_B: 30, SLOT_C: 10 };
    built[0].matches![1].status = 'COMPLETED';
    built[0].matches![1].scoresBySlot = { SLOT_D: 20, SLOT_E: 10, SLOT_F: 0 };

    const res = advanceRoundWinnersToNextRound(built, 0);
    expect(res.ok).toBe(true);
    expect(res.rounds[1].matches![0].participantSlotIds).toEqual(['SLOT_A', 'SLOT_B']);

    // Cross-match tie at cutoff: B=30 and D=30 tied for 2nd overall -> must block with error!
    built[0].matches![1].scoresBySlot = { SLOT_D: 30, SLOT_E: 10, SLOT_F: 0 };
    const tieRes = advanceRoundWinnersToNextRound(built, 0);
    expect(tieRes.ok).toBe(false);
    expect(tieRes.error?.toLowerCase()).toContain('tie');

    // P2-3: If Round 2 already started (LIVE), re-running advancement must be refused!
    built[0].matches![1].scoresBySlot = { SLOT_D: 20, SLOT_E: 10, SLOT_F: 0 };
    res.rounds[1].matches![0].status = 'LIVE';
    const overwriteAttempt = advanceRoundWinnersToNextRound(res.rounds, 0);
    expect(overwriteAttempt.ok).toBe(false);
    expect(overwriteAttempt.error?.toLowerCase()).toContain('already');
  });

  it('P1-11: buildMatchesForRounds balances awkward team counts (5 -> 3+2, 9 -> 3+3+3)', () => {
    const slots5 = generateFixtureSlots(5);
    const r5: RoundConfig[] = [
      {
        id: 'R1',
        index: 1,
        title: { en: 'R1' },
        mode: 'DIRECT_ONLY',
        allocationMode: 'TURN_BASED',
        questionIds: ['Q1', 'Q2', 'Q3', 'Q4'],
      },
    ];
    const built5 = buildMatchesForRounds({
      rounds: r5,
      fixtureSlots: slots5,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });
    expect(built5[0].matches!.map((m) => m.participantSlotIds.length)).toEqual([3, 2]);

    const slots9 = generateFixtureSlots(9);
    const built9 = buildMatchesForRounds({
      rounds: r5,
      fixtureSlots: slots9,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });
    expect(built9[0].matches!.map((m) => m.participantSlotIds.length)).toEqual([3, 3, 3]);
  });

  it('P0-11 & P1-18: parses Starter Template Excel columns, honors SKIP on NEW rows, and strips answer keys when disabled', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        Question_ID: 'Q_STARTER_1',
        Type: 'MCQ_SINGLE',
        Difficulty: 'EASY',
        Subject: 'Science',
        Timer: 45,
        Prompt_EN: 'What is H2O?',
        Option_A: 'Water',
        Option_B: 'Oxygen',
        Option_C: 'Salt',
        Option_D: 'Carbon',
        Correct_Key: 'A',
        Official_Answer: 'Water (H2O)',
        Did_You_Know: 'Covers 71% of Earth.',
      },
      {
        Question_ID: 'Q_STARTER_2',
        Type: 'OPEN_ENDED',
        Difficulty: 'MEDIUM',
        Subject: 'History',
        Timer: 30,
        Prompt_EN: 'Who built Raigad Fort?',
        Official_Answer: 'Chhatrapati Shivaji Maharaj',
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseExcelQuestionsBuffer(buf, []);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.candidates).toHaveLength(2);
    expect(parsed.candidates[0].incoming.options).toHaveLength(4);
    expect(parsed.candidates[0].incoming.secretPayload.correctOptionIds).toEqual(['A']);
    expect(parsed.candidates[0].incoming.timerDurationSeconds).toBe(45);
    expect(parsed.candidates[0].incoming.secretPayload.officialAnswerDisplay?.en).toBe('Water (H2O)');
    expect(parsed.candidates[0].incoming.secretPayload.didYouKnow?.en).toBe('Covers 71% of Earth.');

    // User marks row 2 as SKIP even though matchKind is NEW -> must NOT be added!
    parsed.candidates[1].resolution = 'SKIP';
    const merged = applyDeduplicatedImport([], parsed.candidates);
    expect(merged.added).toBe(1);
    expect(merged.skipped).toBe(1);
    expect(merged.nextQuestions).toHaveLength(1);
    expect(merged.changedQuestions).toHaveLength(1);
    expect(merged.changedQuestions[0].id).toBe('Q_STARTER_1');

    // P1-18: buildExcelWorkbookBuffer with includeAnswerKeys=false must omit CorrectKeys & AnswerKey_*
    const studentBuf = buildExcelWorkbookBuffer({
      questions: merged.nextQuestions,
      includeAnswerKeys: false,
    });
    const studentWb = XLSX.read(studentBuf, { type: 'array' });
    const studentRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(studentWb.Sheets['Questions']);
    expect(studentRows[0]['CorrectKeys']).toBeUndefined();
    expect(studentRows[0]['AnswerKey_EN']).toBeUndefined();
    expect(studentRows[0]['Prompt_EN']).toBe('What is H2O?');
  });

  it('P1-20 & P2-5: detects quiz package conflicts on state changes, strips scorecard when excluded, and escapes HTML', async () => {
    const sampleQ: QuestionRecord = {
      id: 'Q_XSS_1',
      typeId: 'MCQ_SINGLE',
      prompt: { en: 'Is 2 < 3 & <script>alert(1)</script> safe?' },
      subjectTag: 'Math',
      difficulty: 'EASY',
      options: [{ optionId: 'A', displayKey: 'A', label: { en: 'Yes <b>safe</b>' } }],
      secretPayload: {
        correctOptionIds: ['A'],
        officialAnswerDisplay: { en: 'A <safe>' },
      },
    };
    const htmlBytes = buildPrintableQuestionPaperHtml({
      title: 'Quiz <Script>',
      organizationName: 'BVM <Org>',
      questions: [sampleQ],
      includeAnswerKeys: true,
      includeCluesAndFacts: true,
      language: 'en',
    });
    const html = new TextDecoder().decode(htmlBytes);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;Script&gt;');

    const baseQuiz: StoredQuizRecord = {
      id: 'QUIZ_DIFF_1',
      title: 'Test Quiz',
      organizationName: 'BVM',
      year: 2026,
      quizType: 'LIVE',
      status: 'LIVE',
      updatedAtIso: new Date().toISOString(),
      teams: [],
      rounds: [],
      questions: [sampleQ],
      teamScores: { T1: 40 },
      attemptLog: [{ questionId: 'Q_XSS_1', roundId: 'R1', teamId: 'T1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 }],
      auditLog: [{ id: 'EV1' } as any],
    };

    const archiveBytes = await buildCompleteQuizZipArchive({
      quiz: baseQuiz,
      questions: [sampleQ],
      teams: [],
      stageTemplates: [],
      printTemplates: [],
      selection: {
        includeQuiz: true,
        includeQuestions: true,
        includeTeams: false,
        includeScorecard: false,
        includeStageTemplates: false,
        includePrintTemplates: false,
        includeAssets: false,
      },
    });
    const parsed = await inspectZipPackageBuffer(archiveBytes);
    expect(parsed.quiz?.teamScores).toEqual({});
    expect(parsed.quiz?.attemptLog).toEqual([]);
    expect(parsed.quiz?.auditLog).toEqual([]);

    const diff = analyzePackageImportDiff(parsed, {
      quizzes: [baseQuiz],
      questions: [sampleQ],
      teams: [],
      stageTemplates: [],
    });
    const quizDiff = diff.summaries.find((d) => d.entityType === 'QUIZ');
    expect(quizDiff?.conflictCount).toBe(1);
  });

  it('P1-19 & P2-4: shared competition ranking (1, 1, 3) across Reports & Wrapped, and non-negative Wrapped bars', () => {
    const teams: TeamRecord[] = [
      { id: 'T1', teamName: 'Alpha', schoolName: 'School A', members: [] },
      { id: 'T2', teamName: 'Beta', schoolName: 'School B', members: [] },
      { id: 'T3', teamName: 'Gamma', schoolName: 'School C', members: [] },
    ];
    const quiz: StoredQuizRecord = {
      id: 'QUIZ_TIE_1',
      title: 'Tie Ranking Test',
      organizationName: 'BVM',
      year: 2026,
      quizType: 'LIVE',
      status: 'COMPLETED',
      updatedAtIso: new Date().toISOString(),
      teams,
      rounds: [
        {
          id: 'R1',
          index: 1,
          title: { en: 'Round 1' },
          mode: 'DIRECT_ONLY',
          allocationMode: 'TURN_BASED',
          questionIds: ['Q1', 'Q2', 'Q3'],
        },
      ],
      questions: [],
      teamScores: { T1: 40, T2: 40, T3: -10 },
      attemptLog: [],
    };

    const report = computeCommitteeReportBundle(quiz, []);
    expect(report.standings.map((s) => s.rank)).toEqual([1, 1, 3]);

    const wrapped = computeQuizWrapped(quiz, [], false);
    const podiumCard = wrapped.quizCards.find((c) => c.kind === 'CHAMPIONS_PODIUM');
    expect(podiumCard?.podium?.map((p) => p.rank)).toEqual([1, 1, 3]);
    expect(wrapped.teamBundles.map((b) => b.rank)).toEqual([1, 1, 3]);
    const allBars = [
      ...wrapped.quizCards.flatMap((c) => c.bars || []),
      ...wrapped.teamBundles.flatMap((b) => b.cards.flatMap((c) => c.bars || [])),
    ];
    expect(allBars.every((b) => b.valuePct >= 0 && b.valuePct <= 100)).toBe(true);
  });
});
