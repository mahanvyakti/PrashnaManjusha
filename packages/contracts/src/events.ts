import type { LocalizedText, RoleType } from './models';

export type QuizEventType =
  // 1. Lifecycle & Pre-Flight (10)
  | 'QuizSnapshotCreated'
  | 'PreFlightCompleted'
  | 'QuizWentLive'
  | 'QuizPaused'
  | 'QuizResumed'
  | 'AudienceHoldToggled'
  | 'LiveThemeOrLangSwitched'
  | 'QuizHandedOverToBundle'
  | 'QuizFinalResultsConfirmed'
  | 'QuizReopenedByAdmin'
  // 2. Teams & Draw (3)
  | 'TeamDrawExecuted'
  | 'TeamOrderManuallyAdjusted'
  | 'TeamStatusChangedLive'
  // 3. Round Flow (8)
  | 'RoundSeatingDisplayed'
  | 'RoundIntroShown'
  | 'RoundStarted'
  | 'RoundSummaryShown'
  | 'EliminationReviewOpened'
  | 'EliminationOutcomeOverridden'
  | 'EliminationsAnnounced'
  | 'RoundClosed'
  // 4. Question & Wager (10)
  | 'WagerCollectionOpened'
  | 'WagerStakeLocked'
  | 'QuestionShown'
  | 'OptionOrClueRevealed'
  | 'AllOptionsRevealed'
  | 'QuestionSkipped'
  | 'SkippedQuestionReturned'
  | 'QuestionSwappedWithReserve'
  | 'LiveFutureQuestionEdited'
  | 'QuestionExplanationShown'
  | 'QuestionClosed'
  // 5. Timers (6)
  | 'TimerStarted'
  | 'TimerPaused'
  | 'TimerResumed'
  | 'TimerAdjusted'
  | 'TimerReset'
  | 'TimerExpired'
  // 6. Attempts, Buzz & Bounce (9)
  | 'ActiveTeamSelectedOrOverridden'
  | 'AnswerSelectionChanged'
  | 'AnswerSelectionCleared'
  | 'AttemptConfirmed'
  | 'AttemptRevealedAndScored'
  | 'AttemptMarkedTimedOut'
  | 'QuestionBouncedToNextTeam'
  | 'BuzzersReopened'
  | 'QuestionClosedNoBuzz'
  // 7. Rapid Fire (3)
  | 'RapidFireBurstStarted'
  | 'RapidFireItemRecorded'
  | 'RapidFireBurstCompleted'
  // 8. Corrections, Undo & Sync (6)
  | 'ActionUndone'
  | 'ActionRedone'
  | 'AttemptResultCorrected'
  | 'ManualScoreAdjusted'
  | 'TieBreakerResolved'
  | 'PrivateNoteAttached'
  | 'AudienceSpoilerGuardReleased'
  | 'PaperFallbackRoundScoresSynced'
  | string;

export interface QuizDomainEventEnvelope<TPayload = Record<string, unknown>> {
  readonly eventId: string;
  readonly quizId: string;
  readonly seq: number;
  readonly eventType: QuizEventType;
  readonly schemaVersion: 1;
  readonly occurredAtIso: string;
  readonly monotonicMs: number;
  readonly actorRole: Extract<RoleType, 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'SYSTEM'>;
  readonly actorName: string;
  readonly deviceId: string;
  readonly commandId: string;
  readonly correlationQuestionId?: string;
  readonly correlationRoundId?: string;
  readonly correlationTeamId?: string;
  readonly reason?: string;
  readonly payload: TPayload;
  readonly summaryText: LocalizedText;
  readonly prevHash: string;
  readonly eventHash: string;
}
