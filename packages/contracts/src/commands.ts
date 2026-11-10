import type { LocalizedText } from './models';

export type LiveCommandType =
  | 'StartLiveQuiz'
  | 'PauseQuiz'
  | 'ResumeQuiz'
  | 'ToggleAudienceHold'
  | 'SwitchLiveThemeOrLang'
  | 'ExecuteTeamDraw'
  | 'AdjustTeamOrderManually'
  | 'ChangeTeamStatusLive'
  | 'DisplayRoundSeating'
  | 'ShowRoundIntro'
  | 'StartRound'
  | 'ShowRoundSummary'
  | 'OpenEliminationReview'
  | 'OverrideEliminationOutcome'
  | 'AnnounceEliminations'
  | 'CloseRound'
  | 'OpenWagerCollection'
  | 'LockWagerStake'
  | 'ShowQuestion'
  | 'RevealNextOptionOrStep'
  | 'RevealAllOptions'
  | 'StartOrResumeTimer'
  | 'PauseTimer'
  | 'AdjustTimer'
  | 'ResetTimer'
  | 'ExpireTimer'
  | 'TapBuzzerTeam'
  | 'SelectActiveTeam'
  | 'SelectProvisionalAnswer'
  | 'ClearProvisionalAnswer'
  | 'ConfirmAnswer'
  | 'RevealAnswerAndScore'
  | 'ConfirmAndRevealAnswer'
  | 'MarkTimedOut'
  | 'TriggerBounceOrReopen'
  | 'ReopenBuzzers'
  | 'CloseQuestionNoBuzz'
  | 'ShowExplanation'
  | 'CloseQuestion'
  | 'SkipQuestion'
  | 'ReturnToSkippedQuestion'
  | 'SwapQuestionWithReserve'
  | 'EditLiveFutureQuestion'
  | 'StartRapidFireBurst'
  | 'RecordRapidFireItem'
  | 'CompleteRapidFireBurst'
  | 'CorrectAttemptResult'
  | 'AdjustManualScore'
  | 'ResolveTieBreaker'
  | 'AttachPrivateNote'
  | 'ReleaseAudienceScreen'
  | 'ConfirmFinalResults'
  | 'ReopenCompletedQuiz'
  | 'UndoLastAction'
  | 'RedoLastAction';

export type CommandErrorCode =
  | 'ERR_INVALID_PAYLOAD'
  | 'ERR_UNAUTHENTICATED'
  | 'ERR_ROLE_FORBIDDEN'
  | 'ERR_ROLE_LOCKED_OUT'
  | 'ERR_SEQ_MISMATCH'
  | 'ERR_ILLEGAL_TRANSITION'
  | 'ERR_STORAGE_WRITE_FAILED';

export interface LiveCommandRequest<TCommandType extends string = LiveCommandType, TPayload = Record<string, unknown>> {
  commandId: string;
  quizId: string;
  expectedSeq: number;
  commandType: TCommandType;
  payload: TPayload;
  reason?: string;
}

export type BackupSyncState = 'SYNCED' | 'SYNCING' | 'DISCONNECTED_ALERT';

export type LiveCommandResponse =
  | {
      ok: true;
      statusCode: 200;
      idempotentReplay: boolean;
      committedSeq: number;
      eventId: string;
      eventHash: string;
      backupSyncState: BackupSyncState;
    }
  | {
      ok: false;
      statusCode: 400 | 401 | 403 | 409 | 422 | 423 | 500;
      errorCode: CommandErrorCode;
      message: LocalizedText;
      currentSeq: number;
    };
