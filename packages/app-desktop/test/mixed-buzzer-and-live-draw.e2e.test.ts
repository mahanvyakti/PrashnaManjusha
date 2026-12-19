import { describe, expect, it } from 'vitest';
import {
  applyBracketDrawToQuiz,
  buildTournamentBracketView,
  canRunPreQuizBracketDraw,
  computeMatchQuestionTurnAssignments,
  generateTransparentBracketDraw,
  isQuestionBuzzerInMatch,
  roundHasAnyBuzzerQuestion,
} from '../src/domain/MatchStructureEngine';
import { computeMatrixScoresheet } from '../src/domain/MatrixScoresheetEngine';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';

function build16TeamQuiz(overrides: Partial<StoredQuizRecord> = {}): StoredQuizRecord {
  const fixtureSlots = Array.from({ length: 16 }, (_, i) => {
    const code = String.fromCharCode(65 + i);
    return {
      slotId: `SLOT_${code}`,
      slotCode: code,
      slotLabel: `Team ${code}`,
      mappedTeamId: `T_${code}`,
      tableBadge: `Table ${i + 1}`,
    };
  });
  const teams = fixtureSlots.map((s, i) => ({
    id: `T_${s.slotCode}`,
    teamName: `Team ${s.slotCode}`,
    // Give pairs of teams the same school name (8 schools x 2 teams) to verify same-school clash avoidance!
    schoolName: `School ${(i % 8) + 1}`,
    fixtureSlotCode: s.slotCode,
    members: [],
  })) as any[];

  return {
    id: 'QZ_16_DRAW_TEST',
    title: 'BVM Inter-School Quiz 2026',
    organizationName: 'Bal Vidyamandir, Parbhani',
    year: 2026,
    updatedAtIso: '2026-12-19T00:00:00.000Z',
    quizType: 'LIVE',
    status: 'OPEN',
    fixtureSlots,
    teams,
    questions: [],
    teamScores: {},
    attemptLog: [],
    rounds: [
      {
        id: 'R1',
        index: 1,
        title: { mr: 'प्राथमिक फेरी', hi: 'प्रारंभिक राउंड', en: 'Round 1 Heats' },
        mode: 'PASS_BOUNCE',
        allocationMode: 'TURN_BASED',
        buzzerCorrectHalfPoints: 30, // +15 pts custom buzzer reward
        buzzerWrongPenaltyHalfPoints: 10, // -5 pts custom buzzer penalty
        questionIds: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9', 'Q10'],
        matches: [
          {
            id: 'R1_M1',
            index: 1,
            title: 'Match 1',
            status: 'PENDING',
            participantSlotIds: ['SLOT_A', 'SLOT_B', 'SLOT_C', 'SLOT_D'],
            questionIds: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9', 'Q10'],
            questionDeliveryModes: { Q5: 'BUZZER', Q10: 'BUZZER' },
            scoresBySlot: {},
          },
          {
            id: 'R1_M2',
            index: 2,
            title: 'Match 2',
            status: 'PENDING',
            participantSlotIds: ['SLOT_E', 'SLOT_F', 'SLOT_G', 'SLOT_H'],
            questionIds: ['Q11', 'Q12'],
            scoresBySlot: {},
          },
          {
            id: 'R1_M3',
            index: 3,
            title: 'Match 3',
            status: 'PENDING',
            participantSlotIds: ['SLOT_I', 'SLOT_J', 'SLOT_K', 'SLOT_L'],
            questionIds: ['Q13', 'Q14'],
            scoresBySlot: {},
          },
          {
            id: 'R1_M4',
            index: 4,
            title: 'Match 4',
            status: 'PENDING',
            participantSlotIds: ['SLOT_M', 'SLOT_N', 'SLOT_O', 'SLOT_P'],
            questionIds: ['Q15', 'Q16'],
            scoresBySlot: {},
          },
        ],
        advancementRule: { mode: 'TOP_X_PER_MATCH', advanceCount: 2 },
      },
      {
        id: 'R2',
        index: 2,
        title: { mr: 'अंतिम फेरी', hi: 'फाइनल राउंड', en: 'Grand Finale' },
        mode: 'BUZZER',
        allocationMode: 'BUZZER',
        questionIds: ['Q17', 'Q18'],
        matches: [
          {
            id: 'R2_M1',
            index: 1,
            title: 'Grand Finale',
            status: 'PENDING',
            participantSlotIds: [],
            seedSources: [
              { fromRoundId: 'R1', fromMatchId: 'R1_M1', rank: 1, label: 'R1 Match 1 · #1' },
              { fromRoundId: 'R1', fromMatchId: 'R1_M2', rank: 1, label: 'R1 Match 2 · #1' },
              { fromRoundId: 'R1', fromMatchId: 'R1_M3', rank: 1, label: 'R1 Match 3 · #1' },
              { fromRoundId: 'R1', fromMatchId: 'R1_M4', rank: 1, label: 'R1 Match 4 · #1' },
            ],
            questionIds: ['Q17', 'Q18'],
            scoresBySlot: {},
          },
        ],
        advancementRule: { mode: 'FINAL_WINNERS', advanceCount: 1 },
      },
    ],
    ...overrides,
  };
}

describe('Per-Quiz Mixed Buzzer Questions & Live Transparent Bracket Draw', () => {
  it('resolves per-match buzzer overrides without mutating global questions and preserves fair round-robin turns', () => {
    const quiz = build16TeamQuiz();
    const r1 = quiz.rounds[0];
    const m1 = r1.matches![0];

    expect(roundHasAnyBuzzerQuestion(r1)).toBe(true);
    expect(isQuestionBuzzerInMatch(r1, m1, 'Q1')).toBe(false);
    expect(isQuestionBuzzerInMatch(r1, m1, 'Q5')).toBe(true);
    expect(isQuestionBuzzerInMatch(r1, m1, 'Q10')).toBe(true);

    const assignments = computeMatchQuestionTurnAssignments(r1, m1);
    // Q1..Q4 -> A, B, C, D; Q5 (BUZZER) -> null (does NOT skip A!); Q6..Q9 -> A, B, C, D; Q10 (BUZZER) -> null!
    expect(assignments.map((a) => a.assignedSlotId)).toEqual([
      'SLOT_A',
      'SLOT_B',
      'SLOT_C',
      'SLOT_D',
      null,
      'SLOT_A',
      'SLOT_B',
      'SLOT_C',
      'SLOT_D',
      null,
    ]);
    expect(assignments[4].isBuzzer).toBe(true);
    expect(assignments[9].isBuzzer).toBe(true);
  });

  it('shows mixed-round Buzzer questions in a dedicated ⚡ बझर row right above the Round Total in Matrix Scoresheet', () => {
    const quiz = build16TeamQuiz({
      attemptLog: [
        { questionId: 'Q1', teamId: 'T_A', roundId: 'R1', matchId: 'R1_M1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 3 },
        { questionId: 'Q5', teamId: 'T_C', roundId: 'R1', matchId: 'R1_M1', outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 2 },
      ],
      teamScores: { T_A: 20, T_B: 0, T_C: 30, T_D: 0 },
    });

    const matrix = computeMatrixScoresheet(quiz, {
      language: 'mr',
      useDevanagariNumerals: true,
      matchId: 'R1_M1',
    });

    const r1 = matrix.rounds[0];
    const lastTurn = r1.turns[r1.turns.length - 1];
    expect(lastTurn.label).toBe('⚡ बझर');
    expect(lastTurn.cellsHalf['T_C']).toBe(30); // +15 pts buzzer reward
    expect(r1.subtotalHalf['T_A']).toBe(20);
    expect(r1.subtotalHalf['T_C']).toBe(30);
  });

  it('hard-locks Live Transparent Bracket Draw once any attempt is scored, match is LIVE, or quiz is COMPLETED', () => {
    const preQuiz = build16TeamQuiz();
    expect(canRunPreQuizBracketDraw(preQuiz).allowed).toBe(true);

    const withAttempt = build16TeamQuiz({
      attemptLog: [{ questionId: 'Q1', teamId: 'T_A', roundId: 'R1', matchId: 'R1_M1', outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 4 }],
    });
    expect(canRunPreQuizBracketDraw(withAttempt).allowed).toBe(false);

    const completed = build16TeamQuiz({ status: 'COMPLETED' });
    expect(canRunPreQuizBracketDraw(completed).allowed).toBe(false);
  });

  it('generates balanced disjoint heats, avoids same-school clashes when enabled, and preserves questions & seedSources on apply', () => {
    const quiz = build16TeamQuiz();
    const plan = generateTransparentBracketDraw({
      quiz,
      drawNumber: 1,
      avoidSameSchoolClash: true,
    });

    expect(plan.revealOrder.length).toBe(16);
    expect(plan.seedCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Verify all 16 slots assigned exactly once across 4 balanced matches of 4
    const allAssigned = Object.values(plan.assignmentsByMatchId).flat();
    expect(new Set(allAssigned).size).toBe(16);
    for (const mSlots of Object.values(plan.assignmentsByMatchId)) {
      expect(mSlots.length).toBe(4);
      // Verify no two teams from the same school landed in the same heat!
      const schoolsInMatch = mSlots.map((sid) => {
        const code = sid.replace('SLOT_', '');
        return quiz.teams.find((t) => t.fixtureSlotCode === code)?.schoolName;
      });
      expect(new Set(schoolsInMatch).size).toBe(4);
    }

    const applied = applyBracketDrawToQuiz(quiz, plan);
    // Original questions & buzzer overrides preserved!
    expect(applied.rounds[0].matches![0].questionIds).toEqual(quiz.rounds[0].matches![0].questionIds);
    expect(applied.rounds[0].matches![0].questionDeliveryModes).toEqual({ Q5: 'BUZZER', Q10: 'BUZZER' });
    // R2 seedSources preserved!
    expect(applied.rounds[1].matches![0].seedSources?.length).toBe(4);
    // Read-only bracket projection builds cleanly
    const bracketView = buildTournamentBracketView(applied, 'en');
    expect(bracketView.rounds.length).toBe(2);
    expect(bracketView.rounds[0].matches.length).toBe(4);
    expect(bracketView.rounds[1].matches[0].slots[0].isPlaceholder).toBe(true);
  });
});
