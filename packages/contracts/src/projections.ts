import type {
  AttemptOutcome,
  BuzzerState,
  LanguageCode,
  LanguageDisplayMode,
  LocalizedText,
  PublicBrandingConfig,
  PublicTeamBadge,
  QuestionLifecyclePhase,
  QuestionTypeId,
  QuizStageBranding,
  StageTemplateConfig,
  TimerStatus,
} from './models';
import type { BackupSyncState } from './commands';
import type { QuizDomainEventEnvelope } from './events';

export type AudienceScreenMode =
  | 'WELCOME'
  | 'TEAM_DRAW'
  | 'ROUND_SEATING_ORDER'
  | 'STAGE_SEATING'
  | 'RULES_DISPLAY'
  | 'ROUND_INTRO'
  | 'SUBROUND_INTRO'
  | 'WAGER_COLLECTION'
  | 'QUESTION_STAGE'
  | 'LEADERBOARD_INTERSTITIAL'
  | 'SCORESHEET_MATRIX'
  | 'ROUND_SUMMARY'
  | 'ELIMINATION_ANNOUNCEMENT'
  | 'FINAL_PODIUM'
  | 'TOURNAMENT_BRACKET'
  | 'BRACKET_DRAW_LIVE'
  | 'QUIZ_WRAPPED_SHOWCASE'
  | 'HOLD_BLANK'
  | 'PAUSED'
  | 'RECOVERY_WAIT'
  | 'SPOILER_GUARD_HOLD';

export interface LeaderboardEntryProjection {
  rank: number;
  teamId: string;
  team: PublicTeamBadge;
  totalScoreHalf: number;
  totalScorePts: number;
  lastDeltaPts?: number;
  roundScoresPts?: Record<string, number>;
  status: 'ACTIVE' | 'ELIMINATED' | 'WITHDRAWN' | 'DISQUALIFIED';
}

export interface PublicAudienceProjection {
  quizId: string;
  seq: number;
  screenMode: AudienceScreenMode;
  isPracticeMode: boolean;
  theme?: 'DARK' | 'LIGHT';
  branding?: PublicBrandingConfig;
  stageTemplate?: StageTemplateConfig;
  stageBranding?: QuizStageBranding;
  buzzerState?: BuzzerState;
  footer?: {
    visible: boolean;
    eventTitle: LocalizedText;
    roundLabel: LocalizedText;
    questionProgressLabel?: string;
  };
  currentRoundTitle?: LocalizedText;
  currentRoundIndex?: number;
  currentSubroundIndex?: number;
  totalSubroundsInMatch?: number;
  currentSubroundTitle?: LocalizedText;
  currentQuestionInSubround?: number;
  totalQuestionsInSubround?: number;
  currentQuestionIndex?: number;
  totalQuestionsInRound?: number;
  timerStatus?: TimerStatus;
  timerRemainingMs?: number;
  timerTotalDurationMs?: number;
  seatingOrderTeams?: PublicTeamBadge[];
  rulesView?: {
    scope: 'QUIZ' | 'ROUND' | 'MATCH' | 'SUBROUND';
    title: LocalizedText;
    body: LocalizedText;
  };
  subroundIntroView?: {
    roundTitle: LocalizedText;
    matchTitle: string;
    subroundIndex: number;
    totalSubrounds: number;
    subroundTitle: LocalizedText;
    mode: 'PASS_BOUNCE' | 'DIRECT_ONLY' | 'RAPID_FIRE' | 'BUZZER';
    directPts: number;
    passPts: number;
    wrongPenaltyPts: number;
    timerSec: number;
    questionCount: number;
    rules?: LocalizedText;
    upcomingRoadmap?: Array<{
      index: number;
      title: LocalizedText;
      mode: string;
      questionCount: number;
      status: 'DONE' | 'CURRENT' | 'UPCOMING';
    }>;
  };
  questionStage?: any;
  activeQuestionStage?: {
    quizQuestionId: string;
    typeId: QuestionTypeId;
    phase: QuestionLifecyclePhase;
    languageDisplayMode: LanguageDisplayMode;
    languages: LanguageCode[];
    promptText?: LocalizedText;
    wagerPrompt?: {
      categoryHint: LocalizedText;
      minStakePts: number;
      maxStakePts: number;
      lockedStakePts?: number;
    };
    activeTeamTile?: PublicTeamBadge;
    attemptedTeamIds: string[];
    lockedOutTeamIds: string[];
    timer: {
      visible: boolean;
      status: TimerStatus;
      totalMs: number;
      remainingMs: number;
    };
    stagePayload: unknown;
    revealResult?: {
      outcome: AttemptOutcome;
      correctAnswerDisplay: unknown;
      scoreDeltaPts: number;
    };
    explanationText?: LocalizedText;
  };
  leaderboard?: any;
  lastScoreEvent?: {
    teamId: string;
    teamLabel: string;
    deltaHalfPoints: number;
    newTotalHalfPoints: number;
    outcome: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'NO_ANSWER';
    isPassed: boolean;
    ruleLabel: string;
  };
  eliminationView?: {
    advancingTeamIds: string[];
    eliminatedTeamIds: string[];
  };
  eliminationAnnouncement?: {
    roundId: string;
    advancingTeams: PublicTeamBadge[];
    eliminatedTeams: PublicTeamBadge[];
    style: 'ALL_AT_ONCE' | 'BOTTOM_UP';
  };
  finalPodium?: {
    podiumPlaces: Array<{
      rank: number;
      team: PublicTeamBadge;
      totalScorePts: number;
    }>;
    specialMentions: Array<{
      title: LocalizedText;
      team: PublicTeamBadge;
    }>;
  };
  wrappedShowcase?: {
    slideIndex: number;
    totalSlides: number;
    quizTitle: string;
    card: {
      id: string;
      eyebrow: string;
      headline: string;
      subheadline?: string;
      heroValue?: string;
      heroLabel?: string;
      accentHex?: string;
      podium?: Array<{ rank: number; teamName: string; schoolName: string; scorePts: number }>;
      stats?: Array<{ label: string; value: string; sub?: string }>;
      bars?: Array<{ label: string; value: number; max: number; display: string }>;
      badges?: string[];
      quote?: string;
    };
  };
  matrixScoresheet?: {
    mode?: 'MATCH_SUBROUNDS' | 'QUIZ_ROUNDS';
    matchId?: string;
    activeSubroundId?: string;
    completedSubroundIds?: string[];
    quizTitle: string;
    organizationName: string;
    tributeLine?: string;
    scopeLabel?: string;
    isInProgress: boolean;
    statusLabel: string;
    sheetTitle: string;
    roundHeaderLabel: string;
    turnHeaderLabel: string;
    totalRowLabel: string;
    columns: Array<{
      teamId: string;
      code: string;
      teamName: string;
      schoolName: string;
      grandTotalHalf: number;
      rank: number;
    }>;
    rounds: Array<{
      roundId: string;
      roundIndex: number;
      roundLabel: string;
      pointsPerQuestionLabel: string;
      hasAnyAttempt: boolean;
      turns: Array<{
        turnIndex: number;
        label: string;
        hasAnyAttempt: boolean;
        cellsHalf: Record<string, number | null>;
      }>;
      subtotalHalf: Record<string, number | null>;
      cumulativeRow?: {
        label: string;
        totalsHalf: Record<string, number | null>;
      };
    }>;
    tieBreakerRow?: {
      label: string;
      cellsHalf: Record<string, number | null>;
    };
    manualAdjustmentRow?: {
      label: string;
      deltasHalf: Record<string, number>;
    };
  };
  tournamentBracketView?: {
    quizTitle: string;
    isCompleted: boolean;
    rounds: Array<{
      roundId: string;
      roundIndex: number;
      roundTitle: string;
      advanceCount: number;
      isFinalRound: boolean;
      matches: Array<{
        matchId: string;
        matchIndex: number;
        title: string;
        status: 'PENDING' | 'LIVE' | 'COMPLETED';
        questionCount: number;
        slots: Array<{
          slotId: string;
          label: string;
          schoolName?: string;
          scoreHalfPoints: number;
          isAdvancing: boolean;
          isEliminated: boolean;
          isPlaceholder?: boolean;
        }>;
      }>;
    }>;
  };
  bracketDrawState?: {
    phase: 'READY' | 'ANIMATING' | 'REVEALED';
    drawNumber: number;
    seedCode: string;
    avoidSameSchoolClash: boolean;
    isSingleMatchSeatingDraw: boolean;
    revealedCount: number;
    totalToReveal: number;
    highlightSlotId?: string | null;
    poolSlots: Array<{
      slotId: string;
      slotCode: string;
      label: string;
      schoolName?: string;
      isAssigned: boolean;
    }>;
    matches: Array<{
      matchId: string;
      title: string;
      capacity: number;
      assignedSlots: Array<{
        slotId: string;
        slotCode: string;
        label: string;
        schoolName?: string;
        tableNumber: number;
        isNewlyRevealed?: boolean;
      }>;
    }>;
  };
}

export interface ScorerProjection {
  quizId: string;
  seq: number;
  leaderboard: any;
  roundWiseScoresHalf: Record<string, Record<string, number>>;
  recentAuditEvents: QuizDomainEventEnvelope[];
  canAdjustScores: boolean;
  canSeeAnswersBeforeReveal: boolean;
  currentQuestionCorrectAnswerHint?: unknown;
}

export interface PrivateConductorProjection {
  quizId: string;
  seq: number;
  activeConductorDeviceId?: string;
  backupSyncState?: BackupSyncState;
  screenMode?: AudienceScreenMode;
  isPracticeMode?: boolean;
  publicMirror?: PublicAudienceProjection;
  timerStatus?: TimerStatus;
  timerRemainingMs?: number;
  leaderboard?: any;
  lastScoreEvent?: PublicAudienceProjection['lastScoreEvent'];
  questionStage?: any;
  privateCorrectAnswerDisplay?: LocalizedText;
  privateHostNotes?: LocalizedText;
  privateHostClue?: LocalizedText;
  privateDidYouKnow?: LocalizedText;
  legalActions?: string[];
  currentQuestionPrivateInfo?: {
    quizQuestionId: string;
    typeId: QuestionTypeId;
    category: string;
    difficulty: string;
    tags: string[];
    internalNotes?: string;
    source?: string;
    correctAnswerData: unknown;
    acceptedAnswersHint?: string[];
    explanation?: LocalizedText;
    scorePreviewText: string;
  };
  undoPreviewText?: string;
  redoPreviewText?: string;
  canUndo?: boolean;
  canRedo?: boolean;
  reserveQuestionIds?: string[];
  skippedQuestionIds?: string[];
  eliminationReview?: {
    roundId: string;
    proposedAdvancingTeamIds: string[];
    proposedEliminatedTeamIds: string[];
    cutOffScorePts: number;
    cutOffTieTeamIds: string[];
    requiresTieBreaker: boolean;
  };
  auditStream?: QuizDomainEventEnvelope[];
}
