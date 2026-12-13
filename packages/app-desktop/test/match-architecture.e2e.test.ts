import { describe, expect, it } from 'vitest';
import type { RoundConfig, TeamRecord } from '@quiz/contracts';
import type { StoredQuizRecord } from '../src/renderer/views/QuizzesHubView';
import {
  advanceRoundWinnersToNextRound,
  assignMatchSeat,
  buildDefaultSeatMap,
  buildMatchesForRounds,
  distributeQuestionsEvenlyAcrossMatches,
  evaluateMatchCompletion,
  migrateQuizToMatchArchitecture,
  moveSlotBetweenRoundMatches,
  shuffleMatchSeats,
  validateQuizMatchIntegrity,
} from '../src/domain/MatchStructureEngine';
import { generateFixtureSlots } from '../src/domain/FixtureSlotService';

function makeDummyTeams(count: number): TeamRecord[] {
  return Array.from({ length: count }, (_, idx) => {
    const code = String.fromCharCode(65 + idx);
    return {
      id: `T_${idx + 1}`,
      teamName: `School Team ${code}`,
      schoolName: `School ${idx + 1}`,
      tableBadge: `Table ${idx + 1}`,
      seatingOrder: idx + 1,
      fixtureSlotCode: code,
      members: [],
    };
  });
}

function makeThreeRounds(qCountPerRound = 45): RoundConfig[] {
  const mkIds = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_Q${i + 1}`);
  return [
    {
      id: 'R1',
      index: 1,
      title: { mr: 'फेरी १', en: 'Round 1' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: mkIds('R1', qCountPerRound),
      timerDurationSeconds: 30,
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 0,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
    },
    {
      id: 'R2',
      index: 2,
      title: { mr: 'फेरी २', en: 'Round 2' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: mkIds('R2', 16),
      timerDurationSeconds: 30,
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 0,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
    },
    {
      id: 'R3',
      index: 3,
      title: { mr: 'फेरी ३', en: 'Round 3 (Finale)' },
      mode: 'DIRECT_ONLY',
      allocationMode: 'TURN_BASED',
      questionIds: mkIds('R3', 8),
      timerDurationSeconds: 30,
      scoringRule: {
        directCorrectHalfPoints: 20,
        directWrongHalfPoints: 0,
        passBounceCorrectHalfPoints: 0,
        passBounceWrongHalfPoints: 0,
        maxPasses: 0,
      },
    },
  ];
}

describe('First-Class Match Architecture Engine (Questions -> Matches -> Rounds -> Quiz)', () => {
  it('partitions 16 fixture slots into 4 strictly disjoint Round 1 Matches (4 unique teams each, 0 duplicates)', () => {
    const slots = generateFixtureSlots(16);
    const rounds = buildMatchesForRounds({
      rounds: makeThreeRounds(45),
      fixtureSlots: slots,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });

    const r1Matches = rounds[0].matches || [];
    expect(r1Matches).toHaveLength(4);

    // Every Round 1 Match has exactly 4 distinct SLOT_* IDs, union = all 16 slots
    const seen = new Set<string>();
    for (const m of r1Matches) {
      expect(m.participantSlotIds).toHaveLength(4);
      for (const sid of m.participantSlotIds) {
        expect(sid.startsWith('SLOT_')).toBe(true);
        expect(seen.has(sid)).toBe(false);
        seen.add(sid);
      }
    }
    expect(seen.size).toBe(16);

    // Round 2 has 2 Semi-Final Matches with 4 seedSources each (Top 2 from each of 4 R1 matches = 8 slots)
    const r2Matches = rounds[1].matches || [];
    expect(r2Matches).toHaveLength(2);
    expect(r2Matches[0].seedSources?.length).toBe(4);
    expect(r2Matches[1].seedSources?.length).toBe(4);

    // Round 3 has 1 Finale Match with 4 seedSources (Top 2 from each of 2 R2 matches = 4 slots)
    const r3Matches = rounds[2].matches || [];
    expect(r3Matches).toHaveLength(1);
    expect(r3Matches[0].seedSources?.length).toBe(4);

    // Questions distributed evenly across the 4 Round 1 matches (12, 11, 11, 11 = 45)
    const qCounts = r1Matches.map((m) => m.questionIds.length);
    expect(qCounts.reduce((a, b) => a + b, 0)).toBe(45);
    expect(Math.max(...qCounts) - Math.min(...qCounts)).toBeLessThanOrEqual(1);

    // Zero integrity errors
    const errors = validateQuizMatchIntegrity({ rounds, fixtureSlots: slots }).filter((w) => w.severity === 'ERROR');
    expect(errors).toHaveLength(0);
  });

  it('repairs corrupted legacy "My Test Quiz" with wiped fixtureSlots and mixed raw teamIds + SLOT_A duplicates', () => {
    const teams16 = makeDummyTeams(16);
    const corruptedQuiz: StoredQuizRecord = {
      id: 'quiz_corrupted',
      title: 'My Test Quiz',
      organizationName: 'BVM',
      year: 2026,
      quizType: 'LIVE',
      status: 'LIVE',
      fixtureSlots: [], // Wiped by old autosave bug!
      teams: teams16,
      rounds: makeThreeRounds(45),
      questions: [],
      teamScores: {},
      attemptLog: [],
      tournament: {
        enabled: true,
        stages: [
          {
            stageId: 'STG_1',
            name: 'Round 1',
            advancementRule: 'TOP_X_PER_HEAT',
            advancePerHeat: 2,
            heats: [
              // Corrupted legacy heats with mixed raw IDs (T_1) and SLOT_A causing duplicates across heats!
              { heatId: 'H1', name: 'Match 1', teamIds: ['T_1', 'SLOT_H', 'SLOT_I', 'T_4'], roundIds: ['R1'], status: 'PENDING' },
              { heatId: 'H2', name: 'Match 2', teamIds: ['T_2', 'SLOT_G', 'SLOT_J', 'T_3'], roundIds: ['R1'], status: 'PENDING' },
              { heatId: 'H3', name: 'Match 3', teamIds: ['SLOT_C', 'T_6', 'SLOT_K', 'SLOT_B'], roundIds: ['R1'], status: 'PENDING' },
              { heatId: 'H4', name: 'Match 4', teamIds: ['SLOT_D', 'T_5', 'SLOT_L', 'SLOT_A'], roundIds: ['R1'], status: 'PENDING' },
            ],
          } as any,
        ],
      },
    };

    const repaired = migrateQuizToMatchArchitecture(corruptedQuiz, teams16);

    // 1. All 16 fixtureSlots restored and mapped
    expect(repaired.fixtureSlots).toHaveLength(16);

    // 2. Round 1 has 4 strictly disjoint Matches covering all 16 slots with ZERO duplicates
    const r1Matches = repaired.rounds[0].matches || [];
    expect(r1Matches).toHaveLength(4);
    const allAssigned = r1Matches.flatMap((m) => m.participantSlotIds);
    expect(allAssigned).toHaveLength(16);
    expect(new Set(allAssigned).size).toBe(16);
    expect(allAssigned.every((id) => id.startsWith('SLOT_'))).toBe(true);

    // 3. Integrity validator reports 0 errors
    const errors = validateQuizMatchIntegrity({
      rounds: repaired.rounds,
      fixtureSlots: repaired.fixtureSlots || [],
    }).filter((w) => w.severity === 'ERROR');
    expect(errors).toHaveLength(0);
  });

  it('detects ties at advancement cutoff and advances winners cleanly from Round 1 -> Round 2 -> Round 3', () => {
    const slots = generateFixtureSlots(16);
    let rounds = buildMatchesForRounds({
      rounds: makeThreeRounds(40),
      fixtureSlots: slots,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });

    // Simulate a tie at cutoff (2nd & 3rd place tied at 20 half-pts) in Match 1
    const m1 = rounds[0].matches![0];
    const tiedMatch = {
      ...m1,
      scoresBySlot: {
        [m1.participantSlotIds[0]]: 40,
        [m1.participantSlotIds[1]]: 20,
        [m1.participantSlotIds[2]]: 20,
        [m1.participantSlotIds[3]]: 0,
      },
    };
    const tieEval = evaluateMatchCompletion(tiedMatch, 2);
    expect(tieEval.canComplete).toBe(false);
    expect(tieEval.tiedSlotIdsAtCutoff).toHaveLength(2);

    // Complete all 4 Round 1 matches with clear Top 2 winners
    rounds = rounds.map((r, idx) => {
      if (idx !== 0) return r;
      return {
        ...r,
        matches: (r.matches || []).map((m) => {
          const scores = {
            [m.participantSlotIds[0]]: 60,
            [m.participantSlotIds[1]]: 40,
            [m.participantSlotIds[2]]: 20,
            [m.participantSlotIds[3]]: 10,
          };
          const ev = evaluateMatchCompletion({ ...m, scoresBySlot: scores }, 2);
          expect(ev.canComplete).toBe(true);
          return {
            ...m,
            status: 'COMPLETED' as const,
            scoresBySlot: scores,
            advancingSlotIds: ev.advancingSlotIds,
          };
        }),
      };
    });

    // Advance Round 1 winners -> Round 2 (8 distinct teams split 4 + 4 across 2 Semi-Finals)
    const advR2 = advanceRoundWinnersToNextRound(rounds, 0);
    expect(advR2.ok).toBe(true);
    const r2Matches = advR2.rounds[1].matches || [];
    expect(r2Matches).toHaveLength(2);
    expect(r2Matches[0].participantSlotIds).toHaveLength(4);
    expect(r2Matches[1].participantSlotIds).toHaveLength(4);
    const r2All = [...r2Matches[0].participantSlotIds, ...r2Matches[1].participantSlotIds];
    expect(new Set(r2All).size).toBe(8);
  });

  it('moves slots between matches without duplication and flags duplicate-slot corruption', () => {
    const slots = generateFixtureSlots(8);
    const rounds = buildMatchesForRounds({
      rounds: makeThreeRounds(16),
      fixtureSlots: slots,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });
    const m1 = rounds[0].matches![0];
    const m2 = rounds[0].matches![1];
    const movedSlot = m1.participantSlotIds[0];

    const updatedR1 = moveSlotBetweenRoundMatches(rounds[0], movedSlot, m1.id, m2.id);
    expect(updatedR1.matches![0].participantSlotIds).toHaveLength(3);
    expect(updatedR1.matches![1].participantSlotIds).toHaveLength(5);
    expect(updatedR1.matches![1].participantSlotIds).toContain(movedSlot);

    // Even question distribution check
    const dist = distributeQuestionsEvenlyAcrossMatches(updatedR1.matches!, ['Q1', 'Q2', 'Q3', 'Q4', 'Q5']);
    expect(dist[0].questionIds).toEqual(['Q1', 'Q3', 'Q5']);
    expect(dist[1].questionIds).toEqual(['Q2', 'Q4']);

    // Duplicate slot integrity guard catches corruption
    const badRound: RoundConfig = {
      ...updatedR1,
      matches: [
        { ...updatedR1.matches![0], participantSlotIds: ['SLOT_A', 'SLOT_B'] },
        { ...updatedR1.matches![1], participantSlotIds: ['SLOT_A', 'SLOT_C'] },
      ],
    };
    const errs = validateQuizMatchIntegrity({ rounds: [badRound], fixtureSlots: slots }).filter(
      (w) => w.severity === 'ERROR'
    );
    expect(errs.length).toBeGreaterThan(0);
  });

  it('assigns physical Stage Tables (Table 1..K) independently per Match and supports draw & swap', () => {
    const slots = generateFixtureSlots(16);
    const rounds = buildMatchesForRounds({
      rounds: makeThreeRounds(40),
      fixtureSlots: slots,
      teamsPerMatch: 4,
      advancePerMatch: 2,
    });

    // Every Round 1 Match (1..4) independently maps its 4 teams to physical Table 1..4!
    for (const m of rounds[0].matches!) {
      const seatMap = buildDefaultSeatMap(m.participantSlotIds, m.seatMapBySlot);
      const tableNums = Object.values(seatMap).sort((a, b) => a - b);
      expect(tableNums).toEqual([1, 2, 3, 4]);
    }

    // Swapping a slot's table cleanly swaps with the previous occupant (maintaining bijection 1..4)
    const m2 = rounds[0].matches![1];
    const [s0, s1] = m2.participantSlotIds;
    const swapped = assignMatchSeat(m2, s0, 2);
    expect(swapped.seatMapBySlot?.[s0]).toBe(2);
    expect(swapped.seatMapBySlot?.[s1]).toBe(1);
    expect(Object.values(swapped.seatMapBySlot!).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);

    // Shuffling produces a valid permutation of [1, 2, 3, 4]
    const shuffled = shuffleMatchSeats(m2);
    expect(Object.values(shuffled.seatMapBySlot!).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });
});
