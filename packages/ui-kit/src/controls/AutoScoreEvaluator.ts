import type { QuestionRecord } from '@quiz/contracts';

export type AutoEvalOutcome = 'CORRECT' | 'PARTIAL' | 'WRONG' | 'NO_ANSWER';

export interface AutoEvalResult {
  isAutoEvaluated: boolean;
  outcome: AutoEvalOutcome;
  deltaHalfPoints: number;
  ruleLabel: string;
  matchedIds: string[];
  wrongIds: string[];
  missedIds: string[];
}

/**
 * Determines whether a question has an objective option key (auto-evaluated)
 * vs. an open spoken answer (conductor-judged).
 */
export function isObjectiveOptionQuestion(question: QuestionRecord | undefined): boolean {
  if (!question) return false;
  const hasOptions = Array.isArray(question.options) && question.options.length > 0;
  const hasCorrectIds =
    Array.isArray(question.secretPayload?.correctOptionIds) &&
    question.secretPayload.correctOptionIds.length > 0;
  return hasOptions && hasCorrectIds;
}

/**
 * Deterministic, tamper-proof auto-evaluator for option-based questions.
 * - Single-choice: exact match -> full points; wrong pick -> 0 (or negative).
 * - Multi-select:
 *     - Exact match (all correct, 0 wrong) -> full points (CORRECT)
 *     - Subset of correct with 0 wrong -> 50% partial credit in half-points (PARTIAL)
 *     - Any wrong option selected -> 0 points (WRONG), never awards credit for mixed right+wrong picks
 *     - Nothing selected -> 0 points (NO_ANSWER)
 */
export function evaluateObjectiveSelection(params: {
  question: QuestionRecord;
  selectedOptionIds: string[];
  isPassed: boolean;
  directCorrectHalfPoints?: number;
  passCorrectHalfPoints?: number;
  wrongPenaltyHalfPoints?: number;
}): AutoEvalResult {
  const {
    question,
    selectedOptionIds,
    isPassed,
    directCorrectHalfPoints = 20,
    passCorrectHalfPoints = 10,
    wrongPenaltyHalfPoints = 0,
  } = params;

  const correctIds = question.secretPayload?.correctOptionIds ?? [];
  const selected = Array.from(new Set(selectedOptionIds));
  const baseHalf = isPassed ? passCorrectHalfPoints : directCorrectHalfPoints;
  const turnPrefix = isPassed ? 'Passed Question' : 'Direct Question';

  if (selected.length === 0) {
    return {
      isAutoEvaluated: true,
      outcome: 'NO_ANSWER',
      deltaHalfPoints: 0,
      ruleLabel: `${turnPrefix} · No Option Selected (0 pts)`,
      matchedIds: [],
      wrongIds: [],
      missedIds: correctIds,
    };
  }

  const matchedIds = selected.filter((id) => correctIds.includes(id));
  const wrongIds = selected.filter((id) => !correctIds.includes(id));
  const missedIds = correctIds.filter((id) => !selected.includes(id));

  // Any wrong option selected -> strictly WRONG
  if (wrongIds.length > 0) {
    return {
      isAutoEvaluated: true,
      outcome: 'WRONG',
      deltaHalfPoints: wrongPenaltyHalfPoints > 0 ? -wrongPenaltyHalfPoints : 0,
      ruleLabel: `${turnPrefix} · Wrong Option Selected (${wrongIds.join(', ')})`,
      matchedIds,
      wrongIds,
      missedIds,
    };
  }

  // Exact match -> full credit
  if (matchedIds.length === correctIds.length) {
    return {
      isAutoEvaluated: true,
      outcome: 'CORRECT',
      deltaHalfPoints: baseHalf,
      ruleLabel: `${turnPrefix} · Exact Match (${matchedIds.join(', ')})`,
      matchedIds,
      wrongIds: [],
      missedIds: [],
    };
  }

  // Subset of correct options with 0 wrong picks -> 50% partial credit (multi-select)
  const partialHalf = Math.floor(baseHalf / 2);
  return {
    isAutoEvaluated: true,
    outcome: 'PARTIAL',
    deltaHalfPoints: partialHalf,
    ruleLabel: `${turnPrefix} · Partial Match (${matchedIds.length}/${correctIds.length} correct, 0 wrong)`,
    matchedIds,
    wrongIds: [],
    missedIds,
  };
}
