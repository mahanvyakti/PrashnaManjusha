import type {
  AudienceScreenMode,
  AttemptOutcome,
  EliminationRuleType,
  LanguageCode,
  LanguageDisplayMode,
  LiveCommandRequest,
  LiveCommandResponse,
  LocalizedText,
  PublicAudienceProjection,
  PublicBrandingConfig,
  PublicTeamBadge,
  QuestionLifecyclePhase,
  QuestionTypeId,
  QuizDomainEventEnvelope,
  QuizEventType,
  QuizLifecycleStatus,
  RoundLifecycleStatus,
  RoundScoringRules,
  TimerStatus,
  TurnMode,
} from '@quiz/contracts';
import {
  computeEventHash,
  verifyEventHashChain,
} from '../hash-chain/HashChainVerifier';
import {
  clampWagerStakeHalfPoints,
  computeLeaderboardProjection,
  evaluateQuestionAttempt,
  evaluateRoundElimination,
  halfPointsToDisplayPoints,
} from '../scoring/ScoringEvaluator';
import { getQuestionPlugin } from '../plugins/QuestionPluginRegistry';

export { verifyEventHashChain };

export interface LiveQuestionSnapshot {
  quizQuestionId: string;
  typeId: QuestionTypeId;
  isWager: boolean;
  isReserve?: boolean;
  category: string;
  difficulty: string;
  tags: string[];
  internalNotes?: string;
  source?: string;
  defaultTimeMs?: number;
  config: Record<string, any>;
}

export interface ActiveQuestionRuntimeState {
  quizQuestionId: string;
  phase: QuestionLifecyclePhase;
  assignedTeamId?: string;
  attemptSeq: number;
  bounceIndex: number;
  revealedOptionCount: number;
  revealedProgressiveStep: number;
  wagerLockedHalfPoints?: number;
  provisionalResponse?: Record<string, any>;
  confirmedResponse?: Record<string, any>;
  attemptedTeamIds: string[];
  lockedOutTeamIds: string[];
  timer: {
    visible: boolean;
    status: TimerStatus;
    totalMs: number;
    remainingMs: number;
  };
  revealResult?: {
    outcome: AttemptOutcome;
    correctAnswerDisplay: unknown;
    scoreDeltaHalfPoints: number;
    scoreDeltaPts: number;
  };
  rapidFireState?: {
    teamId: string;
    totalDurationMs: number;
    remainingMs: number;
    queueItemIndices: number[];
    activeItemIndex: number;
    recordedByIndex: Record<number, { status: 'CORRECT' | 'WRONG' | 'PASSED'; spokenText?: string }>;
  };
}

export interface UndoStackFrame {
  eventSeq: number;
  eventType: QuizEventType;
  description: string;
  wasAudienceRevealed: boolean;
  previousStateSnapshot: Omit<LiveQuizState, 'events' | 'undoStack' | 'redoStack' | 'processedCommandIds'>;
}

export interface LiveQuizState {
  quizId: string;
  isPracticeMode: boolean;
  quizStatus: QuizLifecycleStatus;
  roundId: string;
  roundStatus: RoundLifecycleStatus;
  turnMode: TurnMode;
  bounceEnabled: boolean;
  maxBounces: number;
  buzzerLockoutEnabled: boolean;
  roundScoringRules: RoundScoringRules;
  teamsInDrawOrder: string[];
  teamStatuses: Record<string, 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN' | 'DISQUALIFIED'>;
  teamBadges: Record<string, PublicTeamBadge>;
  teamScoresHalf: Record<string, number>;
  roundScoresHalf: Record<string, Record<string, number>>;
  primaryTurnPointerIndex: number;
  questionsById: Record<string, LiveQuestionSnapshot>;
  questionOrderIds: string[];
  reserveQuestionIds: string[];
  skippedQuestionIds: string[];
  activeQuestion?: ActiveQuestionRuntimeState;
  screenMode: AudienceScreenMode;
  audienceHoldActive: boolean;
  spoilerGuardActive: boolean;
  theme: 'DARK' | 'LIGHT';
  languageDisplayMode: LanguageDisplayMode;
  languages: LanguageCode[];
  branding: PublicBrandingConfig;
  lastSeq: number;
  events: QuizDomainEventEnvelope[];
  processedCommandIds: Record<string, { seq: number; eventId: string; eventHash: string }>;
  undoStack: UndoStackFrame[];
  redoStack: UndoStackFrame[];
  privateNotes: Array<{ targetObjectId: string; noteText: string; seq: number }>;
  eliminationReview?: {
    roundId: string;
    ruleType: EliminationRuleType;
    targetCount: number;
    proposedAdvancingTeamIds: string[];
    proposedEliminatedTeamIds: string[];
    cutOffScoreHalf: number;
    cutOffTieTeamIds: string[];
    requiresTieBreaker: boolean;
    canAnnounceImmediately: boolean;
  };
}

export interface CreateInitialLiveQuizStateParams {
  quizId: string;
  teamsInDrawOrder: string[];
  roundId: string;
  questions: LiveQuestionSnapshot[];
  isPracticeMode?: boolean;
  turnMode?: TurnMode;
  bounceEnabled?: boolean;
  maxBounces?: number;
  buzzerLockoutEnabled?: boolean;
  roundScoringRules?: Partial<RoundScoringRules>;
}

const DEFAULT_BRANDING: PublicBrandingConfig = {
  productName: { en: 'PrashnaManjusha', mr: 'प्रश्नमंजुषा', hi: 'प्रश्नमंजुषा' },
  schoolName: { en: 'Z.P. High School, Parbhani', mr: 'जि.प. हायस्कूल, परभणी' },
  eventTitle: { en: 'Annual GK Quiz 2026', mr: 'वार्षिक सामान्य ज्ञान प्रश्नमंजुषा २०२६' },
  primaryColorHex: '#1E293B',
  accentColorHex: '#F59E0B',
  backgroundColorHex: '#0F172A',
  textColorHex: '#F8FAFC',
  sponsorLogoAssetIds: [],
  theme: 'DARK',
  useDevanagariNumerals: false,
};

export function createInitialLiveQuizState(params: CreateInitialLiveQuizStateParams): LiveQuizState {
  const teamScoresHalf: Record<string, number> = {};
  const teamStatuses: Record<string, 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN' | 'DISQUALIFIED'> = {};
  const teamBadges: Record<string, PublicTeamBadge> = {};
  const safePalette = ['#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4', '#F97316', '#14B8A6'];
  const shapes: PublicTeamBadge['shapeName'][] = [
    'CIRCLE',
    'TRIANGLE',
    'SQUARE',
    'DIAMOND',
    'HEXAGON',
    'STAR',
    'SHIELD',
    'OCTAGON',
  ];

  params.teamsInDrawOrder.forEach((teamId, idx) => {
    teamScoresHalf[teamId] = 0;
    teamStatuses[teamId] = 'ACTIVE';
    teamBadges[teamId] = {
      teamId,
      name: `Team ${idx + 1}`,
      buzzerNumber: idx + 1,
      colorHex: safePalette[idx % safePalette.length],
      shapeName: shapes[idx % shapes.length],
    };
  });

  const questionsById: Record<string, LiveQuestionSnapshot> = {};
  const questionOrderIds: string[] = [];
  const reserveQuestionIds: string[] = [];

  for (const q of params.questions) {
    questionsById[q.quizQuestionId] = q;
    if (q.isReserve) {
      reserveQuestionIds.push(q.quizQuestionId);
    } else {
      questionOrderIds.push(q.quizQuestionId);
    }
  }

  return {
    quizId: params.quizId,
    isPracticeMode: params.isPracticeMode ?? false,
    quizStatus: 'LIVE_RUNNING',
    roundId: params.roundId,
    roundStatus: 'IN_PROGRESS',
    turnMode: params.turnMode ?? 'TURN_BASED',
    bounceEnabled: params.bounceEnabled ?? false,
    maxBounces: params.maxBounces ?? Math.max(0, params.teamsInDrawOrder.length - 1),
    buzzerLockoutEnabled: params.buzzerLockoutEnabled ?? true,
    roundScoringRules: {
      basePointsHalf: 20, // 10 pts
      negativePointsHalf: 0,
      applyNegativeOnTimeout: false,
      speedBonusMaxHalf: 0,
      partialCreditFraction: 0.5,
      bounceMultiplier: 1.0,
      allowHalfPoints: false,
      scoreFloorZero: false,
      ...params.roundScoringRules,
    },
    teamsInDrawOrder: [...params.teamsInDrawOrder],
    teamStatuses,
    teamBadges,
    teamScoresHalf,
    roundScoresHalf: { [params.roundId]: { ...teamScoresHalf } },
    primaryTurnPointerIndex: 0,
    questionsById,
    questionOrderIds,
    reserveQuestionIds,
    skippedQuestionIds: [],
    screenMode: 'WELCOME',
    audienceHoldActive: false,
    spoilerGuardActive: false,
    theme: 'DARK',
    languageDisplayMode: 'SINGLE',
    languages: ['mr', 'en'],
    branding: DEFAULT_BRANDING,
    lastSeq: 0,
    events: [],
    processedCommandIds: {},
    undoStack: [],
    redoStack: [],
    privateNotes: [],
  };
}

function cloneCoreState(
  state: LiveQuizState
): Omit<LiveQuizState, 'events' | 'undoStack' | 'redoStack' | 'processedCommandIds'> {
  const { events, undoStack, redoStack, processedCommandIds, ...rest } = state;
  return JSON.parse(JSON.stringify(rest));
}

function getActiveTeamsInOrder(state: LiveQuizState): string[] {
  return state.teamsInDrawOrder.filter((id) => state.teamStatuses[id] === 'ACTIVE');
}

function isCommandLegalForQuestionPhase(
  commandType: string,
  phase: QuestionLifecyclePhase | undefined,
  question: LiveQuestionSnapshot | undefined
): boolean {
  const effectivePhase = phase ?? 'QUEUED';
  switch (commandType) {
    case 'OpenWagerCollection':
      return effectivePhase === 'QUEUED' && Boolean(question?.isWager);
    case 'LockWagerStake':
      return effectivePhase === 'WAGER_COLLECTION';
    case 'ShowQuestion':
      return (effectivePhase === 'QUEUED' && !question?.isWager) || effectivePhase === 'WAGER_COLLECTION';
    case 'RevealNextOptionOrStep':
    case 'RevealAllOptions':
      return (
        effectivePhase === 'SHOWN' ||
        effectivePhase === 'OPTIONS_REVEALING' ||
        effectivePhase === 'AWAITING_ANSWER'
      );
    case 'StartOrResumeTimer':
    case 'PauseTimer':
    case 'AdjustTimer':
    case 'ResetTimer':
    case 'ExpireTimer':
      return (
        effectivePhase === 'SHOWN' ||
        effectivePhase === 'OPTIONS_REVEALING' ||
        effectivePhase === 'AWAITING_ANSWER' ||
        effectivePhase === 'ANSWER_SELECTED'
      );
    case 'TapBuzzerTeam':
    case 'SelectActiveTeam':
      return (
        effectivePhase === 'SHOWN' ||
        effectivePhase === 'OPTIONS_REVEALING' ||
        effectivePhase === 'AWAITING_ANSWER'
      );
    case 'SelectProvisionalAnswer':
      return (
        effectivePhase === 'SHOWN' ||
        effectivePhase === 'OPTIONS_REVEALING' ||
        effectivePhase === 'AWAITING_ANSWER' ||
        effectivePhase === 'ANSWER_SELECTED'
      );
    case 'ClearProvisionalAnswer':
      return effectivePhase === 'ANSWER_SELECTED';
    case 'ConfirmAnswer':
    case 'ConfirmAndRevealAnswer': {
      if (effectivePhase === 'ANSWER_SELECTED') return true;
      // Judged types allow direct mark from AWAITING_ANSWER / SHOWN if judgment is supplied in payload
      if (effectivePhase === 'AWAITING_ANSWER' && question) {
        const plugin = getQuestionPlugin(question.typeId);
        return plugin.captureMode === 'JUDGED';
      }
      return false;
    }
    case 'MarkTimedOut':
      return effectivePhase === 'AWAITING_ANSWER' || effectivePhase === 'ANSWER_SELECTED' || effectivePhase === 'SHOWN' || effectivePhase === 'OPTIONS_REVEALING';
    case 'RevealAnswerAndScore':
      return effectivePhase === 'CONFIRMED';
    case 'TriggerBounceOrReopen':
    case 'ReopenBuzzers':
      return effectivePhase === 'REVEALED';
    case 'CloseQuestionNoBuzz':
      return effectivePhase === 'SHOWN' || effectivePhase === 'OPTIONS_REVEALING' || effectivePhase === 'AWAITING_ANSWER';
    case 'ShowExplanation':
      return effectivePhase === 'REVEALED';
    case 'CloseQuestion':
      return effectivePhase === 'REVEALED' || effectivePhase === 'EXPLANATION_SHOWN';
    case 'SkipQuestion':
    case 'SwapQuestionWithReserve':
      return (
        effectivePhase === 'QUEUED' ||
        effectivePhase === 'WAGER_COLLECTION' ||
        effectivePhase === 'SHOWN' ||
        effectivePhase === 'OPTIONS_REVEALING' ||
        effectivePhase === 'AWAITING_ANSWER'
      );
    default:
      return true;
  }
}

export interface ExecuteCommandContext {
  actorRole?: 'ADMIN' | 'CONDUCTOR' | 'SCORER' | 'SYSTEM';
  actorName?: string;
  deviceId?: string;
  nowIso?: string;
  monotonicMs?: number;
}

export function executeLiveCommand(
  currentState: LiveQuizState,
  command: LiveCommandRequest<string, any>,
  ctx: ExecuteCommandContext = {}
): { nextState: LiveQuizState; response: LiveCommandResponse; committedEvent?: QuizDomainEventEnvelope } {
  // 1. Idempotency Check (FR-F-003, EARS-F-002, EC-01)
  const existingCmd = currentState.processedCommandIds[command.commandId];
  if (existingCmd) {
    return {
      nextState: currentState,
      response: {
        ok: true,
        statusCode: 200,
        idempotentReplay: true,
        committedSeq: existingCmd.seq,
        eventId: existingCmd.eventId,
        eventHash: existingCmd.eventHash,
        backupSyncState: 'SYNCED',
      },
    };
  }

  // 2. Optimistic Concurrency Sequence Guard
  if (command.expectedSeq !== currentState.lastSeq) {
    return {
      nextState: currentState,
      response: {
        ok: false,
        statusCode: 409,
        errorCode: 'ERR_SEQ_MISMATCH',
        message: {
          en: `Expected seq ${command.expectedSeq} does not match current seq ${currentState.lastSeq}.`,
        },
        currentSeq: currentState.lastSeq,
      },
    };
  }

  const targetQId =
    (command.payload?.quizQuestionId as string | undefined) ??
    currentState.activeQuestion?.quizQuestionId;
  const targetQuestion = targetQId ? currentState.questionsById[targetQId] : undefined;
  const currentPhase =
    currentState.activeQuestion?.quizQuestionId === targetQId
      ? currentState.activeQuestion?.phase
      : 'QUEUED';

  // 3. Legal State Machine Transition Check (FR-F-002, EARS-F-001)
  if (!isCommandLegalForQuestionPhase(command.commandType, currentPhase, targetQuestion)) {
    return {
      nextState: currentState,
      response: {
        ok: false,
        statusCode: 422,
        errorCode: 'ERR_ILLEGAL_TRANSITION',
        message: {
          en: `Command '${command.commandType}' is illegal in question phase '${currentPhase}'.`,
        },
        currentSeq: currentState.lastSeq,
      },
    };
  }

  if (command.commandType === 'UndoLastAction' && currentState.undoStack.length === 0) {
    return {
      nextState: currentState,
      response: {
        ok: false,
        statusCode: 422,
        errorCode: 'ERR_ILLEGAL_TRANSITION',
        message: { en: 'No action available to undo.' },
        currentSeq: currentState.lastSeq,
      },
    };
  }

  if (command.commandType === 'RedoLastAction' && currentState.redoStack.length === 0) {
    return {
      nextState: currentState,
      response: {
        ok: false,
        statusCode: 422,
        errorCode: 'ERR_ILLEGAL_TRANSITION',
        message: { en: 'No action available to redo.' },
        currentSeq: currentState.lastSeq,
      },
    };
  }

  // Snapshot before mutation for Undo stack
  const preMutationSnapshot = cloneCoreState(currentState);
  const wasAudienceRevealed =
    currentState.activeQuestion?.phase === 'REVEALED' ||
    currentState.activeQuestion?.phase === 'EXPLANATION_SHOWN';

  const nextCore = cloneCoreState(currentState);
  let eventType: QuizEventType = 'QuestionShown';
  let eventPayload: Record<string, unknown> = { ...command.payload };
  let summaryText: LocalizedText = { en: `Executed ${command.commandType}` };
  let pushToUndoStack = true;

  const activeTeams = getActiveTeamsInOrder(currentState);
  const defaultTurnTeamId =
    activeTeams[currentState.primaryTurnPointerIndex % Math.max(1, activeTeams.length)];

  switch (command.commandType) {
    case 'DisplayRoundSeating': {
      nextCore.roundStatus = 'SEATING_AND_DRAW_ORDER';
      nextCore.screenMode = 'ROUND_SEATING_ORDER';
      eventType = 'RoundSeatingDisplayed';
      eventPayload = { roundId: nextCore.roundId, orderedParticipatingTeamIds: activeTeams };
      summaryText = { en: 'Displayed round seating and draw order' };
      break;
    }

    case 'ShowRoundIntro': {
      nextCore.roundStatus = 'ROUND_INTRO';
      nextCore.screenMode = 'ROUND_INTRO';
      eventType = 'RoundIntroShown';
      summaryText = { en: 'Shown round introduction' };
      break;
    }

    case 'StartRound': {
      nextCore.roundStatus = 'IN_PROGRESS';
      nextCore.primaryTurnPointerIndex = 0; // D7: Restart in draw order each round
      eventType = 'RoundStarted';
      summaryText = { en: 'Round started' };
      break;
    }

    case 'OpenWagerCollection': {
      if (!targetQuestion) break;
      const assignedTeamId = command.payload.teamId ?? defaultTurnTeamId;
      nextCore.activeQuestion = {
        quizQuestionId: targetQuestion.quizQuestionId,
        phase: 'WAGER_COLLECTION',
        assignedTeamId,
        attemptSeq: 1,
        bounceIndex: 0,
        revealedOptionCount: 0,
        revealedProgressiveStep: 0,
        attemptedTeamIds: [],
        lockedOutTeamIds: [],
        timer: {
          visible: Boolean(targetQuestion.defaultTimeMs),
          status: 'IDLE',
          totalMs: targetQuestion.defaultTimeMs ?? 30_000,
          remainingMs: targetQuestion.defaultTimeMs ?? 30_000,
        },
      };
      nextCore.screenMode = 'WAGER_COLLECTION';
      eventType = 'WagerCollectionOpened';
      summaryText = { en: `Opened wager collection for ${assignedTeamId}` };
      break;
    }

    case 'LockWagerStake': {
      if (!nextCore.activeQuestion || !targetQuestion) break;
      const teamId = nextCore.activeQuestion.assignedTeamId ?? defaultTurnTeamId;
      const requestedStakeHalf = Number(command.payload.stakePts ?? 0) * 2;
      const minStakeHalf = Number(targetQuestion.config.minStakePts ?? 0) * 2;
      const maxStakeHalf = Number(targetQuestion.config.maxStakePts ?? 1000) * 2;
      const clampedHalf = clampWagerStakeHalfPoints({
        requestedStakeHalf,
        minStakeHalf,
        maxStakeHalf,
        currentTeamScoreHalf: nextCore.teamScoresHalf[teamId] ?? 0,
      });
      nextCore.activeQuestion.wagerLockedHalfPoints = clampedHalf;
      nextCore.activeQuestion.phase = 'SHOWN';
      nextCore.screenMode = 'QUESTION_STAGE';
      eventType = 'WagerStakeLocked';
      eventPayload = {
        quizQuestionId: targetQuestion.quizQuestionId,
        teamId,
        wagerHalfPoints: clampedHalf,
      };
      summaryText = { en: `Locked wager of ${clampedHalf / 2} pts for ${teamId}` };
      break;
    }

    case 'ShowQuestion': {
      if (!targetQuestion) break;
      const assignedTeamId =
        nextCore.turnMode === 'TURN_BASED'
          ? (command.payload.teamId ?? defaultTurnTeamId)
          : undefined;
      nextCore.activeQuestion = {
        quizQuestionId: targetQuestion.quizQuestionId,
        phase: 'SHOWN',
        assignedTeamId,
        attemptSeq: 1,
        bounceIndex: 0,
        revealedOptionCount: 0,
        revealedProgressiveStep: 1,
        wagerLockedHalfPoints: nextCore.activeQuestion?.wagerLockedHalfPoints,
        attemptedTeamIds: [],
        lockedOutTeamIds: [],
        timer: {
          visible: Boolean(targetQuestion.defaultTimeMs),
          status: 'IDLE',
          totalMs: targetQuestion.defaultTimeMs ?? 30_000,
          remainingMs: targetQuestion.defaultTimeMs ?? 30_000,
        },
      };
      nextCore.screenMode = 'QUESTION_STAGE';
      nextCore.spoilerGuardActive = false;
      eventType = 'QuestionShown';
      summaryText = { en: `Shown question ${targetQuestion.quizQuestionId}` };
      break;
    }

    case 'RevealNextOptionOrStep': {
      if (!nextCore.activeQuestion || !targetQuestion) break;
      const opts = targetQuestion.config.options;
      if (Array.isArray(opts) && nextCore.activeQuestion.revealedOptionCount < opts.length) {
        nextCore.activeQuestion.revealedOptionCount += 1;
        nextCore.activeQuestion.phase =
          nextCore.activeQuestion.revealedOptionCount >= opts.length
            ? 'AWAITING_ANSWER'
            : 'OPTIONS_REVEALING';
      } else {
        nextCore.activeQuestion.revealedProgressiveStep += 1;
        nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      }
      eventType = 'OptionOrClueRevealed';
      summaryText = { en: 'Revealed next option or clue step' };
      break;
    }

    case 'RevealAllOptions': {
      if (!nextCore.activeQuestion || !targetQuestion) break;
      const totalOpts = Array.isArray(targetQuestion.config.options)
        ? targetQuestion.config.options.length
        : 0;
      nextCore.activeQuestion.revealedOptionCount = totalOpts;
      nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      eventType = 'AllOptionsRevealed';
      eventPayload = { quizQuestionId: targetQuestion.quizQuestionId, totalOptions: totalOpts };
      summaryText = { en: `Revealed all ${totalOpts} options` };
      break;
    }

    case 'StartOrResumeTimer': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.timer.status = 'RUNNING';
      nextCore.activeQuestion.timer.visible = true;
      if (nextCore.activeQuestion.phase === 'SHOWN' || nextCore.activeQuestion.phase === 'OPTIONS_REVEALING') {
        nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      }
      eventType = 'TimerStarted';
      summaryText = { en: 'Started countdown timer' };
      break;
    }

    case 'PauseTimer': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.timer.status = 'PAUSED';
      if (typeof command.payload.remainingMs === 'number') {
        nextCore.activeQuestion.timer.remainingMs = command.payload.remainingMs;
      }
      eventType = 'TimerPaused';
      summaryText = { en: 'Paused countdown timer' };
      break;
    }

    case 'ExpireTimer': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.timer.status = 'EXPIRED';
      nextCore.activeQuestion.timer.remainingMs = 0;
      eventType = 'TimerExpired';
      eventPayload = {
        quizQuestionId: nextCore.activeQuestion.quizQuestionId,
        hadProvisionalSelection: Boolean(nextCore.activeQuestion.provisionalResponse),
      };
      summaryText = { en: 'Timer expired' };
      break;
    }

    case 'TapBuzzerTeam':
    case 'SelectActiveTeam': {
      if (!nextCore.activeQuestion) break;
      const tappedTeamId = String(command.payload.teamId);
      if (
        nextCore.buzzerLockoutEnabled &&
        nextCore.activeQuestion.lockedOutTeamIds.includes(tappedTeamId)
      ) {
        return {
          nextState: currentState,
          response: {
            ok: false,
            statusCode: 422,
            errorCode: 'ERR_ILLEGAL_TRANSITION',
            message: { en: `Team ${tappedTeamId} is locked out on this question.` },
            currentSeq: currentState.lastSeq,
          },
        };
      }
      nextCore.activeQuestion.assignedTeamId = tappedTeamId;
      // FR-F-031: Tapping a team freezes option reveal and timer
      if (nextCore.activeQuestion.timer.status === 'RUNNING') {
        nextCore.activeQuestion.timer.status = 'PAUSED';
      }
      nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      eventType = 'ActiveTeamSelectedOrOverridden';
      summaryText = { en: `Selected active team ${tappedTeamId}` };
      break;
    }

    case 'SelectProvisionalAnswer': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.provisionalResponse = command.payload.response;
      nextCore.activeQuestion.phase = 'ANSWER_SELECTED';
      eventType = 'AnswerSelectionChanged';
      summaryText = { en: 'Selected provisional answer (neutral highlight)' };
      break;
    }

    case 'ClearProvisionalAnswer': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.provisionalResponse = undefined;
      nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      eventType = 'AnswerSelectionCleared';
      summaryText = { en: 'Cleared provisional answer selection' };
      break;
    }

    case 'ConfirmAnswer': {
      if (!nextCore.activeQuestion) break;
      const responseToLock =
        command.payload.response ?? nextCore.activeQuestion.provisionalResponse ?? {};
      nextCore.activeQuestion.confirmedResponse = responseToLock;
      nextCore.activeQuestion.provisionalResponse = responseToLock;
      nextCore.activeQuestion.phase = 'CONFIRMED';
      if (nextCore.activeQuestion.timer.status === 'RUNNING') {
        nextCore.activeQuestion.timer.status = 'PAUSED';
      }
      eventType = 'AttemptConfirmed';
      summaryText = { en: 'Confirmed and locked team answer' };
      break;
    }

    case 'ConfirmAndRevealAnswer':
    case 'RevealAnswerAndScore': {
      if (!nextCore.activeQuestion || !targetQuestion) break;
      const lockedResponse =
        command.payload.response ??
        nextCore.activeQuestion.confirmedResponse ??
        nextCore.activeQuestion.provisionalResponse ??
        {};
      nextCore.activeQuestion.confirmedResponse = lockedResponse;
      nextCore.activeQuestion.provisionalResponse = lockedResponse;

      const answeringTeamId =
        nextCore.activeQuestion.assignedTeamId ?? defaultTurnTeamId ?? currentState.teamsInDrawOrder[0];

      const evalResult = evaluateQuestionAttempt({
        typeId: targetQuestion.typeId,
        config: targetQuestion.config,
        response: lockedResponse,
        roundRules: nextCore.roundScoringRules,
        attemptContext: {
          isBounce: nextCore.activeQuestion.bounceIndex > 0,
          bounceIndex: nextCore.activeQuestion.bounceIndex,
          currentTeamScoreHalf: nextCore.teamScoresHalf[answeringTeamId] ?? 0,
          remainingTimeMs: nextCore.activeQuestion.timer.remainingMs,
          totalTimeMs: nextCore.activeQuestion.timer.totalMs,
          progressiveStepIndex: nextCore.activeQuestion.revealedProgressiveStep,
          wagerAmountHalfPoints: nextCore.activeQuestion.wagerLockedHalfPoints,
        },
      });

      if (evalResult.closestNumberAwardsByTeamHalf) {
        for (const [tId, deltaHalf] of Object.entries(evalResult.closestNumberAwardsByTeamHalf)) {
          nextCore.teamScoresHalf[tId] = (nextCore.teamScoresHalf[tId] ?? 0) + deltaHalf;
        }
      } else if (answeringTeamId) {
        nextCore.teamScoresHalf[answeringTeamId] = evalResult.newTeamTotalHalfPoints;
        if (!nextCore.activeQuestion.attemptedTeamIds.includes(answeringTeamId)) {
          nextCore.activeQuestion.attemptedTeamIds.push(answeringTeamId);
        }
        if (
          (evalResult.outcome === 'WRONG' || evalResult.outcome === 'PASSED') &&
          nextCore.turnMode === 'BUZZER' &&
          nextCore.buzzerLockoutEnabled
        ) {
          if (!nextCore.activeQuestion.lockedOutTeamIds.includes(answeringTeamId)) {
            nextCore.activeQuestion.lockedOutTeamIds.push(answeringTeamId);
          }
        }
      }

      nextCore.activeQuestion.phase = 'REVEALED';
      nextCore.activeQuestion.revealResult = {
        outcome: evalResult.outcome,
        correctAnswerDisplay:
          targetQuestion.config.correctOptionId ??
          targetQuestion.config.correctOptionIds ??
          targetQuestion.config.correctValue ??
          targetQuestion.config.acceptedAnswers ??
          targetQuestion.config.modelAnswer ??
          targetQuestion.config.answer ??
          targetQuestion.config.targetNumber,
        scoreDeltaHalfPoints: evalResult.awardedHalfPoints,
        scoreDeltaPts: evalResult.awardedDisplayPoints,
      };

      eventType = 'AttemptRevealedAndScored';
      eventPayload = {
        quizQuestionId: targetQuestion.quizQuestionId,
        teamId: answeringTeamId,
        outcome: evalResult.outcome,
        deltaHalfPoints: evalResult.awardedHalfPoints,
      };
      summaryText = {
        en: `Revealed result (${evalResult.outcome}): ${evalResult.awardedDisplayPoints >= 0 ? '+' : ''}${evalResult.awardedDisplayPoints} pts for ${answeringTeamId}`,
      };
      break;
    }

    case 'MarkTimedOut': {
      if (!nextCore.activeQuestion || !targetQuestion) break;
      const answeringTeamId =
        nextCore.activeQuestion.assignedTeamId ?? defaultTurnTeamId ?? currentState.teamsInDrawOrder[0];
      const evalResult = evaluateQuestionAttempt({
        typeId: targetQuestion.typeId,
        config: targetQuestion.config,
        response: { timedOut: true },
        roundRules: nextCore.roundScoringRules,
        attemptContext: {
          isBounce: nextCore.activeQuestion.bounceIndex > 0,
          bounceIndex: nextCore.activeQuestion.bounceIndex,
          currentTeamScoreHalf: nextCore.teamScoresHalf[answeringTeamId] ?? 0,
        },
      });
      if (answeringTeamId) {
        nextCore.teamScoresHalf[answeringTeamId] = evalResult.newTeamTotalHalfPoints;
        if (!nextCore.activeQuestion.attemptedTeamIds.includes(answeringTeamId)) {
          nextCore.activeQuestion.attemptedTeamIds.push(answeringTeamId);
        }
      }
      nextCore.activeQuestion.phase = 'REVEALED';
      nextCore.activeQuestion.revealResult = {
        outcome: 'TIMED_OUT',
        correctAnswerDisplay: null,
        scoreDeltaHalfPoints: evalResult.awardedHalfPoints,
        scoreDeltaPts: evalResult.awardedDisplayPoints,
      };
      eventType = 'AttemptMarkedTimedOut';
      summaryText = { en: `Marked attempt timed out for ${answeringTeamId}` };
      break;
    }

    case 'TriggerBounceOrReopen': {
      if (!nextCore.activeQuestion) break;
      const currentTeam = nextCore.activeQuestion.assignedTeamId;
      const currentIdx = currentTeam ? activeTeams.indexOf(currentTeam) : 0;
      let nextBounceTeam: string | undefined;

      for (let offset = 1; offset < activeTeams.length; offset++) {
        const candidate = activeTeams[(currentIdx + offset) % activeTeams.length];
        if (!nextCore.activeQuestion.attemptedTeamIds.includes(candidate)) {
          nextBounceTeam = candidate;
          break;
        }
      }

      if (
        !nextBounceTeam ||
        nextCore.activeQuestion.bounceIndex >= nextCore.maxBounces
      ) {
        return {
          nextState: currentState,
          response: {
            ok: false,
            statusCode: 422,
            errorCode: 'ERR_ILLEGAL_TRANSITION',
            message: { en: 'No eligible teams remaining for bounce.' },
            currentSeq: currentState.lastSeq,
          },
        };
      }

      nextCore.activeQuestion.assignedTeamId = nextBounceTeam;
      nextCore.activeQuestion.bounceIndex += 1;
      nextCore.activeQuestion.attemptSeq += 1;
      nextCore.activeQuestion.provisionalResponse = undefined;
      nextCore.activeQuestion.confirmedResponse = undefined;
      nextCore.activeQuestion.revealResult = undefined;
      nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      // [UNRESOLVED-01] Fresh bounce timer
      nextCore.activeQuestion.timer.remainingMs = 15_000;
      nextCore.activeQuestion.timer.totalMs = 15_000;
      nextCore.activeQuestion.timer.status = 'IDLE';

      eventType = 'QuestionBouncedToNextTeam';
      eventPayload = {
        quizQuestionId: nextCore.activeQuestion.quizQuestionId,
        fromTeamId: currentTeam,
        toTeamId: nextBounceTeam,
        bounceIndex: nextCore.activeQuestion.bounceIndex,
      };
      summaryText = { en: `Question bounced from ${currentTeam} to ${nextBounceTeam}` };
      break;
    }

    case 'ReopenBuzzers': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.assignedTeamId = undefined;
      nextCore.activeQuestion.attemptSeq += 1;
      nextCore.activeQuestion.provisionalResponse = undefined;
      nextCore.activeQuestion.confirmedResponse = undefined;
      nextCore.activeQuestion.revealResult = undefined;
      nextCore.activeQuestion.phase = 'AWAITING_ANSWER';
      eventType = 'BuzzersReopened';
      summaryText = { en: 'Reopened buzzers for remaining teams' };
      break;
    }

    case 'ShowExplanation': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.phase = 'EXPLANATION_SHOWN';
      eventType = 'QuestionExplanationShown';
      summaryText = { en: 'Displayed question explanation' };
      break;
    }

    case 'CloseQuestion':
    case 'CloseQuestionNoBuzz': {
      if (!nextCore.activeQuestion) break;
      nextCore.activeQuestion.phase = 'CLOSED';
      // FR-RD-001: In turn-based rounds, rotation pointer advances by exactly 1 per NEW question regardless of bounces!
      if (nextCore.turnMode === 'TURN_BASED' && activeTeams.length > 0) {
        nextCore.primaryTurnPointerIndex =
          (nextCore.primaryTurnPointerIndex + 1) % activeTeams.length;
      }
      eventType =
        command.commandType === 'CloseQuestionNoBuzz' ? 'QuestionClosedNoBuzz' : 'QuestionClosed';
      eventPayload = {
        quizQuestionId: nextCore.activeQuestion.quizQuestionId,
        nextTurnPointerIndex: nextCore.primaryTurnPointerIndex,
      };
      summaryText = { en: 'Closed question and advanced turn pointer' };
      break;
    }

    case 'StartRapidFireBurst': {
      if (!targetQuestion) break;
      const teamId = command.payload.teamId ?? defaultTurnTeamId;
      const items = Array.isArray(targetQuestion.config.items) ? targetQuestion.config.items : [];
      const durationMs = Number(targetQuestion.config.burstDurationSec ?? 60) * 1000;
      nextCore.activeQuestion = {
        quizQuestionId: targetQuestion.quizQuestionId,
        phase: 'AWAITING_ANSWER',
        assignedTeamId: teamId,
        attemptSeq: 1,
        bounceIndex: 0,
        revealedOptionCount: 0,
        revealedProgressiveStep: 1,
        attemptedTeamIds: [teamId],
        lockedOutTeamIds: [],
        timer: {
          visible: true,
          status: 'RUNNING',
          totalMs: durationMs,
          remainingMs: durationMs,
        },
        rapidFireState: {
          teamId,
          totalDurationMs: durationMs,
          remainingMs: durationMs,
          queueItemIndices: items.map((_: any, idx: number) => idx),
          activeItemIndex: 0,
          recordedByIndex: {},
        },
      };
      nextCore.screenMode = 'QUESTION_STAGE';
      eventType = 'RapidFireBurstStarted';
      summaryText = { en: `Started Rapid Fire burst for ${teamId}` };
      break;
    }

    case 'RecordRapidFireItem': {
      const rf = nextCore.activeQuestion?.rapidFireState;
      if (!rf || !targetQuestion) break;
      const itemIndex = Number(command.payload.itemIndex ?? rf.activeItemIndex);
      const status = command.payload.status as 'CORRECT' | 'WRONG' | 'PASSED';
      if (typeof command.payload.remainingMs === 'number') {
        rf.remainingMs = command.payload.remainingMs;
        nextCore.activeQuestion!.timer.remainingMs = command.payload.remainingMs;
      }
      rf.recordedByIndex[itemIndex] = {
        status,
        spokenText: command.payload.spokenText,
      };
      // Remove current item from front of queue; if PASSED and cyclePassedItems !== false, push to tail
      rf.queueItemIndices = rf.queueItemIndices.filter((idx) => idx !== itemIndex);
      if (status === 'PASSED' && targetQuestion.config.cyclePassedItems !== false) {
        rf.queueItemIndices.push(itemIndex);
      }
      if (rf.queueItemIndices.length > 0) {
        rf.activeItemIndex = rf.queueItemIndices[0];
      }
      eventType = 'RapidFireItemRecorded';
      summaryText = { en: `Recorded Rapid Fire item ${itemIndex + 1} as ${status}` };
      break;
    }

    case 'CompleteRapidFireBurst': {
      const rf = nextCore.activeQuestion?.rapidFireState;
      if (!rf || !targetQuestion || !nextCore.activeQuestion) break;
      const subAttempts = Object.values(rf.recordedByIndex);
      const evalResult = evaluateQuestionAttempt({
        typeId: 'RAPID_FIRE',
        config: targetQuestion.config,
        response: { subAttempts },
        roundRules: nextCore.roundScoringRules,
        attemptContext: {
          isBounce: false,
          bounceIndex: 0,
          currentTeamScoreHalf: nextCore.teamScoresHalf[rf.teamId] ?? 0,
        },
      });
      nextCore.teamScoresHalf[rf.teamId] = evalResult.newTeamTotalHalfPoints;
      nextCore.activeQuestion.phase = 'REVEALED';
      nextCore.activeQuestion.timer.status = 'EXPIRED';
      nextCore.activeQuestion.revealResult = {
        outcome: evalResult.outcome,
        correctAnswerDisplay: targetQuestion.config.items,
        scoreDeltaHalfPoints: evalResult.awardedHalfPoints,
        scoreDeltaPts: evalResult.awardedDisplayPoints,
      };
      eventType = 'RapidFireBurstCompleted';
      summaryText = {
        en: `Completed Rapid Fire burst for ${rf.teamId}: ${evalResult.awardedDisplayPoints} pts`,
      };
      break;
    }

    case 'AdjustManualScore': {
      const teamId = String(command.payload.teamId);
      const deltaHalf = Number(command.payload.deltaPts ?? 0) * 2;
      nextCore.teamScoresHalf[teamId] = (nextCore.teamScoresHalf[teamId] ?? 0) + deltaHalf;
      eventType = 'ManualScoreAdjusted';
      summaryText = {
        en: `Adjusted ${teamId} score by ${deltaHalf / 2} pts (${command.reason ?? 'Manual'})`,
      };
      break;
    }

    case 'ToggleAudienceHold': {
      nextCore.audienceHoldActive = !nextCore.audienceHoldActive;
      nextCore.screenMode = nextCore.audienceHoldActive ? 'HOLD_BLANK' : 'QUESTION_STAGE';
      eventType = 'AudienceHoldToggled';
      summaryText = { en: `Audience hold screen ${nextCore.audienceHoldActive ? 'ON' : 'OFF'}` };
      break;
    }

    case 'ReleaseAudienceScreen': {
      nextCore.spoilerGuardActive = false;
      nextCore.screenMode = 'QUESTION_STAGE';
      eventType = 'AudienceSpoilerGuardReleased';
      pushToUndoStack = false;
      summaryText = { en: 'Released Audience spoiler-guard screen' };
      break;
    }

    case 'OpenEliminationReview': {
      const ruleType = (command.payload.ruleType as EliminationRuleType) ?? 'TOP_N_ADVANCE';
      const targetCount = Number(command.payload.targetCount ?? 4);
      const standings = computeLeaderboardProjection(
        nextCore.teamsInDrawOrder.map((tId) => ({
          teamId: tId,
          scoreHalf: nextCore.teamScoresHalf[tId] ?? 0,
          status: nextCore.teamStatuses[tId],
        }))
      );
      const review = evaluateRoundElimination({ ruleType, targetCount, standings });
      nextCore.roundStatus = 'ELIMINATION_REVIEW';
      nextCore.eliminationReview = {
        roundId: nextCore.roundId,
        ruleType,
        targetCount,
        ...review,
      };
      eventType = 'EliminationReviewOpened';
      summaryText = { en: 'Opened Elimination Review screen for Conductor' };
      break;
    }

    case 'AnnounceEliminations': {
      if (nextCore.eliminationReview?.requiresTieBreaker && !command.payload.forceAnnounce) {
        return {
          nextState: currentState,
          response: {
            ok: false,
            statusCode: 422,
            errorCode: 'ERR_ILLEGAL_TRANSITION',
            message: { en: 'Cut-off tie must be resolved before announcing eliminations (T-14).' },
            currentSeq: currentState.lastSeq,
          },
        };
      }
      const eliminatedIds: string[] =
        command.payload.eliminatedTeamIds ??
        nextCore.eliminationReview?.proposedEliminatedTeamIds ??
        [];
      for (const tId of eliminatedIds) {
        nextCore.teamStatuses[tId] = 'ELIMINATED';
      }
      nextCore.screenMode = 'ELIMINATION_ANNOUNCEMENT';
      eventType = 'EliminationsAnnounced';
      summaryText = { en: 'Announced round eliminations on Audience screen' };
      break;
    }

    case 'UndoLastAction': {
      pushToUndoStack = false;
      const frame = currentState.undoStack[currentState.undoStack.length - 1];
      const liveRapidFireRemainingMs = currentState.activeQuestion?.rapidFireState?.remainingMs;

      Object.assign(nextCore, JSON.parse(JSON.stringify(frame.previousStateSnapshot)));

      // Gap 6 / EARS-F-010: Undoing a mark mid-Rapid-Fire burst must NOT pause or rewind the live burst clock!
      if (
        frame.eventType === 'RapidFireItemRecorded' &&
        nextCore.activeQuestion?.rapidFireState &&
        typeof liveRapidFireRemainingMs === 'number'
      ) {
        nextCore.activeQuestion.rapidFireState.remainingMs = liveRapidFireRemainingMs;
        nextCore.activeQuestion.timer.remainingMs = liveRapidFireRemainingMs;
        nextCore.activeQuestion.timer.status = 'RUNNING';
      }

      // FR-U-013 / EC-15 / AC-06: Undoing after the audience has seen the revealed answer activates SPOILER_GUARD_HOLD
      if (frame.wasAudienceRevealed) {
        nextCore.spoilerGuardActive = true;
        nextCore.screenMode = 'SPOILER_GUARD_HOLD';
      }

      eventType = 'ActionUndone';
      eventPayload = {
        targetEventSeq: frame.eventSeq,
        targetEventType: frame.eventType,
        neutralScreenTriggered: frame.wasAudienceRevealed,
      };
      summaryText = { en: `Undid action: ${frame.description}` };
      break;
    }

    case 'RedoLastAction': {
      pushToUndoStack = false;
      const redoFrame = currentState.redoStack[currentState.redoStack.length - 1];
      Object.assign(nextCore, JSON.parse(JSON.stringify(redoFrame.previousStateSnapshot)));
      eventType = 'ActionRedone';
      eventPayload = { undoneEventSeq: redoFrame.eventSeq };
      summaryText = { en: `Redid action: ${redoFrame.description}` };
      break;
    }

    default: {
      summaryText = { en: `Executed ${command.commandType}` };
      break;
    }
  }

  // 4. Construct Immutable Hash-Chained Event Envelope (EARS-X-003)
  const newSeq = currentState.lastSeq + 1;
  const prevHash =
    currentState.events.length > 0
      ? currentState.events[currentState.events.length - 1].eventHash
      : 'GENESIS';
  const eventId = `evt-${currentState.quizId}-${newSeq}`;

  const envelopeWithoutHash = {
    eventId,
    quizId: currentState.quizId,
    seq: newSeq,
    eventType,
    schemaVersion: 1 as const,
    occurredAtIso: ctx.nowIso ?? new Date().toISOString(),
    monotonicMs: ctx.monotonicMs ?? newSeq * 100,
    actorRole: ctx.actorRole ?? 'CONDUCTOR',
    actorName: ctx.actorName ?? 'Conductor',
    deviceId: ctx.deviceId ?? 'HOST_LOCAL',
    commandId: command.commandId,
    correlationQuestionId: targetQId,
    correlationRoundId: currentState.roundId,
    correlationTeamId: nextCore.activeQuestion?.assignedTeamId,
    reason: command.reason,
    payload: eventPayload,
    summaryText,
    prevHash,
  };

  const eventHash = computeEventHash(envelopeWithoutHash);
  const fullEvent: QuizDomainEventEnvelope = {
    ...envelopeWithoutHash,
    eventHash,
  };

  // 5. Update Undo / Redo Stacks
  let nextUndoStack = [...currentState.undoStack];
  let nextRedoStack = [...currentState.redoStack];

  if (command.commandType === 'UndoLastAction') {
    const popped = nextUndoStack.pop()!;
    nextRedoStack.push({
      eventSeq: newSeq,
      eventType: popped.eventType,
      description: popped.description,
      wasAudienceRevealed,
      previousStateSnapshot: preMutationSnapshot,
    });
  } else if (command.commandType === 'RedoLastAction') {
    const poppedRedo = nextRedoStack.pop()!;
    nextUndoStack.push({
      eventSeq: newSeq,
      eventType: poppedRedo.eventType,
      description: poppedRedo.description,
      wasAudienceRevealed,
      previousStateSnapshot: preMutationSnapshot,
    });
  } else if (pushToUndoStack) {
    nextUndoStack.push({
      eventSeq: newSeq,
      eventType,
      description: summaryText.en ?? command.commandType,
      wasAudienceRevealed:
        nextCore.activeQuestion?.phase === 'REVEALED' ||
        nextCore.activeQuestion?.phase === 'EXPLANATION_SHOWN',
      previousStateSnapshot: preMutationSnapshot,
    });
    if (nextUndoStack.length > 100) {
      nextUndoStack = nextUndoStack.slice(nextUndoStack.length - 100);
    }
    nextRedoStack = [];
  }

  const nextState: LiveQuizState = {
    ...nextCore,
    lastSeq: newSeq,
    events: [...currentState.events, fullEvent],
    processedCommandIds: {
      ...currentState.processedCommandIds,
      [command.commandId]: { seq: newSeq, eventId, eventHash },
    },
    undoStack: nextUndoStack,
    redoStack: nextRedoStack,
  };

  return {
    nextState,
    committedEvent: fullEvent,
    response: {
      ok: true,
      statusCode: 200,
      idempotentReplay: false,
      committedSeq: newSeq,
      eventId,
      eventHash,
      backupSyncState: 'SYNCED',
    },
  };
}

export class SecretLeakSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecretLeakSecurityError';
  }
}

/**
 * Runtime automated security gate (NFR-064, EARS-R-005, FR-F-050):
 * Verifies that PublicAudienceProjection NEVER contains unrevealed answers, explanations, or internal metadata.
 */
export function assertNoSecretLeak(
  publicProjection: PublicAudienceProjection,
  activeQuestionSnapshot?: LiveQuestionSnapshot
): void {
  if (!activeQuestionSnapshot || !publicProjection.activeQuestionStage) return;
  const phase = publicProjection.activeQuestionStage.phase;
  const serialized = JSON.stringify(publicProjection);

  // 1. Internal-only metadata must NEVER appear on Audience screen in ANY phase (FR-B-001, AC-08)
  if (activeQuestionSnapshot.category && serialized.includes(activeQuestionSnapshot.category)) {
    throw new SecretLeakSecurityError(
      `SECURITY VIOLATION: Internal category '${activeQuestionSnapshot.category}' leaked to Audience projection.`
    );
  }
  if (activeQuestionSnapshot.difficulty && serialized.includes(activeQuestionSnapshot.difficulty)) {
    throw new SecretLeakSecurityError(
      `SECURITY VIOLATION: Internal difficulty '${activeQuestionSnapshot.difficulty}' leaked to Audience projection.`
    );
  }
  for (const tag of activeQuestionSnapshot.tags ?? []) {
    if (tag && serialized.includes(tag)) {
      throw new SecretLeakSecurityError(
        `SECURITY VIOLATION: Internal tag '${tag}' leaked to Audience projection.`
      );
    }
  }

  // 2. Explanation must NEVER appear before EXPLANATION_SHOWN (FR-F-050, AC-09)
  if (phase !== 'EXPLANATION_SHOWN') {
    const exp = activeQuestionSnapshot.config.explanation as LocalizedText | undefined;
    for (const lang of ['mr', 'hi', 'en'] as const) {
      const expText = exp?.[lang];
      if (expText && expText.length > 3 && serialized.includes(expText)) {
        throw new SecretLeakSecurityError(
          `SECURITY VIOLATION: Unrevealed explanation (${lang}) leaked to Audience projection during phase ${phase}.`
        );
      }
    }
  }

  // 3. Correct answer key field must NEVER appear before REVEALED (FR-F-050, AC-09)
  if (phase !== 'REVEALED' && phase !== 'EXPLANATION_SHOWN') {
    if (publicProjection.activeQuestionStage.revealResult !== undefined) {
      throw new SecretLeakSecurityError(
        `SECURITY VIOLATION: revealResult present in Audience projection during phase ${phase}.`
      );
    }
    const stagePayloadObj = publicProjection.activeQuestionStage.stagePayload as Record<string, any> | undefined;
    if (
      stagePayloadObj &&
      ('correctOptionId' in stagePayloadObj ||
        'correctOptionIds' in stagePayloadObj ||
        'acceptedAnswers' in stagePayloadObj ||
        'oddItemId' in stagePayloadObj ||
        'targetNumber' in stagePayloadObj)
    ) {
      throw new SecretLeakSecurityError(
        `SECURITY VIOLATION: Secret answer key property leaked into stagePayload during phase ${phase}.`
      );
    }
  }
}

/**
 * Pure allowlist projector producing PublicAudienceProjection (EARS-R-005, FR-F-050).
 */
export function projectPublicAudienceState(state: LiveQuizState): PublicAudienceProjection {
  const rankedStandings = computeLeaderboardProjection(
    state.teamsInDrawOrder.map((teamId) => ({
      teamId,
      scoreHalf: state.teamScoresHalf[teamId] ?? 0,
      status: state.teamStatuses[teamId],
    }))
  );

  const leaderboardEntries = rankedStandings.map((r) => ({
    rank: r.rank,
    teamId: r.teamId,
    team: state.teamBadges[r.teamId],
    totalScoreHalf: r.scoreHalf,
    totalScorePts: r.scoreDisplayPts,
    status: r.status,
  }));

  const activeQ = state.activeQuestion;
  const qSnapshot = activeQ ? state.questionsById[activeQ.quizQuestionId] : undefined;

  let activeQuestionStage: PublicAudienceProjection['activeQuestionStage'] | undefined;

  if (activeQ && qSnapshot && !state.spoilerGuardActive && !state.audienceHoldActive) {
    const plugin = getQuestionPlugin(qSnapshot.typeId);
    const stagePayload = plugin.projectPublicStage({
      config: qSnapshot.config,
      phase: activeQ.phase,
      revealedOptionCount: activeQ.revealedOptionCount,
      revealedProgressiveStep: activeQ.revealedProgressiveStep,
      provisionalResponse: activeQ.provisionalResponse,
    });

    const isRevealedOrExplanation =
      activeQ.phase === 'REVEALED' || activeQ.phase === 'EXPLANATION_SHOWN';

    activeQuestionStage = {
      quizQuestionId: activeQ.quizQuestionId,
      typeId: qSnapshot.typeId,
      phase: activeQ.phase,
      languageDisplayMode: state.languageDisplayMode,
      languages: state.languages,
      promptText:
        activeQ.phase === 'WAGER_COLLECTION'
          ? undefined
          : (qSnapshot.config.prompt ?? qSnapshot.config.statement),
      wagerPrompt: qSnapshot.isWager
        ? {
            categoryHint: qSnapshot.config.wagerCategoryHint ?? { en: 'Place Your Wager' },
            minStakePts: Number(qSnapshot.config.minStakePts ?? 0),
            maxStakePts: Number(qSnapshot.config.maxStakePts ?? 100),
            lockedStakePts:
              activeQ.wagerLockedHalfPoints !== undefined
                ? halfPointsToDisplayPoints(activeQ.wagerLockedHalfPoints)
                : undefined,
          }
        : undefined,
      activeTeamTile: activeQ.assignedTeamId
        ? state.teamBadges[activeQ.assignedTeamId]
        : undefined,
      attemptedTeamIds: [...activeQ.attemptedTeamIds],
      lockedOutTeamIds: [...activeQ.lockedOutTeamIds],
      timer: { ...activeQ.timer },
      stagePayload,
      revealResult:
        isRevealedOrExplanation && activeQ.revealResult
          ? {
              outcome: activeQ.revealResult.outcome,
              correctAnswerDisplay: activeQ.revealResult.correctAnswerDisplay,
              scoreDeltaPts: activeQ.revealResult.scoreDeltaPts,
            }
          : undefined,
      explanationText:
        activeQ.phase === 'EXPLANATION_SHOWN'
          ? (qSnapshot.config.explanation as LocalizedText | undefined)
          : undefined,
    };
  }

  let effectiveScreenMode: AudienceScreenMode = state.screenMode;
  if (state.audienceHoldActive) {
    effectiveScreenMode = 'HOLD_BLANK';
  } else if (state.spoilerGuardActive) {
    effectiveScreenMode = 'SPOILER_GUARD_HOLD';
  }

  const projection: PublicAudienceProjection = {
    quizId: state.quizId,
    seq: state.lastSeq,
    screenMode: effectiveScreenMode,
    isPracticeMode: state.isPracticeMode,
    theme: state.theme,
    branding: state.branding,
    footer: {
      visible: true,
      eventTitle: state.branding.eventTitle,
      roundLabel: { en: `Round ${state.roundId}` },
      questionProgressLabel: activeQ
        ? `Q ${state.questionOrderIds.indexOf(activeQ.quizQuestionId) + 1} of ${state.questionOrderIds.length}`
        : undefined,
    },
    seatingOrderTeams:
      effectiveScreenMode === 'ROUND_SEATING_ORDER'
        ? getActiveTeamsInOrder(state).map((id) => state.teamBadges[id])
        : undefined,
    activeQuestionStage,
    leaderboard: {
      visible: true,
      entries: leaderboardEntries,
    },
  };

  assertNoSecretLeak(projection, qSnapshot);
  return projection;
}
