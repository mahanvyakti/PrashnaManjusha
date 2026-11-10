import type {
  BackupSyncState,
  PrivateConductorProjection,
  PublicAudienceProjection,
  ScorerProjection,
} from '@quiz/contracts';
import {
  assertNoSecretLeak,
  projectPublicAudienceState,
  type LiveQuizState,
} from '../state-machines/QuizEngineReducer';
import { computeLeaderboardProjection, halfPointsToDisplayPoints } from '../scoring/ScoringEvaluator';

export { projectPublicAudienceState, assertNoSecretLeak };

export function projectScorerState(
  state: LiveQuizState,
  options: { canAdjustScores?: boolean; canSeeAnswersBeforeReveal?: boolean } = {}
): ScorerProjection {
  const rankedStandings = computeLeaderboardProjection(
    state.teamsInDrawOrder.map((teamId) => ({
      teamId,
      scoreHalf: state.teamScoresHalf[teamId] ?? 0,
      status: state.teamStatuses[teamId],
    }))
  );

  const activeQ = state.activeQuestion;
  const qSnapshot = activeQ ? state.questionsById[activeQ.quizQuestionId] : undefined;

  return {
    quizId: state.quizId,
    seq: state.lastSeq,
    leaderboard: rankedStandings.map((r) => ({
      rank: r.rank,
      teamId: r.teamId,
      team: state.teamBadges[r.teamId],
      totalScoreHalf: r.scoreHalf,
      totalScorePts: r.scoreDisplayPts,
      status: r.status,
    })),
    roundWiseScoresHalf: state.roundScoresHalf,
    recentAuditEvents: state.events.slice(-50),
    canAdjustScores: options.canAdjustScores ?? false,
    canSeeAnswersBeforeReveal: options.canSeeAnswersBeforeReveal ?? false,
    currentQuestionCorrectAnswerHint:
      options.canSeeAnswersBeforeReveal && qSnapshot
        ? qSnapshot.config.correctOptionId ??
          qSnapshot.config.correctOptionIds ??
          qSnapshot.config.acceptedAnswers
        : undefined,
  };
}

export function projectPrivateConductorState(
  state: LiveQuizState,
  options: {
    activeConductorDeviceId?: string;
    backupSyncState?: BackupSyncState;
  } = {}
): PrivateConductorProjection {
  const publicMirror = projectPublicAudienceState(state);
  const activeQ = state.activeQuestion;
  const qSnapshot = activeQ ? state.questionsById[activeQ.quizQuestionId] : undefined;

  const topUndo = state.undoStack[state.undoStack.length - 1];
  const topRedo = state.redoStack[state.redoStack.length - 1];

  const basePts = halfPointsToDisplayPoints(state.roundScoringRules.basePointsHalf);
  const activeTeamId = activeQ?.assignedTeamId;
  const currentTeamPts = activeTeamId
    ? halfPointsToDisplayPoints(state.teamScoresHalf[activeTeamId] ?? 0)
    : 0;

  return {
    quizId: state.quizId,
    seq: state.lastSeq,
    activeConductorDeviceId: options.activeConductorDeviceId ?? 'HOST_LOCAL',
    backupSyncState: options.backupSyncState ?? 'SYNCED',
    publicMirror,
    currentQuestionPrivateInfo: qSnapshot
      ? {
          quizQuestionId: qSnapshot.quizQuestionId,
          typeId: qSnapshot.typeId,
          category: qSnapshot.category,
          difficulty: qSnapshot.difficulty,
          tags: qSnapshot.tags,
          internalNotes: qSnapshot.internalNotes,
          source: qSnapshot.source,
          correctAnswerData:
            qSnapshot.config.correctOptionId ??
            qSnapshot.config.correctOptionIds ??
            qSnapshot.config.correctValue ??
            qSnapshot.config.correctPairs ??
            qSnapshot.config.correctOrderIds ??
            qSnapshot.config.targetNumber ??
            qSnapshot.config.answer ??
            qSnapshot.config.modelAnswer,
          acceptedAnswersHint: qSnapshot.config.acceptedAnswers,
          explanation: qSnapshot.config.explanation,
          scorePreviewText: activeTeamId
            ? `+${basePts} to ${activeTeamId}, total ${currentTeamPts + basePts}`
            : `+${basePts} pts`,
        }
      : undefined,
    undoPreviewText: topUndo ? `Undo: ${topUndo.description}` : undefined,
    redoPreviewText: topRedo ? `Redo: ${topRedo.description}` : undefined,
    canUndo: state.undoStack.length > 0,
    canRedo: state.redoStack.length > 0,
    reserveQuestionIds: state.reserveQuestionIds,
    skippedQuestionIds: state.skippedQuestionIds,
    eliminationReview: state.eliminationReview
      ? {
          roundId: state.eliminationReview.roundId,
          proposedAdvancingTeamIds: state.eliminationReview.proposedAdvancingTeamIds,
          proposedEliminatedTeamIds: state.eliminationReview.proposedEliminatedTeamIds,
          cutOffScorePts: halfPointsToDisplayPoints(state.eliminationReview.cutOffScoreHalf),
          cutOffTieTeamIds: state.eliminationReview.cutOffTieTeamIds,
          requiresTieBreaker: state.eliminationReview.requiresTieBreaker,
        }
      : undefined,
    auditStream: state.events.slice(-100),
  };
}
