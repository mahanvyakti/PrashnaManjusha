import type { TournamentConfig, TournamentHeat, TournamentStage } from '@quiz/contracts';

export interface HeatStandingRow {
  teamId: string;
  heatId: string;
  scoreHalfPoints: number;
  rank: number;
}

export interface StageAdvancementEvaluation {
  canAdvance: boolean;
  blockingReasons: string[];
  cutoffTies: Array<{
    scopeLabel: string;
    tiedTeamIds: string[];
    slotsRemaining: number;
    cutoffScoreHalfPoints: number;
  }>;
  advancingTeamIds: string[];
  eliminatedTeamIds: string[];
}

/**
 * Validates structural integrity of a tournament stage before running or advancing.
 */
export function validateStageGuards(stage: TournamentStage, allTeamIds: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const heat of stage.heats) {
    for (const tid of heat.teamIds) {
      if (seen.has(tid)) {
        errors.push(`Duplicate team assignment in ${stage.name}: team "${tid}" appears in multiple heats.`);
      }
      seen.add(tid);
    }
    if (
      stage.advancementRule.mode === 'TOP_X_PER_HEAT' &&
      stage.advancementRule.advanceCount >= heat.teamIds.length &&
      heat.teamIds.length > 0
    ) {
      errors.push(
        `${heat.name} has ${heat.teamIds.length} team(s), so advancing Top ${stage.advancementRule.advanceCount} eliminates nobody.`
      );
    }
  }
  const unassigned = allTeamIds.filter((id) => !seen.has(id));
  if (unassigned.length > 0 && stage.index === 1) {
    errors.push(`${unassigned.length} enrolled team(s) are not assigned to any heat in ${stage.name}.`);
  }
  return errors;
}

/**
 * Evaluates which teams advance from a stage, enforcing:
 * 1) All heats completed guard
 * 2) Cutoff tie-breaker guard (blocks automatic advancement if teams are tied on the exact cutoff line,
 *    unless resolvedTieBreakerTeamIds explicitly breaks the tie)
 */
export function evaluateStageAdvancement(
  stage: TournamentStage,
  globalTeamScores: Record<string, number>,
  allowIncompleteOverride = false
): StageAdvancementEvaluation {
  const blockingReasons: string[] = [];
  const cutoffTies: StageAdvancementEvaluation['cutoffTies'] = [];
  const advancingSet = new Set<string>();
  const allStageTeamIds = Array.from(new Set(stage.heats.flatMap((h) => h.teamIds)));

  const incompleteHeats = stage.heats.filter((h) => h.status !== 'COMPLETED');
  if (incompleteHeats.length > 0 && !allowIncompleteOverride) {
    blockingReasons.push(
      `${incompleteHeats.length} heat(s) not completed yet: ${incompleteHeats.map((h) => h.name).join(', ')}.`
    );
  }

  const getScore = (heat: TournamentHeat, teamId: string): number => {
    if (heat.heatScores && heat.heatScores[teamId] !== undefined) {
      return heat.heatScores[teamId];
    }
    return globalTeamScores[teamId] ?? 0;
  };

  const resolveTopK = (scopeLabel: string, rows: Array<{ teamId: string; score: number }>, k: number) => {
    const sorted = [...rows].sort((a, b) => b.score - a.score);
    if (k <= 0 || sorted.length === 0) return;
    if (sorted.length <= k) {
      sorted.forEach((r) => advancingSet.add(r.teamId));
      return;
    }

    const cutoffScore = sorted[k - 1].score;
    const strictlyAbove = sorted.filter((r) => r.score > cutoffScore);
    const atCutoff = sorted.filter((r) => r.score === cutoffScore);
    const slotsRemaining = k - strictlyAbove.length;

    strictlyAbove.forEach((r) => advancingSet.add(r.teamId));

    if (atCutoff.length <= slotsRemaining) {
      atCutoff.forEach((r) => advancingSet.add(r.teamId));
      return;
    }

    // Cutoff tie detected! Check if manually resolved via resolvedTieBreakerTeamIds
    const resolved = (stage.resolvedTieBreakerTeamIds ?? []).filter((id) =>
      atCutoff.some((c) => c.teamId === id)
    );
    if (resolved.length === slotsRemaining) {
      resolved.forEach((id) => advancingSet.add(id));
    } else {
      cutoffTies.push({
        scopeLabel,
        tiedTeamIds: atCutoff.map((c) => c.teamId),
        slotsRemaining,
        cutoffScoreHalfPoints: cutoffScore,
      });
      blockingReasons.push(
        `Tie at cutoff in ${scopeLabel}: ${atCutoff.length} teams tied at ${cutoffScore / 2} pts for ${slotsRemaining} spot(s).`
      );
    }
  };

  if (stage.advancementRule.mode === 'TOP_X_PER_HEAT') {
    for (const heat of stage.heats) {
      const rows = heat.teamIds.map((tid) => ({ teamId: tid, score: getScore(heat, tid) }));
      resolveTopK(heat.name, rows, stage.advancementRule.advanceCount);
    }
  } else if (stage.advancementRule.mode === 'TOP_X_OVERALL') {
    const rows = stage.heats.flatMap((heat) =>
      heat.teamIds.map((tid) => ({ teamId: tid, score: getScore(heat, tid) }))
    );
    resolveTopK(`${stage.name} (Overall Tally)`, rows, stage.advancementRule.advanceCount);
  } else {
    // MANUAL mode uses advancingTeamIds explicitly picked by conductor
    (stage.advancingTeamIds ?? []).forEach((id) => advancingSet.add(id));
  }

  const advancingTeamIds = Array.from(advancingSet);
  const eliminatedTeamIds = allStageTeamIds.filter((id) => !advancingSet.has(id));

  return {
    canAdvance: blockingReasons.length === 0 && advancingTeamIds.length > 0,
    blockingReasons,
    cutoffTies,
    advancingTeamIds,
    eliminatedTeamIds,
  };
}

/**
 * Distributes advancing teams into targetHeatCount heats using the requested grouping mode.
 * Handles uneven divisions cleanly (e.g., 7 teams into 2 heats => 4 + 3).
 */
export function buildNextStageHeats(params: {
  stagePrefix: string;
  advancingTeamIds: string[];
  targetHeatCount: number;
  groupingMode: TournamentStage['nextStageGrouping'];
  roundIds: string[];
}): TournamentHeat[] {
  const heatCount = Math.max(1, params.targetHeatCount);
  const buckets: string[][] = Array.from({ length: heatCount }, () => []);
  const ordered =
    params.groupingMode === 'RANDOM_DRAW'
      ? [...params.advancingTeamIds].sort(() => Math.random() - 0.5)
      : [...params.advancingTeamIds];

  if (params.groupingMode === 'SNAKE_SEED') {
    ordered.forEach((tid, idx) => {
      const row = Math.floor(idx / heatCount);
      const col = idx % heatCount;
      const target = row % 2 === 0 ? col : heatCount - 1 - col;
      buckets[target].push(tid);
    });
  } else {
    // CROSS_HEAT, RANDOM_DRAW, or MANUAL default: round-robin spread
    ordered.forEach((tid, idx) => {
      buckets[idx % heatCount].push(tid);
    });
  }

  return buckets.map((teamIds, idx) => ({
    heatId: `HEAT_${Date.now()}_${idx + 1}`,
    name: heatCount === 1 ? `${params.stagePrefix} (Final)` : `${params.stagePrefix} — Group ${String.fromCharCode(65 + idx)}`,
    teamIds,
    roundIds: [...params.roundIds],
    status: 'PENDING',
    heatScores: {},
  }));
}

/**
 * Generates a ready-to-use multi-stage bracket (e.g., 16 -> 8 -> 4) from enrolled teams.
 */
export function generateDefaultTournamentPreset(
  teamIds: string[],
  roundIds: string[],
  teamsPerHeat = 4,
  advancePerHeat = 2
): TournamentConfig {
  const safePerHeat = Math.max(2, teamsPerHeat);
  const stage1HeatCount = Math.max(1, Math.ceil(teamIds.length / safePerHeat));
  const stage1Heats = buildNextStageHeats({
    stagePrefix: 'Stage 1',
    advancingTeamIds: teamIds,
    targetHeatCount: stage1HeatCount,
    groupingMode: 'SNAKE_SEED',
    roundIds: roundIds.slice(0, 1),
  });

  const stages: TournamentStage[] = [
    {
      stageId: 'STAGE_1',
      index: 1,
      name: stage1HeatCount > 1 ? `Stage 1 — Preliminary Heats (${stage1HeatCount} Groups)` : 'Stage 1 — Group Stage',
      heats: stage1Heats,
      advancementRule: {
        mode: stage1HeatCount > 1 ? 'TOP_X_PER_HEAT' : 'TOP_X_OVERALL',
        advanceCount: Math.min(advancePerHeat, Math.max(1, safePerHeat - 1)),
      },
      scoreCarryOver: 'RESET_TO_ZERO',
      nextStageGrouping: 'SNAKE_SEED',
    },
  ];

  // If advancing teams exceed one heat, add Semi-Finals + Finals
  let remaining = stage1HeatCount * Math.min(advancePerHeat, Math.max(1, safePerHeat - 1));
  let stageIdx = 2;
  while (remaining > safePerHeat && stageIdx <= 4) {
    const nextHeatsCount = Math.max(1, Math.ceil(remaining / safePerHeat));
    stages.push({
      stageId: `STAGE_${stageIdx}`,
      index: stageIdx,
      name: nextHeatsCount === 1 ? `Stage ${stageIdx} — Grand Finale` : `Stage ${stageIdx} — Semi-Finals (${nextHeatsCount} Groups)`,
      heats: Array.from({ length: nextHeatsCount }, (_, i) => ({
        heatId: `HEAT_S${stageIdx}_${i + 1}`,
        name: nextHeatsCount === 1 ? 'Grand Finale' : `Semi-Final ${String.fromCharCode(65 + i)}`,
        teamIds: [],
        roundIds: roundIds.slice(Math.min(stageIdx - 1, Math.max(0, roundIds.length - 1)), stageIdx),
        status: 'PENDING',
        heatScores: {},
      })),
      advancementRule: {
        mode: 'TOP_X_PER_HEAT',
        advanceCount: Math.min(advancePerHeat, Math.max(1, safePerHeat - 1)),
      },
      scoreCarryOver: 'RESET_TO_ZERO',
      nextStageGrouping: 'CROSS_HEAT',
    });
    remaining = nextHeatsCount * Math.min(advancePerHeat, Math.max(1, safePerHeat - 1));
    stageIdx += 1;
  }

  if (stage1HeatCount > 1) {
    stages.push({
      stageId: `STAGE_${stageIdx}`,
      index: stageIdx,
      name: `Stage ${stageIdx} — Grand Finale`,
      heats: [
        {
          heatId: `HEAT_FINAL`,
          name: 'Grand Finale',
          teamIds: [],
          roundIds: roundIds.length > 0 ? [roundIds[roundIds.length - 1]] : [],
          status: 'PENDING',
          heatScores: {},
        },
      ],
      advancementRule: { mode: 'TOP_X_OVERALL', advanceCount: 1 },
      scoreCarryOver: 'RESET_TO_ZERO',
      nextStageGrouping: 'MANUAL',
    });
  }

  return {
    enabled: true,
    stages,
    activeStageId: stages[0]?.stageId,
    activeHeatId: stages[0]?.heats[0]?.heatId,
  };
}
