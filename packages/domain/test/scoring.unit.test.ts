import { describe, it, expect } from 'vitest';
import {
  evaluateQuestionAttempt,
  computeLeaderboardProjection,
  evaluateRoundElimination,
  type RoundScoringRules,
} from '../src/scoring/ScoringEvaluator';

describe('[CRITICAL PATH 1] Pure Scoring Engine, 17-Plugin Math & Competition Ranking (TC-U-001..003, TC-U-006)', () => {
  const baseRoundRules: RoundScoringRules = {
    basePointsHalf: 20, // 10 points = 20 half-points
    negativePointsHalf: 4, // -2 points = -4 half-points
    applyNegativeOnTimeout: false,
    speedBonusMaxHalf: 10, // Max 5 points = 10 half-points
    partialCreditFraction: 0.5,
    bounceMultiplier: 1.0,
    allowHalfPoints: false, // Round half-up to whole points (even half-points)
    scoreFloorZero: false,
  };

  it('TC-U-001: evaluates standard MCQ, negative marking, score floor, timeout, and linear speed bonus (T-01..T-05, EARS-S-001)', () => {
    // T-01: Fixed points (10 pts = 20 hp), no speed bonus
    const t01 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t01).toEqual({
      outcome: 'CORRECT',
      awardedHalfPoints: 20,
      awardedDisplayPoints: 10,
      newTeamTotalHalfPoints: 20,
    });

    // T-02: Wrong answer with -2 negative marking (-4 hp)
    const t02 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'A' },
      roundRules: baseRoundRules,
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 20 },
    });
    expect(t02.outcome).toBe('WRONG');
    expect(t02.awardedHalfPoints).toBe(-4);
    expect(t02.newTeamTotalHalfPoints).toBe(16); // 8 pts

    // T-03: Score floor ON clamps score at 0 when team at 1 pt (2 hp) loses -2 pts (-4 hp)
    const t03 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'A' },
      roundRules: { ...baseRoundRules, scoreFloorZero: true },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 2 },
    });
    expect(t03.newTeamTotalHalfPoints).toBe(0);
    expect(t03.awardedDisplayPoints).toBe(-1); // Effective clamped delta

    // T-04: Timeout with applyNegativeOnTimeout = false awards 0
    const t04 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { timedOut: true },
      roundRules: baseRoundRules,
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 20 },
    });
    expect(t04.outcome).toBe('TIMED_OUT');
    expect(t04.awardedHalfPoints).toBe(0);

    // T-05: Speed bonus: Max 5 pts (10 hp), 12s remaining of 30s -> floor(5 * 12 / 30) = +2 pts (+4 hp) -> Total +12 pts (+24 hp)
    const t05 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: baseRoundRules,
      attemptContext: {
        isBounce: false,
        bounceIndex: 0,
        currentTeamScoreHalf: 0,
        remainingTimeMs: 12_000,
        totalTimeMs: 30_000,
      },
    });
    expect(t05.awardedHalfPoints).toBe(24);
    expect(t05.awardedDisplayPoints).toBe(12);
  });

  it('TC-U-002 & TC-U-003: evaluates proportional Multi-MCQ, per-pair Match half-up rounding, Clues, Wager cap, and Bounce (T-06..T-12)', () => {
    // T-06: Multi-correct proportional: Correct {A,C,D}, picked {A,C,B} -> (2 - 1)/3 * 10 = 3.33 -> +3 pts (+6 hp)
    const t06 = evaluateQuestionAttempt({
      typeId: 'MCQ_MULTI',
      config: {
        options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }],
        correctOptionIds: ['A', 'C', 'D'],
        scoringMode: 'PROPORTIONAL',
      },
      response: { selectedOptionIds: ['A', 'C', 'B'] },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t06.awardedDisplayPoints).toBe(3);
    expect(t06.awardedHalfPoints).toBe(6);

    // T-08: Match per-pair: 3 of 4 right on 10 pts -> 7.5 pts -> rounds half-up to +8 pts (+16 hp) when allowHalfPoints=false
    const t08 = evaluateQuestionAttempt({
      typeId: 'MATCH',
      config: {
        correctPairs: { L1: 'R1', 'L2': 'R2', L3: 'R3', L4: 'R4' },
        scoringMode: 'PER_PAIR',
      },
      response: { pairs: { L1: 'R1', L2: 'R2', L3: 'R3', L4: 'R99' } },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0, allowHalfPoints: false },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0 },
    });
    expect(t08.awardedDisplayPoints).toBe(8);
    expect(t08.awardedHalfPoints).toBe(16);

    // T-10: Clue-based: Base 10, decrement 2, answered at Clue 3, floor 2 -> 10 - (3-1)*2 = +6 pts (12 hp)
    const t10 = evaluateQuestionAttempt({
      typeId: 'CLUES',
      config: { clues: ['C1', 'C2', 'C3', 'C4'], stepDecrementPts: 2, floorPts: 2 },
      response: { judgment: 'CORRECT', clueIndexWhenAnswered: 3 },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0 },
      attemptContext: { isBounce: false, bounceIndex: 0, currentTeamScoreHalf: 0, progressiveStepIndex: 3 },
    });
    expect(t10.awardedDisplayPoints).toBe(6);

    // T-11 & EC-24: Wager: Team score 40 (80 hp), stake 15 (30 hp), wrong, lossFactor 1.0 -> Score becomes 25 (50 hp)
    const t11 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B', isWager: true, lossFactor: 1.0 },
      response: { selectedOptionId: 'A' },
      roundRules: baseRoundRules,
      attemptContext: {
        isBounce: false,
        bounceIndex: 0,
        currentTeamScoreHalf: 80,
        wagerAmountHalfPoints: 30,
      },
    });
    expect(t11.awardedHalfPoints).toBe(-30);
    expect(t11.newTeamTotalHalfPoints).toBe(50);

    // T-12: Bounce multiplier 0.5 on 10 pts -> +5 pts (10 hp)
    const t12 = evaluateQuestionAttempt({
      typeId: 'MCQ_SINGLE',
      config: { options: [{ id: 'A' }, { id: 'B' }], correctOptionId: 'B' },
      response: { selectedOptionId: 'B' },
      roundRules: { ...baseRoundRules, speedBonusMaxHalf: 0, bounceMultiplier: 0.5 },
      attemptContext: { isBounce: true, bounceIndex: 1, currentTeamScoreHalf: 0 },
    });
    expect(t12.awardedDisplayPoints).toBe(5);
  });

  it('TC-U-006: computes Competition Ranking (1, 2, 2, 4) and detects cut-off ties for Elimination (T-13, T-14, EARS-S-002..004)', () => {
    const teamsInDrawOrder = [
      { teamId: 'T1', scoreHalf: 100 }, // 50 pts -> Rank 1
      { teamId: 'T2', scoreHalf: 80 },  // 40 pts -> Rank 2
      { teamId: 'T3', scoreHalf: 80 },  // 40 pts -> Rank 2
      { teamId: 'T4', scoreHalf: 60 },  // 30 pts -> Rank 4
    ];
    const leaderboard = computeLeaderboardProjection(teamsInDrawOrder);
    expect(leaderboard.map((e) => ({ teamId: e.teamId, rank: e.rank }))).toEqual([
      { teamId: 'T1', rank: 1 },
      { teamId: 'T2', rank: 2 },
      { teamId: 'T3', rank: 2 },
      { teamId: 'T4', rank: 4 },
    ]);

    // T-14: Top 2 advance when T2 and T3 are tied for 2nd/3rd at the cut-off
    const eliminationReview = evaluateRoundElimination({
      ruleType: 'TOP_N_ADVANCE',
      targetCount: 2,
      standings: leaderboard,
    });
    expect(eliminationReview.requiresTieBreaker).toBe(true);
    expect(eliminationReview.cutOffTieTeamIds).toEqual(['T2', 'T3']);
    expect(eliminationReview.canAnnounceImmediately).toBe(false);
  });
});
