import type {
  AttemptOutcome,
  EliminationRuleType,
  QuestionTypeId,
  RoundScoringRules,
} from '@quiz/contracts';

export type { RoundScoringRules };

export interface AttemptContext {
  isBounce: boolean;
  bounceIndex: number;
  currentTeamScoreHalf: number;
  remainingTimeMs?: number;
  totalTimeMs?: number;
  progressiveStepIndex?: number; // 1-based step for Clues / Picture Reveal / Word Reveal
  wagerAmountHalfPoints?: number;
}

export interface EvaluateAttemptInput {
  typeId: QuestionTypeId;
  config: Record<string, any>;
  response: Record<string, any>;
  roundRules: RoundScoringRules;
  attemptContext: AttemptContext;
}

export interface EvaluateAttemptOutput {
  outcome: AttemptOutcome;
  awardedHalfPoints: number;
  awardedDisplayPoints: number;
  newTeamTotalHalfPoints: number;
  closestNumberAwardsByTeamHalf?: Record<string, number>;
}

/**
 * Converts a fractional display point value into exact Half-Points,
 * rounding half-up to whole points (even half-points) when allowHalfPoints === false,
 * or rounding half-up to the nearest 0.5 pt (1 half-point) when allowHalfPoints === true.
 */
export function roundDisplayPointsToHalfPoints(displayPts: number, allowHalfPoints: boolean): number {
  const sign = displayPts < 0 ? -1 : 1;
  const absPts = Math.abs(displayPts);
  if (!allowHalfPoints) {
    // Round half-up to whole points (e.g., 7.5 -> 8 pts = 16 hp; 3.333 -> 3 pts = 6 hp)
    const wholePts = Math.floor(absPts + 0.5 + 1e-9);
    return sign * wholePts * 2;
  }
  // Round half-up to nearest 0.5 point (1 half-point)
  const halfUnits = Math.floor(absPts * 2 + 0.5 + 1e-9);
  return sign * halfUnits;
}

export function halfPointsToDisplayPoints(halfPoints: number): number {
  return halfPoints / 2;
}

export function clampWagerStakeHalfPoints(params: {
  requestedStakeHalf: number;
  minStakeHalf: number;
  maxStakeHalf: number;
  currentTeamScoreHalf: number;
}): number {
  const { requestedStakeHalf, minStakeHalf, maxStakeHalf, currentTeamScoreHalf } = params;
  // [UNRESOLVED-02] maxAllowedStake = min(maxStake, max(minStake, TeamScore))
  const maxAllowedHalf = Math.min(maxStakeHalf, Math.max(minStakeHalf, currentTeamScoreHalf));
  const clamped = Math.max(minStakeHalf, Math.min(requestedStakeHalf, maxAllowedHalf));
  return Math.max(0, clamped);
}

export function evaluateQuestionAttempt(input: EvaluateAttemptInput): EvaluateAttemptOutput {
  const { typeId, config, response, roundRules, attemptContext } = input;
  const {
    basePointsHalf,
    negativePointsHalf,
    applyNegativeOnTimeout,
    speedBonusMaxHalf,
    partialCreditFraction,
    bounceMultiplier,
    allowHalfPoints,
    scoreFloorZero,
    penalizeBuzzerPass = false,
  } = roundRules;

  const basePts = basePointsHalf / 2;
  const negPts = negativePointsHalf / 2;
  const effectiveBounceMult = attemptContext.isBounce ? bounceMultiplier : 1.0;

  // 1. Check Timeout
  if (response?.timedOut === true) {
    const rawDeltaHalf = applyNegativeOnTimeout
      ? -roundDisplayPointsToHalfPoints(negPts, allowHalfPoints)
      : 0;
    return finalizeScore(
      'TIMED_OUT',
      rawDeltaHalf,
      attemptContext.currentTeamScoreHalf,
      scoreFloorZero
    );
  }

  // 2. Check Pass (e.g., Buzzer pass [UNRESOLVED-03] or Rapid-Fire pass)
  if (response?.passed === true || response?.judgment === 'PASSED') {
    const rawDeltaHalf = penalizeBuzzerPass
      ? -roundDisplayPointsToHalfPoints(negPts, allowHalfPoints)
      : 0;
    return finalizeScore(
      'PASSED',
      rawDeltaHalf,
      attemptContext.currentTeamScoreHalf,
      scoreFloorZero
    );
  }

  // 3. Check Wager wrapper (FR-C-002 #15, T-11, EC-24)
  const isWager = config?.isWager === true || typeId === 'WAGER';
  if (isWager && attemptContext.wagerAmountHalfPoints !== undefined) {
    const minStakeHalf = (config.minStakePts ?? 0) * 2;
    const maxStakeHalf = (config.maxStakePts ?? Infinity) * 2;
    const stakeHalf = clampWagerStakeHalfPoints({
      requestedStakeHalf: attemptContext.wagerAmountHalfPoints,
      minStakeHalf,
      maxStakeHalf,
      currentTeamScoreHalf: attemptContext.currentTeamScoreHalf,
    });
    const innerOutcome = evaluateCoreTypeOutcome(typeId, config, response);
    const lossFactor = typeof config.lossFactor === 'number' ? config.lossFactor : 1.0;

    if (innerOutcome.outcome === 'CORRECT') {
      return finalizeScore('CORRECT', stakeHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
    } else if (innerOutcome.outcome === 'PARTIAL') {
      const partialHalf = roundDisplayPointsToHalfPoints(
        (stakeHalf / 2) * innerOutcome.fraction,
        allowHalfPoints
      );
      return finalizeScore('PARTIAL', partialHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
    } else {
      const lossHalf = -roundDisplayPointsToHalfPoints((stakeHalf / 2) * lossFactor, allowHalfPoints);
      return finalizeScore('WRONG', lossHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
    }
  }

  // 4. Progressive Clue / Picture / Word Reveal (Types 11, 12, 13 — T-10)
  if (typeId === 'CLUES' || typeId === 'PIC_REVEAL' || typeId === 'WORD_REVEAL') {
    const judgment: AttemptOutcome =
      response.judgment === 'CORRECT'
        ? 'CORRECT'
        : response.judgment === 'PARTIAL'
        ? 'PARTIAL'
        : 'WRONG';

    if (judgment === 'WRONG') {
      const negHalf = -roundDisplayPointsToHalfPoints(negPts, allowHalfPoints);
      return finalizeScore('WRONG', negHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
    }

    const stepDecrementPts = Number(config.stepDecrementPts ?? 2);
    const floorPts = Number(config.floorPts ?? 2);
    let stepsUsedZeroBased = 0;

    if (typeId === 'WORD_REVEAL') {
      stepsUsedZeroBased = Math.max(0, Number(response.lettersRevealedCount ?? 0));
    } else {
      const stepIdx = Number(
        response.clueIndexWhenAnswered ??
          response.stepIndexWhenAnswered ??
          attemptContext.progressiveStepIndex ??
          1
      );
      stepsUsedZeroBased = Math.max(0, stepIdx - 1);
    }

    const progressivePts = Math.max(floorPts, basePts - stepsUsedZeroBased * stepDecrementPts);
    const finalPts =
      judgment === 'PARTIAL'
        ? progressivePts * partialCreditFraction * effectiveBounceMult
        : progressivePts * effectiveBounceMult;
    const awardedHalf = roundDisplayPointsToHalfPoints(finalPts, allowHalfPoints);
    return finalizeScore(judgment, awardedHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
  }

  // 5. Closest-Number (Type 14 — EC-25)
  if (typeId === 'NUMBER') {
    const target = Number(config.targetNumber ?? 0);
    const tolerance = config.tolerance !== undefined ? Number(config.tolerance) : undefined;
    const tiePolicy: 'SPLIT' | 'BOTH_FULL' = config.tiePolicy ?? 'BOTH_FULL';

    if (response.guessesByTeamId && typeof response.guessesByTeamId === 'object') {
      const entries = Object.entries(response.guessesByTeamId as Record<string, number>).map(
        ([teamId, guess]) => ({
          teamId,
          diff: Math.abs(Number(guess) - target),
        })
      );
      const validEntries =
        tolerance !== undefined ? entries.filter((e) => e.diff <= tolerance) : entries;
      if (validEntries.length === 0) {
        return finalizeScore('WRONG', 0, attemptContext.currentTeamScoreHalf, scoreFloorZero);
      }
      const minDiff = Math.min(...validEntries.map((e) => e.diff));
      const winners = validEntries.filter((e) => Math.abs(e.diff - minDiff) < 1e-9);
      const perWinnerPts = tiePolicy === 'SPLIT' ? basePts / winners.length : basePts;
      const perWinnerHalf = roundDisplayPointsToHalfPoints(perWinnerPts, allowHalfPoints);
      const awardsMap: Record<string, number> = {};
      for (const e of entries) {
        awardsMap[e.teamId] = winners.some((w) => w.teamId === e.teamId) ? perWinnerHalf : 0;
      }
      return {
        ...finalizeScore('CORRECT', perWinnerHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero),
        closestNumberAwardsByTeamHalf: awardsMap,
      };
    }

    // Single team numeric guess
    const guess = Number(response.numericValue ?? response.guess ?? NaN);
    const diff = Math.abs(guess - target);
    const isCorrect = !Number.isNaN(diff) && (tolerance !== undefined ? diff <= tolerance : diff === 0);
    if (isCorrect) {
      const awardedHalf = roundDisplayPointsToHalfPoints(basePts * effectiveBounceMult, allowHalfPoints);
      return finalizeScore('CORRECT', awardedHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
    }
    const negHalf = -roundDisplayPointsToHalfPoints(negPts, allowHalfPoints);
    return finalizeScore('WRONG', negHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
  }

  // 6. Rapid Fire Burst (Type 8)
  if (typeId === 'RAPID_FIRE') {
    const items: Array<{ status: 'CORRECT' | 'WRONG' | 'PASSED' }> = response.subAttempts ?? [];
    const itemPts = Number(config.pointsPerItemPts ?? basePts);
    const itemNegPts = Number(config.negativePerItemPts ?? negPts);
    let totalPts = 0;
    for (const item of items) {
      if (item.status === 'CORRECT') totalPts += itemPts;
      else if (item.status === 'WRONG') totalPts -= itemNegPts;
    }
    const rawHalf = roundDisplayPointsToHalfPoints(totalPts, allowHalfPoints);
    const outcome: AttemptOutcome = rawHalf > 0 ? 'CORRECT' : rawHalf < 0 ? 'WRONG' : 'NO_ANSWER';
    return finalizeScore(outcome, rawHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
  }

  // 7. Standard / Proportional / Per-Pair / Per-Position / Judged Types
  const coreEval = evaluateCoreTypeOutcome(typeId, config, response, partialCreditFraction);

  if (coreEval.outcome === 'WRONG') {
    const negHalf = -roundDisplayPointsToHalfPoints(negPts, allowHalfPoints);
    return finalizeScore('WRONG', negHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
  }

  if (coreEval.fraction === 0) {
    return finalizeScore(coreEval.outcome, 0, attemptContext.currentTeamScoreHalf, scoreFloorZero);
  }

  // Calculate base earned points with fraction and bounce multiplier
  const earnedBasePts = basePts * coreEval.fraction * effectiveBounceMult;
  let earnedHalf = roundDisplayPointsToHalfPoints(earnedBasePts, allowHalfPoints);

  // Speed bonus: [UNRESOLVED-01] applies ONLY on primary attempt (!isBounce) when fully CORRECT
  if (
    coreEval.outcome === 'CORRECT' &&
    !attemptContext.isBounce &&
    speedBonusMaxHalf > 0 &&
    typeof attemptContext.remainingTimeMs === 'number' &&
    typeof attemptContext.totalTimeMs === 'number' &&
    attemptContext.totalTimeMs > 0
  ) {
    const clampedRemaining = Math.max(
      0,
      Math.min(attemptContext.remainingTimeMs, attemptContext.totalTimeMs)
    );
    const maxBonusPts = speedBonusMaxHalf / 2;
    const bonusWholePts = Math.floor((maxBonusPts * clampedRemaining) / attemptContext.totalTimeMs);
    earnedHalf += bonusWholePts * 2;
  }

  return finalizeScore(coreEval.outcome, earnedHalf, attemptContext.currentTeamScoreHalf, scoreFloorZero);
}

function evaluateCoreTypeOutcome(
  typeId: QuestionTypeId,
  config: Record<string, any>,
  response: Record<string, any>,
  partialCreditFraction = 0.5
): { outcome: AttemptOutcome; fraction: number } {
  switch (typeId) {
    case 'MCQ_SINGLE': {
      const isRight = response.selectedOptionId === config.correctOptionId;
      return { outcome: isRight ? 'CORRECT' : 'WRONG', fraction: isRight ? 1 : 0 };
    }
    case 'ODD_ONE_OUT': {
      const targetId = config.oddItemId ?? config.correctOptionId;
      const pickedId = response.selectedItemId ?? response.selectedOptionId;
      const isRight = pickedId === targetId;
      return { outcome: isRight ? 'CORRECT' : 'WRONG', fraction: isRight ? 1 : 0 };
    }
    case 'TRUE_FALSE': {
      const isRight = response.value === config.correctValue;
      return { outcome: isRight ? 'CORRECT' : 'WRONG', fraction: isRight ? 1 : 0 };
    }
    case 'MCQ_MULTI': {
      const correctSet = new Set<string>(config.correctOptionIds ?? []);
      const pickedList: string[] = Array.isArray(response.selectedOptionIds)
        ? response.selectedOptionIds
        : [];
      const pickedSet = new Set<string>(pickedList);

      let rightPicks = 0;
      let wrongPicks = 0;
      for (const p of pickedSet) {
        if (correctSet.has(p)) rightPicks++;
        else wrongPicks++;
      }

      const isExact = rightPicks === correctSet.size && wrongPicks === 0 && correctSet.size > 0;
      if (isExact) {
        return { outcome: 'CORRECT', fraction: 1 };
      }

      if (config.scoringMode === 'PROPORTIONAL' && correctSet.size > 0) {
        const propFraction = Math.max(0, (rightPicks - wrongPicks) / correctSet.size);
        return {
          outcome: propFraction > 0 ? 'PARTIAL' : 'WRONG',
          fraction: propFraction,
        };
      }

      return { outcome: 'WRONG', fraction: 0 };
    }
    case 'MATCH': {
      const correctPairs: Record<string, string> = config.correctPairs ?? {};
      const givenPairs: Record<string, string> = response.pairs ?? {};
      const keys = Object.keys(correctPairs);
      if (keys.length === 0) return { outcome: 'WRONG', fraction: 0 };

      let correctCount = 0;
      for (const k of keys) {
        if (givenPairs[k] === correctPairs[k]) correctCount++;
      }

      if (correctCount === keys.length) {
        return { outcome: 'CORRECT', fraction: 1 };
      }
      if (config.scoringMode === 'PER_PAIR' && correctCount > 0) {
        return { outcome: 'PARTIAL', fraction: correctCount / keys.length };
      }
      return { outcome: 'WRONG', fraction: 0 };
    }
    case 'SEQUENCE': {
      const correctOrder: string[] = config.correctOrderIds ?? [];
      const givenOrder: string[] = response.orderedIds ?? [];
      if (correctOrder.length === 0) return { outcome: 'WRONG', fraction: 0 };

      let exactMatches = 0;
      for (let i = 0; i < correctOrder.length; i++) {
        if (givenOrder[i] === correctOrder[i]) exactMatches++;
      }

      if (exactMatches === correctOrder.length) {
        return { outcome: 'CORRECT', fraction: 1 };
      }
      if (config.scoringMode === 'PER_POSITION' && exactMatches > 0) {
        return { outcome: 'PARTIAL', fraction: exactMatches / correctOrder.length };
      }
      return { outcome: 'WRONG', fraction: 0 };
    }
    case 'PICTURE':
    case 'AUDIO_VIDEO': {
      if (config.subMode === 'OPTION' || config.correctOptionId !== undefined) {
        const isRight = response.selectedOptionId === config.correctOptionId;
        return { outcome: isRight ? 'CORRECT' : 'WRONG', fraction: isRight ? 1 : 0 };
      }
      return evaluateJudgedResponse(response, partialCreditFraction);
    }
    case 'FILL_BLANK':
    case 'OPEN_ENDED':
    case 'IDENTIFY':
    default: {
      if (config.correctOptionId !== undefined && response.selectedOptionId !== undefined) {
        const isRight = response.selectedOptionId === config.correctOptionId;
        return { outcome: isRight ? 'CORRECT' : 'WRONG', fraction: isRight ? 1 : 0 };
      }
      return evaluateJudgedResponse(response, partialCreditFraction);
    }
  }
}

function evaluateJudgedResponse(
  response: Record<string, any>,
  partialCreditFraction: number
): { outcome: AttemptOutcome; fraction: number } {
  const judgment = response.judgment as 'CORRECT' | 'PARTIAL' | 'WRONG' | undefined;
  if (judgment === 'CORRECT') return { outcome: 'CORRECT', fraction: 1 };
  if (judgment === 'PARTIAL') return { outcome: 'PARTIAL', fraction: partialCreditFraction };
  return { outcome: 'WRONG', fraction: 0 };
}

function finalizeScore(
  outcome: AttemptOutcome,
  rawDeltaHalf: number,
  currentTeamScoreHalf: number,
  scoreFloorZero: boolean
): EvaluateAttemptOutput {
  const unclampedNewTotal = currentTeamScoreHalf + rawDeltaHalf;
  const newTeamTotalHalfPoints = scoreFloorZero ? Math.max(0, unclampedNewTotal) : unclampedNewTotal;
  const effectiveDeltaHalf = newTeamTotalHalfPoints - currentTeamScoreHalf;

  return {
    outcome,
    awardedHalfPoints: rawDeltaHalf,
    awardedDisplayPoints: halfPointsToDisplayPoints(
      scoreFloorZero ? effectiveDeltaHalf : rawDeltaHalf
    ),
    newTeamTotalHalfPoints,
  };
}

export interface TeamStandingInput {
  teamId: string;
  scoreHalf: number;
  status?: 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN' | 'DISQUALIFIED';
}

export interface RankedStandingEntry {
  teamId: string;
  scoreHalf: number;
  scoreDisplayPts: number;
  rank: number;
  drawOrderIndex: number;
  status: 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN' | 'DISQUALIFIED';
}

/**
 * Computes Competition Ranking (1, 2, 2, 4) preserving original draw order for tied teams (FR-S-010, T-13).
 */
export function computeLeaderboardProjection(
  teamsInDrawOrder: ReadonlyArray<TeamStandingInput>
): RankedStandingEntry[] {
  const indexed = teamsInDrawOrder.map((t, idx) => ({
    teamId: t.teamId,
    scoreHalf: t.scoreHalf,
    scoreDisplayPts: halfPointsToDisplayPoints(t.scoreHalf),
    drawOrderIndex: idx,
    status: t.status ?? 'ACTIVE',
    rank: 1,
  }));

  const sorted = [...indexed].sort((a, b) => {
    if (b.scoreHalf !== a.scoreHalf) return b.scoreHalf - a.scoreHalf;
    return a.drawOrderIndex - b.drawOrderIndex;
  });

  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      sorted[i].rank = 1;
    } else if (sorted[i].scoreHalf === sorted[i - 1].scoreHalf) {
      sorted[i].rank = sorted[i - 1].rank;
    } else {
      sorted[i].rank = i + 1;
    }
  }

  return sorted;
}

export interface EvaluateEliminationInput {
  ruleType: EliminationRuleType;
  targetCount: number; // N for TOP_N / BOTTOM_N, threshold points for THRESHOLD, or percent (0..100) for PERCENT_ADVANCE
  standings: ReadonlyArray<RankedStandingEntry>;
}

export interface EliminationEvaluationResult {
  proposedAdvancingTeamIds: string[];
  proposedEliminatedTeamIds: string[];
  cutOffScoreHalf: number;
  cutOffTieTeamIds: string[];
  requiresTieBreaker: boolean;
  canAnnounceImmediately: boolean;
}

/**
 * Evaluates end-of-round elimination and detects cut-off ties (FR-S-030..031, FR-S-040, T-14).
 */
export function evaluateRoundElimination(
  input: EvaluateEliminationInput
): EliminationEvaluationResult {
  const { ruleType, targetCount, standings } = input;
  const activeStandings = standings.filter((s) => s.status === 'ACTIVE');

  if (ruleType === 'NONE' || activeStandings.length === 0) {
    return {
      proposedAdvancingTeamIds: activeStandings.map((s) => s.teamId),
      proposedEliminatedTeamIds: [],
      cutOffScoreHalf: 0,
      cutOffTieTeamIds: [],
      requiresTieBreaker: false,
      canAnnounceImmediately: true,
    };
  }

  if (ruleType === 'THRESHOLD') {
    const thresholdHalf = targetCount * 2;
    const advancing = activeStandings.filter((s) => s.scoreHalf >= thresholdHalf);
    const eliminated = activeStandings.filter((s) => s.scoreHalf < thresholdHalf);
    return {
      proposedAdvancingTeamIds: advancing.map((s) => s.teamId),
      proposedEliminatedTeamIds: eliminated.map((s) => s.teamId),
      cutOffScoreHalf: thresholdHalf,
      cutOffTieTeamIds: [],
      requiresTieBreaker: false,
      canAnnounceImmediately: true,
    };
  }

  let advanceQuota = targetCount;
  if (ruleType === 'BOTTOM_N_OUT') {
    advanceQuota = Math.max(0, activeStandings.length - targetCount);
  } else if (ruleType === 'PERCENT_ADVANCE') {
    advanceQuota = Math.max(1, Math.round((activeStandings.length * targetCount) / 100));
  }

  if (advanceQuota >= activeStandings.length) {
    return {
      proposedAdvancingTeamIds: activeStandings.map((s) => s.teamId),
      proposedEliminatedTeamIds: [],
      cutOffScoreHalf: activeStandings[activeStandings.length - 1].scoreHalf,
      cutOffTieTeamIds: [],
      requiresTieBreaker: false,
      canAnnounceImmediately: true,
    };
  }

  const cutOffScoreHalf = activeStandings[advanceQuota - 1].scoreHalf;
  const firstEliminatedScoreHalf = activeStandings[advanceQuota].scoreHalf;

  if (cutOffScoreHalf === firstEliminatedScoreHalf) {
    const tiedAtCutOff = activeStandings
      .filter((s) => s.scoreHalf === cutOffScoreHalf)
      .map((s) => s.teamId);
    const strictlyAbove = activeStandings
      .filter((s) => s.scoreHalf > cutOffScoreHalf)
      .map((s) => s.teamId);
    const strictlyBelow = activeStandings
      .filter((s) => s.scoreHalf < cutOffScoreHalf)
      .map((s) => s.teamId);

    return {
      proposedAdvancingTeamIds: strictlyAbove,
      proposedEliminatedTeamIds: strictlyBelow,
      cutOffScoreHalf,
      cutOffTieTeamIds: tiedAtCutOff,
      requiresTieBreaker: true,
      canAnnounceImmediately: false,
    };
  }

  return {
    proposedAdvancingTeamIds: activeStandings.slice(0, advanceQuota).map((s) => s.teamId),
    proposedEliminatedTeamIds: activeStandings.slice(advanceQuota).map((s) => s.teamId),
    cutOffScoreHalf,
    cutOffTieTeamIds: [],
    requiresTieBreaker: false,
    canAnnounceImmediately: true,
  };
}
