import React, { useState } from 'react';
import type {
  BuzzerState,
  ConductorLayoutMode,
  LanguageCode,
  MatchConfig,
  PrivateConductorProjection,
  PublicAudienceProjection,
  QuestionRecord,
  RoundConfig,
  ScreenMode,
  TeamRecord,
  TimerStatus,
} from '@quiz/contracts';
import {
  AudienceScreenRouter,
  ConductorControlDispatcher,
  ModalDialog,
  ProjectorStageScaler,
  StageSeatingGraphic,
  formatNumerals,
  formatScoreHalfPoints,
  getQuestionTypeMeta,
  type AutoEvalResult,
} from '@quiz/ui-kit';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';
import {
  getMatchSubroundBuckets,
  hasExplicitSubrounds,
  isQuestionBuzzerInMatch,
  type ActiveSubroundContext,
} from '../../domain/MatchStructureEngine';

export interface AttemptRecord {
  questionId: string;
  teamId: string;
  roundId?: string;
  matchId?: string;
  subroundId?: string;
  slotId?: string;
  outcome: 'CORRECT' | 'WRONG';
  deltaHalfPoints: number;
  isPassed: boolean;
  responseSec: number;
  submittedAnswerText?: string;
}

export interface LiveConductorViewProps {
  teams: TeamRecord[];
  rounds: RoundConfig[];
  activeRoundIdx: number;
  questions: QuestionRecord[];
  roundQuestionIndices: number[];
  currentQuestionIdx: number;
  revealedPhase: 'SHOWN' | 'LOCKED' | 'REVEALED';
  activeTeamIdx: number;
  passedToTeamIdx: number | null;
  teamScores: Record<string, number>;
  attemptLog: AttemptRecord[];
  timerRemainingMs: number;
  timerStatus: TimerStatus;
  screenMode: ScreenMode;
  language: LanguageCode;
  secondaryLanguage: LanguageCode;
  useDevanagariNumerals: boolean;
  themeMode: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  washedOutSimulator: boolean;
  organizationName: string;
  eventTitle: string;
  audienceProjection: PublicAudienceProjection;
  conductorProjection: PrivateConductorProjection;
  isAutoEvaluated: boolean;
  autoEvalPreview: AutoEvalResult | null;
  lastScoreTransaction: PublicAudienceProjection['lastScoreEvent'] | null;
  onSelectTeam: (idx: number) => void;
  onSelectRound: (roundIdx: number) => void;
  onAdvanceToNextRound: () => void;
  onLaunchFinalPodium: () => void;
  onOpenPrintStudio: () => void;
  onOpenAnalytics: () => void;
  onOpenWrapped?: () => void;
  onOpenReports?: () => void;
  onJumpToQuestion: (idx: number) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onSelectOption: (optId: string) => void;
  onLockSelection: () => void;
  onRevealAndAutoScore: () => void;
  onRevealAndScore: (outcome: 'CORRECT' | 'WRONG') => void;
  onPassOrBounce: () => void;
  onRevealNextClue: () => void;
  onRevealTile: (tileIdx: number) => void;
  onRevealGrapheme: (graphemeIdx: number) => void;
  onRecordWager: (wagerHalfPoints: number) => void;
  onRapidFireAttempt: (outcome: 'CORRECT' | 'WRONG' | 'PASS') => void;
  onUndo: () => void;
  onChangeScreenMode: (mode: ScreenMode) => void;
  quizStatus?: 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED';
  onChangeQuizStatus?: (status: 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED') => void;
  onMarkQuizCompleted?: () => void;
  conductorLayout?: ConductorLayoutMode;
  onChangeConductorLayout?: (layout: ConductorLayoutMode) => void;
  buzzerState?: BuzzerState;
  onClaimBuzzerTeam?: (teamId: string) => void;
  onClearBuzzer?: () => void;
  onReopenBuzzer?: () => void;
  soundCueToggles?: Record<string, boolean>;
  onToggleSoundCue?: (cueId: string, enabled: boolean) => void;
  onTestSoundCue?: (cueId: string) => void;
  audioRoutingMode?: 'AUTO_PROJECTOR' | 'PROJECTOR_ONLY' | 'CONDUCTOR_ONLY';
  onChangeAudioRoutingMode?: (mode: 'AUTO_PROJECTOR' | 'PROJECTOR_ONLY' | 'CONDUCTOR_ONLY') => void;
  projectorPeerAlive?: boolean;
  openEndedAnswerText?: string;
  onChangeOpenEndedAnswerText?: (val: string) => void;
  showDidYouKnowOnAudience?: boolean;
  onToggleShowDidYouKnowOnAudience?: () => void;
  activeMatch?: MatchConfig;
  matchTieNotice?: string | null;
  tieBreakerModal?: {
    roundId: string;
    matchId: string;
    matchTitle: string;
    advanceCount: number;
    guaranteedSlotIds: string[];
    tiedSlots: Array<{ slotId: string; label: string; scoreHalfPoints: number }>;
  } | null;
  parkedTieMatchIds?: string[];
  onRunTieBreakerQuestionNow?: () => void;
  onResolveTieBreakerManually?: (selectedTiedSlotIds: string[]) => void;
  onParkTieBreakerForLater?: () => void;
  onCloseTieBreakerModal?: () => void;
  wrappedSlideIdx?: number;
  wrappedTotalSlides?: number;
  onChangeWrappedSlide?: (idx: number) => void;
  onPresentWrappedOnProjector?: () => void;
  canRunLiveDraw?: boolean;
  liveDrawBlockedReason?: string;
  onOpenLiveBracketDraw?: () => void;
  canToggleQuestionDeliveryMode?: boolean;
  toggleDeliveryDisabledReason?: string;
  onToggleActiveQuestionDeliveryMode?: () => void;
  slotIdByTeamId?: Record<string, string>;
  onSelectMatch?: (matchId: string) => void;
  onCompleteMatch?: () => void;
  onAdvanceRoundWinners?: () => void;
  onShuffleMatchTables?: () => void;
  onAssignMatchSeat?: (slotId: string, tableNum: number) => void;
  rulesViewScope?: 'QUIZ' | 'ROUND' | 'MATCH' | 'SUBROUND';
  onChangeRulesViewScope?: (scope: 'QUIZ' | 'ROUND' | 'MATCH' | 'SUBROUND') => void;
  activeSubroundCtx?: ActiveSubroundContext | null;
  onJumpToSubround?: (subroundId: string, showIntro?: boolean) => void;
  onShowSubroundIntro?: () => void;
  onShowMatchMatrixScorecard?: () => void;
}

export const LiveConductorView: React.FC<LiveConductorViewProps> = React.memo(({
  teams,
  rounds,
  activeRoundIdx,
  questions,
  roundQuestionIndices,
  currentQuestionIdx,
  revealedPhase,
  activeTeamIdx,
  passedToTeamIdx,
  teamScores,
  attemptLog,
  timerRemainingMs,
  timerStatus,
  screenMode,
  language,
  secondaryLanguage,
  useDevanagariNumerals,
  themeMode,
  washedOutSimulator,
  organizationName,
  eventTitle,
  audienceProjection,
  conductorProjection,
  isAutoEvaluated,
  autoEvalPreview,
  lastScoreTransaction,
  onSelectTeam,
  onSelectRound,
  onAdvanceToNextRound,
  onLaunchFinalPodium,
  onOpenPrintStudio,
  onOpenAnalytics,
  onOpenWrapped,
  onOpenReports,
  quizStatus,
  onChangeQuizStatus,
  onMarkQuizCompleted,
  onJumpToQuestion,
  onToggleTimer,
  onResetTimer,
  onSelectOption,
  onLockSelection,
  onRevealAndAutoScore,
  onRevealAndScore,
  onPassOrBounce,
  onRevealNextClue,
  onRevealTile,
  onRevealGrapheme,
  onRecordWager,
  onRapidFireAttempt,
  onUndo,
  onChangeScreenMode,
  conductorLayout = 'STANDARD',
  onChangeConductorLayout,
  buzzerState,
  onClaimBuzzerTeam,
  onClearBuzzer,
  onReopenBuzzer,
  soundCueToggles = {},
  onToggleSoundCue,
  onTestSoundCue,
  audioRoutingMode = 'AUTO_PROJECTOR',
  onChangeAudioRoutingMode,
  projectorPeerAlive = false,
  openEndedAnswerText = '',
  onChangeOpenEndedAnswerText,
  showDidYouKnowOnAudience = false,
  onToggleShowDidYouKnowOnAudience,
  activeMatch,
  matchTieNotice,
  tieBreakerModal,
  parkedTieMatchIds = [],
  onRunTieBreakerQuestionNow,
  onResolveTieBreakerManually,
  onParkTieBreakerForLater,
  onCloseTieBreakerModal,
  wrappedSlideIdx = 0,
  wrappedTotalSlides = 0,
  onChangeWrappedSlide,
  onPresentWrappedOnProjector,
  canRunLiveDraw = false,
  liveDrawBlockedReason,
  onOpenLiveBracketDraw,
  canToggleQuestionDeliveryMode = false,
  toggleDeliveryDisabledReason,
  onToggleActiveQuestionDeliveryMode,
  slotIdByTeamId = {},
  onSelectMatch,
  onCompleteMatch,
  onAdvanceRoundWinners,
  onShuffleMatchTables,
  onAssignMatchSeat,
  rulesViewScope = 'ROUND',
  onChangeRulesViewScope,
  activeSubroundCtx = null,
  onJumpToSubround,
  onShowSubroundIntro,
  onShowMatchMatrixScorecard,
}) => {
  const [showRoundsDeck, setShowRoundsDeck] = useState(false);
  const [showMirrorColumn, setShowMirrorColumn] = useState(conductorLayout !== 'SIMPLIFIED');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showSoundDrawer, setShowSoundDrawer] = useState(false);
  const [selectedTieSlotIds, setSelectedTieSlotIds] = useState<string[]>([]);

  React.useEffect(() => {
    setSelectedTieSlotIds([]);
  }, [tieBreakerModal?.matchId, tieBreakerModal?.tiedSlots?.length]);
  const [showTableDrawModal, setShowTableDrawModal] = useState(false);
  const [tableModalView, setTableModalView] = useState<'GRAPHIC' | 'LIST'>('GRAPHIC');
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);

  React.useEffect(() => {
    if (conductorLayout === 'SIMPLIFIED') {
      setShowRoundsDeck(false);
      setShowMirrorColumn(false);
      setShowShortcuts(false);
    } else {
      setShowMirrorColumn(true);
    }
  }, [conductorLayout]);

  const activeQuestion = questions[currentQuestionIdx] || questions[0];
  const activeRound = rounds[activeRoundIdx] || rounds[0];
  const isBuzzerRound = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);
  const isBuzzerWaitingForClaim = isBuzzerRound && buzzerState?.status === 'OPEN';
  const posInRound = Math.max(0, roundQuestionIndices.indexOf(currentQuestionIdx));
  const totalInRound = Math.max(1, roundQuestionIndices.length);
  const isLastInRound = posInRound >= totalInRound - 1;
  const isFinalRound = activeRoundIdx >= rounds.length - 1;
  const roundMatches = activeRound?.matches || [];
  const hasMultipleMatches = roundMatches.length > 1;
  const isLastMatchInRound =
    !hasMultipleMatches || roundMatches[roundMatches.length - 1]?.id === activeMatch?.id;
  const allMatchesInRoundCompleted =
    roundMatches.length > 0 && roundMatches.every((m) => m.status === 'COMPLETED');
  const canShowFinalPodium =
    quizStatus === 'COMPLETED' ||
    (isFinalRound &&
      isLastMatchInRound &&
      (activeMatch?.status === 'COMPLETED' || (isLastInRound && revealedPhase === 'REVEALED')));
  const roundTimerMs = (activeQuestion?.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30) * 1000;
  const timerPct = Math.max(0, Math.min(100, Math.round((timerRemainingMs / Math.max(1000, roundTimerMs)) * 100)));
  const isCritical = timerRemainingMs <= 5000 && timerStatus === 'RUNNING';

  const stageModes: Array<{ id: ScreenMode; label: string }> = [
    { id: 'QUESTION_STAGE', label: 'Question' },
    { id: 'LEADERBOARD_INTERSTITIAL', label: 'Leaderboard' },
    { id: 'SCORESHEET_MATRIX', label: 'Matrix Sheet' },
    { id: 'TOURNAMENT_BRACKET', label: 'Bracket' },
    { id: 'ROUND_INTRO', label: 'Round Intro' },
    ...(activeSubroundCtx?.isExplicit ? [{ id: 'SUBROUND_INTRO' as ScreenMode, label: 'Subround Intro' }] : []),
    { id: 'ROUND_SUMMARY', label: 'Summary' },
    { id: 'ELIMINATION_ANNOUNCEMENT', label: 'Elimination' },
    { id: 'FINAL_PODIUM', label: 'Podium' },
  ];

  const holdModes: Array<{ id: ScreenMode; label: string }> = [
    { id: 'WELCOME', label: 'Welcome' },
    { id: 'RULES_DISPLAY', label: 'Rules' },
    { id: 'STAGE_SEATING', label: 'Stage Seating' },
    { id: 'TEAM_DRAW', label: 'Team Draw' },
    { id: 'SPOILER_GUARD_HOLD', label: 'Spoiler Guard' },
    { id: 'PAUSED', label: 'Paused' },
  ];

  const isLockedByStatus = Boolean(quizStatus && quizStatus !== 'LIVE');

  // Count how many questions in the active match are already scored vs remaining
  const matchScoredCount = roundQuestionIndices.filter((qIdx) => {
    const q = questions[qIdx];
    return q ? attemptLog.some((a) => a.questionId === q.id) : false;
  }).length;
  const matchRemainingCount = Math.max(0, roundQuestionIndices.length - matchScoredCount);
  const isCurrentMatchInProgress =
    !isLockedByStatus &&
    (activeMatch?.status === 'LIVE' ||
      timerStatus === 'RUNNING' ||
      revealedPhase === 'LOCKED' ||
      (matchScoredCount > 0 && matchRemainingCount > 0));

  const isCurrentQuestionUnanswered =
    !isLockedByStatus &&
    Boolean(activeQuestion) &&
    revealedPhase !== 'REVEALED' &&
    !attemptLog.some((a) => a.questionId === activeQuestion.id);

  const requestJumpToQuestion = (targetIdx: number, targetLabel: string) => {
    if (targetIdx === currentQuestionIdx) return;
    if (isCurrentQuestionUnanswered) {
      setConfirmSpec({
        severity: 'warn',
        title: `Leave Question Q${posInRound + 1} Unanswered?`,
        message: `Question Q${posInRound + 1} has not been revealed or scored yet. Moving to ${targetLabel} now will leave Q${posInRound + 1} unscored.`,
        consequences: [
          timerStatus === 'RUNNING'
            ? `The running timer (${Math.ceil(timerRemainingMs / 1000)}s left) will be stopped.`
            : 'Any currently selected or locked option will be cleared.',
          `The Audience Projector will immediately switch to ${targetLabel}.`,
        ],
        confirmLabel: `Skip Q${posInRound + 1} & Go to ${targetLabel}`,
        safeAlternative:
          timerStatus === 'RUNNING'
            ? { label: `Pause Timer & Stay on Q${posInRound + 1}`, onClick: () => onToggleTimer() }
            : undefined,
        onConfirm: () => onJumpToQuestion(targetIdx),
      });
      return;
    }
    onJumpToQuestion(targetIdx);
  };

  // Guarded Risky-Action Wrappers (never allow accidental mid-match jumps or destructive clicks!)
  const requestSwitchMatch = (targetMatch: MatchConfig) => {
    if (!onSelectMatch || targetMatch.id === activeMatch?.id) return;
    if (isCurrentMatchInProgress) {
      setConfirmSpec({
        severity: 'warn',
        title: `Switch from ${activeMatch?.title || 'Current Match'} to ${targetMatch.title}?`,
        message: `${activeMatch?.title || 'The current match'} is currently in progress (${matchScoredCount}/${roundQuestionIndices.length} questions scored). Switching matches will immediately change the live teams and questions on the Audience Projector.`,
        consequences: [
          timerStatus === 'RUNNING'
            ? `The running timer (${Math.ceil(timerRemainingMs / 1000)}s left) will stop.`
            : 'The current question on stage will be replaced.',
          matchRemainingCount > 0
            ? `${matchRemainingCount} question(s) in ${activeMatch?.title || 'this match'} are still unanswered.`
            : 'All scores recorded so far remain safely preserved.',
          `${targetMatch.title} will load with its own Stage Tables (Table 1..${targetMatch.participantSlotIds.length || 4}).`,
        ],
        confirmLabel: `Switch to ${targetMatch.title}`,
        safeAlternative: {
          label: 'Show Match Summary First',
          onClick: () => onChangeScreenMode('ROUND_SUMMARY'),
        },
        onConfirm: () => onSelectMatch(targetMatch.id),
      });
      return;
    }
    onSelectMatch(targetMatch.id);
  };

  const requestSwitchRound = (rIdx: number) => {
    if (rIdx === activeRoundIdx) return;
    const targetR = rounds[rIdx];
    if (isCurrentMatchInProgress) {
      setConfirmSpec({
        severity: 'warn',
        title: `Switch to Round ${targetR?.index ?? rIdx + 1}?`,
        message: `Round ${activeRound?.index ?? 1} (${activeMatch?.title || 'Main Match'}) is currently in progress with ${matchRemainingCount} unanswered question(s).`,
        consequences: [
          'The Audience Projector will immediately jump to the selected round.',
          'Any running timer or unlocked selection on the current question will be reset.',
        ],
        confirmLabel: `Switch to Round ${targetR?.index ?? rIdx + 1}`,
        safeAlternative: {
          label: 'Show Round Summary & Stay',
          onClick: () => onChangeScreenMode('ROUND_SUMMARY'),
        },
        onConfirm: () => onSelectRound(rIdx),
      });
      return;
    }
    onSelectRound(rIdx);
  };

  const requestCompleteMatch = () => {
    if (!onCompleteMatch || !activeMatch) return;
    if (matchRemainingCount > 0) {
      setConfirmSpec({
        severity: 'warn',
        title: `Finish ${activeMatch.title} Early?`,
        message: `${matchRemainingCount} of ${roundQuestionIndices.length} question(s) in ${activeMatch.title} have not been scored yet. Completing the match now will lock the Top ${activeRound?.advancementRule?.advanceCount ?? 2} advancing teams based on current scores.`,
        consequences: [
          `${activeMatch.title} will be marked COMPLETED and advancing winners will be locked.`,
          'The Audience Projector will switch to the Round/Match Summary screen.',
        ],
        confirmLabel: `Complete ${activeMatch.title} Now`,
        safeAlternative: {
          label: 'Show Match Summary Without Locking',
          onClick: () => onChangeScreenMode('ROUND_SUMMARY'),
        },
        onConfirm: () => onCompleteMatch(),
      });
      return;
    }
    onCompleteMatch();
  };

  const requestAdvanceRoundWinners = () => {
    if (!onAdvanceRoundWinners || !activeRound) return;
    setConfirmSpec({
      severity: 'warn',
      title: `Seed Round ${activeRound.index} Winners into Round ${activeRound.index + 1}?`,
      message: `All ${roundMatches.length} matches in Round ${activeRound.index} are complete. Confirming will seed the advancing teams into Round ${activeRound.index + 1} matches and assign fresh Stage Tables (Table 1..K).`,
      consequences: [
        `Round ${activeRound.index + 1} matches will be populated with Round ${activeRound.index}'s winners.`,
        `The Audience Projector will transition to Round ${activeRound.index + 1} Intro.`,
      ],
      confirmLabel: `Seed Winners & Start Round ${activeRound.index + 1}`,
      onConfirm: () => onAdvanceRoundWinners(),
    });
  };

  const requestResetTimer = () => {
    if (timerStatus === 'RUNNING' || timerRemainingMs < roundTimerMs) {
      setConfirmSpec({
        severity: 'warn',
        title: 'Reset Question Timer?',
        message: `The timer currently has ${Math.ceil(timerRemainingMs / 1000)}s remaining. Resetting will restore the full ${Math.round(roundTimerMs / 1000)}s countdown.`,
        consequences: ['The audience countdown ring and clock audio will immediately reset to full duration.'],
        confirmLabel: 'Reset Timer to Full',
        safeAlternative:
          timerStatus === 'RUNNING'
            ? { label: 'Pause Timer Instead', onClick: () => onToggleTimer() }
            : undefined,
        onConfirm: () => onResetTimer(),
      });
      return;
    }
    onResetTimer();
  };

  const requestUndoScore = () => {
    if (conductorProjection.questionStage?.phase === 'LOCKED') {
      onUndo();
      return;
    }
    setConfirmSpec({
      severity: 'danger',
      title: 'Undo Last Scored Outcome?',
      message: 'This will reverse the most recent score transaction, remove the attempt from the audit log, and briefly display the Spoiler Guard on the Audience Projector.',
      consequences: [
        lastScoreTransaction
          ? `Reverts ${lastScoreTransaction.deltaHalfPoints >= 0 ? '+' : ''}${lastScoreTransaction.deltaHalfPoints / 2} pts from ${lastScoreTransaction.teamLabel}.`
          : 'Reverts the current question back to unrevealed state.',
        'Audience Projector will show Spoiler Guard for 2.5 seconds.',
      ],
      confirmLabel: 'Undo Score & Re-Open Question',
      onConfirm: () => onUndo(),
    });
  };

  const requestMarkQuizCompleted = () => {
    if (!onMarkQuizCompleted) return;
    setConfirmSpec({
      severity: 'danger',
      title: 'Mark Entire Quiz as Completed?',
      message: 'Marking the quiz COMPLETED locks all scores, rounds, matches, and questions as read-only so final results and certificates are protected.',
      consequences: [
        'Live scoring, timer, and builder edits will be locked.',
        'Final Podium, Certificates, and Historical Analytics remain available (and you can reopen later if needed).',
      ],
      confirmLabel: 'Mark Quiz Completed',
      onConfirm: () => onMarkQuizCompleted(),
    });
  };

  const requestReopenQuiz = () => {
    if (!onChangeQuizStatus) return;
    setConfirmSpec({
      severity: 'warn',
      title: 'Reopen Completed Quiz for Live Editing?',
      message: 'This quiz was finalized as COMPLETED. Reopening it will allow live scores and attempts to be modified again.',
      consequences: ['Finalized audit standings may change if new scores are recorded.'],
      confirmLabel: 'Reopen Quiz as Live',
      onConfirm: () => onChangeQuizStatus('LIVE'),
    });
  };

  const requestShuffleTables = () => {
    if (!onShuffleMatchTables) return;
    if (activeMatch?.status === 'LIVE' || matchScoredCount > 0) {
      setConfirmSpec({
        severity: 'warn',
        title: `Re-Draw Stage Tables for ${activeMatch?.title || 'Active Match'}?`,
        message: 'This match is already underway. Shuffling stage tables will change Table 1..K seat assignments for the teams on stage.',
        consequences: [
          'Team scores are NOT lost, but podium table numbers (Table 1..K) will be reassigned.',
          'The turn order on stage will follow the new Table 1..K order.',
        ],
        confirmLabel: 'Shuffle Stage Tables',
        onConfirm: () => onShuffleMatchTables(),
      });
      return;
    }
    onShuffleMatchTables();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
      {/* Lifecycle Status Lock Banner (OPEN / PAUSED / COMPLETED) */}
      {isLockedByStatus && (
        <div
          role="alert"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '12px 16px',
            borderColor:
              quizStatus === 'COMPLETED'
                ? 'var(--color-accent)'
                : quizStatus === 'PAUSED'
                ? 'var(--color-warn)'
                : 'var(--color-cool)',
            backgroundColor:
              quizStatus === 'COMPLETED'
                ? 'var(--color-accent-soft)'
                : quizStatus === 'PAUSED'
                ? 'var(--color-warn-soft)'
                : 'var(--color-paper-2)',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>
              {quizStatus === 'COMPLETED'
                ? 'Quiz Completed — Live Conducting & Scoring Locked (Read-Only)'
                : quizStatus === 'PAUSED'
                ? 'Quiz Paused — Timer & Live Scoring Held'
                : 'Quiz Not Started (Open / Draft) — Live Scoring Locked'}
            </div>
            <div className="panel-subtext">
              {quizStatus === 'COMPLETED'
                ? 'Final scores and audit records are protected. Present the podium, print certificates, view analytics, or reopen this quiz.'
                : quizStatus === 'PAUSED'
                ? 'Resume the quiz to unlock the timer, option controls, and keyboard shortcuts.'
                : 'Click "Start Quiz (Go Live)" when ready to conduct on stage.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {quizStatus === 'COMPLETED' ? (
              <>
                <button type="button" className="tool-btn accent" onClick={onLaunchFinalPodium}>
                  Show Final Podium
                </button>
                <button type="button" className="tool-btn" onClick={onOpenPrintStudio}>
                  Print Certificates
                </button>
                <button type="button" className="tool-btn" onClick={onOpenAnalytics}>
                  View Analytics
                </button>
                {onPresentWrappedOnProjector && (
                  <button
                    type="button"
                    className="tool-btn accent"
                    data-testid="conductor-present-wrapped-btn"
                    onClick={onPresentWrappedOnProjector}
                  >
                    📽 Present Quiz Wrapped on Projector
                  </button>
                )}
                {onOpenWrapped && (
                  <button type="button" className="tool-btn" onClick={onOpenWrapped}>
                    ✨ Quiz Wrapped Studio
                  </button>
                )}
                {onOpenReports && (
                  <button type="button" className="tool-btn" onClick={onOpenReports}>
                    📋 Committee Reports
                  </button>
                )}
                {onChangeQuizStatus && (
                  <button type="button" className="tool-btn" onClick={requestReopenQuiz}>
                    Reopen Quiz
                  </button>
                )}
              </>
            ) : (
              onChangeQuizStatus && (
                <button type="button" className="tool-btn accent" onClick={() => onChangeQuizStatus('LIVE')}>
                  {quizStatus === 'PAUSED' ? 'Resume Live →' : 'Start Quiz (Go Live) →'}
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Multi-Round Navigation Strip + Per-Round Question Queue (Collapsible) */}
      <div className="panel-card" style={{ padding: '8px 14px', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tool-btn"
              style={{ padding: '3px 8px' }}
              onClick={() => setShowRoundsDeck((p) => !p)}
            >
              {showRoundsDeck ? '▾ Hide Rounds' : `▸ Round ${activeRound?.index ?? 1} · Q${posInRound + 1}/${totalInRound}`}
            </button>
            {activeRound && (
              <span className="num" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                {activeRound.mode} · +{((activeRound.scoringRule?.directCorrectHalfPoints ?? 20) / 2)} / +{((activeRound.scoringRule?.passBounceCorrectHalfPoints ?? 10) / 2)} pts · {activeRound.timerDurationSeconds ?? 30}s
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="num" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              {attemptLog.length} / {questions.length} scored
            </span>
            {onChangeConductorLayout && (
              <div className="segmented-group" role="group" aria-label="Conductor View Mode">
                <button
                  type="button"
                  className={`segmented-btn ${conductorLayout === 'STANDARD' ? 'active' : ''}`}
                  onClick={() => onChangeConductorLayout('STANDARD')}
                >
                  Standard
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${conductorLayout === 'SIMPLIFIED' ? 'active' : ''}`}
                  onClick={() => onChangeConductorLayout('SIMPLIFIED')}
                >
                  Simplified
                </button>
              </div>
            )}
            {onToggleSoundCue && (
              <button
                type="button"
                className={`tool-btn ${showSoundDrawer ? 'accent' : ''}`}
                style={{ padding: '3px 8px' }}
                onClick={() => setShowSoundDrawer((p) => !p)}
              >
                {showSoundDrawer ? '▾ Sounds' : '▸ Sounds'}
              </button>
            )}
            {onShuffleMatchTables && (
              <button
                type="button"
                className="tool-btn"
                style={{ padding: '3px 8px' }}
                onClick={() => setShowTableDrawModal(true)}
                title="Draw or assign physical Stage Tables (Table 1..K) for this match"
              >
                🪑 Tables (1–{teams.length})
              </button>
            )}
            <button
              type="button"
              className="tool-btn"
              style={{ padding: '3px 8px' }}
              onClick={() => setShowMirrorColumn((p) => !p)}
            >
              {showMirrorColumn ? 'Hide Mirror »' : '« Show Mirror'}
            </button>
          </div>
        </div>

        {showSoundDrawer && onToggleSoundCue && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', borderTop: '1px solid var(--color-rule)', paddingTop: '8px', alignItems: 'center' }}>
            <span className="panel-subtext" style={{ fontWeight: 600 }}>Live Sound Cues:</span>
            {[
              { id: 'round_intro', label: 'Round Intro' },
              { id: 'question_display', label: 'Question Show' },
              { id: 'drumroll', label: 'Suspense Bed' },
              { id: 'option_lock', label: 'Option Lock' },
              { id: 'timer_tick', label: 'Clock Tick' },
              { id: 'time_up', label: 'Time Up' },
              { id: 'correct_answer', label: 'Correct' },
              { id: 'wrong_answer', label: 'Wrong' },
              { id: 'rapid_fire_start', label: 'Fastest Finger' },
              { id: 'round_end', label: 'Round End' },
              { id: 'podium_fanfare', label: 'Winning Song' },
            ].map((c) => {
              const enabled = soundCueToggles[c.id] !== false;
              return (
                <div key={c.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => onToggleSoundCue(c.id, e.target.checked)}
                    />
                    <span>{c.label}</span>
                  </label>
                  {onTestSoundCue && (
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ padding: '1px 5px', fontSize: '0.66rem' }}
                      onClick={() => onTestSoundCue(c.id)}
                      title={`Test ${c.label} sound`}
                    >
                      ▶
                    </button>
                  )}
                </div>
              );
            })}
            {onChangeAudioRoutingMode && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--color-rule)', width: '100%' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-muted)' }}>Stage Audio Output:</span>
                <select
                  className="form-select"
                  style={{ height: '26px', fontSize: '0.72rem', width: 'auto', minWidth: '175px' }}
                  value={audioRoutingMode}
                  onChange={(e) => onChangeAudioRoutingMode(e.target.value as any)}
                >
                  <option value="AUTO_PROJECTOR">Auto (Projector Tab Priority)</option>
                  <option value="PROJECTOR_ONLY">Projector Tab Only</option>
                  <option value="CONDUCTOR_ONLY">Conductor Tab Only</option>
                </select>
                <span className={`status-pill ${projectorPeerAlive ? 'ok' : 'warn'}`} style={{ fontSize: '0.68rem' }}>
                  {audioRoutingMode === 'CONDUCTOR_ONLY'
                    ? 'Active: Conductor'
                    : projectorPeerAlive
                    ? 'Active: Projector Tab (Synced)'
                    : audioRoutingMode === 'PROJECTOR_ONLY'
                    ? 'Waiting for Projector Tab'
                    : 'Active: Conductor (Fallback)'}
                </span>
              </div>
            )}
            {onTestSoundCue && (
              <button
                type="button"
                className="tool-btn"
                style={{ padding: '2px 8px', fontSize: '0.7rem', marginLeft: 'auto' }}
                onClick={() => onTestSoundCue('__STOP__')}
                title="Stop currently playing audio"
              >
                ■ Stop Audio
              </button>
            )}
          </div>
        )}

        {showRoundsDeck && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {rounds.map((r, rIdx) => {
                const rQIds = r.questionIds && r.questionIds.length > 0 ? r.questionIds : [];
                const scoredInR = rQIds.filter((id) => attemptLog.some((a) => a.questionId === id)).length;
                const isDone = rQIds.length > 0 && scoredInR >= rQIds.length;
                const isCurrentR = rIdx === activeRoundIdx;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`tool-btn ${isCurrentR ? 'accent' : isDone ? 'success' : ''}`}
                    onClick={() => requestSwitchRound(rIdx)}
                  >
                    R{r.index}: {r.title.en?.split(':')[1]?.trim() || r.title.mr || `Round ${r.index}`}
                    {r.isEliminationRound ? ' · Elim' : ''}
                    {isDone ? ' ✓' : ` (${scoredInR}/${rQIds.length})`}
                  </button>
                );
              })}
            </div>

            {/* Active Round Question Queue */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', borderTop: '1px solid var(--color-rule)', paddingTop: '8px' }}>
              <span className="panel-subtext" style={{ fontWeight: 600, marginRight: '4px' }}>
                Round {activeRound?.index ?? 1} Queue:
              </span>
              {roundQuestionIndices.map((globalIdx, localPos) => {
                const q = questions[globalIdx];
                if (!q) return null;
                const att = attemptLog.find((a) => a.questionId === q.id);
                const isCurrent = globalIdx === currentQuestionIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => requestJumpToQuestion(globalIdx, `Q${localPos + 1}`)}
                    title={`Round ${activeRound?.index ?? 1} Q${localPos + 1}: ${getQuestionTypeMeta(q.typeId).label}`}
                    style={{
                      minWidth: '32px',
                      height: '26px',
                      padding: '0 8px',
                      borderRadius: 'var(--radius-badge)',
                      fontFamily: 'var(--font-outlier)',
                      fontSize: '0.72rem',
                      fontWeight: isCurrent ? 700 : 500,
                      cursor: 'pointer',
                      border: `1px solid ${
                        isCurrent
                          ? 'var(--color-accent)'
                          : att?.outcome === 'CORRECT'
                          ? 'var(--color-ok)'
                          : att?.outcome === 'WRONG'
                          ? 'var(--color-bad)'
                          : 'var(--color-rule)'
                      }`,
                      backgroundColor: isCurrent
                        ? 'var(--color-accent)'
                        : att?.outcome === 'CORRECT'
                        ? 'var(--color-ok-soft)'
                        : att?.outcome === 'WRONG'
                        ? 'var(--color-bad-soft)'
                        : 'var(--color-paper)',
                      color: isCurrent
                        ? 'var(--color-accent-ink)'
                        : att?.outcome === 'CORRECT'
                        ? 'var(--color-ok)'
                        : att?.outcome === 'WRONG'
                        ? 'var(--color-bad)'
                        : 'var(--color-ink-2)',
                    }}
                  >
                    Q{formatNumerals(localPos + 1, useDevanagariNumerals)}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Round Intro / Welcome Quick-Start Banner (Ensures Q1 is never flashed before conductor introduces the round) */}
      {!isLockedByStatus && (screenMode === 'ROUND_INTRO' || screenMode === 'WELCOME') && (
        <div
          role="status"
          data-testid="conductor-round-intro-banner"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '12px 16px',
            borderColor: 'var(--color-accent)',
            backgroundColor: 'var(--color-accent-soft)',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--color-ink)' }}>
              {screenMode === 'WELCOME'
                ? 'Audience Projector is on Welcome Screen'
                : `Audience Projector is showing Round ${activeRound?.index ?? 1} Intro${activeMatch ? ` · ${activeMatch.title}` : ''}`}
            </div>
            <div className="panel-subtext">
              Introduce the round and rules to the audience first. Click below when ready to reveal Question 1 on the projector.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {screenMode === 'WELCOME' && (
              <button
                type="button"
                className="tool-btn"
                onClick={() => onChangeScreenMode('ROUND_INTRO')}
              >
                Show Round Intro
              </button>
            )}
            <button
              type="button"
              className="tool-btn accent"
              data-testid="conductor-begin-round-q1-btn"
              onClick={() => onChangeScreenMode('QUESTION_STAGE')}
            >
              ▶ Begin Round · Show Q{formatNumerals(posInRound + 1, useDevanagariNumerals)} on Projector
            </button>
          </div>
        </div>
      )}

      {/* Wrapped Projector Live Slide Controls (when presenting Quiz Wrapped to audience) */}
      {screenMode === 'QUIZ_WRAPPED_SHOWCASE' && onChangeWrappedSlide && (
        <div
          role="status"
          data-testid="conductor-wrapped-showcase-bar"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '12px 16px',
            borderColor: 'var(--color-accent)',
            backgroundColor: 'var(--color-accent-soft)',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--color-ink)' }}>
              ✨ Presenting Quiz Wrapped on Audience Projector (Slide {wrappedSlideIdx + 1} / {Math.max(1, wrappedTotalSlides)})
            </div>
            <div className="panel-subtext">
              Step through the recap slides live on the auditorium screen.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tool-btn"
              disabled={wrappedSlideIdx <= 0}
              onClick={() => onChangeWrappedSlide(Math.max(0, wrappedSlideIdx - 1))}
            >
              ← Prev Slide
            </button>
            <button
              type="button"
              className="tool-btn accent"
              disabled={wrappedSlideIdx >= wrappedTotalSlides - 1}
              onClick={() => onChangeWrappedSlide(Math.min(Math.max(0, wrappedTotalSlides - 1), wrappedSlideIdx + 1))}
            >
              Next Slide →
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => onChangeScreenMode('FINAL_PODIUM')}
            >
              Exit to Podium
            </button>
          </div>
        </div>
      )}

      {/* Conductor-Only Tie Notice Banner (Never shown on Audience Projector!) */}
      {matchTieNotice && (
        <div
          role="alert"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '10px 14px',
            borderColor: 'var(--color-warn)',
            backgroundColor: 'var(--color-warn-soft)',
            color: 'var(--color-ink)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
          }}
        >
          <span>⚠ {matchTieNotice}</span>
          {activeMatch && parkedTieMatchIds.includes(activeMatch.id) && onCompleteMatch && (
            <button type="button" className="tool-btn accent" onClick={onCompleteMatch}>
              Resolve Tie-Breaker Now
            </button>
          )}
        </div>
      )}

      {/* End-of-Match / End-of-Round / Competition Complete Banner */}
      {((isLastInRound && revealedPhase === 'REVEALED') || (hasMultipleMatches && allMatchesInRoundCompleted && !isFinalRound)) && (
        <div
          role="status"
          className="panel-card"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            padding: '12px 16px',
            borderColor: 'var(--color-ok)',
            backgroundColor: 'var(--color-ok-soft)',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--text-md)', color: 'var(--color-ok)' }}>
              {hasMultipleMatches && !allMatchesInRoundCompleted && activeMatch?.status !== 'COMPLETED'
                ? `${activeMatch?.title || 'Match'} Questions Finished — Ready to Lock Winners`
                : hasMultipleMatches && allMatchesInRoundCompleted && !isFinalRound
                ? `All ${roundMatches.length} Matches in Round ${activeRound?.index ?? 1} Completed!`
                : isFinalRound && isLastMatchInRound
                ? 'Competition Complete — All Rounds & Matches Finished!'
                : `Round ${activeRound?.index ?? 1} Complete — Ready for Round ${(activeRound?.index ?? 1) + 1}`}
            </div>
            <div className="panel-subtext">
              {hasMultipleMatches && !allMatchesInRoundCompleted && activeMatch?.status !== 'COMPLETED'
                ? `Complete ${activeMatch?.title} to lock the top ${activeRound?.advancementRule?.advanceCount ?? 2} advancing teams, then switch to the next pending match.`
                : hasMultipleMatches && allMatchesInRoundCompleted && !isFinalRound
                ? `Seed all advancing winners directly into Round ${(activeRound?.index ?? 1) + 1} matches.`
                : isFinalRound && isLastMatchInRound
                ? 'Present the Final Podium on the projector, generate certificates, or review final analytics.'
                : 'Show the Round Summary or Elimination screen to the audience, then advance to the next round.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {hasMultipleMatches && activeMatch && activeMatch.status !== 'COMPLETED' && onCompleteMatch && (
              <button type="button" className="tool-btn accent" onClick={requestCompleteMatch}>
                ✓ Complete {activeMatch.title} &amp; Lock Top {activeRound?.advancementRule?.advanceCount ?? 2}
              </button>
            )}
            {hasMultipleMatches && allMatchesInRoundCompleted && !isFinalRound && onAdvanceRoundWinners ? (
              <button type="button" className="tool-btn accent" onClick={requestAdvanceRoundWinners}>
                Seed Winners ➔ Start Round {(activeRound?.index ?? 1) + 1}
              </button>
            ) : !isFinalRound && !hasMultipleMatches ? (
              <>
                <button type="button" className="tool-btn" onClick={() => onChangeScreenMode('ROUND_SUMMARY')}>
                  Show Round Summary
                </button>
                {activeRound?.isEliminationRound && (
                  <button type="button" className="tool-btn danger" onClick={() => onChangeScreenMode('ELIMINATION_ANNOUNCEMENT')}>
                    Show Elimination
                  </button>
                )}
                <button type="button" className="tool-btn accent" onClick={onAdvanceToNextRound}>
                  Start Round {(activeRound?.index ?? 1) + 1} →
                </button>
              </>
            ) : isFinalRound && isLastMatchInRound ? (
              <>
                <button type="button" className="tool-btn accent" onClick={onLaunchFinalPodium}>
                  Launch Final Podium
                </button>
                {onMarkQuizCompleted && (
                  <button
                    type="button"
                    className={`tool-btn ${quizStatus === 'COMPLETED' ? 'success' : ''}`}
                    disabled={quizStatus === 'COMPLETED'}
                    onClick={requestMarkQuizCompleted}
                  >
                    {quizStatus === 'COMPLETED' ? '✓ Marked Completed' : 'Mark Quiz Completed'}
                  </button>
                )}
                <button type="button" className="tool-btn" onClick={onOpenPrintStudio}>
                  Generate Certificates
                </button>
                <button type="button" className="tool-btn" onClick={onOpenAnalytics}>
                  Final Analytics
                </button>
                {onPresentWrappedOnProjector && (
                  <button
                    type="button"
                    className="tool-btn accent"
                    data-testid="conductor-present-wrapped-btn"
                    onClick={onPresentWrappedOnProjector}
                  >
                    📽 Present Quiz Wrapped on Projector
                  </button>
                )}
                {onOpenWrapped && (
                  <button type="button" className="tool-btn" onClick={onOpenWrapped}>
                    ✨ Quiz Wrapped Studio
                  </button>
                )}
                {onOpenReports && (
                  <button type="button" className="tool-btn" onClick={onOpenReports}>
                    📋 Committee Reports
                  </button>
                )}
              </>
            ) : (
              <button type="button" className="tool-btn" onClick={() => onChangeScreenMode('ROUND_SUMMARY')}>
                Show Match Summary
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main 2-Column Broadcast Desk (Simplified centers single column; Mirror Column Collapsible) */}
      <div
        className={`conductor-split ${showMirrorColumn ? '' : 'mirror-collapsed'}`}
        style={!showMirrorColumn && conductorLayout === 'SIMPLIFIED' ? { maxWidth: '940px', marginInline: 'auto', width: '100%' } : undefined}
      >
        {/* Left Column: Active Command Desk */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {/* Buzzer Round Control Strip */}
          {isBuzzerRound && buzzerState && (
            <div
              role="status"
              className="panel-card"
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '10px 14px',
                borderColor: buzzerState.status === 'OPEN' ? 'var(--color-accent)' : 'var(--color-ok)',
                backgroundColor: buzzerState.status === 'OPEN' ? 'var(--color-accent-soft)' : 'var(--color-ok-soft)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                  {buzzerState.status === 'OPEN'
                    ? 'BUZZER OPEN — Click the team that buzzed first (or wait for LAN /#BUZZER)'
                    : `BUZZER CLAIMED: ${buzzerState.claimedTeamName || buzzerState.claimedTeamId}`}
                </div>
                <div className="panel-subtext">
                  {buzzerState.lockedOutTeamIds.length > 0
                    ? `Locked out (${buzzerState.lockedOutTeamIds.length}): ${buzzerState.lockedOutTeamIds.map((id) => teams.find((t) => t.id === id)?.teamName || id).join(', ')}`
                    : 'All enrolled teams are eligible to buzz. Share /#BUZZER on LAN for mobile buzzers.'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => {
                    if (typeof window !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(`${window.location.origin}/#BUZZER`).catch(() => {});
                    }
                  }}
                  title="Copy LAN Team Buzzer URL for participant tablets/phones"
                >
                  Copy LAN Buzzer Link
                </button>
                {buzzerState.status === 'CLAIMED' && onClearBuzzer && (
                  <button type="button" className="tool-btn" disabled={isLockedByStatus} onClick={onClearBuzzer}>
                    Clear Buzz (No Penalty)
                  </button>
                )}
                {buzzerState.lockedOutTeamIds.length > 0 && buzzerState.lockedOutTeamIds.length < teams.length && onReopenBuzzer && (
                  <button type="button" className="tool-btn accent" disabled={isLockedByStatus} onClick={onReopenBuzzer}>
                    Re-Open Buzzer ({teams.length - buzzerState.lockedOutTeamIds.length} Left)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* First-Class Round Match Selector (Conductor chooses which Match runs & sees live status) */}
          {hasMultipleMatches && onSelectMatch && (
            <div
              data-testid="conductor-heat-selector"
              className="quiet-well"
              style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', padding: '7px 12px', fontSize: 'var(--text-xs)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, color: 'var(--color-accent)' }}>
                  Round {activeRound?.index ?? 1} Matches:
                </span>
                {roundMatches.map((m) => {
                  const isSel = activeMatch?.id === m.id;
                  const statusIcon = m.status === 'COMPLETED' ? '✓ ' : m.status === 'LIVE' ? '● ' : '';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`tool-btn ${isSel ? 'accent' : m.status === 'COMPLETED' ? 'success' : ''}`}
                      style={{ padding: '2px 9px', fontSize: '0.72rem' }}
                      onClick={() => requestSwitchMatch(m)}
                    >
                      {statusIcon}{m.title} ({m.participantSlotIds.length}T · {m.questionIds.length}Q)
                    </button>
                  );
                })}
              </div>
              {activeMatch && activeMatch.status !== 'COMPLETED' && onCompleteMatch && !isLockedByStatus && (
                <button
                  type="button"
                  className="tool-btn"
                  style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                  onClick={requestCompleteMatch}
                  title="Mark this match completed and lock advancing winners"
                >
                  ✓ Finish {activeMatch.title}
                </button>
              )}
            </div>
          )}

          {/* First-Class Subround Progress Strip (Objective · Subjective · Buzzer inside active Match) */}
          {activeRound && activeMatch && hasExplicitSubrounds(activeRound) && activeSubroundCtx && (
            <div
              data-testid="conductor-subround-strip"
              className="quiet-well"
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
                padding: '7px 12px',
                fontSize: 'var(--text-xs)',
                borderColor: 'var(--color-rule-strong)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, color: 'var(--color-accent)' }}>
                  Subrounds:
                </span>
                {getMatchSubroundBuckets(activeRound, activeMatch).map((b) => {
                  const isSel = activeSubroundCtx.subround.id === b.subround.id;
                  const scored = b.questionIds.filter((qid) =>
                    attemptLog.some((a) => a.questionId === qid && (!a.matchId || a.matchId === activeMatch.id))
                  ).length;
                  const isDone = b.questionIds.length > 0 && scored >= b.questionIds.length;
                  const srLabel = b.subround.title?.en || b.subround.title?.mr || `SR ${b.subround.index}`;
                  const icon = b.subround.mode === 'BUZZER' ? '⚡ ' : '';
                  return (
                    <button
                      key={b.subround.id}
                      type="button"
                      data-testid={`conductor-subround-pill-${b.subround.index}`}
                      className={`tool-btn ${isSel ? 'accent' : isDone ? 'success' : ''}`}
                      style={{ padding: '2px 9px', fontSize: '0.72rem' }}
                      onClick={() => {
                        if (!onJumpToSubround || isSel) return;
                        const currScored = activeSubroundCtx.questionIdsInSubround.filter((qid) =>
                          attemptLog.some((a) => a.questionId === qid && (!a.matchId || a.matchId === activeMatch.id))
                        ).length;
                        const currRemaining = Math.max(0, activeSubroundCtx.totalQuestionsInSubround - currScored);
                        if (!isLockedByStatus && currScored > 0 && currRemaining > 0) {
                          setConfirmSpec({
                            severity: 'warn',
                            title: `Switch to "${srLabel}" Early?`,
                            message: `The current subround (${activeSubroundCtx.subround.title?.en || activeSubroundCtx.subround.title?.mr}) still has ${currRemaining} unanswered question(s).`,
                            consequences: [
                              'The Audience Projector will switch to the selected subround intro screen.',
                              'All already scored points remain safely preserved.',
                            ],
                            confirmLabel: `Switch to ${srLabel}`,
                            safeAlternative: onShowMatchMatrixScorecard
                              ? { label: 'Show Matrix Scorecard First', onClick: () => onShowMatchMatrixScorecard() }
                              : undefined,
                            onConfirm: () => onJumpToSubround(b.subround.id, true),
                          });
                          return;
                        }
                        onJumpToSubround(b.subround.id, true);
                      }}
                    >
                      {isDone ? '✓ ' : isSel ? '● ' : ''}
                      {b.subround.index}. {icon}{srLabel} ({scored}/{b.questionIds.length})
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                {onShowSubroundIntro && (
                  <button
                    type="button"
                    className={`tool-btn ${screenMode === 'SUBROUND_INTRO' ? 'accent' : ''}`}
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={onShowSubroundIntro}
                  >
                    📣 Subround Intro
                  </button>
                )}
                {onShowMatchMatrixScorecard && (
                  <button
                    type="button"
                    data-testid="conductor-show-matrix-btn"
                    className={`tool-btn ${screenMode === 'SCORESHEET_MATRIX' ? 'accent' : ''}`}
                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                    onClick={onShowMatchMatrixScorecard}
                  >
                    📊 Matrix Scorecard
                  </button>
                )}
              </div>
            </div>
          )}

          {/* End-of-Subround Complete Transition Bar (1-click Matrix Scorecard -> Next Subround Intro) */}
          {activeSubroundCtx?.isExplicit && activeSubroundCtx.isLastInSubround && revealedPhase === 'REVEALED' && (
            <div
              role="status"
              data-testid="subround-complete-banner"
              className="panel-card"
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '10px 14px',
                borderColor: 'var(--color-accent)',
                backgroundColor: 'var(--color-accent-soft)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                  ✓ Subround {activeSubroundCtx.subroundIndex} Complete: {activeSubroundCtx.subround.title?.en || activeSubroundCtx.subround.title?.mr}
                </div>
                <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>
                  {activeSubroundCtx.nextSubround
                    ? `Present the Match Matrix Scorecard, then move to Subround ${activeSubroundCtx.nextSubround.index}: ${activeSubroundCtx.nextSubround.title?.en || activeSubroundCtx.nextSubround.title?.mr}.`
                    : `All subrounds in ${activeMatch?.title || 'this match'} are finished! Present the Final Match Matrix Scorecard or lock the winner.`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {onShowMatchMatrixScorecard && (
                  <button
                    type="button"
                    data-testid="subround-complete-matrix-btn"
                    className="tool-btn accent"
                    onClick={onShowMatchMatrixScorecard}
                  >
                    📊 Show Matrix Scorecard
                  </button>
                )}
                {activeSubroundCtx.nextSubround && onJumpToSubround ? (
                  <>
                    <button
                      type="button"
                      data-testid="subround-complete-next-intro-btn"
                      className="tool-btn success"
                      onClick={() => onJumpToSubround(activeSubroundCtx.nextSubround!.id, true)}
                    >
                      📣 Show Subround {activeSubroundCtx.nextSubround.index} Intro
                    </button>
                    <button
                      type="button"
                      className="tool-btn"
                      onClick={() => onJumpToSubround(activeSubroundCtx.nextSubround!.id, false)}
                    >
                      Start Q1 →
                    </button>
                  </>
                ) : (
                  onCompleteMatch && activeMatch && activeMatch.status !== 'COMPLETED' && (
                    <button type="button" className="tool-btn success" onClick={requestCompleteMatch}>
                      ✓ Finish {activeMatch.title}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* Team Podium Turn Selector (or Buzzer Claim Selector in Buzzer Rounds) */}
          <div className="team-turn-grid">
            {teams.map((t, idx) => {
              const isLockedOut = Boolean(isBuzzerRound && buzzerState?.lockedOutTeamIds.includes(t.id));
              const isBuzzerClaimed = Boolean(isBuzzerRound && buzzerState?.status === 'CLAIMED' && buzzerState.claimedTeamId === t.id);
              const isDirect = isBuzzerRound ? isBuzzerClaimed : activeTeamIdx === idx && passedToTeamIdx === null;
              const isPassed = !isBuzzerRound && passedToTeamIdx === idx;
              const isActive = isDirect || isPassed;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={isLockedOut}
                  className={`team-turn-card ${isActive ? 'active' : ''}`}
                  style={isLockedOut ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                  onClick={() => {
                    if (isBuzzerRound && onClaimBuzzerTeam) {
                      if (!isLockedOut && !isLockedByStatus) onClaimBuzzerTeam(t.id);
                    } else {
                      onSelectTeam(idx);
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-muted)' }}>
                      {t.tableBadge ?? `T${idx + 1}`}
                    </span>
                    <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: isActive ? 'var(--color-accent)' : 'var(--color-ink)' }}>
                      {formatScoreHalfPoints(teamScores[t.id] ?? 0, useDevanagariNumerals)} pts
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: t.teamName.length > 26 ? '0.75rem' : 'var(--text-sm)',
                        fontWeight: 600,
                        lineHeight: 1.25,
                        textAlign: 'left',
                        whiteSpace: 'normal',
                        wordBreak: 'break-word',
                      }}
                    >
                      {t.teamName}
                    </span>
                    {isLockedOut && <span className="status-pill bad">Out</span>}
                    {!isLockedOut && isBuzzerClaimed && <span className="status-pill ok">Buzzed</span>}
                    {!isLockedOut && isBuzzerRound && buzzerState?.status === 'OPEN' && <span className="status-pill cool">Buzz</span>}
                    {!isBuzzerRound && isDirect && <span className="status-pill ok">Turn</span>}
                    {!isBuzzerRound && isPassed && <span className="status-pill warn">Pass</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Unified Question Header & Visual Countdown Hairline */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <div className="command-topbar" style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottom: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="tool-btn"
                  disabled={posInRound <= 0}
                  onClick={() => requestJumpToQuestion(roundQuestionIndices[posInRound - 1], `Q${posInRound}`)}
                >
                  Prev
                </button>
                <span className="telemetry-row" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  R{activeRound?.index ?? 1} · Q{formatNumerals(posInRound + 1, useDevanagariNumerals)} / {formatNumerals(totalInRound, useDevanagariNumerals)}
                </span>
                {activeQuestion && <span className="status-pill cool">{getQuestionTypeMeta(activeQuestion.typeId).shortLabel}</span>}
                {activeQuestion?.difficulty && (
                  <span className={`status-pill ${activeQuestion.difficulty === 'HARD' ? 'bad' : activeQuestion.difficulty === 'EASY' ? 'ok' : 'warn'}`}>
                    {activeQuestion.difficulty}
                  </span>
                )}
                {activeQuestion?.autoStartTimer && (
                  <span className="status-pill warn">Auto-Timer</span>
                )}
                {onToggleActiveQuestionDeliveryMode && activeQuestion && (
                  <button
                    type="button"
                    className={`tool-btn ${isBuzzerRound ? 'accent' : ''}`}
                    data-testid="conductor-toggle-q-buzzer-btn"
                    disabled={!canToggleQuestionDeliveryMode}
                    title={
                      canToggleQuestionDeliveryMode
                        ? isBuzzerRound
                          ? 'Switch this question back to Regular turn-based mode'
                          : 'Switch this question to Physical Buzzer mode (All Teams)'
                        : toggleDeliveryDisabledReason || 'Delivery mode can only be switched while timer is IDLE and question is unattempted'
                    }
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={onToggleActiveQuestionDeliveryMode}
                  >
                    {isBuzzerRound ? '⚡ Buzzer Q' : 'Regular Q'}
                  </button>
                )}
                {onOpenLiveBracketDraw && (
                  <button
                    type="button"
                    className="tool-btn"
                    data-testid="conductor-open-live-draw-btn"
                    disabled={!canRunLiveDraw}
                    title={canRunLiveDraw ? 'Run transparent animated team & bracket draw on Audience Projector' : liveDrawBlockedReason || 'Bracket locked once competition starts'}
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={onOpenLiveBracketDraw}
                  >
                    {canRunLiveDraw ? '🎲 Live Draw' : '🔒 Draw Locked'}
                  </button>
                )}
                <button
                  type="button"
                  className="tool-btn"
                  disabled={posInRound >= totalInRound - 1}
                  onClick={() => requestJumpToQuestion(roundQuestionIndices[posInRound + 1], `Q${posInRound + 2}`)}
                >
                  Next
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                <span className={`timer-readout ${isCritical ? 'critical' : ''}`}>
                  {formatNumerals(Math.ceil(timerRemainingMs / 1000), useDevanagariNumerals)}s
                </span>
                {(() => {
                  const stagePhase = conductorProjection.questionStage?.phase;
                  const isTimerBlockedByPhase =
                    stagePhase === 'LOCKED' || stagePhase === 'REVEALED' || screenMode !== 'QUESTION_STAGE';
                  const timerDisabled = isLockedByStatus || isTimerBlockedByPhase;
                  const disabledTitle =
                    stagePhase === 'LOCKED'
                      ? 'Answer is locked — unlock (Ctrl+Z) to resume timer'
                      : stagePhase === 'REVEALED'
                      ? 'Answer already revealed — undo score to re-run question'
                      : screenMode !== 'QUESTION_STAGE'
                      ? 'Switch projector back to Question mode to run timer'
                      : undefined;
                  return (
                    <>
                      <button
                        type="button"
                        className={`tool-btn ${timerStatus === 'RUNNING' ? 'accent' : ''}`}
                        disabled={timerDisabled}
                        title={disabledTitle}
                        onClick={onToggleTimer}
                      >
                        {timerStatus === 'RUNNING' ? 'Pause' : 'Start'}
                      </button>
                      <button
                        type="button"
                        className="tool-btn"
                        disabled={timerDisabled}
                        title={disabledTitle}
                        onClick={requestResetTimer}
                      >
                        Reset
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
            {/* Crisp 3px Timer Progress Hairline */}
            <div
              style={{
                width: '100%',
                height: '3px',
                backgroundColor: 'var(--color-paper-3)',
                borderInline: '1px solid var(--color-rule)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${timerPct}%`,
                  height: '100%',
                  backgroundColor: isCritical ? 'var(--color-bad)' : 'var(--color-accent)',
                  transition: 'width 250ms linear',
                }}
              />
            </div>
          </div>

          {/* Conductor Control Dispatcher (Strictly Disabled When Quiz Is Not LIVE or Buzzer Unclaimed) */}
          <fieldset
            disabled={isLockedByStatus || isBuzzerWaitingForClaim}
            style={{
              border: 'none',
              padding: 0,
              margin: 0,
              minWidth: 0,
              opacity: isLockedByStatus || isBuzzerWaitingForClaim ? 0.55 : 1,
              pointerEvents: isLockedByStatus || isBuzzerWaitingForClaim ? 'none' : 'auto',
            }}
          >
            <ConductorControlDispatcher
              projection={conductorProjection}
              language={language}
              useDevanagariNumerals={useDevanagariNumerals}
              isAutoEvaluated={isAutoEvaluated}
              isTimerExpired={timerStatus === 'EXPIRED'}
              isTimerIdle={timerStatus === 'IDLE'}
              canPass={!isBuzzerRound && activeRound?.mode !== 'DIRECT_ONLY' && (activeRound?.scoringRule?.maxPasses ?? 1) > 0}
              onStartTimer={onToggleTimer}
              autoEvalPreview={autoEvalPreview}
              scoreTransaction={lastScoreTransaction}
              openEndedAnswerText={openEndedAnswerText}
              onChangeOpenEndedAnswerText={onChangeOpenEndedAnswerText}
              showDidYouKnowOnAudience={showDidYouKnowOnAudience}
              onToggleShowDidYouKnowOnAudience={onToggleShowDidYouKnowOnAudience}
              onSelectOption={onSelectOption}
              onLockSelection={onLockSelection}
              onRevealAndAutoScore={onRevealAndAutoScore}
              onRevealAndScore={onRevealAndScore}
              onPassOrBounce={onPassOrBounce}
              onRevealNextClue={onRevealNextClue}
              onRevealTile={onRevealTile}
              onRevealGrapheme={onRevealGrapheme}
              onRecordWager={onRecordWager}
              onRapidFireAttempt={onRapidFireAttempt}
              onUndoLastAction={requestUndoScore}
            />
          </fieldset>
        </div>

        {/* Right Column: Live 16:9 Projector Mirror + Grouped Mode Switcher + Shortcuts (Collapsible) */}
        {showMirrorColumn && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="panel-title">Live Projector Output (16:9 Mirror)</span>
            <span className="status-pill ok">Synced</span>
          </div>

          <ProjectorStageScaler className="mirror-frame">
            <AudienceScreenRouter
              projection={audienceProjection}
              language={language}
              secondaryLanguage={secondaryLanguage}
              useDevanagariNumerals={useDevanagariNumerals}
              themeMode={themeMode}
              washedOutSimulatorEnabled={washedOutSimulator}
              organizationName={organizationName}
              eventTitle={eventTitle}
              sponsorFooterText={audienceProjection.stageBranding?.footerText ?? ''}
            />
          </ProjectorStageScaler>

          {/* Grouped Audience Screen Mode Switcher */}
          <div className="panel-card" style={{ padding: '12px 14px', gap: '10px' }}>
            <div className="panel-card-header">
              <span className="panel-title">Projector Screen Mode</span>
              <span className="num" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                {screenMode}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="mode-grid">
                {stageModes.map((m) => {
                  const isPodiumBlocked = m.id === 'FINAL_PODIUM' && !canShowFinalPodium;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isPodiumBlocked}
                      title={
                        isPodiumBlocked
                          ? 'Final Podium unlocks only after the final round/stage completes (use Summary or Leaderboard for earlier rounds)'
                          : undefined
                      }
                      className={`tool-btn ${screenMode === m.id ? 'accent' : ''}`}
                      style={isPodiumBlocked ? { opacity: 0.4, cursor: 'not-allowed' } : undefined}
                      onClick={() => {
                        if (!isPodiumBlocked) onChangeScreenMode(m.id);
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ borderTop: '1px solid var(--color-rule)', paddingTop: '8px' }} className="mode-grid">
                {holdModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`tool-btn ${screenMode === m.id ? 'accent' : ''}`}
                    onClick={() => onChangeScreenMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {screenMode === 'RULES_DISPLAY' && onChangeRulesViewScope && (
                <div
                  className="quiet-well"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', padding: '6px 8px', flexWrap: 'wrap' }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-muted)' }}>Rules Scope:</span>
                  <div className="segmented-group">
                    {(
                      [
                        { id: 'QUIZ' as const, label: 'Quiz' },
                        { id: 'ROUND' as const, label: 'Round' },
                        { id: 'MATCH' as const, label: 'Match' },
                        ...(activeSubroundCtx?.isExplicit ? [{ id: 'SUBROUND' as const, label: 'Subround' }] : []),
                      ]
                    ).map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        className={`segmented-btn ${rulesViewScope === sc.id ? 'active' : ''}`}
                        onClick={() => onChangeRulesViewScope(sc.id)}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Compact Operator Workflow & Hotkey Reference (Collapsible) */}
          <div className="panel-card" style={{ padding: '10px 14px', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setShowShortcuts((p) => !p)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: 'var(--color-ink)',
                width: '100%',
              }}
            >
              <span className="panel-title">{showShortcuts ? '▾' : '▸'} Operator Shortcuts</span>
              <span className="panel-subtext">Space · 1–4 · L · R · P · Ctrl+Z</span>
            </button>
            {showShortcuts && (
              <div className="workflow-grid">
                <div className="workflow-step">
                  <span className="workflow-step-title">1. Start Timer</span>
                  <span className="panel-subtext">Spacebar or Start</span>
                </div>
                <div className="workflow-step">
                  <span className="workflow-step-title">2. Select & Lock</span>
                  <span className="panel-subtext">Keys 1–4, then L</span>
                </div>
                <div className="workflow-step">
                  <span className="workflow-step-title">3. Score & Reveal</span>
                  <span className="panel-subtext">R to Auto-Score / Mark</span>
                </div>
                <div className="workflow-step">
                  <span className="workflow-step-title">4. Pass / Undo</span>
                  <span className="panel-subtext">P to pass, Ctrl+Z undo</span>
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>
      {/* Match-Scoped Physical Stage Table Draw Modal (Graphical Venue View + List & Swap) */}
      <ModalDialog
        isOpen={showTableDrawModal}
        onClose={() => setShowTableDrawModal(false)}
        title={`Stage Table Seating — Round ${activeRound?.index ?? 1} · ${activeMatch?.title || 'Main Match'}`}
        maxWidth="740px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div className="segmented-group">
              <button
                type="button"
                className={`segmented-btn ${tableModalView === 'GRAPHIC' ? 'active' : ''}`}
                onClick={() => setTableModalView('GRAPHIC')}
              >
                🏛 Graphical Venue Layout
              </button>
              <button
                type="button"
                className={`segmented-btn ${tableModalView === 'LIST' ? 'active' : ''}`}
                onClick={() => setTableModalView('LIST')}
              >
                🪑 Swap Tables (1–{teams.length})
              </button>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="tool-btn accent"
                disabled={isLockedByStatus || !onShuffleMatchTables}
                onClick={requestShuffleTables}
              >
                🎲 Random Draw
              </button>
              <button
                type="button"
                className="tool-btn"
                onClick={() => {
                  onChangeScreenMode('STAGE_SEATING');
                  setShowTableDrawModal(false);
                }}
              >
                📺 Project Stage Seating
              </button>
            </div>
          </div>

          {tableModalView === 'GRAPHIC' ? (
            <StageSeatingGraphic
              compact={true}
              language={language}
              useDevanagariNumerals={useDevanagariNumerals}
              roundAndMatchTitle={`Round ${activeRound?.index ?? 1} · ${activeMatch?.title || 'Main Match'}`}
              teams={teams.map((t, idx) => ({
                teamId: t.id,
                tableNumber: t.seatingOrder ?? idx + 1,
                teamName: t.teamName,
                schoolName: t.schoolName,
                scoreHalfPoints: teamScores[t.id] ?? 0,
                isActiveTurn: idx === activeTeamIdx,
                memberCount: t.members?.length || 2,
              }))}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {teams.map((t, idx) => {
                const slotId = slotIdByTeamId[t.id] || (t.fixtureSlotCode ? `SLOT_${t.fixtureSlotCode}` : t.id);
                const currentTableNum = t.seatingOrder ?? idx + 1;
                return (
                  <div
                    key={t.id}
                    className="quiet-well"
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 12px' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span className="status-pill ok" style={{ fontWeight: 700, flexShrink: 0 }}>
                        Table {currentTableNum}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>{t.teamName}</div>
                        <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>{t.schoolName}</div>
                      </div>
                    </div>
                    {onAssignMatchSeat && (
                      <select
                        className="form-select"
                        disabled={isLockedByStatus}
                        style={{ width: 'auto', minWidth: '108px', height: '30px', fontSize: '0.75rem' }}
                        aria-label={`Assign stage table for ${t.teamName}`}
                        value={currentTableNum}
                        onChange={(e) => onAssignMatchSeat(slotId, Number(e.target.value))}
                      >
                        {teams.map((_, nIdx) => (
                          <option key={nIdx + 1} value={nIdx + 1}>
                            Table {nIdx + 1}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ModalDialog>

      {/* Conductor-Only Tie-Breaker Decision Modal (Never pushed to Audience Projector prematurely) */}
      <ModalDialog
        isOpen={Boolean(tieBreakerModal)}
        title={`Tie-Breaker Required — ${tieBreakerModal?.matchTitle || 'Match'}`}
        onClose={() => onCloseTieBreakerModal?.()}
        maxWidth="620px"
      >
        {tieBreakerModal && (() => {
          const neededFromTied = Math.max(1, tieBreakerModal.advanceCount - tieBreakerModal.guaranteedSlotIds.length);
          const canConfirmManual = selectedTieSlotIds.length === neededFromTied;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="quiet-well"
                style={{
                  borderColor: 'var(--color-warn)',
                  backgroundColor: 'var(--color-warn-soft)',
                  padding: '10px 14px',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-ink)',
                }}
              >
                <strong>Conductor-Only Decision (Audience screen is unaffected):</strong> Top{' '}
                <strong>{tieBreakerModal.advanceCount}</strong> advance.{' '}
                {tieBreakerModal.guaranteedSlotIds.length > 0
                  ? `${tieBreakerModal.guaranteedSlotIds.length} team(s) already qualified outright; `
                  : ''}
                <strong>{tieBreakerModal.tiedSlots.length} teams</strong> are tied for the remaining{' '}
                <strong>{neededFromTied}</strong> advancing spot(s).
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase' }}>
                  Tied Teams (Select {neededFromTied} to advance manually, OR run a sudden-death question below)
                </div>
                {tieBreakerModal.tiedSlots.map((slot) => {
                  const checked = selectedTieSlotIds.includes(slot.slotId);
                  return (
                    <label
                      key={slot.slotId}
                      className="quiet-well"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        cursor: 'pointer',
                        borderColor: checked ? 'var(--color-accent)' : 'var(--color-rule)',
                        backgroundColor: checked ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, color: 'var(--color-ink)' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedTieSlotIds((prev) =>
                              prev.includes(slot.slotId)
                                ? prev.filter((id) => id !== slot.slotId)
                                : prev.length < neededFromTied
                                ? [...prev, slot.slotId]
                                : [...prev.slice(1), slot.slotId]
                            )
                          }
                        />
                        {slot.label}
                      </span>
                      <span className="num" style={{ fontWeight: 800, color: 'var(--color-accent)' }}>
                        {formatScoreHalfPoints(slot.scoreHalfPoints, useDevanagariNumerals)} pts
                      </span>
                    </label>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--color-rule)', paddingTop: '12px' }}>
                {onRunTieBreakerQuestionNow && (
                  <button
                    type="button"
                    className="tool-btn accent"
                    data-testid="tie-run-question-now-btn"
                    onClick={onRunTieBreakerQuestionNow}
                    style={{ justifyContent: 'center', padding: '10px 14px' }}
                  >
                    ⚡ Run Sudden-Death Tie-Breaker Question Now
                  </button>
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  {onParkTieBreakerForLater && (
                    <button
                      type="button"
                      className="tool-btn"
                      data-testid="tie-park-later-btn"
                      onClick={onParkTieBreakerForLater}
                    >
                      📌 Park Tie-Breaker for Later
                    </button>
                  )}
                  {onResolveTieBreakerManually && (
                    <button
                      type="button"
                      className="tool-btn success"
                      data-testid="tie-confirm-manual-btn"
                      disabled={!canConfirmManual}
                      onClick={() => onResolveTieBreakerManually(selectedTieSlotIds)}
                    >
                      ✓ Confirm {selectedTieSlotIds.length}/{neededFromTied} Advancing Team(s)
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </ModalDialog>

      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
});
