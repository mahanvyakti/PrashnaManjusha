import type { TieBreakMethod } from '@quiz/contracts';
import {
  evaluateRoundElimination,
  type EliminationEvaluationResult,
  type EvaluateEliminationInput,
} from '../scoring/ScoringEvaluator';

export { evaluateRoundElimination, type EliminationEvaluationResult, type EvaluateEliminationInput };

export interface ResolveTieBreakerChainInput {
  tiedTeamIds: string[];
  configuredOrder: TieBreakMethod[];
  reserveQuestionCountAvailable: number;
  hasClosestNumberQuestionAvailable?: boolean;
  roundScoresByTeamHalf?: Record<string, number>;
  correctCountsByTeam?: Record<string, number>;
  wrongCountsByTeam?: Record<string, number>;
  avgTimeMsByTeam?: Record<string, number>;
}

export interface TieBreakerNextAction {
  selectedMethod: TieBreakMethod;
  autoResolvedOrderTeamIds?: string[];
  requiresInteractiveSubRound: boolean;
  requiresConductorReason: boolean;
}

/**
 * Selects or resolves the next tie-break method in the quiz's configured chain (FR-S-041..043, EC-13).
 * If SUDDEN_DEATH is configured first but the reserve pool is empty (EC-13), automatically falls back to the next method!
 */
export function selectNextTieBreakMethod(
  input: ResolveTieBreakerChainInput
): TieBreakerNextAction {
  const order: TieBreakMethod[] =
    input.configuredOrder.length > 0
      ? input.configuredOrder
      : ['SUDDEN_DEATH', 'CLOSEST_NUMBER', 'CONDUCTOR_DECISION'];

  for (const method of order) {
    if (method === 'SUDDEN_DEATH') {
      if (input.reserveQuestionCountAvailable > 0) {
        return {
          selectedMethod: 'SUDDEN_DEATH',
          requiresInteractiveSubRound: true,
          requiresConductorReason: false,
        };
      }
      // EC-13: Reserve pool empty -> continue to next method in chain
      continue;
    }

    if (method === 'CLOSEST_NUMBER') {
      if (input.hasClosestNumberQuestionAvailable !== false) {
        return {
          selectedMethod: 'CLOSEST_NUMBER',
          requiresInteractiveSubRound: true,
          requiresConductorReason: false,
        };
      }
      continue;
    }

    if (method === 'HIGHEST_ROUND_SCORE' && input.roundScoresByTeamHalf) {
      const sorted = [...input.tiedTeamIds].sort(
        (a, b) => (input.roundScoresByTeamHalf![b] ?? 0) - (input.roundScoresByTeamHalf![a] ?? 0)
      );
      if (
        (input.roundScoresByTeamHalf[sorted[0]] ?? 0) !==
        (input.roundScoresByTeamHalf[sorted[sorted.length - 1]] ?? 0)
      ) {
        return {
          selectedMethod: 'HIGHEST_ROUND_SCORE',
          autoResolvedOrderTeamIds: sorted,
          requiresInteractiveSubRound: false,
          requiresConductorReason: false,
        };
      }
    }

    if (method === 'MOST_CORRECT' && input.correctCountsByTeam) {
      const sorted = [...input.tiedTeamIds].sort(
        (a, b) => (input.correctCountsByTeam![b] ?? 0) - (input.correctCountsByTeam![a] ?? 0)
      );
      if (
        (input.correctCountsByTeam[sorted[0]] ?? 0) !==
        (input.correctCountsByTeam[sorted[sorted.length - 1]] ?? 0)
      ) {
        return {
          selectedMethod: 'MOST_CORRECT',
          autoResolvedOrderTeamIds: sorted,
          requiresInteractiveSubRound: false,
          requiresConductorReason: false,
        };
      }
    }

    if (method === 'CONDUCTOR_DECISION') {
      return {
        selectedMethod: 'CONDUCTOR_DECISION',
        requiresInteractiveSubRound: false,
        requiresConductorReason: true,
      };
    }
  }

  return {
    selectedMethod: 'CONDUCTOR_DECISION',
    requiresInteractiveSubRound: false,
    requiresConductorReason: true,
  };
}
