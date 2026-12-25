import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import type {
  BuzzerState,
  ConductorLayoutMode,
  LanguageCode,
  LocalizedText,
  MatchConfig,
  PublicAudienceProjection,
  PrivateConductorProjection,
  PublicQuestionStageView,
  QuestionRecord,
  QuizFixtureSlot,
  QuizStageBranding,
  RoundConfig,
  ScreenMode,
  StageTemplateConfig,
  TeamRecord,
  TimerStatus,
  TournamentConfig,
} from '@quiz/contracts';
import {
  AudienceScreenRouter,
  ModalDialog,
  ProjectorStageScaler,
  SoundManager,
  evaluateObjectiveSelection,
  isObjectiveOptionQuestion,
  resolveLocalizedText,
  resolveStageTemplate,
} from '@quiz/ui-kit';
import { createBuiltInDemoQuizSeed } from '../seed/DemoQuizSeed';
import { BackendClient, type PersistedLiveSnapshot } from './api/BackendClient';
import { computeQuizWrapped } from '../domain/WrappedAnalyticsEngine';
import { computeMatrixScoresheet } from '../domain/MatrixScoresheetEngine';
import { LiveBracketDrawModal } from './components/LiveBracketDrawModal';
import { LiveConductorView, type AttemptRecord } from './views/LiveConductorView';
import type { LanLeaseInfo, UserRole } from './views/LanSessionModal';
import type { QuizLifecycleStatus, StoredQuizRecord } from './views/QuizzesHubView';
import type { QuizBuilderTab } from './views/QuizBuilderView';
import { generateFixtureSlots, materializeQuizTeamsFromFixtures } from '../domain/FixtureSlotService';
import { appendAuditEvent, resolveOrSynthesizeAuditLog, type NewAuditEventInput, type QuizAuditEvent } from '../domain/AuditEventService';

// Code-Split Heavy Secondary Views & Modals (Strips xlsx, jszip, Print, Analytics & Builders from initial stage bundle!)
const PreFlightView = lazy(() => import('./views/PreFlightView').then((m) => ({ default: m.PreFlightView })));
const AnalyticsView = lazy(() => import('./views/AnalyticsView').then((m) => ({ default: m.AnalyticsView })));
const PrintCenterView = lazy(() => import('./views/PrintCenterView').then((m) => ({ default: m.PrintCenterView })));
const LanSessionModal = lazy(() => import('./views/LanSessionModal').then((m) => ({ default: m.LanSessionModal })));
const AudioStudioModal = lazy(() => import('./views/AudioStudioModal').then((m) => ({ default: m.AudioStudioModal })));
const StageTemplateStudioView = lazy(() => import('./views/StageTemplateStudioView').then((m) => ({ default: m.StageTemplateStudioView })));
const TournamentBracketView = lazy(() => import('./views/TournamentBracketView').then((m) => ({ default: m.TournamentBracketView })));
const TeamBuzzerView = lazy(() => import('./views/TeamBuzzerView').then((m) => ({ default: m.TeamBuzzerView })));
const TeacherTutorialModal = lazy(() => import('./views/TeacherTutorialModal').then((m) => ({ default: m.TeacherTutorialModal })));
const QuestionStudioView = lazy(() => import('./views/QuestionStudioView').then((m) => ({ default: m.QuestionStudioView })));
const QuizBuilderView = lazy(() => import('./views/QuizBuilderView').then((m) => ({ default: m.QuizBuilderView })));
const ImportExportHubView = lazy(() => import('./views/ImportExportHubView').then((m) => ({ default: m.ImportExportHubView })));
const TeamsHubView = lazy(() => import('./views/TeamsHubView').then((m) => ({ default: m.TeamsHubView })));
const QuizWrappedView = lazy(() => import('./views/QuizWrappedView').then((m) => ({ default: m.QuizWrappedView })));
const CommitteeReportsView = lazy(() => import('./views/CommitteeReportsView').then((m) => ({ default: m.CommitteeReportsView })));
const UserManualView = lazy(() => import('./views/UserManualView').then((m) => ({ default: m.UserManualView })));
const AboutAndLicenseView = lazy(() => import('./views/AboutAndLicenseView').then((m) => ({ default: m.AboutAndLicenseView })));
import type { LicenseStatusInfo } from './views/AboutAndLicenseView';
import {
  advanceRoundWinnersToNextRound,
  assignMatchSeat,
  applyBracketDrawToQuiz,
  buildDefaultSeatMap,
  buildTournamentBracketView,
  canRunPreQuizBracketDraw,
  computeMatchQuestionTurnAssignments,
  evaluateMatchCompletion,
  getMatchSubroundBuckets,
  isQuestionBuzzerInMatch,
  migrateQuizToMatchArchitecture,
  resolveEffectiveSubroundRules,
  resolveSlotDisplayLabel,
  resolveSubroundContextForQuestion,
  shuffleMatchSeats,
  type TransparentBracketDrawPlan,
} from '../domain/MatchStructureEngine';
import { RiskConfirmDialog, type RiskConfirmSpec } from './components/RiskConfirmDialog';
import { StageErrorBoundary } from './components/StageErrorBoundary';
import './app.css';

const sound = new SoundManager();
const backendClient = new BackendClient();

type AppTab =
  | 'QUIZZES'
  | 'LIVE_CONDUCTOR'
  | 'FULL_PROJECTOR'
  | 'BUZZER'
  | 'PRE_FLIGHT'
  | 'QUESTION_STUDIO'
  | 'QUESTION_BANK'
  | 'QUESTIONS'
  | 'TEAMS'
  | 'ROUNDS'
  | 'STAGE_THEMES'
  | 'TOURNAMENT'
  | 'IMPORT_BACKUP'
  | 'PRINT_CENTER'
  | 'ANALYTICS'
  | 'WRAPPED'
  | 'REPORTS'
  | 'USER_MANUAL'
  | 'ABOUT';

const VALID_TABS: readonly AppTab[] = [
  'QUIZZES',
  'LIVE_CONDUCTOR',
  'FULL_PROJECTOR',
  'BUZZER',
  'PRE_FLIGHT',
  'QUESTION_STUDIO',
  'QUESTION_BANK',
  'QUESTIONS',
  'TEAMS',
  'ROUNDS',
  'STAGE_THEMES',
  'TOURNAMENT',
  'IMPORT_BACKUP',
  'PRINT_CENTER',
  'ANALYTICS',
  'WRAPPED',
  'REPORTS',
  'USER_MANUAL',
  'ABOUT',
];

export const PrashnaManjushaApp: React.FC = () => {
  const initialSeed = useMemo(() => createBuiltInDemoQuizSeed(), []);

  // Multi-Quiz Registry (Persisted in SQLite /api/v1/quizzes)
  const defaultQuizRecord = useMemo<StoredQuizRecord>(
    () => ({
      id: initialSeed.quizId,
      title: 'वार्षिक जिल्हास्तरीय प्रश्नमंजुषा २०२६',
      organizationName: 'परभणी जिल्हा विज्ञान व साहित्य मंच',
      year: 2026,
      quizType: 'LIVE',
      status: 'LIVE',
      teams: initialSeed.teams,
      rounds: initialSeed.rounds,
      questions: initialSeed.questions,
      teamScores: { DEMO_T1: 40, DEMO_T2: 30, DEMO_T3: 20, DEMO_T4: 10, DEMO_T5: 20, DEMO_T6: 10 },
      attemptLog: [],
    }),
    [initialSeed]
  );

  const historicalDemoQuizzes = useMemo<StoredQuizRecord[]>(() => {
    const qIds = initialSeed.questions.map((q) => q.id);
    const tIds = initialSeed.teams.map((t) => t.id);

    const hist2025Attempts: AttemptRecord[] = (
      [
        { questionId: qIds[0], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 6 },
        { questionId: qIds[1], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 11 },
        { questionId: qIds[2], teamId: tIds[2], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 18 },
        { questionId: qIds[3], teamId: tIds[3], outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 9 },
        { questionId: qIds[4], teamId: tIds[4], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 7 },
        { questionId: qIds[5], teamId: tIds[5], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 24 },
        { questionId: qIds[6], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 15, isPassed: true, responseSec: 12 },
        { questionId: qIds[7], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 5 },
        { questionId: qIds[8], teamId: tIds[2], outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 14 },
        { questionId: qIds[9], teamId: tIds[3], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: true, responseSec: 27 },
        { questionId: qIds[10], teamId: tIds[4], outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 8 },
        { questionId: qIds[11], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 10 },
        { questionId: qIds[12], teamId: tIds[1], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 22 },
        { questionId: qIds[13], teamId: tIds[2], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: true, responseSec: 15 },
        { questionId: qIds[14], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 60, isPassed: false, responseSec: 9 },
        { questionId: qIds[15], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 60, isPassed: false, responseSec: 13 },
        { questionId: qIds[16], teamId: tIds[4], outcome: 'CORRECT', deltaHalfPoints: 60, isPassed: false, responseSec: 7 },
      ] as AttemptRecord[]
    ).filter((a) => Boolean(a.questionId && a.teamId));

    const hist2024Attempts: AttemptRecord[] = (
      [
        { questionId: qIds[0], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 8 },
        { questionId: qIds[1], teamId: tIds[2], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 14 },
        { questionId: qIds[2], teamId: tIds[0], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 21 },
        { questionId: qIds[3], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 10, isPassed: true, responseSec: 7 },
        { questionId: qIds[4], teamId: tIds[3], outcome: 'CORRECT', deltaHalfPoints: 20, isPassed: false, responseSec: 12 },
        { questionId: qIds[5], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 9 },
        { questionId: qIds[6], teamId: tIds[2], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: true, responseSec: 26 },
        { questionId: qIds[7], teamId: tIds[3], outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 6 },
        { questionId: qIds[8], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 15, isPassed: true, responseSec: 11 },
        { questionId: qIds[9], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 30, isPassed: false, responseSec: 16 },
        { questionId: qIds[10], teamId: tIds[2], outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 10 },
        { questionId: qIds[11], teamId: tIds[3], outcome: 'WRONG', deltaHalfPoints: 0, isPassed: false, responseSec: 29 },
        { questionId: qIds[12], teamId: tIds[1], outcome: 'CORRECT', deltaHalfPoints: 40, isPassed: false, responseSec: 8 },
        { questionId: qIds[14], teamId: tIds[0], outcome: 'CORRECT', deltaHalfPoints: 60, isPassed: false, responseSec: 12 },
      ] as AttemptRecord[]
    ).filter((a) => Boolean(a.questionId && a.teamId));

    const sumScores = (atts: AttemptRecord[]) => {
      const m: Record<string, number> = {};
      atts.forEach((a) => {
        m[a.teamId] = (m[a.teamId] || 0) + a.deltaHalfPoints;
      });
      return m;
    };

    return [
      {
        id: 'HIST_QUIZ_2025',
        title: 'जिल्हास्तरीय विज्ञान व वारसा प्रश्नमंजुषा २०२५',
        organizationName: 'परभणी जिल्हा विज्ञान व साहित्य मंच',
        year: 2025,
        quizType: 'LIVE',
        status: 'COMPLETED',
        teams: initialSeed.teams,
        rounds: initialSeed.rounds,
        questions: initialSeed.questions,
        teamScores: sumScores(hist2025Attempts),
        attemptLog: hist2025Attempts,
      },
      {
        id: 'HIST_QUIZ_2024',
        title: 'विभागीय शालेय ज्ञानस्पर्धा २०२४',
        organizationName: 'परभणी जिल्हा विज्ञान व साहित्य मंच',
        year: 2024,
        quizType: 'LIVE',
        status: 'COMPLETED',
        teams: initialSeed.teams.slice(0, 4),
        rounds: initialSeed.rounds,
        questions: initialSeed.questions,
        teamScores: sumScores(hist2024Attempts),
        attemptLog: hist2024Attempts,
      },
    ];
  }, [initialSeed]);

  const [quizzes, setQuizzes] = useState<StoredQuizRecord[]>(() => [defaultQuizRecord, ...historicalDemoQuizzes]);
  const [masterTeams, setMasterTeams] = useState<TeamRecord[]>(() => initialSeed.teams);
  const [activeQuizId, setActiveQuizId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('pm_active_quiz_id') || defaultQuizRecord.id;
    }
    return defaultQuizRecord.id;
  });
  const activeQuizIdRef = useRef(activeQuizId);
  activeQuizIdRef.current = activeQuizId;
  const [hasHydratedQuizzes, setHasHydratedQuizzes] = useState(false);
  const skipNextQuizSyncRef = useRef(true);
  const lastPersistedQuizJsonRef = useRef<Record<string, string>>({});
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('pm_sidebar_open') !== 'false';
    }
    return true;
  });

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') localStorage.setItem('pm_sidebar_open', String(next));
      return next;
    });
  };

  const [navSections, setNavSections] = useState<{ live: boolean; authoring: boolean; outputs: boolean }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('pm_nav_sections');
        if (raw) return { live: true, authoring: true, outputs: true, ...JSON.parse(raw) };
      } catch {
        // ignore invalid storage
      }
    }
    return { live: true, authoring: true, outputs: true };
  });

  const toggleNavSection = (key: 'live' | 'authoring' | 'outputs') => {
    setNavSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== 'undefined') localStorage.setItem('pm_nav_sections', JSON.stringify(next));
      return next;
    });
  };

  // Mutable Authoring Catalog State (Synced with Active Quiz)
  const [organizationName, setOrganizationName] = useState(defaultQuizRecord.organizationName);
  const [eventTitle, setEventTitle] = useState(defaultQuizRecord.title);
  const [activeQuizType, setActiveQuizType] = useState<'LIVE' | 'PRACTICE'>('LIVE');
  const [activeQuizStatus, setActiveQuizStatus] = useState<QuizLifecycleStatus>('LIVE');
  const [customStageTemplates, setCustomStageTemplates] = useState<StageTemplateConfig[]>([]);
  const [activeStageTemplateId, setActiveStageTemplateId] = useState<string>('tpl-school-classic');
  const [stageBranding, setStageBranding] = useState<QuizStageBranding>({});
  const [conductorLayout, setConductorLayout] = useState<ConductorLayoutMode>('STANDARD');
  const [soundCueToggles, setSoundCueToggles] = useState<Record<string, boolean>>({
    question_display: true,
    round_intro: true,
    round_end: true,
    option_lock: true,
    timer_tick: true,
    last_5_sec: true,
    correct_answer: true,
    wrong_answer: true,
    buzzer_hit: true,
  });
  const [tournament, setTournament] = useState<TournamentConfig>({ enabled: false, stages: [] });
  const [fixtureSlots, setFixtureSlots] = useState<QuizFixtureSlot[]>([]);
  const [quizRules, setQuizRules] = useState<LocalizedText | undefined>(undefined);
  const [rulesViewScope, setRulesViewScope] = useState<'QUIZ' | 'ROUND' | 'MATCH' | 'SUBROUND'>('ROUND');
  const [activeMatchId, setActiveMatchId] = useState<string>('');
  const [matchTieNotice, setMatchTieNotice] = useState<string | null>(null);
  const [tieBreakerModal, setTieBreakerModal] = useState<{
    roundId: string;
    matchId: string;
    matchTitle: string;
    advanceCount: number;
    guaranteedSlotIds: string[];
    tiedSlots: Array<{ slotId: string; label: string; scoreHalfPoints: number }>;
  } | null>(null);
  const [parkedTieMatchIds, setParkedTieMatchIds] = useState<string[]>([]);
  const [wrappedSlideIdx, setWrappedSlideIdx] = useState<number>(0);
  const [showLiveDrawModal, setShowLiveDrawModal] = useState<boolean>(false);
  const [bracketDrawState, setBracketDrawState] = useState<PublicAudienceProjection['bracketDrawState'] | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<RiskConfirmSpec | null>(null);
  const [buzzerState, setBuzzerState] = useState<BuzzerState>({ status: 'OPEN', lockedOutTeamIds: [] });
  const quizzesRef = useRef<StoredQuizRecord[]>(quizzes);
  quizzesRef.current = quizzes;
  const hasReceivedLiveSyncRef = useRef(false);
  const timerRunningRef = useRef(false);
  const timerDeadlineRef = useRef<number | null>(null);
  const [teams, setTeams] = useState<TeamRecord[]>(() => initialSeed.teams);
  const [rounds, setRounds] = useState<RoundConfig[]>(() => initialSeed.rounds);
  const [questions, setQuestions] = useState<QuestionRecord[]>(() => initialSeed.questions);
  const [questionLibrary, setQuestionLibrary] = useState<QuestionRecord[]>(() => initialSeed.questions);

  // Global Display & Audio Preferences
  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [audioStudioOpen, setAudioStudioOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('mr');
  const [secondaryLanguage] = useState<LanguageCode>('en');
  const [useDevanagariNumerals, setUseDevanagariNumerals] = useState(true);
  const effectiveDevanagari = language === 'en' ? false : useDevanagariNumerals;

  // Automatically keep numeral script consistent with selected display language
  useEffect(() => {
    setUseDevanagariNumerals(language !== 'en');
  }, [language]);
  const [themeMode, setThemeMode] = useState<'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT'>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('pm_theme_mode');
      if (stored === 'HIGH_CONTRAST_LIGHT' || stored === 'HIGH_CONTRAST_DARK') return stored;
    }
    return 'HIGH_CONTRAST_DARK';
  });
  const [accentTheme, setAccentTheme] = useState<'bronze' | 'mono'>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('pm_accent_theme');
      if (stored === 'bronze' || stored === 'mono') return stored;
    }
    return 'bronze';
  });
  const [washedOutSimulator, setWashedOutSimulator] = useState(false);
  const [screenMode, setScreenMode] = useState<ScreenMode>('QUESTION_STAGE');
  const [timerTotalDurationMs, setTimerTotalDurationMs] = useState(30_000);
  const [timerRemainingMs, setTimerRemainingMs] = useState(30_000);
  const [timerEndsAtEpochMs, setTimerEndsAtEpochMs] = useState<number | null>(null);
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());
  const [timerStatus, setTimerStatus] = useState<TimerStatus>('IDLE');
  const [isMuted, setIsMuted] = useState(false);
  const [audioRoutingMode, setAudioRoutingMode] = useState<'AUTO_PROJECTOR' | 'PROJECTOR_ONLY' | 'CONDUCTOR_ONLY'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('pm_audio_routing_mode');
      if (saved === 'AUTO_PROJECTOR' || saved === 'PROJECTOR_ONLY' || saved === 'CONDUCTOR_ONLY') return saved;
    }
    return 'AUTO_PROJECTOR';
  });
  const [projectorPeerLastSeenMs, setProjectorPeerLastSeenMs] = useState<number>(0);
  const [projectorAudioUnlocked, setProjectorAudioUnlocked] = useState<boolean>(false);
  const [showDidYouKnowOnAudience, setShowDidYouKnowOnAudience] = useState<boolean>(false);
  const [openEndedAnswerText, setOpenEndedAnswerText] = useState<string>('');
  const [openEndedOutcome, setOpenEndedOutcome] = useState<'CORRECT' | 'WRONG' | 'PARTIAL' | null>(null);

  // Sync data-theme and data-accent attributes to <html>
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = themeMode === 'HIGH_CONTRAST_LIGHT' ? 'light' : 'dark';
      document.documentElement.dataset.accent = accentTheme;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('pm_theme_mode', themeMode);
      localStorage.setItem('pm_accent_theme', accentTheme);
    }
  }, [themeMode, accentTheme]);

  // Tab navigation synced with URL hash and localStorage
  const resolveTab = (raw: string): AppTab | null => {
    if (raw === 'ADMIN_STUDIO' || raw === 'QUESTION_BANK' || raw === 'QUESTIONS') return 'QUESTION_STUDIO';
    if (raw === 'ROUNDS' || raw === 'TOURNAMENT') return 'QUIZZES';
    return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : null;
  };

  const getInitialTab = (): AppTab => {
    if (typeof window !== 'undefined') {
      const fromHash = resolveTab(window.location.hash.replace('#', ''));
      if (fromHash) return fromHash;
      const fromStore = resolveTab(localStorage.getItem('pm_active_tab') || '');
      if (fromStore) return fromStore;
    }
    return 'LIVE_CONDUCTOR';
  };

  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [quizBuilderInitialTab, setQuizBuilderInitialTab] = useState<QuizBuilderTab>('OVERVIEW');

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('pm_active_tab', tab);
      window.location.hash = tab;
    }
  };

  useEffect(() => {
    const onHashChange = () => {
      const resolved = resolveTab(window.location.hash.replace('#', ''));
      if (resolved) setActiveTab(resolved);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Live Quiz State
  const [teamScores, setTeamScores] = useState<Record<string, number>>({
    DEMO_T1: 40,
    DEMO_T2: 30,
    DEMO_T3: 20,
    DEMO_T4: 10,
    DEMO_T5: 20,
    DEMO_T6: 10,
  });
  const [activeTeamIdx, setActiveTeamIdx] = useState(0);
  const [passedToTeamIdx, setPassedToTeamIdx] = useState<number | null>(null);
  const passCountRef = useRef<number>(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [isSelectionLocked, setIsSelectionLocked] = useState(false);
  const [revealedPhase, setRevealedPhase] = useState<'SHOWN' | 'LOCKED' | 'REVEALED'>('SHOWN');
  const [revealedCluesCount, setRevealedCluesCount] = useState(1);
  const [revealedTiles, setRevealedTiles] = useState<number[]>([0, 4]);
  const [revealedGraphemes, setRevealedGraphemes] = useState<number[]>([]);
  const [wageredHalfPoints, setWageredHalfPoints] = useState<number | undefined>(undefined);
  const [lastScoreTransaction, setLastScoreTransaction] = useState<PublicAudienceProjection['lastScoreEvent'] | null>(null);
  const [projectorScoreBadge, setProjectorScoreBadge] = useState<PublicAudienceProjection['lastScoreEvent'] | null>(null);
  const [attemptLog, setAttemptLog] = useState<AttemptRecord[]>([]);
  const [auditLog, setAuditLog] = useState<QuizAuditEvent[]>([]);
  const [operatorName, setOperatorName] = useState<string>('Primary Conductor');

  // Backend Sync & Crash-Recovery State (Loop-safe)
  const [backendConnected, setBackendConnected] = useState(false);
  const [hasHydratedBackend, setHasHydratedBackend] = useState(false);
  const [systemInfo, setSystemInfo] = useState<{
    appVersion: string;
    schemaVersion: number;
    storageMode: string;
    isPortableMode: boolean;
    downgradeWarning: string | null;
    license: LicenseStatusInfo | null;
  } | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const lastSyncedJsonRef = useRef('');
  const isApplyingRemoteRef = useRef(false);
  const lastCatalogJsonRef = useRef('');
  const isApplyingRemoteCatalogRef = useRef(false);
  const bootSnapshotRef = useRef<PersistedLiveSnapshot | null>(null);
  const applyRemoteStateRef = useRef<((remote: PersistedLiveSnapshot) => void) | null>(null);
  const liveStageTeamsRef = useRef<TeamRecord[]>([]);

  // Question Bank Workbench State
  const [bankSearch, setBankSearch] = useState('');
  const [bankSubjectFilter, setBankSubjectFilter] = useState('ALL');
  const [bankDifficultyFilter, setBankDifficultyFilter] = useState('ALL');
  const [bankTypeFilter, setBankTypeFilter] = useState('ALL');
  const [bankSortBy, setBankSortBy] = useState<'INDEX' | 'DIFFICULTY' | 'SUBJECT'>('INDEX');
  const [bankViewMode, setBankViewMode] = useState<'GRID' | 'TABLE'>('GRID');
  const [selectedBankQuestion, setSelectedBankQuestion] = useState<QuestionRecord | null>(null);

  // Phase D: LAN Role & Lease State
  const [userRole, setUserRole] = useState<UserRole>('ADMIN');
  const [deviceName, setDeviceName] = useState('Host Console');
  const [activeLease, setActiveLease] = useState<LanLeaseInfo | null>(null);
  const [lanModalOpen, setLanModalOpen] = useState(false);

  // Heartbeat loop every 2s when this device holds the Conductor lease
  useEffect(() => {
    if (!backendConnected || !activeLease || activeLease.deviceId !== backendClient.clientId) return;
    const timer = setInterval(() => {
      fetch('/api/v1/live/lease/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: backendClient.clientId }),
      }).catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [backendConnected, activeLease]);

  const safeRoundIdx = Math.min(activeRoundIdx, Math.max(0, rounds.length - 1));
  const activeRound = rounds[safeRoundIdx] || rounds[0];

  // First-class Match-native resolution (Questions ➔ Matches ➔ Rounds ➔ Quiz)
  const activeMatch: MatchConfig | undefined = useMemo(() => {
    const matches = activeRound?.matches;
    if (!matches || matches.length === 0) return undefined;
    return matches.find((m) => m.id === activeMatchId) || matches[0];
  }, [activeRound, activeMatchId]);

  const { liveStageTeams, slotIdByTeamId } = useMemo(() => {
    const slotMap = new Map<string, string>();
    if (!activeMatch || activeMatch.participantSlotIds.length === 0) {
      const normalized = teams.map((t, idx) => {
        if (t.fixtureSlotCode) slotMap.set(t.id, `SLOT_${t.fixtureSlotCode}`);
        return { ...t, tableBadge: `Table ${idx + 1}`, seatingOrder: idx + 1 };
      });
      return { liveStageTeams: normalized, slotIdByTeamId: slotMap };
    }

    // Physical Stage Tables (Table 1..K) are strictly scoped to THIS Match!
    const seatMap = buildDefaultSeatMap(activeMatch.participantSlotIds, activeMatch.seatMapBySlot);
    const resolved: TeamRecord[] = [];
    for (let i = 0; i < activeMatch.participantSlotIds.length; i++) {
      const slotId = activeMatch.participantSlotIds[i];
      const tableNum = seatMap[slotId] ?? i + 1;
      const code = slotId.replace(/^SLOT_/, '');
      const slot = fixtureSlots.find((s) => s.slotId === slotId);
      const mapped =
        (slot?.mappedTeamId && teams.find((t) => t.id === slot.mappedTeamId)) ||
        teams.find((t) => t.fixtureSlotCode === code) ||
        teams.find((t) => t.id === slotId);

      if (mapped) {
        slotMap.set(mapped.id, slotId);
        resolved.push({
          ...mapped,
          tableBadge: `Table ${tableNum}`,
          seatingOrder: tableNum,
        });
      } else {
        // Unmapped / placeholder fixture slot (still playable on stage!)
        const placeholderId = slotId;
        slotMap.set(placeholderId, slotId);
        resolved.push({
          id: placeholderId,
          teamName: resolveSlotDisplayLabel(slotId, fixtureSlots, teams),
          schoolName: 'Pending Registration',
          tableBadge: `Table ${tableNum}`,
          seatingOrder: tableNum,
          fixtureSlotCode: code,
          members: [],
        });
      }
    }
    // Always order stage podiums left-to-right by physical Table 1..K
    resolved.sort((a, b) => (a.seatingOrder ?? 99) - (b.seatingOrder ?? 99));
    return { liveStageTeams: resolved.length > 0 ? resolved : teams, slotIdByTeamId: slotMap };
  }, [activeMatch, fixtureSlots, teams]);
  liveStageTeamsRef.current = liveStageTeams;

  // Explicit Match-level question ownership (zero runtime math slicing!)
  const roundQuestionIndices = useMemo(() => {
    const matchIds = activeMatch && activeMatch.questionIds.length > 0
      ? activeMatch.questionIds
      : activeRound?.questionIds ?? [];
    const mapped = matchIds
      .map((id) => questions.findIndex((q) => q.id === id))
      .filter((idx) => idx >= 0);
    return mapped.length > 0 ? mapped : questions.map((_, idx) => idx);
  }, [activeMatch, activeRound, questions]);
  const EMPTY_PLACEHOLDER_QUESTION: QuestionRecord = {
    id: '__EMPTY_QUIZ__',
    typeId: 'OPEN_ENDED',
    prompt: {
      mr: 'या प्रश्नमंजुषेत अद्याप प्रश्न जोडलेले नाहीत. कृपया Quizzes & Builder → Round Questions मधून प्रश्न जोडा.',
      en: 'No questions added to this quiz yet. Add questions from Quizzes & Builder → Round Questions.',
    },
    subjectTag: 'Setup',
    difficulty: 'EASY',
    options: [],
    timerDurationSeconds: 30,
    secretPayload: {
      officialAnswerDisplay: { mr: '—', en: '—' },
    },
  };
  const safeQuestionIdx = Math.min(currentQuestionIdx, Math.max(0, questions.length - 1));
  const activeQuestion: QuestionRecord = questions[safeQuestionIdx] || questions[0] || EMPTY_PLACEHOLDER_QUESTION;
  const posInRound = Math.max(0, roundQuestionIndices.indexOf(safeQuestionIdx));
  const safeTeamIdx = Math.min(activeTeamIdx, Math.max(0, liveStageTeams.length - 1));
  const activeTeamId = liveStageTeams[safeTeamIdx]?.id;
  const passedToTeamId =
    passedToTeamIdx !== null && passedToTeamIdx < liveStageTeams.length ? liveStageTeams[passedToTeamIdx]?.id : undefined;

  const activeStageTemplate = useMemo(
    () => resolveStageTemplate(activeStageTemplateId, customStageTemplates),
    [activeStageTemplateId, customStageTemplates]
  );

  // Sync template audio pack, custom cue overrides, looping beds, & per-quiz cue toggles into SoundManager
  useEffect(() => {
    sound.setAudioPack(activeStageTemplate.audioPack);
    sound.setTemplateCueOverrides(activeStageTemplate.customCueUrls);
    sound.setTimerLoopUrl(activeStageTemplate.timerLoopUrl);
    sound.setSuspenseBedUrl(activeStageTemplate.suspenseBedUrl);
    Object.entries(soundCueToggles).forEach(([cueId, enabled]) => {
      sound.setCueEnabled(cueId as any, enabled !== false);
    });
  }, [activeStageTemplate, soundCueToggles]);

  // Load saved custom stage templates & Global Question Library from SQLite on startup
  useEffect(() => {
    fetch('/api/v1/stage-templates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.templates)) {
          setCustomStageTemplates(data.templates);
        }
      })
      .catch(() => {});

    fetch('/api/v1/questions')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.questions) && data.questions.length > 0) {
          setQuestionLibrary(data.questions);
        }
      })
      .catch(() => {});
  }, []);

  // Keep Global Question Library merged with any local quiz questions when offline
  const mergedQuestionLibrary = useMemo(() => {
    const byId = new Map<string, QuestionRecord>();
    for (const q of questionLibrary) byId.set(q.id, q);
    for (const qz of quizzes) {
      for (const q of qz.questions || []) {
        if (!byId.has(q.id)) byId.set(q.id, q);
      }
    }
    for (const q of questions) {
      if (!byId.has(q.id)) byId.set(q.id, q);
    }
    return Array.from(byId.values());
  }, [questionLibrary, quizzes, questions]);

  const isProjectorTab = activeTab === 'FULL_PROJECTOR';
  const isReadOnlyReceiverTab = activeTab === 'FULL_PROJECTOR' || activeTab === 'BUZZER';
  const isReadOnlyReceiverTabRef = useRef(isReadOnlyReceiverTab);
  isReadOnlyReceiverTabRef.current = isReadOnlyReceiverTab;

  // Track whether an Audience Projector tab is currently open & alive (with self-healing seq/quiz reconciliation!)
  const [projectorPeerAlive, setProjectorPeerAlive] = useState(false);
  useEffect(() => {
    if (isProjectorTab) {
      const sendHb = () =>
        backendClient.broadcastProjectorHeartbeat({
          quizId: activeQuizIdRef.current,
          lastSeq: backendClient.getLastAppliedSeq(),
        });
      sendHb();
      const hb = setInterval(sendHb, 1500);
      const onVisOrFocus = () => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          backendClient.requestSyncFromPeers();
          sendHb();
        }
      };
      window.addEventListener('focus', onVisOrFocus);
      document.addEventListener('visibilitychange', onVisOrFocus);
      return () => {
        clearInterval(hb);
        window.removeEventListener('focus', onVisOrFocus);
        document.removeEventListener('visibilitychange', onVisOrFocus);
      };
    }
    const checker = setInterval(() => {
      setProjectorPeerAlive(Date.now() - projectorPeerLastSeenMs < 4000);
    }, 1000);
    setProjectorPeerAlive(Date.now() - projectorPeerLastSeenMs < 4000);
    return () => clearInterval(checker);
  }, [isProjectorTab, projectorPeerLastSeenMs]);

  // Single-Owner Audio Routing: prevents double-ticking / eerie audio echo across tabs
  const isThisTabAudioOwner =
    audioRoutingMode === 'PROJECTOR_ONLY'
      ? isProjectorTab
      : audioRoutingMode === 'CONDUCTOR_ONLY'
      ? !isReadOnlyReceiverTab
      : isProjectorTab || (!isReadOnlyReceiverTab && !projectorPeerAlive);
  const isThisTabAudioOwnerRef = useRef(isThisTabAudioOwner);
  isThisTabAudioOwnerRef.current = isThisTabAudioOwner;

  const executeLocalAudioCue = (cueId: string) => {
    if (cueId === '__STOP__') {
      sound.stopActiveOneShot();
      sound.stopTimerLoop();
      sound.stopSuspenseBed();
      return;
    }
    if (cueId === '__PAUSE_TIMER__') {
      sound.pauseTimerLoop();
      sound.stopSuspenseBed();
      return;
    }
    if (cueId === '__STOP_TIMER__') {
      sound.stopTimerLoop();
      sound.stopSuspenseBed();
      return;
    }
    if (cueId === 'option_lock' || cueId === 'correct_answer' || cueId === 'wrong_answer' || cueId === 'time_up') {
      sound.stopTimerLoop();
      sound.stopSuspenseBed();
    }
    sound.playCue(cueId as any);
  };

  const emitStageAudio = (cueId: string) => {
    backendClient.broadcastAudioCommand({
      id: `${backendClient.clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      cueId,
      issuedAtMs: Date.now(),
    });
    if (isThisTabAudioOwnerRef.current) {
      executeLocalAudioCue(cueId);
    }
  };

  // Auto-unlock browser audio on first pointer/key interaction on Projector tab
  useEffect(() => {
    if (!isProjectorTab || projectorAudioUnlocked || typeof window === 'undefined') return;
    const unlock = () => {
      setProjectorAudioUnlocked(true);
      try {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          ctx.resume().catch(() => {});
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isProjectorTab, projectorAudioUnlocked]);

  const latestSnapshotRef = useRef<any>(null);

  const buildSnapshotJson = (s: Record<string, any>) => JSON.stringify(s);

  const buildCatalogJson = (c: {
    organizationName: string;
    eventTitle: string;
    teams: TeamRecord[];
    rounds: RoundConfig[];
    questions: QuestionRecord[];
  }) => JSON.stringify(c);

  // Hydrate SQLite Live State & Authoring Catalog + Subscribe to Dual-Channel Sync (WebSocket + BroadcastChannel)
  useEffect(() => {
    let active = true;

    const applyRemoteState = (remote: any) => {
      isApplyingRemoteRef.current = true;
      const next = {
        activeRoundIdx: typeof remote.activeRoundIdx === 'number' ? remote.activeRoundIdx : undefined,
        activeMatchId: typeof remote.activeMatchId === 'string' ? remote.activeMatchId : undefined,
        rulesViewScope: remote.rulesViewScope as ('QUIZ' | 'ROUND' | 'MATCH') | undefined,
        currentQuestionIdx: typeof remote.currentQuestionIdx === 'number' ? remote.currentQuestionIdx : 0,
        activeTeamIdx: typeof remote.activeTeamIdx === 'number' ? remote.activeTeamIdx : 0,
        passedToTeamIdx: remote.passedToTeamIdx !== undefined ? remote.passedToTeamIdx : null,
        screenMode: (remote.screenMode as ScreenMode) || 'QUESTION_STAGE',
        selectedOptionIds: Array.isArray(remote.selectedOptionIds) ? remote.selectedOptionIds : undefined,
        isSelectionLocked: typeof remote.isSelectionLocked === 'boolean' ? remote.isSelectionLocked : undefined,
        revealedPhase: remote.revealedPhase as 'SHOWN' | 'LOCKED' | 'REVEALED' | undefined,
        timerRemainingMs: typeof remote.timerRemainingMs === 'number' ? remote.timerRemainingMs : undefined,
        timerTotalDurationMs: typeof remote.timerTotalDurationMs === 'number' ? remote.timerTotalDurationMs : undefined,
        timerEndsAtEpochMs: remote.timerEndsAtEpochMs !== undefined ? remote.timerEndsAtEpochMs : undefined,
        timerStatus: remote.timerStatus as TimerStatus | undefined,
        audioRoutingMode: remote.audioRoutingMode as ('AUTO_PROJECTOR' | 'PROJECTOR_ONLY' | 'CONDUCTOR_ONLY') | undefined,
        showDidYouKnowOnAudience: typeof remote.showDidYouKnowOnAudience === 'boolean' ? remote.showDidYouKnowOnAudience : undefined,
        openEndedAnswerText: typeof remote.openEndedAnswerText === 'string' ? remote.openEndedAnswerText : undefined,
        openEndedOutcome: remote.openEndedOutcome !== undefined ? remote.openEndedOutcome : undefined,
        revealedCluesCount: typeof remote.revealedCluesCount === 'number' ? remote.revealedCluesCount : undefined,
        revealedTiles: Array.isArray(remote.revealedTiles) ? remote.revealedTiles : undefined,
        revealedGraphemes: Array.isArray(remote.revealedGraphemes) ? remote.revealedGraphemes : undefined,
        wageredHalfPoints: typeof remote.wageredHalfPoints === 'number' ? remote.wageredHalfPoints : undefined,
        language: remote.language as LanguageCode | undefined,
        useDevanagariNumerals: typeof remote.useDevanagariNumerals === 'boolean' ? remote.useDevanagariNumerals : undefined,
        themeMode: remote.themeMode as 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT' | undefined,
        projectorScoreBadge: remote.projectorScoreBadge !== undefined ? remote.projectorScoreBadge : undefined,
        buzzerState: remote.buzzerState as BuzzerState | undefined,
        stageTemplate: remote.stageTemplate as StageTemplateConfig | undefined,
        stageBranding: remote.stageBranding as QuizStageBranding | undefined,
        teamScores: remote.teamScores || { DEMO_T1: 40, DEMO_T2: 30, DEMO_T3: 20, DEMO_T4: 10 },
        attemptLog: Array.isArray(remote.attemptLog) ? remote.attemptLog : [],
      };
      lastSyncedJsonRef.current = buildSnapshotJson(next);
      if (next.activeRoundIdx !== undefined) setActiveRoundIdx(next.activeRoundIdx);
      if (next.activeMatchId !== undefined) setActiveMatchId(next.activeMatchId);
      if (next.rulesViewScope !== undefined) setRulesViewScope(next.rulesViewScope);
      setCurrentQuestionIdx(next.currentQuestionIdx);
      setActiveTeamIdx(next.activeTeamIdx);
      setPassedToTeamIdx(next.passedToTeamIdx);
      if (typeof remote.passCount === 'number') passCountRef.current = remote.passCount;
      setScreenMode(next.screenMode);
      if (typeof remote.wrappedSlideIdx === 'number') setWrappedSlideIdx(remote.wrappedSlideIdx);
      if (remote.bracketDrawState !== undefined) setBracketDrawState(remote.bracketDrawState);
      if (next.selectedOptionIds !== undefined) setSelectedOptionIds(next.selectedOptionIds);
      if (next.isSelectionLocked !== undefined) setIsSelectionLocked(next.isSelectionLocked);
      if (next.revealedPhase !== undefined) setRevealedPhase(next.revealedPhase);
      if (next.timerRemainingMs !== undefined) setTimerRemainingMs(next.timerRemainingMs);
      if (next.timerTotalDurationMs !== undefined) setTimerTotalDurationMs(next.timerTotalDurationMs);
      if (next.timerEndsAtEpochMs !== undefined) setTimerEndsAtEpochMs(next.timerEndsAtEpochMs);
      if (next.timerStatus !== undefined) setTimerStatus(next.timerStatus);
      if (next.audioRoutingMode !== undefined) setAudioRoutingMode(next.audioRoutingMode);
      if (next.showDidYouKnowOnAudience !== undefined) setShowDidYouKnowOnAudience(next.showDidYouKnowOnAudience);
      if (next.openEndedAnswerText !== undefined) setOpenEndedAnswerText(next.openEndedAnswerText);
      if (next.openEndedOutcome !== undefined) setOpenEndedOutcome(next.openEndedOutcome);
      if (next.revealedCluesCount !== undefined) setRevealedCluesCount(next.revealedCluesCount);
      if (next.revealedTiles !== undefined) setRevealedTiles(next.revealedTiles);
      if (next.revealedGraphemes !== undefined) setRevealedGraphemes(next.revealedGraphemes);
      if (next.wageredHalfPoints !== undefined) setWageredHalfPoints(next.wageredHalfPoints);
      if (next.language !== undefined) setLanguage(next.language);
      if (next.useDevanagariNumerals !== undefined) setUseDevanagariNumerals(next.useDevanagariNumerals);
      if (next.themeMode !== undefined) setThemeMode(next.themeMode);
      if (next.projectorScoreBadge !== undefined) setProjectorScoreBadge(next.projectorScoreBadge);
      if (next.buzzerState !== undefined) setBuzzerState(next.buzzerState);
      if (next.stageTemplate?.id) setActiveStageTemplateId(next.stageTemplate.id);
      if (next.stageBranding) setStageBranding(next.stageBranding);
      setTeamScores(next.teamScores);
      setAttemptLog(next.attemptLog);
    };
    applyRemoteStateRef.current = applyRemoteState;

    const applyRemoteCatalog = (cat: any) => {
      isApplyingRemoteCatalogRef.current = true;
      const isLegacyTwoRoundDemo =
        Array.isArray(cat.rounds) &&
        cat.rounds.length === 2 &&
        cat.rounds[0]?.id === 'DEMO_R1' &&
        cat.rounds[1]?.id === 'DEMO_R2';
      const seedMediaById = new Map(initialSeed.questions.map((sq) => [sq.id, sq.mediaAssetId]));
      const hydratedQuestions =
        Array.isArray(cat.questions) && cat.questions.length > 0
          ? cat.questions.map((q: QuestionRecord) =>
              !q.mediaAssetId && seedMediaById.get(q.id)
                ? { ...q, mediaAssetId: seedMediaById.get(q.id) }
                : q
            )
          : initialSeed.questions;
      const next = {
        organizationName: cat.organizationName || 'परभणी जिल्हा विज्ञान व साहित्य मंच',
        eventTitle: cat.eventTitle || 'वार्षिक जिल्हास्तरीय प्रश्नमंजुषा २०२६',
        teams: isLegacyTwoRoundDemo
          ? initialSeed.teams
          : Array.isArray(cat.teams) && cat.teams.length > 0
          ? cat.teams
          : initialSeed.teams,
        rounds: isLegacyTwoRoundDemo
          ? initialSeed.rounds
          : Array.isArray(cat.rounds) && cat.rounds.length > 0
          ? cat.rounds
          : initialSeed.rounds,
        questions: hydratedQuestions,
      };
      lastCatalogJsonRef.current = buildCatalogJson(next);
      setOrganizationName(next.organizationName);
      setEventTitle(next.eventTitle);
      setTeams(next.teams);
      setRounds(next.rounds);
      setQuestions(next.questions);
    };

    const prepareRecoveredSnapshot = (snap: PersistedLiveSnapshot): PersistedLiveSnapshot => {
      if (snap.timerStatus === 'RUNNING') {
        const safeRemMs = Math.max(0, typeof snap.timerRemainingMs === 'number' ? snap.timerRemainingMs : 30000);
        const remSec = Math.ceil(safeRemMs / 1000);
        setRecoveryNotice(`Live session recovered — Timer safely paused at ${remSec}s (Press Space to resume)`);
        return {
          ...snap,
          timerStatus: safeRemMs <= 0 ? 'EXPIRED' : 'PAUSED',
          timerRemainingMs: safeRemMs,
          timerEndsAtEpochMs: null,
        };
      }
      return snap;
    };

    Promise.all([
      backendClient.fetchBootstrap(),
      backendClient.fetchCatalog(),
      fetch('/api/v1/system/info').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([boot, catRes, sysRes]) => {
      if (!active) return;
      setBackendConnected(boot.connected || catRes.connected);
      if (sysRes?.ok) {
        setSystemInfo({
          appVersion: String(sysRes.appVersion || '1.0.0'),
          schemaVersion: Number(sysRes.schemaVersion || 1),
          storageMode: String(sysRes.storageMode || 'DEV'),
          isPortableMode: Boolean(sysRes.isPortableMode),
          downgradeWarning: sysRes.downgradeWarning || null,
          license: sysRes.license || null,
        });
      }
      if (boot.state && !(boot.state as { reset?: boolean }).reset) {
        const recovered = isReadOnlyReceiverTabRef.current
          ? boot.state
          : prepareRecoveredSnapshot(boot.state);
        bootSnapshotRef.current = recovered;
        if (
          !isReadOnlyReceiverTabRef.current &&
          recovered.quizId &&
          recovered.quizId === activeQuizIdRef.current
        ) {
          applyRemoteState(recovered);
        }
      }
      setHasHydratedBackend(true);
    });

    const disconnect = backendClient.connectLiveSync(
      (remote) => {
        if (!active) return;
        hasReceivedLiveSyncRef.current = true;
        if (remote?.quizId && remote.quizId !== activeQuizIdRef.current) {
          if (isReadOnlyReceiverTabRef.current) {
            const matchedQz = quizzesRef.current.find((q) => q.id === remote.quizId);
            if (matchedQz) {
              loadQuizCatalogOnly(matchedQz);
            } else {
              activeQuizIdRef.current = remote.quizId;
              setActiveQuizId(remote.quizId);
            }
          } else {
            return;
          }
        }
        applyRemoteState(remote);
      },
      (remoteCat) => {
        if (!active) return;
        if (remoteCat?.quizId && remoteCat.quizId !== activeQuizIdRef.current && !isReadOnlyReceiverTabRef.current) return;
        applyRemoteCatalog(remoteCat);
      },
      (remoteBuzzer) => {
        if (!active) return;
        setBuzzerState(remoteBuzzer);
        if (remoteBuzzer.status === 'CLAIMED' && remoteBuzzer.claimedTeamId) {
          const stageIdx = liveStageTeamsRef.current.findIndex((t) => t.id === remoteBuzzer.claimedTeamId);
          if (stageIdx >= 0) setActiveTeamIdx(stageIdx);
          if (isThisTabAudioOwnerRef.current) executeLocalAudioCue('buzzer_hit');
        }
      },
      () => {
        // Another tab (e.g. Audience Projector) just opened or focused and requested immediate full state
        if (latestSnapshotRef.current && !isReadOnlyReceiverTabRef.current) {
          backendClient.saveSnapshot(latestSnapshotRef.current, true);
        }
      },
      (hbMeta) => {
        if (!active) return;
        setProjectorPeerLastSeenMs(Date.now());
        setProjectorPeerAlive(true);
        // Self-healing closed-loop reconciliation: if Audience tab drifted behind on seq or quizId, push fresh full state immediately!
        if (!isReadOnlyReceiverTabRef.current && latestSnapshotRef.current) {
          const driftQuiz = Boolean(hbMeta?.quizId && hbMeta.quizId !== activeQuizIdRef.current);
          const driftSeq = (hbMeta?.lastSeq ?? 0) < backendClient.getCurrentSeq();
          if (driftQuiz || driftSeq) {
            backendClient.saveSnapshot(latestSnapshotRef.current, true);
          }
        }
      },
      (audioCmd) => {
        if (!active) return;
        if (isThisTabAudioOwnerRef.current) {
          executeLocalAudioCue(audioCmd.cueId);
        }
      },
      () => {
        // Full SQLite / Vault DB restore or rollback completed on server -> reload cleanly!
        window.location.reload();
      }
    );

    if (isReadOnlyReceiverTab) {
      backendClient.requestSyncFromPeers();
    }

    return () => {
      active = false;
      disconnect();
    };
  }, [initialSeed]);

  const lastStructuralSnapRef = useRef<string>('');

  // Persist & Broadcast Complete Live Snapshot to Audience Tabs & SQLite WAL
  // Timer-only ticks broadcast instantaneously via BroadcastChannel without hammering SQLite disk writes
  useEffect(() => {
    const snap = {
      quizId: activeQuizId,
      activeRoundIdx,
      activeMatchId: activeMatch?.id,
      rulesViewScope,
      currentQuestionIdx,
      activeTeamIdx,
      passedToTeamIdx,
      passCount: passCountRef.current,
      screenMode,
      wrappedSlideIdx,
      bracketDrawState,
      selectedOptionIds,
      isSelectionLocked,
      revealedPhase,
      timerRemainingMs,
      timerTotalDurationMs,
      timerEndsAtEpochMs,
      timerStatus,
      audioRoutingMode,
      showDidYouKnowOnAudience,
      openEndedAnswerText,
      openEndedOutcome,
      revealedCluesCount,
      revealedTiles,
      revealedGraphemes,
      wageredHalfPoints,
      language,
      useDevanagariNumerals,
      themeMode,
      projectorScoreBadge,
      buzzerState,
      stageTemplate: activeStageTemplate,
      stageBranding,
      teamScores,
      attemptLog,
    };
    latestSnapshotRef.current = snap;
    if (!hasHydratedBackend || !hasHydratedQuizzes || isReadOnlyReceiverTab) return;
    const nextJson = buildSnapshotJson(snap);
    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      lastSyncedJsonRef.current = nextJson;
      return;
    }
    if (nextJson === lastSyncedJsonRef.current) return;
    lastSyncedJsonRef.current = nextJson;

    const structuralKey = JSON.stringify({
      quizId: activeQuizId,
      activeRoundIdx,
      activeMatchId: activeMatch?.id,
      rulesViewScope,
      language,
      useDevanagariNumerals: effectiveDevanagari,
      currentQuestionIdx,
      activeTeamIdx,
      passedToTeamIdx,
      passCount: passCountRef.current,
      screenMode,
      wrappedSlideIdx,
      bracketDrawState,
      selectedOptionIds,
      isSelectionLocked,
      revealedPhase,
      timerStatus,
      timerTotalDurationMs,
      timerEndsAtEpochMs,
      revealedCluesCount,
      revealedTiles,
      revealedGraphemes,
      wageredHalfPoints,
      showDidYouKnowOnAudience,
      openEndedAnswerText,
      openEndedOutcome,
      buzzerState,
      projectorScoreBadge,
      themeMode,
      stageTemplateId: activeStageTemplate.id,
      stageBranding,
      teamScores,
      attemptLog,
    });
    const isTimerTickOnly = structuralKey === lastStructuralSnapRef.current;
    lastStructuralSnapRef.current = structuralKey;
    if (!isTimerTickOnly) {
      try {
        window.localStorage?.setItem('pm_crash_recovery_v1', JSON.stringify(snap));
      } catch {
        // ignore quota errors
      }
    }
    backendClient.saveSnapshot(snap, isTimerTickOnly);
  }, [
    hasHydratedBackend,
    hasHydratedQuizzes,
    isReadOnlyReceiverTab,
    activeQuizId,
    activeRoundIdx,
    activeMatch?.id,
    rulesViewScope,
    currentQuestionIdx,
    activeTeamIdx,
    passedToTeamIdx,
    screenMode,
    wrappedSlideIdx,
    bracketDrawState,
    selectedOptionIds,
    isSelectionLocked,
    revealedPhase,
    timerRemainingMs,
    timerTotalDurationMs,
    timerEndsAtEpochMs,
    timerStatus,
    audioRoutingMode,
    showDidYouKnowOnAudience,
    openEndedAnswerText,
    openEndedOutcome,
    revealedCluesCount,
    revealedTiles,
    revealedGraphemes,
    wageredHalfPoints,
    language,
    useDevanagariNumerals,
    themeMode,
    projectorScoreBadge,
    buzzerState,
    activeStageTemplate,
    stageBranding,
    teamScores,
    attemptLog,
  ]);

  // Zero-Loss Crash Recovery:
  // 1) Lightweight 1s SQLite WAL checkpoint ONLY while timerStatus === 'RUNNING' (zero UI FPS impact)
  // 2) Instant navigator.sendBeacon flush on pagehide / beforeunload / visibilitychange with exact live ms
  useEffect(() => {
    if (isReadOnlyReceiverTab || !hasHydratedBackend || !hasHydratedQuizzes) return;

    const buildExactInstantSnapshot = (): PersistedLiveSnapshot | null => {
      const cur = latestSnapshotRef.current;
      if (!cur) return null;
      if (cur.timerStatus === 'RUNNING' && typeof cur.timerEndsAtEpochMs === 'number') {
        const liveRemainingMs = Math.max(0, cur.timerEndsAtEpochMs - Date.now());
        return { ...cur, timerRemainingMs: liveRemainingMs };
      }
      return cur;
    };

    const handleUrgentFlush = () => {
      const exact = buildExactInstantSnapshot();
      if (exact) backendClient.flushSnapshotBeacon(exact);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') handleUrgentFlush();
    };

    window.addEventListener('pagehide', handleUrgentFlush);
    window.addEventListener('beforeunload', handleUrgentFlush);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let checkpointTimer: ReturnType<typeof setInterval> | null = null;
    if (timerStatus === 'RUNNING') {
      checkpointTimer = setInterval(() => {
        const exact = buildExactInstantSnapshot();
        if (exact) {
          void backendClient.saveSnapshot(exact, false);
        }
      }, 1000);
    }

    return () => {
      window.removeEventListener('pagehide', handleUrgentFlush);
      window.removeEventListener('beforeunload', handleUrgentFlush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (checkpointTimer) clearInterval(checkpointTimer);
    };
  }, [isReadOnlyReceiverTab, hasHydratedBackend, hasHydratedQuizzes, timerStatus]);

  // Persist Authoring Catalog to SQLite WAL on genuine local changes
  useEffect(() => {
    if (isReadOnlyReceiverTab) return;
    if (!hasHydratedBackend || !hasHydratedQuizzes || !backendConnected) return;
    const cat = { quizId: activeQuizId, organizationName, eventTitle, teams, rounds, questions };
    const nextJson = buildCatalogJson(cat);
    if (isApplyingRemoteCatalogRef.current) {
      isApplyingRemoteCatalogRef.current = false;
      lastCatalogJsonRef.current = nextJson;
      return;
    }
    if (nextJson === lastCatalogJsonRef.current) return;
    lastCatalogJsonRef.current = nextJson;
    backendClient.saveCatalog(cat);
  }, [hasHydratedBackend, hasHydratedQuizzes, backendConnected, activeQuizId, organizationName, eventTitle, teams, rounds, questions]);

  // Load ONLY catalog metadata/rounds/questions/teams (used on read-only Audience tab so live state is NEVER reset to Q1!)
  const loadQuizCatalogOnly = (rawQuiz: StoredQuizRecord) => {
    const q = migrateQuizToMatchArchitecture(rawQuiz, masterTeams);
    skipNextQuizSyncRef.current = true;
    setActiveQuizId(q.id);
    activeQuizIdRef.current = q.id;
    setEventTitle(q.title);
    setOrganizationName(q.organizationName);
    setActiveQuizType(q.quizType);
    setActiveQuizStatus(q.status || 'OPEN');
    setActiveStageTemplateId(q.stageTemplateId || 'tpl-school-classic');
    setStageBranding(q.stageBranding || {});
    setQuizRules(q.rules);
    setConductorLayout(q.conductorLayout || 'STANDARD');
    setSoundCueToggles({
      question_display: true,
      round_intro: true,
      round_end: true,
      option_lock: true,
      timer_tick: true,
      last_5_sec: true,
      correct_answer: true,
      wrong_answer: true,
      buzzer_hit: true,
      ...(q.soundCueToggles || {}),
    });
    setTournament(q.tournament || { enabled: false, stages: [] });
    setFixtureSlots(q.fixtureSlots || []);
    setTeams(q.teams);
    setRounds(q.rounds);
    setQuestions(q.questions);
  };

  // Multi-Quiz Persistence Helpers
  const loadQuizIntoWorkspace = (rawQuiz: StoredQuizRecord) => {
    const q = migrateQuizToMatchArchitecture(rawQuiz, masterTeams);
    timerRunningRef.current = false;
    timerDeadlineRef.current = null;
    skipNextQuizSyncRef.current = true;
    setActiveQuizId(q.id);
    activeQuizIdRef.current = q.id;
    if (typeof window !== 'undefined') localStorage.setItem('pm_active_quiz_id', q.id);
    setEventTitle(q.title);
    setOrganizationName(q.organizationName);
    setActiveQuizType(q.quizType);
    setActiveQuizStatus(q.status || 'OPEN');
    setActiveStageTemplateId(q.stageTemplateId || 'tpl-school-classic');
    setStageBranding(q.stageBranding || {});
    setQuizRules(q.rules);
    setConductorLayout(q.conductorLayout || 'STANDARD');
    setSoundCueToggles({
      question_display: true,
      round_intro: true,
      round_end: true,
      option_lock: true,
      timer_tick: true,
      last_5_sec: true,
      correct_answer: true,
      wrong_answer: true,
      buzzer_hit: true,
      ...(q.soundCueToggles || {}),
    });
    setTournament(q.tournament || { enabled: false, stages: [] });
    setFixtureSlots(q.fixtureSlots || []);
    setBuzzerState({ status: 'OPEN', lockedOutTeamIds: [] });
    setTeams(q.teams);
    setRounds(q.rounds);
    setQuestions(q.questions);
    setTeamScores(q.teamScores || {});
    setAttemptLog(q.attemptLog || []);
    // P1-21: Preserve reconstructed history for legacy quizzes so reopening doesn't wipe past attempts from Audit Ledger!
    setAuditLog(q.auditLog && q.auditLog.length > 0 ? q.auditLog : resolveOrSynthesizeAuditLog(q));
    const officialConductor = (q.officials || []).find((o) => /conductor|host|quizmaster/i.test(o.role));
    if (officialConductor?.name) setOperatorName(officialConductor.name);
    setActiveRoundIdx(0);
    const firstMatch = q.rounds?.[0]?.matches?.[0];
    setActiveMatchId(firstMatch?.id || '');
    setMatchTieNotice(null);
    const firstMatchQId = firstMatch?.questionIds?.[0] || q.rounds?.[0]?.questionIds?.[0];
    const firstQIdx = firstMatchQId ? Math.max(0, q.questions.findIndex((item) => item.id === firstMatchQId)) : 0;
    setCurrentQuestionIdx(firstQIdx);
    setActiveTeamIdx(0);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    setPassedToTeamIdx(null);
    setLastScoreTransaction(null);
    setProjectorScoreBadge(null);
    setShowDidYouKnowOnAudience(false);
    setOpenEndedAnswerText('');
    setOpenEndedOutcome(null);
    const firstQSec = q.questions?.[firstQIdx]?.timerDurationSeconds ?? q.rounds?.[0]?.timerDurationSeconds ?? 30;
    setTimerTotalDurationMs(firstQSec * 1000);
    setTimerRemainingMs(firstQSec * 1000);
    setTimerEndsAtEpochMs(null);
    const st = q.status || 'OPEN';
    setTimerStatus(st === 'PAUSED' ? 'PAUSED' : 'IDLE');
    // Always show ROUND_INTRO instead of jumping straight into QUESTION_STAGE when entering a LIVE quiz
    setScreenMode(st === 'COMPLETED' ? 'FINAL_PODIUM' : st === 'PAUSED' ? 'PAUSED' : st === 'OPEN' ? 'WELCOME' : 'ROUND_INTRO');
  };

  const persistQuizToBackend = (q: StoredQuizRecord) => {
    if (!backendConnected) return;
    fetch(`/api/v1/quizzes/${encodeURIComponent(q.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(q),
    }).catch(() => {});
  };

  const persistMasterTeamToBackend = (t: TeamRecord) => {
    if (!backendConnected) return;
    fetch(`/api/v1/teams/${encodeURIComponent(t.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(t),
    }).catch(() => {});
  };

  const upsertMasterTeam = (t: TeamRecord) => {
    const nextMaster = masterTeams.some((x) => x.id === t.id)
      ? masterTeams.map((x) => (x.id === t.id ? t : x))
      : [...masterTeams, t];
    setMasterTeams(nextMaster);
    persistMasterTeamToBackend(t);
    // P1-14: Propagate edited master team details into non-completed quizzes!
    setQuizzes((prev) =>
      prev.map((qz) => {
        if (qz.status === 'COMPLETED') return qz;
        const referenced =
          (qz.fixtureSlots || []).some((s) => s.mappedTeamId === t.id) ||
          qz.teams.some((x) => x.id === t.id);
        if (!referenced) return qz;
        const nextTeams =
          qz.fixtureSlots && qz.fixtureSlots.length > 0
            ? materializeQuizTeamsFromFixtures(qz.fixtureSlots, nextMaster, qz.teams)
            : qz.teams.map((x) => (x.id === t.id ? { ...x, ...t } : x));
        const updated = { ...qz, teams: nextTeams };
        persistQuizToBackend(updated);
        if (qz.id === activeQuizId) setTeams(nextTeams);
        return updated;
      })
    );
  };

  const deleteMasterTeam = (teamId: string) => {
    const nextMaster = masterTeams.filter((x) => x.id !== teamId);
    setMasterTeams(nextMaster);
    fetch(`/api/v1/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE' }).catch(() => {});
    // P1-14: Clear dangling mappedTeamId in non-completed quizzes (preserving COMPLETED historical quizzes!)
    setQuizzes((prev) =>
      prev.map((qz) => {
        if (qz.status === 'COMPLETED') return qz;
        const hasRef = (qz.fixtureSlots || []).some((s) => s.mappedTeamId === teamId);
        if (!hasRef) return qz;
        const nextSlots = (qz.fixtureSlots || []).map((s) =>
          s.mappedTeamId === teamId ? { ...s, mappedTeamId: undefined } : s
        );
        const nextTeams = materializeQuizTeamsFromFixtures(nextSlots, nextMaster, qz.teams);
        const updated = { ...qz, fixtureSlots: nextSlots, teams: nextTeams };
        persistQuizToBackend(updated);
        if (qz.id === activeQuizId) {
          setFixtureSlots(nextSlots);
          setTeams(nextTeams);
        }
        return updated;
      })
    );
  };

  const updateQuizTeams = (quizId: string, updater: (prev: TeamRecord[]) => TeamRecord[]) => {
    const target = quizzes.find((q) => q.id === quizId);
    if (target?.status === 'COMPLETED') return;
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== quizId || q.status === 'COMPLETED') return q;
        const nextTeams = updater(q.teams);
        const nextQuiz = { ...q, teams: nextTeams };
        persistQuizToBackend(nextQuiz);
        return nextQuiz;
      })
    );
    if (quizId === activeQuizId && activeQuizStatus !== 'COMPLETED') {
      setTeams((prev) => {
        const nextTeams = updater(prev);
        setTeamScores((scores) => {
          const copy = { ...scores };
          nextTeams.forEach((t) => {
            if (copy[t.id] === undefined) copy[t.id] = 0;
          });
          return copy;
        });
        return nextTeams;
      });
    }
  };

  const enrollTeamInQuiz = (quizId: string, team: TeamRecord) => {
    // P1-13: Route enrollment through fixtureSlots + Round 1 matches so team appears on Live Stage & survives reload!
    setQuizzes((prev) =>
      prev.map((qz) => {
        if (qz.id !== quizId || qz.status === 'COMPLETED') return qz;
        const existingSlots = qz.fixtureSlots && qz.fixtureSlots.length > 0 ? [...qz.fixtureSlots] : generateFixtureSlots(Math.max(4, qz.teams.length));
        if (existingSlots.some((s) => s.mappedTeamId === team.id)) return qz;
        let nextSlots = existingSlots;
        let nextRounds = qz.rounds;
        const emptyIdx = existingSlots.findIndex((s) => !s.mappedTeamId);
        if (emptyIdx >= 0) {
          nextSlots = existingSlots.map((s, i) => (i === emptyIdx ? { ...s, mappedTeamId: team.id } : s));
        } else {
          const grown = generateFixtureSlots(existingSlots.length + 1, existingSlots);
          const newSlot = grown[grown.length - 1];
          newSlot.mappedTeamId = team.id;
          nextSlots = grown;
          if (qz.rounds[0]?.matches && qz.rounds[0].matches.length > 0) {
            nextRounds = qz.rounds.map((r, rIdx) => {
              if (rIdx !== 0 || !r.matches) return r;
              const matches = [...r.matches];
              let minIdx = 0;
              for (let i = 1; i < matches.length; i++) {
                if (matches[i].participantSlotIds.length < matches[minIdx].participantSlotIds.length) minIdx = i;
              }
              const target = matches[minIdx];
              const ids = [...target.participantSlotIds, newSlot.slotId];
              matches[minIdx] = {
                ...target,
                participantSlotIds: ids,
                seatMapBySlot: buildDefaultSeatMap(ids, target.seatMapBySlot),
                scoresBySlot: { ...target.scoresBySlot, [newSlot.slotId]: 0 },
              };
              return { ...r, matches };
            });
          }
        }
        const nextMaster = masterTeams.some((m) => m.id === team.id) ? masterTeams : [...masterTeams, team];
        const nextTeams = materializeQuizTeamsFromFixtures(nextSlots, nextMaster, qz.teams);
        const updated = { ...qz, fixtureSlots: nextSlots, teams: nextTeams, rounds: nextRounds };
        persistQuizToBackend(updated);
        if (quizId === activeQuizId) {
          setFixtureSlots(nextSlots);
          setTeams(nextTeams);
          setRounds(nextRounds);
        }
        return updated;
      })
    );
  };

  const unenrollTeamFromQuiz = (quizId: string, teamId: string) => {
    // P1-13: Clear mappedTeamId on fixtureSlots so unenrolled team never resurrects on reload!
    setQuizzes((prev) =>
      prev.map((qz) => {
        if (qz.id !== quizId || qz.status === 'COMPLETED') return qz;
        const nextSlots = (qz.fixtureSlots || []).map((s) =>
          s.mappedTeamId === teamId ? { ...s, mappedTeamId: undefined } : s
        );
        const nextTeams =
          nextSlots.length > 0
            ? materializeQuizTeamsFromFixtures(nextSlots, masterTeams, qz.teams.filter((t) => t.id !== teamId))
            : qz.teams.filter((t) => t.id !== teamId);
        const updated = { ...qz, fixtureSlots: nextSlots, teams: nextTeams };
        persistQuizToBackend(updated);
        if (quizId === activeQuizId) {
          setFixtureSlots(nextSlots);
          setTeams(nextTeams);
        }
        return updated;
      })
    );
  };

  const updateQuizTeam = (quizId: string, team: TeamRecord) => {
    updateQuizTeams(quizId, (prev) => {
      const exists = prev.some((t) => t.id === team.id);
      return exists ? prev.map((t) => (t.id === team.id ? team : t)) : [...prev, team];
    });
  };

  const reorderQuizTeams = (quizId: string, reordered: TeamRecord[]) => {
    updateQuizTeams(quizId, () => reordered);
  };

  const copyTeamsBetweenQuizzes = (sourceQuizId: string, targetQuizId: string, mode: 'MERGE' | 'REPLACE') => {
    const source = quizzes.find((q) => q.id === sourceQuizId);
    if (!source) return;
    updateQuizTeams(targetQuizId, (prev) => {
      if (mode === 'REPLACE') {
        return source.teams.map((t, i) => ({
          ...JSON.parse(JSON.stringify(t)),
          tableBadge: t.tableBadge || `Table ${i + 1}`,
          seatingOrder: i + 1,
        }));
      }
      const existingIds = new Set(prev.map((t) => t.id));
      const toAdd = source.teams
        .filter((t) => !existingIds.has(t.id))
        .map((t, idx) => ({
          ...JSON.parse(JSON.stringify(t)),
          tableBadge: `Table ${prev.length + idx + 1}`,
          seatingOrder: prev.length + idx + 1,
        }));
      return [...prev, ...toAdd];
    });
  };

  // Load saved quizzes & master team directory on startup
  useEffect(() => {
    Promise.all([
      fetch('/api/v1/quizzes').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/v1/teams').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([qData, tData]) => {
      const loadedMaster: TeamRecord[] =
        tData?.ok && Array.isArray(tData.teams) && tData.teams.length > 0 ? tData.teams : [];
      const mergedMap = new Map<string, TeamRecord>();
      initialSeed.teams.forEach((t) => mergedMap.set(t.id, t));
      const rawQuizzes: StoredQuizRecord[] =
        qData?.ok && Array.isArray(qData.quizzes) && qData.quizzes.length > 0 ? qData.quizzes : [];
      rawQuizzes.forEach((q) => (q.teams || []).forEach((t) => mergedMap.set(t.id, t)));
      loadedMaster.forEach((t) => mergedMap.set(t.id, t));
      const merged = Array.from(mergedMap.values());
      setMasterTeams(merged);

      // Auto-migrate every loaded quiz into clean Match-native architecture (zero data loss)
      const loadedQuizzes: StoredQuizRecord[] = rawQuizzes.map((lq) =>
        migrateQuizToMatchArchitecture(lq, merged)
      );
      if (loadedQuizzes.length > 0) {
        loadedQuizzes.forEach((lq) => {
          lastPersistedQuizJsonRef.current[lq.id] = JSON.stringify(lq);
        });
        setQuizzes(loadedQuizzes);
        // Hydrate workspace directly from authoritative per-quiz SQLite record
        const target = loadedQuizzes.find((q) => q.id === activeQuizIdRef.current) || loadedQuizzes[0];
        if (target) {
          if (isReadOnlyReceiverTabRef.current) {
            // CRITICAL FIX: Never reset live question/match/screen state on Audience Projector tab!
            loadQuizCatalogOnly(target);
            backendClient.requestSyncFromPeers();
          } else {
            loadQuizIntoWorkspace(target);
            // P0-6: Restore live Conductor session cursor (round/match/question/phase) on refresh if boot matches this quiz
            if (bootSnapshotRef.current && bootSnapshotRef.current.quizId === target.id) {
              applyRemoteStateRef.current?.(bootSnapshotRef.current);
            }
          }
        }
      }
      setHasHydratedQuizzes(true);
      if (loadedMaster.length === 0) {
        merged.forEach((t) => {
          fetch(`/api/v1/teams/${encodeURIComponent(t.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(t),
          }).catch(() => {});
        });
      }
    });
  }, [initialSeed]);

  const recordAuditEvent = (
    input: Omit<NewAuditEventInput, 'quizId' | 'deviceId'> & { quizId?: string }
  ) => {
    const targetQid = input.quizId || activeQuizId;
    setAuditLog((prev) => {
      const { event, nextLog } = appendAuditEvent(prev, {
        ...input,
        quizId: targetQid,
        actorName: input.actorName || operatorName || 'Primary Conductor',
        deviceId: backendClient.clientId,
      });
      fetch(`/api/v1/quizzes/${encodeURIComponent(targetQid)}/audit-events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      }).catch(() => {});
      return nextLog;
    });
  };

  const handleChangeQuizStatus = (quizId: string, nextStatus: QuizLifecycleStatus) => {
    const prevQuiz = quizzes.find((q) => q.id === quizId);
    const wasCompleted = prevQuiz?.status === 'COMPLETED';
    const statusAuditInput = {
      quizId,
      category: (wasCompleted && nextStatus !== 'COMPLETED' ? 'OVERRIDE_UNDO' : 'LIFECYCLE') as 'OVERRIDE_UNDO' | 'LIFECYCLE',
      actionType: wasCompleted && nextStatus !== 'COMPLETED' ? 'QUIZ_REOPENED' : `QUIZ_STATUS_${nextStatus}`,
      severity: (wasCompleted && nextStatus !== 'COMPLETED' ? 'EXCEPTION' : nextStatus === 'COMPLETED' ? 'NOTICE' : 'INFO') as 'EXCEPTION' | 'NOTICE' | 'INFO',
      actorRole: 'CONDUCTOR' as const,
      summary: wasCompleted && nextStatus !== 'COMPLETED'
        ? `Reopened completed quiz to ${nextStatus}`
        : `Changed quiz status from ${prevQuiz?.status || 'OPEN'} to ${nextStatus}`,
      reason: wasCompleted && nextStatus !== 'COMPLETED' ? 'Conductor reopened completed quiz' : undefined,
    };
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== quizId) return q;
        // P1-21: Always append audit event even when changing status of a non-active quiz!
        let nextAudit = q.auditLog;
        if (quizId !== activeQuizId) {
          const baseLog = q.auditLog && q.auditLog.length > 0 ? q.auditLog : resolveOrSynthesizeAuditLog(q);
          const { event, nextLog } = appendAuditEvent(baseLog, {
            ...statusAuditInput,
            actorName: operatorName || 'Primary Conductor',
            deviceId: backendClient.clientId,
          });
          nextAudit = nextLog;
          fetch(`/api/v1/quizzes/${encodeURIComponent(quizId)}/audit-events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(event),
          }).catch(() => {});
        }
        const next = { ...q, status: nextStatus, ...(nextAudit ? { auditLog: nextAudit } : {}) };
        persistQuizToBackend(next);
        return next;
      })
    );
    if (quizId === activeQuizId) {
      recordAuditEvent(statusAuditInput);
      setActiveQuizStatus(nextStatus);
      if (nextStatus === 'PAUSED') {
        const frozen = timerStatus === 'RUNNING' && timerEndsAtEpochMs !== null
          ? Math.max(0, timerEndsAtEpochMs - Date.now())
          : timerRemainingMs;
        timerRunningRef.current = false;
        timerDeadlineRef.current = null;
        setTimerRemainingMs(frozen);
        setTimerEndsAtEpochMs(null);
        setTimerStatus('PAUSED');
        setScreenMode('PAUSED');
      } else if (nextStatus === 'COMPLETED') {
        setTimerStatus('IDLE');
        setSelectedOptionIds([]);
        setIsSelectionLocked(false);
        setScreenMode('FINAL_PODIUM');
      } else if (nextStatus === 'LIVE') {
        setScreenMode((prev) => {
          if (prev === 'WELCOME' || prev === 'FINAL_PODIUM') {
            emitStageAudio('round_intro');
            return 'ROUND_INTRO';
          }
          if (prev === 'PAUSED') return 'QUESTION_STAGE';
          return prev;
        });
      } else if (nextStatus === 'OPEN') {
        setTimerStatus('IDLE');
      }
    }
  };

  // Keep active quiz record in quizzes[] and SQLite synced whenever active quiz edits occur
  useEffect(() => {
    if (isReadOnlyReceiverTab) return;
    if (!hasHydratedBackend || !hasHydratedQuizzes) return;
    if (skipNextQuizSyncRef.current) {
      skipNextQuizSyncRef.current = false;
      return;
    }
    const current = quizzes.find((q) => q.id === activeQuizId);
    const updated: StoredQuizRecord = {
      ...(current || {}),
      id: activeQuizId,
      title: eventTitle,
      organizationName,
      year: current?.year ?? 2026,
      quizType: activeQuizType,
      status: activeQuizStatus,
      stageTemplateId: activeStageTemplateId,
      stageBranding,
      rules: quizRules,
      conductorLayout,
      soundCueToggles,
      tournament,
      fixtureSlots,
      teams,
      rounds,
      questions,
      teamScores,
      attemptLog,
      auditLog,
    };
    const nextJson = JSON.stringify(updated);
    if (lastPersistedQuizJsonRef.current[activeQuizId] === nextJson) return;
    lastPersistedQuizJsonRef.current[activeQuizId] = nextJson;
    persistQuizToBackend(updated);
    setQuizzes((prev) => {
      const exists = prev.some((q) => q.id === activeQuizId);
      return exists ? prev.map((q) => (q.id === activeQuizId ? updated : q)) : [updated, ...prev];
    });
  }, [hasHydratedBackend, hasHydratedQuizzes, activeQuizId, eventTitle, organizationName, activeQuizType, activeQuizStatus, activeStageTemplateId, stageBranding, quizRules, conductorLayout, soundCueToggles, tournament, fixtureSlots, teams, rounds, questions, teamScores, attemptLog, auditLog]);

  // Auto-fade projector score badge after 4.5s
  useEffect(() => {
    if (!projectorScoreBadge) return;
    const timer = setTimeout(() => setProjectorScoreBadge(null), 4500);
    return () => clearTimeout(timer);
  }, [projectorScoreBadge]);

  // 1-Hz Display-Second Wall-Clock Ticker (80% fewer React root renders while keeping 150ms expiry precision!)
  const lastDisplayedSecRef = useRef<number>(-1);
  useEffect(() => {
    if (timerStatus !== 'RUNNING' || timerEndsAtEpochMs === null) {
      timerRunningRef.current = false;
      timerDeadlineRef.current = null;
      lastDisplayedSecRef.current = -1;
      return;
    }
    timerRunningRef.current = true;
    timerDeadlineRef.current = timerEndsAtEpochMs;
    const initNow = Date.now();
    lastDisplayedSecRef.current = Math.ceil(Math.max(0, timerEndsAtEpochMs - initNow) / 1000);
    setClockNowMs(initNow);
    const ticker = setInterval(() => {
      if (!timerRunningRef.current || timerDeadlineRef.current === null) {
        clearInterval(ticker);
        return;
      }
      const now = Date.now();
      const remMs = Math.max(0, timerDeadlineRef.current - now);
      if (!isReadOnlyReceiverTabRef.current && remMs <= 0) {
        timerRunningRef.current = false;
        timerDeadlineRef.current = null;
        lastDisplayedSecRef.current = 0;
        clearInterval(ticker);
        setTimerRemainingMs(0);
        setTimerEndsAtEpochMs(null);
        setTimerStatus('EXPIRED');
        emitStageAudio('time_up');
        return;
      }
      const nextSec = Math.ceil(remMs / 1000);
      if (nextSec !== lastDisplayedSecRef.current) {
        lastDisplayedSecRef.current = nextSec;
        setClockNowMs(now);
      }
    }, 150);
    return () => clearInterval(ticker);
  }, [timerStatus, timerEndsAtEpochMs]);

  const displayTimerMs =
    timerStatus === 'RUNNING' && timerEndsAtEpochMs !== null
      ? Math.max(0, timerEndsAtEpochMs - clockNowMs)
      : timerRemainingMs;

  // Single-Owner Timer Clock Audio Loop (runs ONLY on the single active audio owner tab — zero dual-tab eerie echo!)
  const lastSynthSecRef = useRef<number>(-1);
  const timerStatusRef = useRef<TimerStatus>(timerStatus);
  timerStatusRef.current = timerStatus;
  const revealedPhaseRef = useRef(revealedPhase);
  revealedPhaseRef.current = revealedPhase;

  useEffect(() => {
    if (timerStatus === 'RUNNING' && activeQuizStatus === 'LIVE' && isThisTabAudioOwner) {
      const useLoopClock = sound.hasTimerLoop() && soundCueToggles.timer_tick !== false;
      if (useLoopClock) {
        sound.stopSuspenseBed();
        const shouldResume = timerRemainingMs > 0 && timerRemainingMs < timerTotalDurationMs;
        const elapsedSec = shouldResume ? Math.max(0, (timerTotalDurationMs - timerRemainingMs) / 1000) : 0;
        sound.startTimerLoop(shouldResume, elapsedSec);
        return () => {
          if (timerStatusRef.current === 'PAUSED' && revealedPhaseRef.current === 'SHOWN') {
            sound.pauseTimerLoop();
          } else {
            sound.stopTimerLoop();
          }
        };
      }
      // Synthetic WebAudio fallback ticks (only when no custom clock loop MP3 is active)
      lastSynthSecRef.current = -1;
      const synthTick = setInterval(() => {
        if (timerEndsAtEpochMs === null) return;
        const secLeft = Math.ceil(Math.max(0, timerEndsAtEpochMs - Date.now()) / 1000);
        if (secLeft > 0 && secLeft !== lastSynthSecRef.current) {
          lastSynthSecRef.current = secLeft;
          sound.playCue(secLeft <= 5 ? 'last_5_sec' : 'timer_tick');
        }
      }, 250);
      return () => {
        clearInterval(synthTick);
        if (timerStatusRef.current === 'PAUSED' && revealedPhaseRef.current === 'SHOWN') {
          sound.pauseTimerLoop();
        } else {
          sound.stopTimerLoop();
        }
      };
    }
    if (timerStatus === 'PAUSED' && revealedPhase === 'SHOWN') {
      sound.pauseTimerLoop();
      // Do NOT stopTimerLoop() on cleanup when transitioning PAUSED -> RUNNING!
      return () => {
        if (timerStatusRef.current !== 'RUNNING' && timerStatusRef.current !== 'PAUSED') {
          sound.stopTimerLoop();
        }
      };
    }
    sound.stopTimerLoop();
    return () => {
      sound.stopTimerLoop();
    };
  }, [timerStatus, timerEndsAtEpochMs, activeQuizStatus, isThisTabAudioOwner, activeStageTemplate.timerLoopUrl, soundCueToggles.timer_tick, revealedPhase]);

  // Single-Owner KBC / Template Suspense Bed (plays softly ONLY on audio owner tab while question is open & timer is idle)
  useEffect(() => {
    const shouldPlaySuspense =
      isThisTabAudioOwner &&
      activeQuizStatus === 'LIVE' &&
      screenMode === 'QUESTION_STAGE' &&
      revealedPhase === 'SHOWN' &&
      timerStatus !== 'RUNNING' &&
      Boolean(activeStageTemplate.playSuspenseBed) &&
      sound.hasSuspenseBed() &&
      soundCueToggles.drumroll !== false;
    if (shouldPlaySuspense) {
      sound.startSuspenseBed();
    } else {
      sound.stopSuspenseBed();
    }
    return () => {
      sound.stopSuspenseBed();
    };
  }, [isThisTabAudioOwner, activeQuizStatus, screenMode, revealedPhase, timerStatus, activeStageTemplate.playSuspenseBed, activeStageTemplate.suspenseBedUrl, soundCueToggles.drumroll]);

  // Live Quiz Handlers (strictly guarded: only mutable while activeQuizStatus === 'LIVE')
  const isLiveMutable = activeQuizStatus === 'LIVE';

  const handleToggleTimer = () => {
    // Strictly block starting/resuming timer once option is LOCKED, answer is REVEALED, or away from QUESTION_STAGE
    if (!isLiveMutable || revealedPhase === 'LOCKED' || revealedPhase === 'REVEALED' || screenMode !== 'QUESTION_STAGE') {
      return;
    }
    if (timerStatus === 'RUNNING') {
      const frozen = timerEndsAtEpochMs !== null ? Math.max(0, timerEndsAtEpochMs - Date.now()) : timerRemainingMs;
      timerRunningRef.current = false;
      timerDeadlineRef.current = null;
      setTimerRemainingMs(frozen);
      setTimerEndsAtEpochMs(null);
      setTimerStatus('PAUSED');
      emitStageAudio('__PAUSE_TIMER__');
      recordAuditEvent({
        category: 'TIMER',
        actionType: 'TIMER_PAUSED',
        actorRole: 'CONDUCTOR',
        roundId: activeRound?.id,
        roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
        matchId: activeMatch?.id,
        matchLabel: activeMatch?.title,
        questionId: activeQuestion?.id,
        questionLabel: `Q${posInRound + 1}`,
        summary: `Paused question timer at ${Math.ceil(frozen / 1000)}s remaining`,
      });
    } else {
      const baseMs = timerRemainingMs > 0 ? timerRemainingMs : timerTotalDurationMs;
      if (timerRemainingMs <= 0) setTimerRemainingMs(baseMs);
      const deadline = Date.now() + baseMs;
      timerRunningRef.current = true;
      timerDeadlineRef.current = deadline;
      setTimerEndsAtEpochMs(deadline);
      setTimerStatus('RUNNING');
      recordAuditEvent({
        category: 'TIMER',
        actionType: 'TIMER_STARTED',
        actorRole: 'CONDUCTOR',
        roundId: activeRound?.id,
        roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
        matchId: activeMatch?.id,
        matchLabel: activeMatch?.title,
        questionId: activeQuestion?.id,
        questionLabel: `Q${posInRound + 1}`,
        summary: `Started question timer (${Math.ceil(baseMs / 1000)}s)`,
      });
    }
  };

  const handleSelectOption = (optId: string) => {
    if (
      !isLiveMutable ||
      revealedPhase === 'REVEALED' ||
      revealedPhase === 'LOCKED' ||
      timerStatus === 'EXPIRED' ||
      timerStatus === 'IDLE'
    ) {
      return;
    }
    const isMulti = activeQuestion.typeId === 'MULTI_SELECT' || activeQuestion.typeId === 'MCQ_MULTI';
    if (isMulti) {
      setSelectedOptionIds((prev) => (prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]));
    } else {
      setSelectedOptionIds([optId]);
    }
    // Highlighting an option is silent; option_lock audio fires ONLY when the conductor clicks Lock (L).
  };

  const handleLockSelection = () => {
    if (
      !isLiveMutable ||
      revealedPhase === 'REVEALED' ||
      revealedPhase === 'LOCKED' ||
      timerStatus === 'EXPIRED' ||
      timerStatus === 'IDLE'
    ) {
      return;
    }
    if (isAutoEval && selectedOptionIds.length === 0) return;
    // Synchronously kill timer ref BEFORE React batching so time_up can NEVER fire after Lock!
    timerRunningRef.current = false;
    timerDeadlineRef.current = null;
    if (timerStatus === 'RUNNING') {
      const frozen = timerEndsAtEpochMs !== null ? Math.max(0, timerEndsAtEpochMs - Date.now()) : timerRemainingMs;
      setTimerRemainingMs(frozen);
      setTimerEndsAtEpochMs(null);
      setTimerStatus('PAUSED');
    }
    setIsSelectionLocked(true);
    setRevealedPhase('LOCKED');
    sound.stopTimerLoop();
    sound.stopSuspenseBed();
    emitStageAudio('__STOP_TIMER__');
    emitStageAudio('option_lock');
    const lockTeam = liveStageTeams[passedToTeamIdx !== null ? passedToTeamIdx : safeTeamIdx];
    recordAuditEvent({
      category: 'ANSWER_SCORING',
      actionType: 'OPTION_LOCKED',
      actorRole: 'PARTICIPANT',
      actorName: `${lockTeam?.teamName || 'Team'} (Locked by ${operatorName})`,
      roundId: activeRound?.id,
      roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
      matchId: activeMatch?.id,
      matchLabel: activeMatch?.title,
      questionId: activeQuestion?.id,
      questionLabel: `Q${posInRound + 1}`,
      teamId: lockTeam?.id,
      teamLabel: lockTeam?.teamName,
      summary: `Locked option(s) [${selectedOptionIds.join(', ') || 'None'}] for ${lockTeam?.teamName || 'active team'}`,
    });
  };

  const isAutoEval = isObjectiveOptionQuestion(activeQuestion);
  const activeSubroundCtx = resolveSubroundContextForQuestion(activeRound, activeMatch, activeQuestion?.id);
  const activeSubroundRules = resolveEffectiveSubroundRules(activeRound, activeMatch, activeQuestion?.id);
  const directHalfPts = activeSubroundRules.directCorrectHalfPoints;
  const passHalfPts = activeSubroundRules.passBounceCorrectHalfPoints;
  const resolveEffectiveScoring = (isPassed: boolean) => {
    const isWager = activeQuestion?.typeId === 'WAGER' || activeQuestion?.typeId === 'WAGER_RISK';
    const isBuzzer = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);
    const effectiveDirect =
      isWager && wageredHalfPoints
        ? wageredHalfPoints
        : isBuzzer
        ? activeSubroundRules.buzzerCorrectHalfPoints
        : directHalfPts;
    const effectivePenalty =
      isWager && wageredHalfPoints
        ? wageredHalfPoints
        : isBuzzer
        ? Math.abs(activeSubroundRules.buzzerWrongPenaltyHalfPoints)
        : Math.abs(
            isPassed
              ? activeSubroundRules.passBounceWrongHalfPoints
              : activeSubroundRules.directWrongHalfPoints
          );
    return { isWager, isBuzzer, effectiveDirect, effectivePenalty };
  };
  const autoEvalPreview = useMemo(() => {
    if (!isAutoEval || !activeQuestion) return null;
    const isPassed = passedToTeamIdx !== null;
    const { effectiveDirect, effectivePenalty } = resolveEffectiveScoring(isPassed);
    return evaluateObjectiveSelection({
      question: activeQuestion,
      selectedOptionIds,
      isPassed,
      directCorrectHalfPoints: effectiveDirect,
      passCorrectHalfPoints: passHalfPts,
      wrongPenaltyHalfPoints: effectivePenalty,
    });
  }, [isAutoEval, activeQuestion, selectedOptionIds, passedToTeamIdx, directHalfPts, passHalfPts, wageredHalfPoints, activeRound]);

  const commitScoredOutcome = (params: {
    outcome: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'NO_ANSWER';
    deltaHalfPoints: number;
    ruleLabel: string;
  }) => {
    if (!isLiveMutable || revealedPhase === 'REVEALED') return;
    // Never score or blast correct/wrong buzzer before the timer has been started!
    if (timerStatus === 'IDLE' && params.outcome !== 'NO_ANSWER') return;
    timerRunningRef.current = false;
    timerDeadlineRef.current = null;
    const effectiveRemainingMs =
      timerStatus === 'RUNNING' && timerEndsAtEpochMs !== null
        ? Math.max(0, timerEndsAtEpochMs - Date.now())
        : timerRemainingMs;
    if (timerStatus === 'RUNNING') {
      setTimerRemainingMs(effectiveRemainingMs);
      setTimerEndsAtEpochMs(null);
    }
    setRevealedPhase('REVEALED');
    setTimerStatus('PAUSED');
    if (!isAutoEval && params.outcome !== 'NO_ANSWER') {
      setOpenEndedOutcome(params.outcome);
    }
    const isBuzzerRound = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);
    const isPassed = passedToTeamIdx !== null;
    const targetTeamId = isBuzzerRound
      ? buzzerState.claimedTeamId || activeTeamId
      : passedToTeamId || activeTeamId;
    const targetSlotId = targetTeamId ? slotIdByTeamId.get(targetTeamId) : undefined;
    const targetTeam = liveStageTeams.find((t) => t.id === targetTeamId) || teams.find((t) => t.id === targetTeamId);
    const currentTotal = targetTeamId ? (teamScores[targetTeamId] || 0) : 0;
    const newTotal = currentTotal + params.deltaHalfPoints;

    if (params.deltaHalfPoints !== 0 && targetTeamId) {
      setTeamScores((prev) => ({
        ...prev,
        [targetTeamId]: (prev[targetTeamId] || 0) + params.deltaHalfPoints,
      }));
    }

    // Persist per-match isolated score & mark activeMatch LIVE
    if (activeRound && activeMatch) {
      setRounds((prev) =>
        prev.map((r) => {
          if (r.id !== activeRound.id || !r.matches) return r;
          return {
            ...r,
            matches: r.matches.map((m) => {
              if (m.id !== activeMatch.id) return m;
              const nextScores = { ...(m.scoresBySlot || {}) };
              if (targetSlotId) {
                nextScores[targetSlotId] = (nextScores[targetSlotId] || 0) + params.deltaHalfPoints;
              }
              return {
                ...m,
                status: m.status === 'PENDING' ? 'LIVE' : m.status,
                scoresBySlot: nextScores,
              };
            }),
          };
        })
      );
    }

    sound.stopTimerLoop();
    sound.stopSuspenseBed();
    // Play correct/wrong audio ONLY for actual scored outcomes (neutral silent reveal for NO_ANSWER)
    if (params.outcome === 'CORRECT' || params.outcome === 'PARTIAL') {
      emitStageAudio('correct_answer');
    } else if (params.outcome === 'WRONG') {
      emitStageAudio('wrong_answer');
    }

    // Optional Round-End sound when the final question of the current round is revealed
    const isLastQInCurrentRound = posInRound >= Math.max(0, roundQuestionIndices.length - 1);
    if (isLastQInCurrentRound && (activeStageTemplate.playRoundEndSound || soundCueToggles.round_end) && soundCueToggles.round_end !== false) {
      setTimeout(() => emitStageAudio('round_end'), 550);
    }

    // Buzzer round wrong-answer lockout + optional penalty
    const isBuzzer = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);
    if (isBuzzer && params.outcome === 'WRONG' && targetTeamId) {
      const nextLocked = Array.from(new Set([...buzzerState.lockedOutTeamIds, targetTeamId]));
      const nextBuzzer: BuzzerState = {
        status: 'CLOSED',
        claimedTeamId: targetTeamId,
        claimedTeamName: targetTeam?.teamName || targetTeamId,
        lockedOutTeamIds: nextLocked,
      };
      setBuzzerState(nextBuzzer);
      backendClient.broadcastBuzzerUpdate(nextBuzzer);
      fetch('/api/v1/live/buzzer/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextBuzzer),
      }).catch(() => {});
    }

    if (targetTeamId) {
      const tx: PublicAudienceProjection['lastScoreEvent'] = {
        teamId: targetTeamId,
        teamLabel: targetTeam ? `${targetTeam.tableBadge}: ${targetTeam.teamName}` : targetTeamId,
        deltaHalfPoints: params.deltaHalfPoints,
        newTotalHalfPoints: newTotal,
        outcome: params.outcome,
        isPassed,
        ruleLabel: params.ruleLabel,
      };
      setLastScoreTransaction(tx);
      setProjectorScoreBadge(tx);
      const totalTimerMs = (activeQuestion.timerDurationSeconds ?? 30) * 1000;
      const respSec = Math.max(1, Math.round((totalTimerMs - effectiveRemainingMs) / 1000));
      setAttemptLog((prev) => [
        ...prev.filter(
          (a) =>
            !(
              a.questionId === activeQuestion.id &&
              a.teamId === targetTeamId &&
              (a.matchId || '') === (activeMatch?.id || '')
            )
        ),
        {
          questionId: activeQuestion.id,
          teamId: targetTeamId,
          roundId: activeRound?.id,
          matchId: activeMatch?.id,
          subroundId: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subround.id : undefined,
          slotId: targetSlotId,
          outcome: params.outcome === 'CORRECT' || params.outcome === 'PARTIAL' ? 'CORRECT' : 'WRONG',
          deltaHalfPoints: params.deltaHalfPoints,
          isPassed,
          responseSec: respSec,
          submittedAnswerText: !isAutoEval && openEndedAnswerText.trim() ? openEndedAnswerText.trim() : undefined,
        },
      ]);
      const openText = !isAutoEval && openEndedAnswerText.trim() ? openEndedAnswerText.trim() : undefined;
      recordAuditEvent({
        category: 'ANSWER_SCORING',
        actionType:
          params.outcome === 'CORRECT' || params.outcome === 'PARTIAL'
            ? isPassed
              ? 'PASS_ANSWER_CORRECT'
              : 'ANSWER_SCORED_CORRECT'
            : 'ANSWER_SCORED_WRONG',
        severity: !isAutoEval ? 'NOTICE' : 'INFO',
        actorRole: 'PARTICIPANT',
        actorName: `${targetTeam?.teamName || targetTeamId} (Judged by ${operatorName})`,
        roundId: activeRound?.id,
        roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
        matchId: activeMatch?.id,
        matchLabel: activeMatch?.title,
        subroundId: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subround.id : undefined,
        subroundLabel: activeSubroundCtx?.isExplicit
          ? activeSubroundCtx.subround.title?.en || activeSubroundCtx.subround.title?.mr || `Subround ${activeSubroundCtx.subroundIndex}`
          : undefined,
        questionId: activeQuestion.id,
        questionLabel: `Q${posInRound + 1}`,
        teamId: targetTeamId,
        teamLabel: targetTeam?.teamName || targetTeamId,
        scoreBeforeHalf: currentTotal,
        scoreAfterHalf: newTotal,
        deltaHalfPoints: params.deltaHalfPoints,
        responseSec: respSec,
        summary: `${targetTeam?.teamName || targetTeamId} · ${params.outcome} (${params.deltaHalfPoints >= 0 ? '+' : ''}${params.deltaHalfPoints / 2} pts) · ${params.ruleLabel}${openText ? ` · Answer: "${openText}"` : ''}`,
        details: { ruleLabel: params.ruleLabel, isPassed, submittedAnswerText: openText, selectedOptionIds },
      });
    }
  };

  const handleRevealAndAutoScore = () => {
    if (!activeQuestion) return;
    // If timer expired without a locked answer, NEVER award points or play correct_answer music!
    if (timerStatus === 'EXPIRED' && !isSelectionLocked) {
      commitScoredOutcome({
        outcome: 'NO_ANSWER',
        deltaHalfPoints: 0,
        ruleLabel: 'Time Up · Official Answer Revealed (0 pts)',
      });
      return;
    }
    if (!isAutoEval) {
      commitScoredOutcome({
        outcome: 'NO_ANSWER',
        deltaHalfPoints: 0,
        ruleLabel: timerStatus === 'EXPIRED' ? 'Time Up · Official Answer Revealed (0 pts)' : 'Official Answer Revealed (No Answer · 0 pts)',
      });
      return;
    }
    const isPassed = passedToTeamIdx !== null;
    const { isWager, effectiveDirect, effectivePenalty } = resolveEffectiveScoring(isPassed);
    const res = evaluateObjectiveSelection({
      question: activeQuestion,
      selectedOptionIds,
      isPassed,
      directCorrectHalfPoints: effectiveDirect,
      passCorrectHalfPoints: passHalfPts,
      wrongPenaltyHalfPoints: effectivePenalty,
    });
    commitScoredOutcome({
      outcome: res.outcome,
      deltaHalfPoints: res.deltaHalfPoints,
      ruleLabel: isWager && wageredHalfPoints ? `Wager (${wageredHalfPoints / 2} pts) · ${res.ruleLabel}` : res.ruleLabel,
    });
  };

  const handleRapidFireAttempt = (outcome: 'CORRECT' | 'WRONG' | 'PASS') => {
    if (outcome === 'PASS') {
      handlePassOrBounce();
      return;
    }
    const isPassed = passedToTeamIdx !== null;
    const delta = outcome === 'CORRECT' ? (isPassed ? passHalfPts : directHalfPts) : 0;
    commitScoredOutcome({
      outcome,
      deltaHalfPoints: delta,
      ruleLabel: outcome === 'CORRECT' ? 'Rapid Fire · Spoken Correct' : 'Rapid Fire · Spoken Wrong (0 pts)',
    });
  };

  const handleRevealAndScore = (outcome: 'CORRECT' | 'WRONG') => {
    // Only used for open/spoken (non-option) questions judged by conductor
    if (isAutoEval) {
      handleRevealAndAutoScore();
      return;
    }
    const isPassed = passedToTeamIdx !== null;
    const { isWager, effectiveDirect, effectivePenalty } = resolveEffectiveScoring(isPassed);
    const delta = outcome === 'CORRECT' ? (isPassed ? passHalfPts : effectiveDirect) : -effectivePenalty;
    commitScoredOutcome({
      outcome,
      deltaHalfPoints: delta,
      ruleLabel:
        outcome === 'CORRECT'
          ? isWager && wageredHalfPoints
            ? `Wager (${wageredHalfPoints / 2} pts) · Conductor Judged Correct`
            : isPassed
            ? 'Passed Question · Conductor Judged Correct'
            : 'Direct Question · Conductor Judged Correct'
          : effectivePenalty > 0
          ? `Conductor Judged Wrong · -${effectivePenalty / 2} pts Penalty`
          : 'Conductor Judged Wrong · 0 Deduction',
    });
  };

  const handlePassOrBounce = () => {
    if (!isLiveMutable || revealedPhase === 'REVEALED') return;
    const stageLen = Math.max(1, liveStageTeams.length);
    const maxPasses = activeSubroundRules.maxPasses;
    const nextIdx = (passedToTeamIdx !== null ? passedToTeamIdx + 1 : safeTeamIdx + 1) % stageLen;
    // P1-2: Enforce maxPasses (including 0 for DIRECT_ONLY) and never wrap back to the original answering team!
    if (maxPasses <= 0 || passCountRef.current >= maxPasses || nextIdx === safeTeamIdx) return;
    passCountRef.current += 1;
    // Synchronously kill any running timer ref & clock loop before resetting to IDLE for the passed team!
    timerRunningRef.current = false;
    timerDeadlineRef.current = null;
    sound.stopTimerLoop();
    sound.stopSuspenseBed();
    emitStageAudio('__STOP_TIMER__');
    setPassedToTeamIdx(nextIdx);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    setShowDidYouKnowOnAudience(false);
    setOpenEndedAnswerText('');
    setOpenEndedOutcome(null);
    // Reset timer cleanly for the passed team so EXPIRED freeze does not block the next team!
    const passSec = Math.max(10, Math.round((activeQuestion?.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30) / 2));
    setTimerTotalDurationMs(passSec * 1000);
    setTimerRemainingMs(passSec * 1000);
    setTimerEndsAtEpochMs(null);
    setTimerStatus('IDLE');
    emitStageAudio('pass_bounce');
    const nextTeam = liveStageTeams[nextIdx];
    recordAuditEvent({
      category: 'BUZZER_PASS',
      actionType: 'QUESTION_PASSED',
      actorRole: 'CONDUCTOR',
      roundId: activeRound?.id,
      roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
      matchId: activeMatch?.id,
      matchLabel: activeMatch?.title,
      questionId: activeQuestion?.id,
      questionLabel: `Q${posInRound + 1}`,
      teamId: nextTeam?.id,
      teamLabel: nextTeam?.teamName,
      summary: `Passed/Bounced question to ${nextTeam?.teamName || `Team #${nextIdx + 1}`} (${passSec}s timer)`,
    });
  };

  const handleUndo = () => {
    if (!isLiveMutable) return;
    // If an option was locked but NOT yet revealed/scored, Undo cleanly unlocks it!
    if (revealedPhase === 'LOCKED') {
      setIsSelectionLocked(false);
      setRevealedPhase('SHOWN');
      return;
    }
    const fallbackAtt = [...attemptLog].reverse().find((a) => a.questionId === activeQuestion?.id);
    const txTeamId = lastScoreTransaction?.teamId || fallbackAtt?.teamId;
    const txDelta = lastScoreTransaction?.deltaHalfPoints ?? fallbackAtt?.deltaHalfPoints ?? 0;
    const txTeamLabel =
      lastScoreTransaction?.teamLabel ||
      (txTeamId ? teams.find((t) => t.id === txTeamId)?.teamName || txTeamId : 'Team');
    const txOutcome = lastScoreTransaction?.outcome || fallbackAtt?.outcome;

    if (txTeamId) {
      const before = teamScores[txTeamId] || 0;
      const after = before - txDelta;
      if (txDelta !== 0) {
        setTeamScores((prev) => ({
          ...prev,
          [txTeamId]: (prev[txTeamId] || 0) - txDelta,
        }));
      }
      // P0-1: Also revert activeMatch.scoresBySlot so bracket advancement never keeps phantom undone points!
      const undoSlotId = fallbackAtt?.slotId || slotIdByTeamId.get(txTeamId);
      const undoMatchId = fallbackAtt?.matchId || activeMatch?.id;
      if (txDelta !== 0 && activeRound && undoMatchId && undoSlotId) {
        setRounds((prev) =>
          prev.map((r) => {
            if (r.id !== activeRound.id || !r.matches) return r;
            return {
              ...r,
              matches: r.matches.map((m) => {
                if (m.id !== undoMatchId) return m;
                const nextScores = { ...(m.scoresBySlot || {}) };
                nextScores[undoSlotId] = (nextScores[undoSlotId] || 0) - txDelta;
                return { ...m, scoresBySlot: nextScores };
              }),
            };
          })
        );
      }
      // P1-3: Revert Buzzer lockout if undoing a wrong buzzer attempt
      const isBuzzer = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);
      if (isBuzzer && txOutcome === 'WRONG') {
        syncBuzzerToServer({
          status: 'OPEN',
          lockedOutTeamIds: buzzerState.lockedOutTeamIds.filter((id) => id !== txTeamId),
        });
      }
      // Always log SCORE_UNDONE audit event (even when delta === 0 on wrong attempt!)
      recordAuditEvent({
        category: 'OVERRIDE_UNDO',
        actionType: 'SCORE_UNDONE',
        severity: 'EXCEPTION',
        actorRole: 'CONDUCTOR',
        roundId: activeRound?.id,
        roundLabel: activeRound?.title?.en || activeRound?.title?.mr || `Round ${safeRoundIdx + 1}`,
        matchId: activeMatch?.id,
        matchLabel: activeMatch?.title,
        questionId: activeQuestion?.id,
        questionLabel: `Q${posInRound + 1}`,
        teamId: txTeamId,
        teamLabel: txTeamLabel,
        scoreBeforeHalf: before,
        scoreAfterHalf: after,
        deltaHalfPoints: -txDelta,
        summary: `UNDID score for ${txTeamLabel} (reverted ${txDelta >= 0 ? '+' : ''}${txDelta / 2} pts)`,
        reason: 'Conductor invoked Score Undo',
      });
    }
    setLastScoreTransaction(null);
    setProjectorScoreBadge(null);
    setAttemptLog((prev) => {
      if (!fallbackAtt) return prev;
      const idx = prev.lastIndexOf(fallbackAtt);
      return idx >= 0 ? [...prev.slice(0, idx), ...prev.slice(idx + 1)] : prev;
    });
    setRevealedPhase('SHOWN');
    setIsSelectionLocked(false);
    setSelectedOptionIds([]);
    setScreenMode('SPOILER_GUARD_HOLD');
    setTimeout(() => setScreenMode('QUESTION_STAGE'), 2500);
  };

  const resetForQuestion = (newIdx: number, roundOverrideIdx?: number) => {
    const clamped = Math.max(0, Math.min(newIdx, questions.length - 1));
    const targetQ = questions[clamped];
    const rIdx =
      roundOverrideIdx !== undefined
        ? roundOverrideIdx
        : rounds.findIndex((r) => (r.questionIds ?? []).includes(targetQ?.id));
    if (rIdx >= 0) setActiveRoundIdx(rIdx);
    const targetRound = rIdx >= 0 ? rounds[rIdx] : activeRound;
    setCurrentQuestionIdx(clamped);
    // P1-1 + Mixed Buzzer Fairness: Use computeMatchQuestionTurnAssignments so buzzer Qs never consume regular turns!
    const matchQIds = activeMatch?.questionIds || targetRound?.questionIds || [];
    const posInTarget = targetQ ? matchQIds.indexOf(targetQ.id) : -1;
    const stageLen = Math.max(1, liveStageTeams.length);
    const orderedStageSlots = liveStageTeams.map((t, i) => slotIdByTeamId.get(t.id) || `STAGE_${i}`);
    const turnAssignments = computeMatchQuestionTurnAssignments(targetRound, activeMatch, orderedStageSlots);
    const assignedEntry = posInTarget >= 0 ? turnAssignments[posInTarget] : undefined;
    if (assignedEntry && !assignedEntry.isBuzzer && assignedEntry.assignedTeamIndex !== null) {
      setActiveTeamIdx(assignedEntry.assignedTeamIndex % stageLen);
    } else {
      setActiveTeamIdx((posInTarget >= 0 ? posInTarget : clamped) % stageLen);
    }
    if (isQuestionBuzzerInMatch(targetRound, activeMatch, targetQ?.id)) {
      syncBuzzerToServer({ status: 'OPEN', lockedOutTeamIds: [] });
    }
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    // P0-2: Restore REVEALED + lastScoreTransaction if navigating Prev/Jump to an already-scored question!
    const priorAttempt = targetQ ? [...attemptLog].reverse().find((a) => a.questionId === targetQ.id) : undefined;
    if (priorAttempt) {
      const priorTeam = liveStageTeams.find((t) => t.id === priorAttempt.teamId) || teams.find((t) => t.id === priorAttempt.teamId);
      setRevealedPhase('REVEALED');
      setLastScoreTransaction({
        teamId: priorAttempt.teamId,
        teamLabel: priorTeam ? `${priorTeam.tableBadge || ''}: ${priorTeam.teamName}` : priorAttempt.teamId,
        deltaHalfPoints: priorAttempt.deltaHalfPoints,
        newTotalHalfPoints: teamScores[priorAttempt.teamId] || 0,
        outcome: priorAttempt.outcome,
        isPassed: priorAttempt.isPassed,
        ruleLabel: priorAttempt.isPassed ? 'Previously Scored (Pass/Bounce)' : 'Previously Scored',
      });
    } else {
      setRevealedPhase('SHOWN');
      setLastScoreTransaction(null);
    }
    setPassedToTeamIdx(null);
    passCountRef.current = 0;
    setProjectorScoreBadge(null);
    setRevealedCluesCount(1);
    setRevealedTiles([0, 4]);
    setRevealedGraphemes([]);
    setWageredHalfPoints(undefined);
    setShowDidYouKnowOnAudience(false);
    setOpenEndedAnswerText('');
    setOpenEndedOutcome(null);
    const nextSrRules = resolveEffectiveSubroundRules(targetRound, activeMatch, targetQ?.id);
    const totalMs = (targetQ?.timerDurationSeconds ?? nextSrRules.timerDurationSeconds ?? targetRound?.timerDurationSeconds ?? 30) * 1000;
    setTimerTotalDurationMs(totalMs);
    setTimerRemainingMs(totalMs);
    if (activeQuizStatus === 'LIVE' && targetQ?.autoStartTimer) {
      setTimerEndsAtEpochMs(Date.now() + totalMs);
      setTimerStatus('RUNNING');
    } else {
      setTimerEndsAtEpochMs(null);
      setTimerStatus('IDLE');
    }
    const prevSrCtx = activeSubroundCtx;
    const nextSrCtx = resolveSubroundContextForQuestion(targetRound, activeMatch, targetQ?.id);
    const crossedSubroundForward =
      roundOverrideIdx === undefined &&
      Boolean(prevSrCtx?.isExplicit && nextSrCtx?.isExplicit && prevSrCtx.subround.id !== nextSrCtx.subround.id && nextSrCtx.subroundIndex > prevSrCtx.subroundIndex);
    setScreenMode(
      activeQuizStatus === 'COMPLETED'
        ? 'FINAL_PODIUM'
        : activeQuizStatus === 'PAUSED'
        ? 'PAUSED'
        : crossedSubroundForward
        ? 'SUBROUND_INTRO'
        : 'QUESTION_STAGE'
    );
    if (crossedSubroundForward && nextSrCtx) {
      emitStageAudio(nextSrCtx.subround.mode === 'BUZZER' || nextSrCtx.subround.mode === 'RAPID_FIRE' ? 'rapid_fire_start' : 'round_intro');
    }

    // Reset buzzer state cleanly for the new question
    const openBuzzer: BuzzerState = { status: 'OPEN', lockedOutTeamIds: [] };
    setBuzzerState(openBuzzer);
    backendClient.broadcastBuzzerUpdate(openBuzzer);
    fetch('/api/v1/live/buzzer/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(openBuzzer),
    }).catch(() => {});

    // Optional KBC / Template Question Display Sound
    if (activeQuizStatus === 'LIVE' && (activeStageTemplate.playQuestionDisplaySound || soundCueToggles.question_display) && soundCueToggles.question_display !== false) {
      emitStageAudio('question_display');
    }
  };

  const syncBuzzerToServer = (next: BuzzerState) => {
    setBuzzerState(next);
    backendClient.broadcastBuzzerUpdate(next);
    fetch('/api/v1/live/buzzer/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => {});
  };

  const handleClaimBuzzerTeam = (teamId: string) => {
    if (!isLiveMutable || buzzerState.lockedOutTeamIds.includes(teamId)) return;
    const idx = liveStageTeams.findIndex((t) => t.id === teamId);
    if (idx >= 0) setActiveTeamIdx(idx);
    const t = liveStageTeams[idx] || teams.find((item) => item.id === teamId);
    const next: BuzzerState = {
      ...buzzerState,
      status: 'CLAIMED',
      claimedTeamId: teamId,
      claimedTeamName: t ? `${t.tableBadge || ''}: ${t.teamName}` : teamId,
      claimedAtMs: Date.now(),
    };
    syncBuzzerToServer(next);
    emitStageAudio('buzzer_hit');
  };

  const handleClearBuzzer = () => {
    if (!isLiveMutable) return;
    syncBuzzerToServer({ status: 'OPEN', lockedOutTeamIds: buzzerState.lockedOutTeamIds });
  };

  const handleReopenBuzzer = () => {
    if (!isLiveMutable) return;
    setRevealedPhase('SHOWN');
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    syncBuzzerToServer({ status: 'OPEN', lockedOutTeamIds: buzzerState.lockedOutTeamIds });
  };

  const handleSelectRound = (roundIdx: number, showIntro = true) => {
    const clampedR = Math.max(0, Math.min(roundIdx, rounds.length - 1));
    setActiveRoundIdx(clampedR);
    const targetRound = rounds[clampedR];
    const firstMatch = targetRound?.matches?.[0];
    setActiveMatchId(firstMatch?.id || '');
    setMatchTieNotice(null);
    const firstQId = firstMatch?.questionIds?.[0] || targetRound?.questionIds?.[0];
    const firstIdx = firstQId ? questions.findIndex((q) => q.id === firstQId) : 0;
    resetForQuestion(firstIdx >= 0 ? firstIdx : 0, clampedR);
    if (showIntro) {
      setScreenMode('ROUND_INTRO');
      const isFastRound = targetRound?.mode === 'RAPID_FIRE' || targetRound?.mode === 'BUZZER' || targetRound?.allocationMode === 'BUZZER';
      emitStageAudio(isFastRound ? 'rapid_fire_start' : 'round_intro');
    }
  };

  const handleSelectMatch = (matchId: string) => {
    const targetMatch = activeRound?.matches?.find((m) => m.id === matchId);
    if (!targetMatch) return;
    setActiveMatchId(targetMatch.id);
    setActiveTeamIdx(0);
    setPassedToTeamIdx(null);
    setMatchTieNotice(null);
    const firstQId = targetMatch.questionIds?.[0];
    if (firstQId) {
      const idx = questions.findIndex((q) => q.id === firstQId);
      if (idx >= 0) resetForQuestion(idx, safeRoundIdx);
    }
    // Always display ROUND_INTRO when entering a match so Q1 is never flashed prematurely
    setScreenMode('ROUND_INTRO');
    emitStageAudio('round_intro');
  };

  const handleShuffleActiveMatchTables = () => {
    if (!activeRound || !activeMatch) return;
    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id || !r.matches) return r;
        return {
          ...r,
          matches: r.matches.map((m) => (m.id === activeMatch.id ? shuffleMatchSeats(m) : m)),
        };
      })
    );
    setActiveTeamIdx(0);
    setPassedToTeamIdx(null);
  };

  const handleAssignActiveMatchSeat = (slotId: string, targetTableNum: number) => {
    if (!activeRound || !activeMatch) return;
    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id || !r.matches) return r;
        return {
          ...r,
          matches: r.matches.map((m) =>
            m.id === activeMatch.id ? assignMatchSeat(m, slotId, targetTableNum) : m
          ),
        };
      })
    );
  };

  const handleCompleteActiveMatch = () => {
    if (!activeRound || !activeMatch) return;
    const advanceCount = activeRound.advancementRule?.advanceCount ?? 2;
    const evalRes = evaluateMatchCompletion(activeMatch, advanceCount);
    if (!evalRes.canComplete) {
      if (evalRes.tiedSlotIdsAtCutoff.length > 0) {
        // Conductor-first tie-breaker decision: DO NOT push raw tie warning to Audience screen!
        const cutoffIdx = Math.min(Math.max(1, advanceCount), evalRes.rankedSlots.length) - 1;
        const cutoffScore = evalRes.rankedSlots[cutoffIdx]?.scoreHalfPoints ?? 0;
        const guaranteedSlotIds = evalRes.rankedSlots
          .filter((r) => r.scoreHalfPoints > cutoffScore)
          .map((r) => r.slotId);
        const tiedSlots = evalRes.tiedSlotIdsAtCutoff.map((sid) => ({
          slotId: sid,
          label: resolveSlotDisplayLabel(sid, fixtureSlots, teams),
          scoreHalfPoints: evalRes.rankedSlots.find((r) => r.slotId === sid)?.scoreHalfPoints ?? 0,
        }));
        setTieBreakerModal({
          roundId: activeRound.id,
          matchId: activeMatch.id,
          matchTitle: activeMatch.title,
          advanceCount,
          guaranteedSlotIds,
          tiedSlots,
        });
      } else {
        setMatchTieNotice(evalRes.reason || 'Match cannot be completed yet.');
      }
      return;
    }
    setMatchTieNotice(null);
    setTieBreakerModal(null);
    setParkedTieMatchIds((prev) => prev.filter((id) => id !== activeMatch.id));
    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id || !r.matches) return r;
        return {
          ...r,
          matches: r.matches.map((m) =>
            m.id === activeMatch.id
              ? { ...m, status: 'COMPLETED', advancingSlotIds: evalRes.advancingSlotIds }
              : m
          ),
        };
      })
    );
    setScreenMode('ROUND_SUMMARY');
    emitStageAudio('round_end');
    recordAuditEvent({
      category: 'ROUND_MATCH',
      actionType: 'MATCH_COMPLETED',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      roundId: activeRound.id,
      roundLabel: activeRound.title?.en || activeRound.title?.mr || `Round ${activeRound.index}`,
      matchId: activeMatch.id,
      matchLabel: activeMatch.title,
      summary: `Completed ${activeMatch.title} · Advancing: ${evalRes.advancingSlotIds.map((sid) => resolveSlotDisplayLabel(sid, fixtureSlots, teams)).join(', ') || 'None'}`,
    });
  };

  const handleRunTieBreakerQuestionNow = () => {
    if (!activeRound || !activeMatch || !tieBreakerModal) return;
    const usedInQuiz = new Set(
      rounds.flatMap((r) => [
        ...(r.questionIds || []),
        ...(r.matches?.flatMap((m) => m.questionIds || []) || []),
      ])
    );
    // Strictly pick a fresh question from the global Question Studio library NOT used in any match/round of this quiz!
    // Never steal questions scheduled for later matches or future rounds (e.g., Round 2 Grand Finale).
    const unusedInLibrary = questionLibrary.filter((q) => !usedInQuiz.has(q.id));
    const candidate =
      unusedInLibrary.find((q) => q.typeId === 'MCQ_SINGLE' && (q.options?.length ?? 0) >= 2) ||
      unusedInLibrary[0];
    if (!candidate) {
      setMatchTieNotice(
        'No unused spare tie-breaker question left in the Question Studio library. Add a fresh question or select advancing team(s) manually.'
      );
      return;
    }
    const tiedSlotSet = new Set(tieBreakerModal.tiedSlots.map((t) => t.slotId));
    const nonTiedTeamIds = liveStageTeams
      .filter((t) => {
        const sid = slotIdByTeamId.get(t.id) || t.id;
        return !tiedSlotSet.has(sid);
      })
      .map((t) => t.id);

    const existingIdx = questions.findIndex((q) => q.id === candidate.id);
    const targetIdx = existingIdx >= 0 ? existingIdx : questions.length;
    if (existingIdx < 0) {
      setQuestions((prev) => [...prev, candidate]);
    }
    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id || !r.matches) return r;
        return {
          ...r,
          matches: r.matches.map((m) =>
            m.id === activeMatch.id
              ? {
                  ...m,
                  questionIds: [...(m.questionIds || []), candidate.id],
                  questionDeliveryModes: {
                    ...(m.questionDeliveryModes || {}),
                    [candidate.id]: 'BUZZER',
                  },
                }
              : m
          ),
        };
      })
    );
    setTieBreakerModal(null);
    setMatchTieNotice(
      `⚡ Sudden-Death Buzzer Tie-Breaker loaded for ${tieBreakerModal.tiedSlots.map((t) => t.label).join(' vs ')} (non-tied teams locked out).`
    );
    setParkedTieMatchIds((prev) => prev.filter((id) => id !== activeMatch.id));
    resetForQuestion(targetIdx, safeRoundIdx);
    // Lock out all NON-tied teams AFTER resetForQuestion so ONLY the tied teams can buzz in!
    syncBuzzerToServer({
      status: 'OPEN',
      lockedOutTeamIds: nonTiedTeamIds,
    });
    setScreenMode('QUESTION_STAGE');
    recordAuditEvent({
      category: 'ROUND_MATCH',
      actionType: 'TIE_BREAKER_QUESTION_LAUNCHED',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      roundId: activeRound.id,
      matchId: activeMatch.id,
      matchLabel: activeMatch.title,
      questionId: candidate.id,
      summary: `Launched sudden-death BUZZER tie-breaker (spare Q: ${candidate.id}) exclusively for ${tieBreakerModal.tiedSlots.map((t) => t.label).join(' vs ')}`,
    });
  };

  const handleResolveTieBreakerManually = (selectedTiedSlotIds: string[]) => {
    if (!activeRound || !activeMatch || !tieBreakerModal) return;
    const advancingSlotIds = [...tieBreakerModal.guaranteedSlotIds, ...selectedTiedSlotIds];
    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id || !r.matches) return r;
        return {
          ...r,
          matches: r.matches.map((m) =>
            m.id === activeMatch.id
              ? {
                  ...m,
                  status: 'COMPLETED',
                  advancingSlotIds,
                  resolvedTieSlotIds: advancingSlotIds,
                }
              : m
          ),
        };
      })
    );
    setTieBreakerModal(null);
    setMatchTieNotice(null);
    setParkedTieMatchIds((prev) => prev.filter((id) => id !== activeMatch.id));
    setScreenMode('ROUND_SUMMARY');
    emitStageAudio('round_end');
    recordAuditEvent({
      category: 'ROUND_MATCH',
      actionType: 'MATCH_TIE_RESOLVED_MANUAL',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      roundId: activeRound.id,
      roundLabel: activeRound.title?.en || activeRound.title?.mr || `Round ${activeRound.index}`,
      matchId: activeMatch.id,
      matchLabel: activeMatch.title,
      summary: `Tie-breaker resolved by conductor for ${activeMatch.title} · Advancing: ${advancingSlotIds.map((sid) => resolveSlotDisplayLabel(sid, fixtureSlots, teams)).join(', ')}`,
    });
  };

  const handleParkTieBreakerForLater = () => {
    if (!tieBreakerModal) return;
    const { matchId, matchTitle, tiedSlots } = tieBreakerModal;
    setParkedTieMatchIds((prev) => Array.from(new Set([...prev, matchId])));
    setMatchTieNotice(
      `Tie-breaker parked for later on ${matchTitle} (${tiedSlots.map((t) => t.label).join(' vs ')}). Audience screen untouched — you can run other matches and return anytime.`
    );
    setTieBreakerModal(null);
  };

  const handleAdvanceRoundWinners = () => {
    if (!activeRound) return;
    const res = advanceRoundWinnersToNextRound(rounds, safeRoundIdx);
    if (!res.ok) {
      if (res.error) setMatchTieNotice(res.error);
      return;
    }
    const nextRounds = res.rounds;
    setRounds(nextRounds);
    recordAuditEvent({
      category: 'SEATING_BRACKET',
      actionType: 'ROUND_WINNERS_ADVANCED',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      roundId: activeRound.id,
      roundLabel: activeRound.title?.en || activeRound.title?.mr || `Round ${activeRound.index}`,
      summary: `Advanced Round ${activeRound.index} winners to Round ${activeRound.index + 1}`,
    });
    if (safeRoundIdx + 1 < nextRounds.length) {
      const nextRound = nextRounds[safeRoundIdx + 1];
      const nextMatch = nextRound?.matches?.[0];
      setActiveRoundIdx(safeRoundIdx + 1);
      setActiveMatchId(nextMatch?.id || '');
      setActiveTeamIdx(0);
      setPassedToTeamIdx(null);
      setMatchTieNotice(null);
      const firstQId = nextMatch?.questionIds?.[0] || nextRound?.questionIds?.[0];
      const firstIdx = firstQId ? questions.findIndex((q) => q.id === firstQId) : 0;
      resetForQuestion(firstIdx >= 0 ? firstIdx : 0, safeRoundIdx + 1);
      setScreenMode('ROUND_INTRO');
      emitStageAudio('round_intro');
    }
  };

  // Keyboard shortcuts for Live Conductor — Single-Attachment Ref Listener (Zero listener churn!)
  const keydownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keydownHandlerRef.current = (e: KeyboardEvent) => {
    if (activeTab !== 'LIVE_CONDUCTOR' || activeQuizStatus !== 'LIVE') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      handleToggleTimer();
      return;
    }
    // P1-4: Block option/scoring/pass hotkeys while Buzzer is OPEN and unclaimed!
    const isBuzzerWaiting =
      (activeRound?.mode === 'BUZZER' || activeRound?.allocationMode === 'BUZZER') &&
      buzzerState.status === 'OPEN';
    if (isBuzzerWaiting) return;
    // Guard against accidental option/lock/score hotkeys before the timer has started!
    if (timerStatus === 'IDLE' && ['1', '2', '3', '4', 'l', 'L', 'r', 'R', 'w', 'W'].includes(e.key)) {
      return;
    }
    if (['1', '2', '3', '4'].includes(e.key)) {
      if (activeQuestion?.typeId === 'RAPID_FIRE') {
        if (e.key === '1') handleRapidFireAttempt('CORRECT');
        else if (e.key === '2') handleRapidFireAttempt('WRONG');
        else if (e.key === '3') handleRapidFireAttempt('PASS');
      } else if (activeQuestion?.options) {
        const opt = activeQuestion.options[parseInt(e.key, 10) - 1];
        if (opt) handleSelectOption(opt.optionId);
      }
    } else if (e.key === 'l' || e.key === 'L') {
      handleLockSelection();
    } else if (e.key === 'r' || e.key === 'R') {
      if (isAutoEval) handleRevealAndAutoScore();
      else handleRevealAndScore('CORRECT');
    } else if ((e.key === 'w' || e.key === 'W') && !isAutoEval) {
      handleRevealAndScore('WRONG');
    } else if (e.key === 'p' || e.key === 'P') {
      handlePassOrBounce();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      handleUndo();
    }
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keydownHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // P0-3: Single source of truth for live stage scores (respects activeMatch.scoresBySlot on RESET_PER_ROUND!)
  const effectiveStageScores = useMemo(() => {
    if (activeMatch && activeRound?.matches && activeRound.matches.length > 0 && activeRound.advancementRule?.scoreCarryOver !== 'CARRY_OVER') {
      const scoped: Record<string, number> = { ...teamScores };
      for (const t of liveStageTeams) {
        const sid = slotIdByTeamId.get(t.id);
        if (sid && typeof activeMatch.scoresBySlot?.[sid] === 'number') {
          scoped[t.id] = activeMatch.scoresBySlot[sid];
        } else if (sid) {
          scoped[t.id] = 0;
        }
      }
      return scoped;
    }
    return teamScores;
  }, [activeMatch, activeRound, liveStageTeams, slotIdByTeamId, teamScores]);

  // Leaderboard & Projections (scoped to liveStageTeams so Match 1 only ranks its 4 teams!)
  const sortedLeaderboard = useMemo(() => {
    return [...liveStageTeams]
      .map((t) => ({
        teamId: t.id,
        teamName: t.teamName,
        schoolName: t.schoolName,
        tableBadge: t.tableBadge,
        scoreHalfPoints: effectiveStageScores[t.id] ?? 0,
        rank: 1,
        status: 'ACTIVE' as const,
      }))
      .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints)
      .map((t, i) => ({ ...t, rank: i + 1 }));
  }, [liveStageTeams, effectiveStageScores]);

  const questionStage: PublicQuestionStageView = {
    quizQuestionId: activeQuestion.id,
    typeId: activeQuestion.typeId as any,
    phase: revealedPhase,
    prompt: activeQuestion.prompt,
    activeTeamId,
    passedToTeamId,
    options: activeQuestion.options?.map((o) => ({
      optionId: o.optionId,
      displayKey: o.displayKey,
      label: o.label,
    })),
    selectedOptionIds,
    isSelectionLocked,
    revealedCorrectOptionIds:
      revealedPhase === 'REVEALED' ? (activeQuestion.secretPayload.correctOptionIds as string[]) : undefined,
    revealedAnswerDisplay:
      revealedPhase === 'REVEALED' ? activeQuestion.secretPayload.officialAnswerDisplay : undefined,
    revealedClues: activeQuestion.clues?.slice(0, revealedCluesCount),
    totalCluesCount: activeQuestion.clues?.length,
    mediaAssetId: activeQuestion.mediaAssetId,
    wageredHalfPoints,
    wordGraphemeSlots: activeQuestion.wordGraphemeSlots?.map((s: any) => ({
      index: s.index,
      grapheme: s.grapheme ?? s.character ?? '',
      isSpace: Boolean(s.isSpace),
      isRevealed: Boolean(s.isRevealed) || revealedGraphemes.includes(s.index) || revealedPhase === 'REVEALED',
    })),
    visualTileMask: activeQuestion.visualRevealConfig
      ? {
          rows: activeQuestion.visualRevealConfig.rows,
          cols: activeQuestion.visualRevealConfig.cols,
          revealedTileIndices: revealedTiles,
        }
      : undefined,
    showDidYouKnow: revealedPhase === 'REVEALED' && showDidYouKnowOnAudience,
    revealedDidYouKnow:
      revealedPhase === 'REVEALED' && showDidYouKnowOnAudience
        ? activeQuestion.secretPayload.didYouKnow || activeQuestion.secretPayload.hostNotes
        : undefined,
    submittedTeamAnswerText:
      revealedPhase === 'REVEALED' && !isAutoEval && openEndedAnswerText.trim()
        ? openEndedAnswerText.trim()
        : undefined,
    submittedTeamOutcome:
      revealedPhase === 'REVEALED' && !isAutoEval && openEndedOutcome
        ? openEndedOutcome
        : undefined,
  };

  const isBuzzerActiveRound = isQuestionBuzzerInMatch(activeRound, activeMatch, activeQuestion?.id);

  // Strict guard for ad-hoc live toggle (Regular <-> Buzzer) on Live Conductor desk
  const hasAttemptsForActiveQ = Boolean(
    activeQuestion &&
      attemptLog.some(
        (a) => a.questionId === activeQuestion.id && (!activeMatch?.id || !a.matchId || a.matchId === activeMatch.id)
      )
  );
  const canToggleQuestionDeliveryMode = Boolean(
    isLiveMutable &&
      activeQuestion &&
      activeMatch &&
      revealedPhase === 'SHOWN' &&
      timerStatus === 'IDLE' &&
      selectedOptionIds.length === 0 &&
      passedToTeamIdx === null &&
      !hasAttemptsForActiveQ
  );
  const toggleDeliveryDisabledReason = !isLiveMutable
    ? 'Quiz must be LIVE to switch question mode.'
    : hasAttemptsForActiveQ || revealedPhase !== 'SHOWN'
    ? 'Question already locked/scored — undo first to change mode.'
    : timerStatus !== 'IDLE'
    ? 'Reset timer to IDLE before switching delivery mode.'
    : selectedOptionIds.length > 0 || passedToTeamIdx !== null
    ? 'Clear selection/pass before switching delivery mode.'
    : undefined;

  const handleToggleActiveQuestionDeliveryMode = () => {
    if (!canToggleQuestionDeliveryMode || !activeRound || !activeMatch || !activeQuestion) return;
    const qId = activeQuestion.id;
    const currentlyBuzzer = isQuestionBuzzerInMatch(activeRound, activeMatch, qId);
    const nextMode: 'REGULAR' | 'BUZZER' = currentlyBuzzer ? 'REGULAR' : 'BUZZER';
    const roundDefaultBuzzer = activeRound.mode === 'BUZZER' || activeRound.allocationMode === 'BUZZER';

    setRounds((prev) =>
      prev.map((r) => {
        if (r.id !== activeRound.id) return r;
        return {
          ...r,
          matches: (r.matches || []).map((m) => {
            if (m.id !== activeMatch.id) return m;
            const nextMap = { ...(m.questionDeliveryModes || {}) };
            if ((nextMode === 'BUZZER') === roundDefaultBuzzer) {
              delete nextMap[qId];
            } else {
              nextMap[qId] = nextMode;
            }
            return { ...m, questionDeliveryModes: Object.keys(nextMap).length > 0 ? nextMap : undefined };
          }),
        };
      })
    );

    if (nextMode === 'BUZZER') {
      syncBuzzerToServer({ status: 'OPEN', lockedOutTeamIds: [] });
    } else {
      syncBuzzerToServer({ status: 'CLOSED', lockedOutTeamIds: [] });
    }
    recordAuditEvent({
      category: 'ROUND_MATCH',
      actionType: nextMode === 'BUZZER' ? 'QUESTION_SWITCHED_TO_BUZZER' : 'QUESTION_SWITCHED_TO_REGULAR',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      roundId: activeRound.id,
      matchId: activeMatch.id,
      questionId: qId,
      summary: `Switched Q${posInRound + 1} delivery mode to ${nextMode} in ${activeMatch.title}`,
    });
  };

  const activeQuizLiveObject = useMemo<StoredQuizRecord | undefined>(() => {
    const base = quizzes.find((q) => q.id === activeQuizId);
    if (!base) return undefined;
    return {
      ...base,
      title: eventTitle,
      organizationName,
      status: activeQuizStatus,
      teams,
      rounds,
      questions,
      teamScores,
      attemptLog,
      stageBranding,
      fixtureSlots,
    };
  }, [quizzes, activeQuizId, eventTitle, organizationName, activeQuizStatus, teams, rounds, questions, teamScores, attemptLog, stageBranding, fixtureSlots]);

  const liveDrawEligibility = useMemo(() => canRunPreQuizBracketDraw(activeQuizLiveObject), [activeQuizLiveObject]);

  const handleApplyBracketDrawPlan = (plan: TransparentBracketDrawPlan) => {
    if (!activeQuizLiveObject) return;
    const updatedQuiz = applyBracketDrawToQuiz(activeQuizLiveObject, plan);
    setRounds(updatedQuiz.rounds);
    setActiveRoundIdx(0);
    setActiveMatchId(updatedQuiz.rounds?.[0]?.matches?.[0]?.id || '');
    setActiveTeamIdx(0);
    setPassedToTeamIdx(null);
    setBracketDrawState(null);
    setScreenMode('TOURNAMENT_BRACKET');
    emitStageAudio('round_intro');
    recordAuditEvent({
      category: 'SEATING_BRACKET',
      actionType: 'BRACKET_DRAW_APPLIED',
      severity: 'NOTICE',
      actorRole: 'CONDUCTOR',
      summary: `Applied Live Transparent Draw #${plan.drawNumber} (Seed ${plan.seedCode}) across ${plan.matchCapacities.length} Round 1 match(es)`,
      details: { drawNumber: plan.drawNumber, seedCode: plan.seedCode, assignmentsByMatchId: plan.assignmentsByMatchId },
    });
  };
  const hasMultiMatchRound = (activeRound?.matches?.length || 0) > 1;
  const audienceRoundTitle = useMemo(() => {
    const base = activeRound?.title ?? { mr: 'फेरी १', en: 'Round 1' };
    if (!hasMultiMatchRound || !activeMatch) return base;
    return {
      mr: `${base.mr || base.en || 'फेरी'} · ${activeMatch.title}`,
      hi: base.hi ? `${base.hi} · ${activeMatch.title}` : undefined,
      en: `${base.en || base.mr || 'Round'} · ${activeMatch.title}`,
    };
  }, [activeRound, activeMatch, hasMultiMatchRound]);

  const resolvedRulesView = useMemo(() => {
    const defaultAutoRules: LocalizedText = {
      mr: `थेट बरोबर उत्तर: +${(activeRound?.scoringRule?.directCorrectHalfPoints ?? 20) / 2} गुण\nपास / बाउन्स उत्तर: +${(activeRound?.scoringRule?.passBounceCorrectHalfPoints ?? 10) / 2} गुण\nप्रत्येक प्रश्नासाठी वेळ: ${activeRound?.timerDurationSeconds ?? 30} सेकंद\nसंचालक व निर्णायकांचा निर्णय अंतिम राहील.`,
      hi: `सीधे सही उत्तर: +${(activeRound?.scoringRule?.directCorrectHalfPoints ?? 20) / 2} अंक\nपास / बाउंस उत्तर: +${(activeRound?.scoringRule?.passBounceCorrectHalfPoints ?? 10) / 2} अंक\nप्रत्येक प्रश्न का समय: ${activeRound?.timerDurationSeconds ?? 30} सेकंड\nसंचालक एवं निर्णायक मंडल का निर्णय अंतिम होगा।`,
      en: `Direct correct answer: +${(activeRound?.scoringRule?.directCorrectHalfPoints ?? 20) / 2} pts\nPass / Bounce correct: +${(activeRound?.scoringRule?.passBounceCorrectHalfPoints ?? 10) / 2} pts\nTime limit per question: ${activeRound?.timerDurationSeconds ?? 30} seconds\nThe Quizmaster's decision is final.`,
    };
    const hasText = (lt?: LocalizedText) => Boolean(lt && ((lt.mr && lt.mr.trim()) || (lt.hi && lt.hi.trim()) || (lt.en && lt.en.trim())));
    if (rulesViewScope === 'QUIZ') {
      return {
        scope: 'QUIZ' as const,
        title: { mr: 'स्पर्धेचे नियम व अटी', hi: 'प्रतियोगिता के नियम एवं शर्तें', en: 'Quiz Rules & Regulations' },
        body: hasText(quizRules) ? quizRules! : defaultAutoRules,
      };
    }
    if (rulesViewScope === 'SUBROUND' && activeSubroundCtx?.isExplicit) {
      const sr = activeSubroundCtx.subround;
      const srDirect = (sr.scoringRule?.directCorrectHalfPoints ?? 20) / 2;
      const srWrong = (sr.buzzerWrongPenaltyHalfPoints ?? sr.scoringRule?.directWrongHalfPoints ?? 0) / 2;
      const autoSrRules: LocalizedText = {
        mr: `बरोबर उत्तर: +${srDirect} गुण${srWrong > 0 ? `\nचुकीचे उत्तर: -${srWrong} गुण` : ''}\nवेळेची मर्यादा: ${sr.timerDurationSeconds ?? 30} सेकंद${sr.mode === 'DIRECT_ONLY' ? '\nपास करण्याची परवानगी नाही.' : ''}`,
        hi: `सही उत्तर: +${srDirect} अंक${srWrong > 0 ? `\nगलत उत्तर: -${srWrong} अंक` : ''}\nसमय सीमा: ${sr.timerDurationSeconds ?? 30} सेकंड${sr.mode === 'DIRECT_ONLY' ? '\nपास की अनुमति नहीं है।' : ''}`,
        en: `Correct answer: +${srDirect} pts${srWrong > 0 ? `\nWrong penalty: -${srWrong} pts` : ''}\nTime limit: ${sr.timerDurationSeconds ?? 30} seconds${sr.mode === 'DIRECT_ONLY' ? '\nNo passing allowed.' : ''}`,
      };
      return {
        scope: 'SUBROUND' as const,
        title: {
          mr: `${sr.title?.mr || sr.title?.en || `उपफेरी ${sr.index}`} — नियम`,
          hi: `${sr.title?.hi || sr.title?.en || `उप-राउंड ${sr.index}`} — नियम`,
          en: `${sr.title?.en || sr.title?.mr || `Subround ${sr.index}`} — Rules`,
        },
        body: hasText(sr.rules) ? sr.rules! : hasText(activeRound?.rules) ? activeRound!.rules! : autoSrRules,
      };
    }
    if (rulesViewScope === 'MATCH') {
      return {
        scope: 'MATCH' as const,
        title: {
          mr: `${activeMatch?.title || 'सामना'} — नियम`,
          hi: `${activeMatch?.title || 'मैच'} — नियम`,
          en: `${activeMatch?.title || 'Match'} — Rules`,
        },
        body: hasText(activeMatch?.rules)
          ? activeMatch!.rules!
          : hasText(activeRound?.rules)
          ? activeRound!.rules!
          : hasText(quizRules)
          ? quizRules!
          : defaultAutoRules,
      };
    }
    return {
      scope: 'ROUND' as const,
      title: {
        mr: `फेरी ${activeRound?.index ?? 1} — नियम व अटी`,
        hi: `राउंड ${activeRound?.index ?? 1} — नियम एवं शर्तें`,
        en: `Round ${activeRound?.index ?? 1} — Rules & Regulations`,
      },
      body: hasText(activeRound?.rules) ? activeRound!.rules! : hasText(quizRules) ? quizRules! : defaultAutoRules,
    };
  }, [rulesViewScope, quizRules, activeRound, activeMatch, activeSubroundCtx]);

  const wrappedShowcaseCards = useMemo(() => {
    const activeQuizRec = quizzes.find((q) => q.id === activeQuizId);
    if (!activeQuizRec) return [];
    const liveQuizRec: StoredQuizRecord = {
      ...activeQuizRec,
      teams,
      rounds,
      questions,
      teamScores,
      attemptLog,
      stageBranding,
    };
    const bundle = computeQuizWrapped(liveQuizRec, mergedQuestionLibrary, effectiveDevanagari);
    const pickText = (lt: any) =>
      (lt && typeof lt === 'object' ? (lt[language] || lt.en || lt.mr || lt.hi || '') : String(lt || ''));
    return bundle.quizCards.map((c) => ({
      id: c.id,
      eyebrow: pickText(c.eyebrow),
      headline: pickText(c.headline),
      subheadline: pickText(c.subheadline),
      heroValue: c.heroMetric,
      heroLabel: pickText(c.heroMetricLabel),
      accentHex: c.persona?.accentHex || activeStageTemplate.accentHex,
      podium: c.podium?.map((p) => ({
        rank: p.rank,
        teamName: p.teamName,
        schoolName: p.schoolName,
        scorePts: p.scoreHalfPoints / 2,
      })),
      stats: c.stats?.map((s) => ({ label: pickText(s.label), value: s.value })),
      bars: c.bars?.map((b) => ({
        label: b.label,
        value: b.valuePct,
        max: 100,
        display: b.valueText,
      })),
      badges: c.awards?.map((a) => `${a.icon} ${pickText(a.title)}`),
      quote: pickText(c.editorialQuote) || undefined,
    }));
  }, [
    quizzes,
    activeQuizId,
    teams,
    rounds,
    questions,
    teamScores,
    attemptLog,
    stageBranding,
    mergedQuestionLibrary,
    language,
    effectiveDevanagari,
    activeStageTemplate.accentHex,
  ]);

  const audienceProjection: PublicAudienceProjection = {
    quizId: activeQuizId,
    seq: 1,
    screenMode,
    isPracticeMode: activeQuizType === 'PRACTICE',
    stageTemplate: activeStageTemplate,
    stageBranding,
    rulesView: resolvedRulesView,
    buzzerState: isBuzzerActiveRound ? buzzerState : undefined,
    currentRoundIndex: activeRound?.index ?? 1,
    currentRoundTitle: audienceRoundTitle,
    currentSubroundIndex: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subroundIndex : undefined,
    totalSubroundsInMatch: activeSubroundCtx?.isExplicit ? activeSubroundCtx.totalSubrounds : undefined,
    currentSubroundTitle: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subround.title : undefined,
    currentQuestionInSubround: activeSubroundCtx?.isExplicit ? activeSubroundCtx.positionInSubround + 1 : undefined,
    totalQuestionsInSubround: activeSubroundCtx?.isExplicit ? activeSubroundCtx.totalQuestionsInSubround : undefined,
    currentQuestionIndex: posInRound + 1,
    totalQuestionsInRound: roundQuestionIndices.length,
    subroundIntroView: activeSubroundCtx?.isExplicit
      ? {
          roundTitle: activeRound?.title ?? { mr: 'फेरी', en: 'Round' },
          matchTitle: activeMatch?.title || '',
          subroundIndex: activeSubroundCtx.subroundIndex,
          totalSubrounds: activeSubroundCtx.totalSubrounds,
          subroundTitle: activeSubroundCtx.subround.title,
          mode: activeSubroundCtx.subround.mode,
          directPts:
            (activeSubroundCtx.subround.mode === 'BUZZER'
              ? activeSubroundCtx.subround.buzzerCorrectHalfPoints ?? activeSubroundCtx.subround.scoringRule?.directCorrectHalfPoints ?? 20
              : activeSubroundCtx.subround.scoringRule?.directCorrectHalfPoints ?? 20) / 2,
          passPts: (activeSubroundCtx.subround.scoringRule?.passBounceCorrectHalfPoints ?? 0) / 2,
          wrongPenaltyPts:
            Math.abs(
              activeSubroundCtx.subround.mode === 'BUZZER'
                ? activeSubroundCtx.subround.buzzerWrongPenaltyHalfPoints ?? activeSubroundCtx.subround.scoringRule?.directWrongHalfPoints ?? 0
                : activeSubroundCtx.subround.scoringRule?.directWrongHalfPoints ?? 0
            ) / 2,
          timerSec: activeSubroundCtx.subround.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30,
          questionCount: activeSubroundCtx.totalQuestionsInSubround,
          rules: activeSubroundCtx.subround.rules,
          upcomingRoadmap: activeSubroundCtx.roadmap.map((step) => ({
            index: step.subround.index,
            title: step.subround.title,
            mode: step.subround.mode,
            questionCount: step.questionCount,
            status: step.status,
          })),
        }
      : undefined,
    timerStatus,
    timerRemainingMs: displayTimerMs,
    timerTotalDurationMs,
    leaderboard: sortedLeaderboard,
    lastScoreEvent: projectorScoreBadge ?? undefined,
    questionStage,
    eliminationView: {
      advancingTeamIds: sortedLeaderboard.slice(0, activeRound?.keepTopN ?? 4).map((t) => t.teamId),
      eliminatedTeamIds: sortedLeaderboard.slice(activeRound?.keepTopN ?? 4).map((t) => t.teamId),
    },
    wrappedShowcase:
      screenMode === 'QUIZ_WRAPPED_SHOWCASE' && wrappedShowcaseCards.length > 0
        ? {
            slideIndex: Math.min(wrappedSlideIdx, wrappedShowcaseCards.length - 1),
            totalSlides: wrappedShowcaseCards.length,
            quizTitle: eventTitle,
            card: wrappedShowcaseCards[Math.min(wrappedSlideIdx, wrappedShowcaseCards.length - 1)],
          }
        : undefined,
    matrixScoresheet:
      screenMode === 'SCORESHEET_MATRIX'
        ? computeMatrixScoresheet(
            {
              id: activeQuizId,
              title: eventTitle,
              organizationName,
              status: activeQuizStatus,
              teams,
              rounds,
              questions,
              teamScores,
              attemptLog,
              stageBranding,
              fixtureSlots,
            } as any,
            {
              language,
              useDevanagariNumerals: effectiveDevanagari,
              matchId: activeMatch?.id,
              scopedTeams: liveStageTeams,
              activeRoundIdx: safeRoundIdx,
              activeSubroundId: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subround.id : undefined,
            }
          )
        : undefined,
    tournamentBracketView:
      screenMode === 'TOURNAMENT_BRACKET' && activeQuizLiveObject
        ? buildTournamentBracketView(activeQuizLiveObject, language, masterTeams)
        : undefined,
    bracketDrawState:
      screenMode === 'BRACKET_DRAW_LIVE' && bracketDrawState
        ? bracketDrawState
        : undefined,
  };

  const conductorProjection: PrivateConductorProjection = {
    ...audienceProjection,
    privateCorrectAnswerDisplay: activeQuestion.secretPayload.officialAnswerDisplay,
    privateHostNotes: activeQuestion.secretPayload.hostNotes,
    privateHostClue: activeQuestion.secretPayload.hostClue,
    privateDidYouKnow: activeQuestion.secretPayload.didYouKnow,
    legalActions: ['SELECT_OPTION', 'LOCK_SELECTION', 'REVEAL_AND_SCORE', 'PASS_BOUNCE', 'UNDO'],
  };

  // Filtered Question Bank
  const filteredBankQuestions = useMemo(() => {
    return questions
      .filter((q) => {
        if (bankSubjectFilter !== 'ALL' && q.subjectTag !== bankSubjectFilter) return false;
        if (bankDifficultyFilter !== 'ALL' && q.difficulty !== bankDifficultyFilter) return false;
        if (bankTypeFilter !== 'ALL' && q.typeId !== bankTypeFilter) return false;
        if (bankSearch.trim()) {
          const query = bankSearch.toLowerCase();
          const matchPrompt = Object.values(q.prompt || {}).some((t) => typeof t === 'string' && t.toLowerCase().includes(query));
          const matchAnswer = Object.values(q.secretPayload?.officialAnswerDisplay || {}).some((t) => typeof t === 'string' && t.toLowerCase().includes(query));
          const matchSubject = (q.subjectTag ?? '').toLowerCase().includes(query);
          return matchPrompt || matchAnswer || matchSubject;
        }
        return true;
      })
      .sort((a, b) => {
        if (bankSortBy === 'DIFFICULTY') return (a.difficulty ?? '').localeCompare(b.difficulty ?? '');
        if (bankSortBy === 'SUBJECT') return (a.subjectTag ?? '').localeCompare(b.subjectTag ?? '');
        return 0;
      });
  }, [questions, bankSearch, bankSubjectFilter, bankDifficultyFilter, bankTypeFilter, bankSortBy]);

  const uniqueSubjects = useMemo(() => Array.from(new Set(questions.map((q) => q.subjectTag ?? 'General'))), [questions]);

  const toggleFullscreen = () => {
    const el = document.getElementById('projector-stage-container');
    if (!el) return;
    if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  return (
    <div className="app-shell">
      {/* Collapsible Left Navigation Sidebar (Full 232px <-> Compact 56px Rail) */}
      <aside className={`app-sidebar ${sidebarOpen ? '' : 'collapsed'}`} aria-label="Main Navigation">
        <div className="sidebar-brand" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: sidebarOpen ? 'space-between' : 'center', alignItems: 'center', gap: '4px' }}>
            {sidebarOpen && <span className="brand-title" style={{ fontSize: 'var(--text-md)' }}>प्रश्नमंजुषा</span>}
            <button
              type="button"
              className="tool-btn"
              onClick={toggleSidebar}
              title={sidebarOpen ? 'Collapse Sidebar' : 'Expand Sidebar'}
              style={{ padding: '3px 8px', fontSize: '0.8rem' }}
            >
              {sidebarOpen ? '«' : '»'}
            </button>
          </div>
          {sidebarOpen && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="brand-badge">
                {systemInfo ? `v${systemInfo.appVersion}` : 'QPMS 2.0'}
              </span>
              <span className={`status-pill ${backendConnected ? 'ok' : 'warn'}`}>
                {backendConnected ? (systemInfo?.isPortableMode ? 'USB · SQLite' : 'SQLite') : 'Local'}
              </span>
            </div>
          )}
        </div>

        {/* Active Quiz Quick Switcher (Expanded Only) */}
        {sidebarOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
            <span className="sidebar-group-label">Active Quiz</span>
            <select
              className="form-select"
              style={{ height: '32px', fontSize: 'var(--text-xs)' }}
              aria-label="Active Quiz"
              value={activeQuizId}
              onChange={(e) => {
                const found = quizzes.find((q) => q.id === e.target.value);
                if (!found || found.id === activeQuizId) return;
                if (activeQuizStatus === 'LIVE' && (timerStatus === 'RUNNING' || activeMatch?.status === 'LIVE')) {
                  setPendingConfirm({
                    severity: 'warn',
                    title: `Switch Active Quiz to "${found.title}"?`,
                    message: `"${eventTitle}" is currently LIVE on stage. Switching quizzes will immediately replace the Audience Projector feed.`,
                    consequences: [
                      timerStatus === 'RUNNING' ? 'The active countdown timer will be stopped.' : 'The current live match view will be hidden from the projector.',
                      'Your current scores and attempt log are safely saved in SQLite.',
                    ],
                    confirmLabel: `Switch to "${found.title}"`,
                    safeAlternative: {
                      label: 'Pause Current Quiz & Stay',
                      onClick: () => handleChangeQuizStatus(activeQuizId, 'PAUSED'),
                    },
                    onConfirm: () => loadQuizIntoWorkspace(found),
                  });
                  return;
                }
                loadQuizIntoWorkspace(found);
              }}
            >
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} ({q.quizType})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Group 1: Quizzes & Live Stage */}
        <div className="sidebar-group">
          {sidebarOpen && (
            <button
              type="button"
              className="sidebar-group-toggle"
              aria-expanded={navSections.live}
              onClick={() => toggleNavSection('live')}
            >
              <span>Live Stage</span>
              <span>{navSections.live ? '▾' : '▸'}</span>
            </button>
          )}
          {(!sidebarOpen || navSections.live) &&
            [
              { id: 'QUIZZES' as const, short: 'QZ', label: 'Quizzes & Builder', badge: quizzes.length },
              { id: 'LIVE_CONDUCTOR' as const, short: 'LC', label: 'Live Conductor' },
              { id: 'FULL_PROJECTOR' as const, short: 'PR', label: 'Audience Projector' },
              { id: 'PRE_FLIGHT' as const, short: 'PF', label: 'Pre-Flight Check' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={`sidebar-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleTabChange(item.id)}
              >
                {sidebarOpen ? (
                  <>
                    <span>{item.label}</span>
                    {item.badge !== undefined && <span className="num">{item.badge}</span>}
                  </>
                ) : (
                  <span className="num" style={{ fontWeight: 700 }}>{item.short}</span>
                )}
              </button>
            ))}
        </div>

        {/* Group 2: Authoring */}
        <div className="sidebar-group">
          {sidebarOpen && (
            <button
              type="button"
              className="sidebar-group-toggle"
              aria-expanded={navSections.authoring}
              onClick={() => toggleNavSection('authoring')}
            >
              <span>Authoring</span>
              <span>{navSections.authoring ? '▾' : '▸'}</span>
            </button>
          )}
          {(!sidebarOpen || navSections.authoring) &&
            [
              { id: 'QUESTION_STUDIO' as const, short: 'QS', label: 'Question Studio', badge: mergedQuestionLibrary.length },
              { id: 'TEAMS' as const, short: 'TM', label: 'Teams & POCs', badge: teams.length },
              { id: 'STAGE_THEMES' as const, short: 'QT', label: 'Question Templates' },
              { id: 'IMPORT_BACKUP' as const, short: 'IB', label: 'Import & Export' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={`sidebar-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleTabChange(item.id)}
              >
                {sidebarOpen ? (
                  <>
                    <span>{item.label}</span>
                    {item.badge !== undefined && <span className="num">{item.badge}</span>}
                  </>
                ) : (
                  <span className="num" style={{ fontWeight: 700 }}>{item.short}</span>
                )}
              </button>
            ))}
        </div>

        {/* Group 3: Outputs */}
        <div className="sidebar-group">
          {sidebarOpen && (
            <button
              type="button"
              className="sidebar-group-toggle"
              aria-expanded={navSections.outputs}
              onClick={() => toggleNavSection('outputs')}
            >
              <span>Outputs</span>
              <span>{navSections.outputs ? '▾' : '▸'}</span>
            </button>
          )}
          {(!sidebarOpen || navSections.outputs) &&
            [
              { id: 'PRINT_CENTER' as const, short: 'PT', label: 'Print & Certificates' },
              { id: 'ANALYTICS' as const, short: 'AN', label: 'Analytics' },
              { id: 'WRAPPED' as const, short: 'WR', label: 'Quiz Wrapped' },
              { id: 'REPORTS' as const, short: 'RP', label: 'Committee Reports' },
              { id: 'USER_MANUAL' as const, short: 'UM', label: 'User Manual' },
              { id: 'ABOUT' as const, short: 'IN', label: 'About & License' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={`sidebar-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleTabChange(item.id)}
              >
                {sidebarOpen ? <span>{item.label}</span> : <span className="num" style={{ fontWeight: 700 }}>{item.short}</span>}
              </button>
            ))}
        </div>
      </aside>

      {/* Right Main Column: Slim Top Context Bar + Active Workspace */}
      <div className="app-main-column">
        <header className="app-header">
          <div className="brand-badge-group">
            <button
              type="button"
              className="tool-btn"
              onClick={toggleSidebar}
              aria-label="Toggle Sidebar"
            >
              {sidebarOpen ? '« Collapse' : '» Menu'}
            </button>
            <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{eventTitle}</span>
            <select
              className="form-select"
              aria-label="Active Quiz Lifecycle Status"
              title="Change Active Quiz Status"
              value={activeQuizStatus}
              onChange={(e) => handleChangeQuizStatus(activeQuizId, e.target.value as QuizLifecycleStatus)}
              style={{
                height: '26px',
                width: 'auto',
                minWidth: '104px',
                fontSize: '0.72rem',
                fontWeight: 600,
                paddingInline: '8px',
                borderColor:
                  activeQuizStatus === 'LIVE'
                    ? 'var(--color-ok)'
                    : activeQuizStatus === 'PAUSED'
                    ? 'var(--color-warn)'
                    : activeQuizStatus === 'OPEN'
                    ? 'var(--color-cool)'
                    : 'var(--color-rule)',
                color:
                  activeQuizStatus === 'LIVE'
                    ? 'var(--color-ok)'
                    : activeQuizStatus === 'PAUSED'
                    ? 'var(--color-warn)'
                    : activeQuizStatus === 'OPEN'
                    ? 'var(--color-cool)'
                    : 'var(--color-muted)',
              }}
            >
              <option value="OPEN">● Open</option>
              <option value="LIVE">● Live</option>
              <option value="PAUSED">● Paused</option>
              <option value="COMPLETED">✓ Completed</option>
            </select>
          </div>

          <div className="header-controls">
            <div className="segmented-group" role="group" aria-label="Language">
              {(['mr', 'hi', 'en'] as LanguageCode[]).map((langCode) => (
                <button
                  key={langCode}
                  type="button"
                  className={`segmented-btn ${language === langCode ? 'active' : ''}`}
                  onClick={() => setLanguage(langCode)}
                >
                  {langCode === 'mr' ? 'मराठी' : langCode === 'hi' ? 'हिं' : 'En'}
                </button>
              ))}
            </div>

            <button type="button" className={`tool-btn ${isMuted ? 'danger' : ''}`} onClick={() => setIsMuted(sound.toggleMasterMute())}>
              {isMuted ? 'Muted' : 'Audio'}
            </button>

            <button type="button" className="tool-btn" onClick={() => setSettingsModalOpen(true)}>
              Display & LAN
            </button>

            <button type="button" className="tool-btn accent" onClick={() => setTutorialOpen(true)}>
              ? Guide
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="workspace-content">
          {systemInfo?.downgradeWarning && (
            <div
              role="alert"
              style={{
                marginBottom: 12,
                padding: '10px 14px',
                borderRadius: 8,
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.5)',
                color: 'var(--color-ink)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              ⚠️ {systemInfo.downgradeWarning}
            </div>
          )}
          {recoveryNotice && (
            <div
              role="status"
              style={{
                marginBottom: 12,
                padding: '10px 14px',
                borderRadius: 8,
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                color: 'var(--color-ink)',
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span>🛡️ {recoveryNotice}</span>
              <button type="button" className="tool-btn" onClick={() => setRecoveryNotice(null)}>
                Dismiss
              </button>
            </div>
          )}
          <Suspense fallback={<div className="lazy-view-fallback">Loading workspace…</div>}>
          {(activeTab === 'QUIZZES' || activeTab === 'ROUNDS' || activeTab === 'TOURNAMENT') && (
            <QuizBuilderView
              quizzes={quizzes}
              activeQuizId={activeQuizId}
              initialTab={quizBuilderInitialTab}
              masterTeams={masterTeams}
              questionLibrary={mergedQuestionLibrary}
              customStageTemplates={customStageTemplates}
              onSelectQuiz={(id) => {
                const found = quizzes.find((q) => q.id === id);
                if (found) loadQuizIntoWorkspace(found);
              }}
              onOpenLiveBracketDraw={(id) => {
                const found = quizzes.find((q) => q.id === id);
                if (found && id !== activeQuizId) loadQuizIntoWorkspace(found);
                setShowLiveDrawModal(true);
              }}
              onOpenLiveConductor={(id) => {
                const found = quizzes.find((q) => q.id === id);
                if (found) {
                  if (found.status === 'COMPLETED') {
                    loadQuizIntoWorkspace(found);
                    handleTabChange('ANALYTICS');
                    return;
                  }
                  const started = found.status === 'OPEN' || found.status === 'PAUSED' ? { ...found, status: 'LIVE' as const } : found;
                  if (started !== found) {
                    setQuizzes((prev) => prev.map((q) => (q.id === id ? started : q)));
                    persistQuizToBackend(started);
                  }
                  loadQuizIntoWorkspace(started);
                }
                handleTabChange('LIVE_CONDUCTOR');
              }}
              onCreateQuiz={({ title, organizationName: org, year, eventStartDate, eventEndDate, venue, officials, prizeDetails, quizType, status, fixtureCount, stageTemplateId, cloneFromQuizId }) => {
                const source = cloneFromQuizId ? quizzes.find((q) => q.id === cloneFromQuizId) : null;
                const slots = generateFixtureSlots(fixtureCount);
                const placeholderTeams = materializeQuizTeamsFromFixtures(slots, masterTeams, []);
                const defaultRound: RoundConfig = {
                  id: `R_${Date.now().toString(36).toUpperCase()}`,
                  index: 1,
                  title: { mr: 'फेरी १', en: 'Round 1' },
                  mode: 'PASS_BOUNCE',
                  allocationMode: 'TURN_BASED',
                  questionIds: [],
                  timerDurationSeconds: 30,
                  scoringRule: {
                    directCorrectHalfPoints: 20,
                    directWrongHalfPoints: 0,
                    passBounceCorrectHalfPoints: 10,
                    passBounceWrongHalfPoints: 0,
                    maxPasses: 2,
                  },
                };
                const clonedRounds: RoundConfig[] = source
                  ? (JSON.parse(JSON.stringify(source.rounds)) as RoundConfig[]).map((r, rIdx) => ({
                      ...r,
                      matches: r.matches?.map((m) => ({
                        ...m,
                        status: 'PENDING' as const,
                        scoresBySlot: {},
                        advancingSlotIds: undefined,
                        resolvedTieSlotIds: undefined,
                        participantSlotIds: rIdx === 0 ? m.participantSlotIds : [],
                      })),
                    }))
                  : [defaultRound];
                const rawNewQuiz: StoredQuizRecord = {
                  id: `quiz_${Date.now()}`,
                  title,
                  organizationName: org,
                  year,
                  eventStartDate,
                  eventEndDate,
                  venue,
                  officials,
                  prizeDetails,
                  quizType,
                  status,
                  stageTemplateId,
                  fixtureSlots: slots,
                  teams: placeholderTeams,
                  rounds: clonedRounds,
                  questions: source ? JSON.parse(JSON.stringify(source.questions)) : [],
                  teamScores: {},
                  attemptLog: [],
                  auditLog: [],
                };
                // P0-7: Always migrate fresh/cloned quiz into Match-native architecture so Round 1 Match 1 exists immediately!
                const newQuiz = migrateQuizToMatchArchitecture(rawNewQuiz, masterTeams);
                setQuizzes((prev) => [newQuiz, ...prev]);
                persistQuizToBackend(newQuiz);
                loadQuizIntoWorkspace(newQuiz);
              }}
              onUpdateQuizRecord={(updated) => {
                setQuizzes((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
                persistQuizToBackend(updated);
                if (updated.id === activeQuizId) {
                  setEventTitle(updated.title);
                  setOrganizationName(updated.organizationName);
                  setActiveQuizType(updated.quizType);
                  setActiveQuizStatus(updated.status || 'OPEN');
                  if (updated.stageTemplateId) setActiveStageTemplateId(updated.stageTemplateId);
                  if (updated.stageBranding) setStageBranding(updated.stageBranding);
                  if (updated.rules !== undefined) setQuizRules(updated.rules);
                  if (updated.conductorLayout) setConductorLayout(updated.conductorLayout);
                  if (updated.soundCueToggles) setSoundCueToggles(updated.soundCueToggles);
                  if (updated.tournament) setTournament(updated.tournament);
                  if (updated.fixtureSlots) setFixtureSlots(updated.fixtureSlots);
                  setTeams(updated.teams);
                  setRounds(updated.rounds);
                  setQuestions(updated.questions);
                }
              }}
              onDuplicateQuiz={(id) => {
                const source = quizzes.find((q) => q.id === id);
                if (!source) return;
                const clonedRounds: RoundConfig[] = (JSON.parse(JSON.stringify(source.rounds)) as RoundConfig[]).map((r, rIdx) => ({
                  ...r,
                  matches: r.matches?.map((m) => ({
                    ...m,
                    status: 'PENDING' as const,
                    scoresBySlot: {},
                    advancingSlotIds: undefined,
                    resolvedTieSlotIds: undefined,
                    participantSlotIds: rIdx === 0 ? m.participantSlotIds : [],
                  })),
                }));
                const copy: StoredQuizRecord = migrateQuizToMatchArchitecture(
                  {
                    ...JSON.parse(JSON.stringify(source)),
                    id: `quiz_${Date.now()}`,
                    title: `${source.title} (Copy)`,
                    status: 'OPEN',
                    rounds: clonedRounds,
                    teamScores: {},
                    attemptLog: [],
                    auditLog: [],
                  },
                  masterTeams
                );
                setQuizzes((prev) => [copy, ...prev]);
                persistQuizToBackend(copy);
                loadQuizIntoWorkspace(copy);
              }}
              onDeleteQuiz={(id) => {
                if (quizzes.length <= 1) return;
                const remaining = quizzes.filter((q) => q.id !== id);
                setQuizzes(remaining);
                fetch(`/api/v1/quizzes/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
                if (id === activeQuizId && remaining[0]) {
                  loadQuizIntoWorkspace(remaining[0]);
                }
              }}
              onUpsertMasterTeam={(t) => {
                setMasterTeams((prev) => {
                  const exists = prev.some((x) => x.id === t.id);
                  return exists ? prev.map((x) => (x.id === t.id ? t : x)) : [...prev, t];
                });
                fetch(`/api/v1/teams/${encodeURIComponent(t.id)}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(t),
                }).catch(() => {});
              }}
            />
          )}
        {activeTab === 'LIVE_CONDUCTOR' && (
          <LiveConductorView
            teams={liveStageTeams}
            rounds={rounds}
            activeRoundIdx={safeRoundIdx}
            questions={questions}
            roundQuestionIndices={roundQuestionIndices}
            currentQuestionIdx={safeQuestionIdx}
            revealedPhase={revealedPhase}
            activeTeamIdx={safeTeamIdx}
            passedToTeamIdx={passedToTeamIdx}
            teamScores={effectiveStageScores}
            attemptLog={attemptLog}
            timerRemainingMs={displayTimerMs}
            timerStatus={timerStatus}
            screenMode={screenMode}
            language={language}
            secondaryLanguage={secondaryLanguage}
            useDevanagariNumerals={effectiveDevanagari}
            themeMode={themeMode}
            washedOutSimulator={washedOutSimulator}
            organizationName={organizationName}
            eventTitle={eventTitle}
            audienceProjection={audienceProjection}
            conductorProjection={conductorProjection}
            isAutoEvaluated={isAutoEval}
            autoEvalPreview={autoEvalPreview}
            lastScoreTransaction={lastScoreTransaction}
            onSelectTeam={(idx) => {
              setActiveTeamIdx(idx);
              setPassedToTeamIdx(null);
            }}
            onSelectRound={(rIdx) => handleSelectRound(rIdx, true)}
            onAdvanceToNextRound={() => handleSelectRound(safeRoundIdx + 1, true)}
            onLaunchFinalPodium={() => {
              setScreenMode('FINAL_PODIUM');
              emitStageAudio('podium_fanfare');
            }}
            onOpenPrintStudio={() => handleTabChange('PRINT_CENTER')}
            onOpenAnalytics={() => handleTabChange('ANALYTICS')}
            onOpenWrapped={() => handleTabChange('WRAPPED')}
            onOpenReports={() => handleTabChange('REPORTS')}
            onJumpToQuestion={(idx) => resetForQuestion(idx)}
            onToggleTimer={handleToggleTimer}
            onResetTimer={() => {
              if (!isLiveMutable || revealedPhase === 'LOCKED' || revealedPhase === 'REVEALED' || screenMode !== 'QUESTION_STAGE') {
                return;
              }
              timerRunningRef.current = false;
              timerDeadlineRef.current = null;
              const totalMs = (activeQuestion?.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30) * 1000;
              setTimerTotalDurationMs(totalMs);
              setTimerRemainingMs(totalMs);
              setTimerEndsAtEpochMs(null);
              setTimerStatus('IDLE');
              emitStageAudio('__STOP_TIMER__');
            }}
            onSelectOption={handleSelectOption}
            onLockSelection={handleLockSelection}
            onRevealAndAutoScore={handleRevealAndAutoScore}
            onRevealAndScore={handleRevealAndScore}
            onPassOrBounce={handlePassOrBounce}
            onRevealNextClue={() => {
              if (!isLiveMutable) return;
              setRevealedCluesCount((p) => p + 1);
              emitStageAudio('clue_reveal');
            }}
            onRevealTile={(tileIdx) => {
              if (!isLiveMutable) return;
              setRevealedTiles((p) => [...p, tileIdx]);
              emitStageAudio('tile_reveal');
            }}
            onRevealGrapheme={(gIdx) => {
              if (!isLiveMutable) return;
              setRevealedGraphemes((p) => [...p, gIdx]);
              emitStageAudio('tile_reveal');
            }}
            onRecordWager={(halfPts) => {
              if (!isLiveMutable) return;
              setWageredHalfPoints(halfPts);
              emitStageAudio('option_lock');
            }}
            onRapidFireAttempt={handleRapidFireAttempt}
            onUndo={handleUndo}
            onChangeScreenMode={(mode) => {
              if (mode === 'FINAL_PODIUM') {
                const onFinalRound = safeRoundIdx >= rounds.length - 1;
                const matchesInFinal = activeRound?.matches || [];
                const onFinalMatch =
                  matchesInFinal.length <= 1 ||
                  matchesInFinal[matchesInFinal.length - 1]?.id === activeMatch?.id;
                const finalMatchDone =
                  activeMatch?.status === 'COMPLETED' ||
                  (posInRound >= Math.max(0, roundQuestionIndices.length - 1) && revealedPhase === 'REVEALED');
                if (activeQuizStatus !== 'COMPLETED' && !(onFinalRound && onFinalMatch && finalMatchDone)) {
                  return;
                }
              }
              if (mode !== 'QUESTION_STAGE' && timerStatus === 'RUNNING') {
                const frozen = timerEndsAtEpochMs !== null ? Math.max(0, timerEndsAtEpochMs - Date.now()) : timerRemainingMs;
                timerRunningRef.current = false;
                timerDeadlineRef.current = null;
                setTimerRemainingMs(frozen);
                setTimerEndsAtEpochMs(null);
                setTimerStatus('PAUSED');
                emitStageAudio('__PAUSE_TIMER__');
              }
              setScreenMode(mode);
              if (mode === 'ROUND_INTRO') emitStageAudio('round_intro');
              if (mode === 'ELIMINATION_ANNOUNCEMENT') emitStageAudio('elimination_alert');
              if (mode === 'FINAL_PODIUM') emitStageAudio('podium_fanfare');
            }}
            quizStatus={activeQuizStatus}
            onChangeQuizStatus={(nextStatus) => handleChangeQuizStatus(activeQuizId, nextStatus)}
            onMarkQuizCompleted={() => handleChangeQuizStatus(activeQuizId, 'COMPLETED')}
            conductorLayout={conductorLayout}
            onChangeConductorLayout={setConductorLayout}
            buzzerState={isBuzzerActiveRound ? buzzerState : undefined}
            onClaimBuzzerTeam={handleClaimBuzzerTeam}
            onClearBuzzer={handleClearBuzzer}
            onReopenBuzzer={handleReopenBuzzer}
            soundCueToggles={soundCueToggles}
            onToggleSoundCue={(cueId, enabled) => {
              setSoundCueToggles((prev) => ({ ...prev, [cueId]: enabled }));
              sound.setCueEnabled(cueId as any, enabled);
            }}
            onTestSoundCue={(cueId) => emitStageAudio(cueId)}
            audioRoutingMode={audioRoutingMode}
            onChangeAudioRoutingMode={(mode) => {
              setAudioRoutingMode(mode);
              if (typeof window !== 'undefined') localStorage.setItem('pm_audio_routing_mode', mode);
            }}
            projectorPeerAlive={projectorPeerAlive}
            openEndedAnswerText={openEndedAnswerText}
            onChangeOpenEndedAnswerText={setOpenEndedAnswerText}
            showDidYouKnowOnAudience={showDidYouKnowOnAudience}
            onToggleShowDidYouKnowOnAudience={() => setShowDidYouKnowOnAudience((p) => !p)}
            activeMatch={activeMatch}
            matchTieNotice={matchTieNotice}
            tieBreakerModal={tieBreakerModal}
            parkedTieMatchIds={parkedTieMatchIds}
            onRunTieBreakerQuestionNow={handleRunTieBreakerQuestionNow}
            onResolveTieBreakerManually={handleResolveTieBreakerManually}
            onParkTieBreakerForLater={handleParkTieBreakerForLater}
            onCloseTieBreakerModal={() => setTieBreakerModal(null)}
            wrappedSlideIdx={wrappedSlideIdx}
            wrappedTotalSlides={wrappedShowcaseCards.length}
            onChangeWrappedSlide={(idx) => setWrappedSlideIdx(idx)}
            onPresentWrappedOnProjector={() => {
              setWrappedSlideIdx(0);
              setScreenMode('QUIZ_WRAPPED_SHOWCASE');
              emitStageAudio('podium_fanfare');
            }}
            canRunLiveDraw={liveDrawEligibility.allowed}
            liveDrawBlockedReason={liveDrawEligibility.reason}
            onOpenLiveBracketDraw={() => setShowLiveDrawModal(true)}
            canToggleQuestionDeliveryMode={canToggleQuestionDeliveryMode}
            toggleDeliveryDisabledReason={toggleDeliveryDisabledReason}
            onToggleActiveQuestionDeliveryMode={handleToggleActiveQuestionDeliveryMode}
            slotIdByTeamId={Object.fromEntries(slotIdByTeamId.entries())}
            onSelectMatch={handleSelectMatch}
            onCompleteMatch={handleCompleteActiveMatch}
            onAdvanceRoundWinners={handleAdvanceRoundWinners}
            onShuffleMatchTables={handleShuffleActiveMatchTables}
            onAssignMatchSeat={handleAssignActiveMatchSeat}
            rulesViewScope={rulesViewScope}
            onChangeRulesViewScope={setRulesViewScope}
            activeSubroundCtx={activeSubroundCtx}
            onJumpToSubround={(subroundId, showIntro = true) => {
              if (!activeRound || !activeMatch) return;
              const buckets = getMatchSubroundBuckets(activeRound, activeMatch);
              const target = buckets.find((b) => b.subround.id === subroundId);
              if (!target || target.questionIds.length === 0) return;
              const globalIdx = questions.findIndex((q) => q.id === target.questionIds[0]);
              if (globalIdx >= 0) {
                resetForQuestion(globalIdx, safeRoundIdx);
              }
              if (showIntro) {
                setScreenMode('SUBROUND_INTRO');
                emitStageAudio(target.subround.mode === 'BUZZER' || target.subround.mode === 'RAPID_FIRE' ? 'rapid_fire_start' : 'round_intro');
                recordAuditEvent({
                  category: 'STAGE_DISPLAY',
                  actionType: 'SUBROUND_INTRO_SHOWN',
                  severity: 'INFO',
                  actorRole: 'CONDUCTOR',
                  roundId: activeRound.id,
                  matchId: activeMatch.id,
                  matchLabel: activeMatch.title,
                  subroundId: target.subround.id,
                  subroundLabel: target.subround.title?.en || target.subround.title?.mr || `Subround ${target.subround.index}`,
                  summary: `Displayed Subround Intro: ${target.subround.title?.en || target.subround.title?.mr}`,
                });
              } else {
                setScreenMode('QUESTION_STAGE');
              }
            }}
            onShowSubroundIntro={() => {
              setScreenMode('SUBROUND_INTRO');
              emitStageAudio('round_intro');
            }}
            onShowMatchMatrixScorecard={() => {
              if (timerStatus === 'RUNNING') {
                const frozen = timerEndsAtEpochMs !== null ? Math.max(0, timerEndsAtEpochMs - Date.now()) : timerRemainingMs;
                timerRunningRef.current = false;
                timerDeadlineRef.current = null;
                setTimerRemainingMs(frozen);
                setTimerEndsAtEpochMs(null);
                setTimerStatus('PAUSED');
                emitStageAudio('__PAUSE_TIMER__');
              }
              setScreenMode('SCORESHEET_MATRIX');
              recordAuditEvent({
                category: 'STAGE_DISPLAY',
                actionType: 'MATRIX_SCORESHEET_PROJECTED',
                severity: 'INFO',
                actorRole: 'CONDUCTOR',
                roundId: activeRound?.id,
                matchId: activeMatch?.id,
                matchLabel: activeMatch?.title,
                subroundId: activeSubroundCtx?.isExplicit ? activeSubroundCtx.subround.id : undefined,
                subroundLabel: activeSubroundCtx?.isExplicit
                  ? activeSubroundCtx.subround.title?.en || activeSubroundCtx.subround.title?.mr
                  : undefined,
                summary: `Projected Match Matrix Scoresheet for ${activeMatch?.title || 'current match'}`,
              });
            }}
          />
        )}

        {activeTab === 'BUZZER' && (
          <TeamBuzzerView
            teams={liveStageTeams}
            eventTitle={eventTitle}
            buzzerState={buzzerState}
            onPressBuzzer={async (teamId, teamName) => {
              try {
                const res = await fetch('/api/v1/live/buzzer/press', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ teamId, teamName }),
                });
                const data = await res.json();
                if (data.buzzer) {
                  setBuzzerState(data.buzzer);
                  backendClient.broadcastBuzzerUpdate(data.buzzer);
                }
                return { ok: Boolean(data.ok), error: data.error };
              } catch {
                // Offline same-browser BroadcastChannel fallback
                if (buzzerState.status !== 'OPEN') return { ok: false, error: 'Buzzer already claimed.' };
                const next: BuzzerState = {
                  ...buzzerState,
                  status: 'CLAIMED',
                  claimedTeamId: teamId,
                  claimedTeamName: teamName,
                  claimedAtMs: Date.now(),
                };
                setBuzzerState(next);
                backendClient.broadcastBuzzerUpdate(next);
                return { ok: true };
              }
            }}
          />
        )}

        {activeTab === 'STAGE_THEMES' && (
          <StageTemplateStudioView
            activeTemplate={activeStageTemplate}
            customTemplates={customStageTemplates}
            stageBranding={stageBranding}
            organizationName={organizationName}
            eventTitle={eventTitle}
            language={language}
            useDevanagariNumerals={useDevanagariNumerals}
            themeMode={themeMode}
            sampleProjection={audienceProjection}
            sound={sound}
            onSelectTemplateForQuiz={(id) => setActiveStageTemplateId(id)}
            onSaveCustomTemplate={(tpl) => {
              setCustomStageTemplates((prev) => [...prev.filter((x) => x.id !== tpl.id), tpl]);
              fetch(`/api/v1/stage-templates/${encodeURIComponent(tpl.id)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(tpl),
              }).catch(() => {});
            }}
            onDeleteCustomTemplate={(id) => {
              setCustomStageTemplates((prev) => prev.filter((x) => x.id !== id));
              if (activeStageTemplateId === id) setActiveStageTemplateId('tpl-school-classic');
              fetch(`/api/v1/stage-templates/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
            }}
            onUpdateStageBranding={setStageBranding}
          />
        )}

        {activeTab === 'TOURNAMENT' && (
          <TournamentBracketView
            teams={teams}
            rounds={rounds}
            teamScores={teamScores}
            tournament={tournament}
            useDevanagariNumerals={useDevanagariNumerals}
            onChangeTournament={setTournament}
            onConductHeat={(stageId, heatId, _heatTeamIds, heatRoundIds, resetScores) => {
              setTournament((prev) => ({ ...prev, activeStageId: stageId, activeHeatId: heatId }));
              if (resetScores) {
                setTeamScores((prev) => {
                  const next = { ...prev };
                  _heatTeamIds.forEach((id) => {
                    next[id] = 0;
                  });
                  return next;
                });
              }
              if (heatRoundIds.length > 0) {
                const rIdx = rounds.findIndex((r) => r.id === heatRoundIds[0]);
                if (rIdx >= 0) handleSelectRound(rIdx, true);
              }
              handleTabChange('LIVE_CONDUCTOR');
            }}
          />
        )}

        {activeTab === 'FULL_PROJECTOR' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-xs)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                <span className="panel-title">Audience Projector Stage (16:9 Fit)</span>
                <span className="status-pill ok">Auto-Scaled to Viewport</span>
                {!projectorAudioUnlocked ? (
                  <button
                    type="button"
                    className="tool-btn accent"
                    onClick={() => setProjectorAudioUnlocked(true)}
                  >
                    🔊 Enable Stage Audio
                  </button>
                ) : (
                  <span className="status-pill ok">🔊 Stage Audio Ready</span>
                )}
              </div>
              <button type="button" className="tool-btn accent" onClick={toggleFullscreen}>
                Launch Fullscreen Stage (F11)
              </button>
            </div>
            <ProjectorStageScaler className="projector-stage-container" id="projector-stage-container">
              <AudienceScreenRouter
                projection={audienceProjection}
                language={language}
                secondaryLanguage={secondaryLanguage}
                useDevanagariNumerals={useDevanagariNumerals}
                themeMode={themeMode}
                washedOutSimulatorEnabled={washedOutSimulator}
                organizationName={organizationName}
                eventTitle={eventTitle}
                sponsorFooterText={stageBranding?.footerText ?? ''}
              />
            </ProjectorStageScaler>
          </div>
        )}

        {activeTab === 'PRE_FLIGHT' && (
          <PreFlightView
            teams={teams}
            rounds={rounds}
            questions={questions}
            isMuted={isMuted}
            backendConnected={backendConnected}
            onTestAudioCue={() => sound.playCue('correct_answer')}
            onLaunchProjectorTab={() => handleTabChange('FULL_PROJECTOR')}
            onGoLive={() => handleTabChange('LIVE_CONDUCTOR')}
          />
        )}

        {(activeTab === 'QUESTION_STUDIO' || activeTab === 'QUESTION_BANK' || activeTab === 'QUESTIONS') && (
          <QuestionStudioView
            libraryQuestions={mergedQuestionLibrary}
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            onSaveLibraryQuestion={async ({ question, mode, assignToQuizId, assignToRoundId, changeSummary }) => {
              let savedQuestion: QuestionRecord = {
                ...question,
                version: (question.version || 0) + 1,
                updatedAtIso: new Date().toISOString(),
              };
              try {
                const res = await fetch(`/api/v1/questions/${encodeURIComponent(question.id)}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ...question, changeSummary }),
                });
                if (res.ok) {
                  const data = await res.json();
                  if (data?.ok && data.question) savedQuestion = data.question;
                }
              } catch {
                // offline local fallback
              }

              setQuestionLibrary((prev) => {
                const exists = prev.some((x) => x.id === savedQuestion.id);
                return exists ? prev.map((x) => (x.id === savedQuestion.id ? savedQuestion : x)) : [savedQuestion, ...prev];
              });

              if (mode === 'UPDATE_ALL_LINKED') {
                // Propagate to active quiz if present & editable
                if (activeQuizStatus !== 'COMPLETED') {
                  setQuestions((prev) => {
                    if (prev.some((x) => x.id === savedQuestion.id)) {
                      return prev.map((x) => (x.id === savedQuestion.id ? savedQuestion : x));
                    }
                    if (assignToQuizId === activeQuizId) return [...prev, savedQuestion];
                    return prev;
                  });
                  if (assignToQuizId === activeQuizId) {
                    setRounds((prev) => {
                      const targetId = assignToRoundId || prev[0]?.id;
                      return prev.map((r) => {
                        if (r.id !== targetId) return r;
                        const nextQIds = r.questionIds.includes(savedQuestion.id) ? r.questionIds : [...r.questionIds, savedQuestion.id];
                        const nextMatches = r.matches?.length
                          ? r.matches.map((m, mIdx) =>
                              mIdx === 0 && !m.questionIds.includes(savedQuestion.id)
                                ? { ...m, questionIds: [...m.questionIds, savedQuestion.id] }
                                : m
                            )
                          : r.matches;
                        return { ...r, questionIds: nextQIds, matches: nextMatches };
                      });
                    });
                  }
                }
                // Propagate to other editable quizzes in SQLite
                setQuizzes((prev) =>
                  prev.map((qz) => {
                    if (qz.status === 'COMPLETED') return qz;
                    const hasQ = qz.questions.some((x) => x.id === savedQuestion.id);
                    const shouldAssign = assignToQuizId === qz.id;
                    if (!hasQ && !shouldAssign) return qz;
                    const nextQs = hasQ
                      ? qz.questions.map((x) => (x.id === savedQuestion.id ? savedQuestion : x))
                      : [...qz.questions, savedQuestion];
                    const targetRId = assignToRoundId || qz.rounds[0]?.id;
                    const nextRounds = shouldAssign
                      ? qz.rounds.map((r) => {
                          if (r.id !== targetRId) return r;
                          const nextQIds = r.questionIds.includes(savedQuestion.id) ? r.questionIds : [...r.questionIds, savedQuestion.id];
                          const nextMatches = r.matches?.length
                            ? r.matches.map((m, mIdx) =>
                                mIdx === 0 && !m.questionIds.includes(savedQuestion.id)
                                  ? { ...m, questionIds: [...m.questionIds, savedQuestion.id] }
                                  : m
                              )
                            : r.matches;
                          return { ...r, questionIds: nextQIds, matches: nextMatches };
                        })
                      : qz.rounds;
                    const updatedQz = { ...qz, questions: nextQs, rounds: nextRounds, updatedAtIso: new Date().toISOString() };
                    persistQuizToBackend(updatedQz);
                    return updatedQz;
                  })
                );
              } else if (mode === 'FORK_FOR_ACTIVE_QUIZ' && activeQuizStatus !== 'COMPLETED') {
                setQuestions((prev) => [...prev, savedQuestion]);
                setRounds((prev) =>
                  prev.map((r, idx) => {
                    if (idx !== 0) return r;
                    const nextQIds = r.questionIds.includes(savedQuestion.id) ? r.questionIds : [...r.questionIds, savedQuestion.id];
                    const nextMatches = r.matches?.length
                      ? r.matches.map((m, mIdx) =>
                          mIdx === 0 && !m.questionIds.includes(savedQuestion.id)
                            ? { ...m, questionIds: [...m.questionIds, savedQuestion.id] }
                            : m
                        )
                      : r.matches;
                    return { ...r, questionIds: nextQIds, matches: nextMatches };
                  })
                );
              }

              return savedQuestion;
            }}
            onRevertLibraryQuestion={async (questionId, version) => {
              try {
                const res = await fetch(`/api/v1/questions/${encodeURIComponent(questionId)}/revert/${version}`, {
                  method: 'POST',
                });
                if (!res.ok) return null;
                const data = await res.json();
                if (!data?.ok || !data.question) return null;
                const reverted: QuestionRecord = data.question;
                setQuestionLibrary((prev) => prev.map((x) => (x.id === reverted.id ? reverted : x)));
                if (activeQuizStatus !== 'COMPLETED') {
                  setQuestions((prev) => prev.map((x) => (x.id === reverted.id ? reverted : x)));
                }
                setQuizzes((prev) =>
                  prev.map((qz) => {
                    if (qz.status === 'COMPLETED' || !qz.questions.some((x) => x.id === reverted.id)) return qz;
                    const updatedQz = {
                      ...qz,
                      questions: qz.questions.map((x) => (x.id === reverted.id ? reverted : x)),
                      updatedAtIso: new Date().toISOString(),
                    };
                    persistQuizToBackend(updatedQz);
                    return updatedQz;
                  })
                );
                return reverted;
              } catch {
                return null;
              }
            }}
            onDeleteLibraryQuestion={(qId) => {
              setQuestionLibrary((prev) => prev.filter((x) => x.id !== qId));
              fetch(`/api/v1/questions/${encodeURIComponent(qId)}`, { method: 'DELETE' }).catch(() => {});
              // P1-15: Also strip deleted question from editable quizzes & active workspace so it never resurrects!
              setQuizzes((prev) =>
                prev.map((qz) => {
                  if (qz.status === 'COMPLETED') return qz;
                  if (!qz.questions.some((q) => q.id === qId)) return qz;
                  const nextQs = qz.questions.filter((q) => q.id !== qId);
                  const nextRounds = qz.rounds.map((r) => ({
                    ...r,
                    questionIds: r.questionIds.filter((id) => id !== qId),
                    matches: r.matches?.map((m) => ({
                      ...m,
                      questionIds: m.questionIds.filter((id) => id !== qId),
                    })),
                  }));
                  const updated = { ...qz, questions: nextQs, rounds: nextRounds, updatedAtIso: new Date().toISOString() };
                  persistQuizToBackend(updated);
                  return updated;
                })
              );
              if (activeQuizStatus !== 'COMPLETED') {
                setQuestions((prev) => prev.filter((q) => q.id !== qId));
                setRounds((prev) =>
                  prev.map((r) => ({
                    ...r,
                    questionIds: r.questionIds.filter((id) => id !== qId),
                    matches: r.matches?.map((m) => ({
                      ...m,
                      questionIds: m.questionIds.filter((id) => id !== qId),
                    })),
                  }))
                );
              }
            }}
            onBulkAssignQuestions={(qIds, quizId, roundId) => {
              const selectedQs = mergedQuestionLibrary.filter((q) => qIds.includes(q.id));
              const addIdsToRound = (r: RoundConfig): RoundConfig => {
                if (r.id !== roundId) return r;
                const nextQIds = Array.from(new Set([...r.questionIds, ...qIds]));
                const nextMatches = r.matches?.length
                  ? r.matches.map((m, mIdx) =>
                      mIdx === 0 ? { ...m, questionIds: Array.from(new Set([...m.questionIds, ...qIds])) } : m
                    )
                  : r.matches;
                return { ...r, questionIds: nextQIds, matches: nextMatches };
              };
              if (quizId === activeQuizId && activeQuizStatus !== 'COMPLETED') {
                setQuestions((prev) => {
                  const existing = new Set(prev.map((x) => x.id));
                  return [...prev, ...selectedQs.filter((x) => !existing.has(x.id))];
                });
                setRounds((prev) => prev.map(addIdsToRound));
              }
              setQuizzes((prev) =>
                prev.map((qz) => {
                  if (qz.id !== quizId || qz.status === 'COMPLETED') return qz;
                  const existing = new Set(qz.questions.map((x) => x.id));
                  const nextQs = [...qz.questions, ...selectedQs.filter((x) => !existing.has(x.id))];
                  const nextRounds = qz.rounds.map(addIdsToRound);
                  const updatedQz = { ...qz, questions: nextQs, rounds: nextRounds, updatedAtIso: new Date().toISOString() };
                  persistQuizToBackend(updatedQz);
                  return updatedQz;
                })
              );
            }}
            onBulkUpdateMeta={(qIds, patch) => {
              const idSet = new Set(qIds);
              setQuestionLibrary((prev) =>
                prev.map((q) => {
                  if (!idSet.has(q.id)) return q;
                  const updated = { ...q, ...patch, updatedAtIso: new Date().toISOString() };
                  fetch(`/api/v1/questions/${encodeURIComponent(q.id)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...updated, changeSummary: 'Bulk metadata update' }),
                  }).catch(() => {});
                  return updated;
                })
              );
              if (activeQuizStatus !== 'COMPLETED') {
                setQuestions((prev) => prev.map((q) => (idSet.has(q.id) ? { ...q, ...patch } : q)));
              }
            }}
          />
        )}

        {activeTab === 'IMPORT_BACKUP' && (
          <ImportExportHubView
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            questionLibrary={mergedQuestionLibrary}
            masterTeams={masterTeams}
            customStageTemplates={customStageTemplates}
            onApplyZipImport={async (parsed, policy) => {
              // 1. P0-10: Upload embedded binary assets with proper mimeType & base64Data + rewrite returned URLs!
              const assetUrlMap = new Map<string, string>();
              const guessMime = (fname: string): string => {
                const ext = fname.toLowerCase().split('.').pop() || '';
                if (ext === 'png') return 'image/png';
                if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
                if (ext === 'webp') return 'image/webp';
                if (ext === 'svg') return 'image/svg+xml';
                if (ext === 'mp3') return 'audio/mpeg';
                if (ext === 'wav') return 'audio/wav';
                if (ext === 'ogg') return 'audio/ogg';
                if (ext === 'mp4') return 'video/mp4';
                if (ext === 'pdf') return 'application/pdf';
                return 'image/png';
              };
              for (const asset of parsed.assets) {
                try {
                  const filename = asset.zipPath.split('/').pop() || 'asset.png';
                  const mimeType = guessMime(filename);
                  let binary = '';
                  const chunk = 8192;
                  for (let i = 0; i < asset.bytes.length; i += chunk) {
                    binary += String.fromCharCode(...asset.bytes.subarray(i, i + chunk));
                  }
                  const base64 = btoa(binary);
                  const res = await fetch('/api/v1/assets/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filename, mimeType, base64Data: base64 }),
                  });
                  if (res.ok) {
                    const data = await res.json();
                    if (data?.ok && data.url && asset.originalUrl) {
                      assetUrlMap.set(asset.originalUrl, data.url);
                    }
                  }
                } catch {
                  // Ignore offline asset upload failure
                }
              }
              const rewriteAssetUrls = <T,>(obj: T): T => {
                if (assetUrlMap.size === 0 || !obj) return obj;
                let s = JSON.stringify(obj);
                for (const [oldUrl, newUrl] of assetUrlMap.entries()) {
                  s = s.split(JSON.stringify(oldUrl)).join(JSON.stringify(newUrl));
                }
                return JSON.parse(s) as T;
              };
              parsed = {
                ...parsed,
                quiz: parsed.quiz ? rewriteAssetUrls(parsed.quiz) : undefined,
                questions: rewriteAssetUrls(parsed.questions),
                stageTemplates: rewriteAssetUrls(parsed.stageTemplates),
              };

              // 2. Stage Templates
              if (parsed.stageTemplates.length > 0) {
                setCustomStageTemplates((prev) => {
                  const byId = new Map(prev.map((t) => [t.id, t]));
                  for (const tpl of parsed.stageTemplates) {
                    const exists = byId.has(tpl.id);
                    if (exists && policy === 'SKIP_EXISTING') continue;
                    const finalTpl =
                      exists && policy === 'IMPORT_AS_COPY'
                        ? { ...tpl, id: `${tpl.id}_copy_${Date.now()}`, name: `${tpl.name} (Imported)` }
                        : tpl;
                    byId.set(finalTpl.id, finalTpl);
                    fetch(`/api/v1/stage-templates/${encodeURIComponent(finalTpl.id)}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(finalTpl),
                    }).catch(() => {});
                  }
                  return Array.from(byId.values());
                });
              }

              // 3. Teams + POCs
              if (parsed.teams.length > 0) {
                setMasterTeams((prev) => {
                  const byId = new Map(prev.map((t) => [t.id, t]));
                  for (const t of parsed.teams) {
                    const exists = byId.has(t.id);
                    if (exists && policy === 'SKIP_EXISTING') continue;
                    const finalT =
                      exists && policy === 'IMPORT_AS_COPY'
                        ? { ...t, id: `${t.id}_copy_${Date.now()}` }
                        : t;
                    byId.set(finalT.id, finalT);
                    fetch(`/api/v1/teams/${encodeURIComponent(finalT.id)}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(finalT),
                    }).catch(() => {});
                  }
                  return Array.from(byId.values());
                });
              }

              // 4. Global Question Library
              if (parsed.questions.length > 0) {
                setQuestionLibrary((prev) => {
                  const byId = new Map(prev.map((q) => [q.id, q]));
                  for (const q of parsed.questions) {
                    const exists = byId.has(q.id);
                    if (exists && policy === 'SKIP_EXISTING') continue;
                    const finalQ: QuestionRecord =
                      exists && policy === 'IMPORT_AS_COPY'
                        ? { ...q, id: `${q.id}_copy_${Date.now()}`, sourceOrigin: 'QUIZ_IMPORT' }
                        : { ...q, sourceOrigin: 'QUIZ_IMPORT' };
                    byId.set(finalQ.id, finalQ);
                    fetch(`/api/v1/questions/${encodeURIComponent(finalQ.id)}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ...finalQ, changeSummary: 'Imported from .pmquiz.zip' }),
                    }).catch(() => {});
                  }
                  return Array.from(byId.values());
                });
              }

              // 5. Quiz Record
              if (parsed.quiz) {
                const incoming = parsed.quiz;
                const exists = quizzes.some((q) => q.id === incoming.id);
                if (!exists || policy !== 'SKIP_EXISTING') {
                  const finalQuiz: StoredQuizRecord =
                    exists && policy === 'IMPORT_AS_COPY'
                      ? {
                          ...incoming,
                          id: `quiz_${Date.now()}`,
                          title: `${incoming.title} (Imported)`,
                          status: 'OPEN',
                        }
                      : incoming;
                  setQuizzes((prev) => {
                    const has = prev.some((q) => q.id === finalQuiz.id);
                    return has ? prev.map((q) => (q.id === finalQuiz.id ? finalQuiz : q)) : [finalQuiz, ...prev];
                  });
                  persistQuizToBackend(finalQuiz);
                  loadQuizIntoWorkspace(finalQuiz);
                }
              }
            }}
            onApplyQuestionsExcelImport={(changedQuestions, targetQuizId) => {
              // P1-18: Merge ONLY changed/imported questions into library & target quiz (never overwrite quiz with entire library!)
              if (changedQuestions.length === 0) return;
              setQuestionLibrary((prev) => {
                const byId = new Map(prev.map((q) => [q.id, q]));
                for (const q of changedQuestions) byId.set(q.id, q);
                return Array.from(byId.values());
              });
              changedQuestions.forEach((q) => {
                fetch(`/api/v1/questions/${encodeURIComponent(q.id)}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ...q, sourceOrigin: q.sourceOrigin || 'EXCEL_CSV', changeSummary: 'Excel/CSV Import' }),
                }).catch(() => {});
              });
              if (targetQuizId) {
                const importedIds = changedQuestions.map((q) => q.id);
                const appendToFirstRound = (rs: RoundConfig[]) =>
                  rs.map((r, idx) => {
                    if (idx !== 0) return r;
                    const nextQIds = Array.from(new Set([...r.questionIds, ...importedIds]));
                    const nextMatches = r.matches?.length
                      ? r.matches.map((m, mIdx) =>
                          mIdx === 0 ? { ...m, questionIds: Array.from(new Set([...m.questionIds, ...importedIds])) } : m
                        )
                      : r.matches;
                    return { ...r, questionIds: nextQIds, matches: nextMatches };
                  });
                setQuizzes((prev) =>
                  prev.map((qz) => {
                    if (qz.id !== targetQuizId || qz.status === 'COMPLETED') return qz;
                    const byId = new Map(qz.questions.map((q) => [q.id, q]));
                    for (const q of changedQuestions) byId.set(q.id, q);
                    const updated = {
                      ...qz,
                      questions: Array.from(byId.values()),
                      rounds: appendToFirstRound(qz.rounds),
                      updatedAtIso: new Date().toISOString(),
                    };
                    persistQuizToBackend(updated);
                    return updated;
                  })
                );
                if (targetQuizId === activeQuizId && activeQuizStatus !== 'COMPLETED') {
                  setQuestions((prev) => {
                    const byId = new Map(prev.map((q) => [q.id, q]));
                    for (const q of changedQuestions) byId.set(q.id, q);
                    return Array.from(byId.values());
                  });
                  setRounds(appendToFirstRound);
                }
              }
            }}
            onApplyTeamsExcelImport={(incomingTeams, policy) => {
              setMasterTeams((prev) => {
                const byId = new Map(prev.map((t) => [t.id, t]));
                for (const t of incomingTeams) {
                  const exists = byId.has(t.id);
                  if (exists && policy === 'SKIP_EXISTING') continue;
                  const finalT = exists && policy === 'IMPORT_AS_COPY' ? { ...t, id: `${t.id}_${Date.now()}` } : t;
                  byId.set(finalT.id, finalT);
                  fetch(`/api/v1/teams/${encodeURIComponent(finalT.id)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(finalT),
                  }).catch(() => {});
                }
                return Array.from(byId.values());
              });
            }}
          />
        )}

        {activeTab === 'TEAMS' && (
          <TeamsHubView
            masterTeams={masterTeams}
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            questionLibrary={mergedQuestionLibrary}
            useDevanagariNumerals={useDevanagariNumerals}
            onUpsertMasterTeam={upsertMasterTeam}
            onDeleteMasterTeam={deleteMasterTeam}
            onEnrollTeamInQuiz={enrollTeamInQuiz}
            onUnenrollTeamFromQuiz={unenrollTeamFromQuiz}
          />
        )}

        {activeTab === 'PRINT_CENTER' && (
          <PrintCenterView
            organizationName={organizationName}
            eventTitle={eventTitle}
            teams={teams}
            rounds={rounds}
            questions={questions}
            teamScores={teamScores}
            language={language}
            useDevanagariNumerals={useDevanagariNumerals}
          />
        )}

        {lanModalOpen && (
          <LanSessionModal
            isOpen={lanModalOpen}
            onClose={() => setLanModalOpen(false)}
            currentRole={userRole}
            currentDeviceId={backendClient.clientId}
            currentDeviceName={deviceName}
            activeLease={activeLease}
            onSessionAuthenticated={(sess) => {
              setUserRole(sess.role);
              setDeviceName(sess.deviceName);
              setActiveLease(sess.lease);
            }}
          />
        )}

        {audioStudioOpen && (
          <AudioStudioModal
            isOpen={audioStudioOpen}
            onClose={() => setAudioStudioOpen(false)}
            sound={sound}
            onMasterMuteChange={(muted) => setIsMuted(muted)}
          />
        )}

        <ModalDialog
          isOpen={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          title="Display, Audio & LAN Settings"
          headerMeta={<span className="status-pill cool">{userRole}</span>}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Color Mode</span>
              <div className="segmented-group">
                <button type="button" className={`segmented-btn ${themeMode === 'HIGH_CONTRAST_DARK' ? 'active' : ''}`} onClick={() => setThemeMode('HIGH_CONTRAST_DARK')}>Dark</button>
                <button type="button" className={`segmented-btn ${themeMode === 'HIGH_CONTRAST_LIGHT' ? 'active' : ''}`} onClick={() => setThemeMode('HIGH_CONTRAST_LIGHT')}>Light</button>
              </div>
            </div>
            <div className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Accent Palette</span>
              <div className="segmented-group">
                <button type="button" className={`segmented-btn ${accentTheme === 'bronze' ? 'active' : ''}`} onClick={() => setAccentTheme('bronze')}>Bronze</button>
                <button type="button" className={`segmented-btn ${accentTheme === 'mono' ? 'active' : ''}`} onClick={() => setAccentTheme('mono')}>Mono</button>
              </div>
            </div>
            <div className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Numerals Script</span>
              <button type="button" className="tool-btn" onClick={() => setUseDevanagariNumerals((p) => !p)}>
                {useDevanagariNumerals ? 'Devanagari (१२३)' : 'Western (123)'}
              </button>
            </div>
            <div className="quiet-well" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>Washed-Out Projector Simulator</span>
              <button type="button" className={`tool-btn ${washedOutSimulator ? 'accent' : ''}`} onClick={() => setWashedOutSimulator((p) => !p)}>
                {washedOutSimulator ? 'Active (On)' : 'Off'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <button type="button" className="tool-btn" onClick={() => { setSettingsModalOpen(false); setAudioStudioOpen(true); }}>
                Open Sound Studio
              </button>
              <button type="button" className="tool-btn accent" onClick={() => { setSettingsModalOpen(false); setLanModalOpen(true); }}>
                LAN Session & Role ({userRole})
              </button>
            </div>
          </div>
        </ModalDialog>

        {tutorialOpen && (
          <TeacherTutorialModal
            isOpen={tutorialOpen}
            onClose={() => setTutorialOpen(false)}
            onNavigate={(tab) => handleTabChange(tab as AppTab)}
            language={language}
          />
        )}

        {activeTab === 'ANALYTICS' && (
          <AnalyticsView
            teams={teams}
            rounds={rounds}
            questions={questions}
            teamScores={teamScores}
            attemptLog={attemptLog}
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            useDevanagariNumerals={effectiveDevanagari}
            onJumpToQuestion={(idx) => {
              resetForQuestion(idx);
              handleTabChange('LIVE_CONDUCTOR');
            }}
          />
        )}

        {activeTab === 'WRAPPED' && (
          <QuizWrappedView
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            questionLibrary={questions}
            language={language}
            useDevanagariNumerals={effectiveDevanagari}
            onPresentOnProjector={(slideIdx) => {
              setWrappedSlideIdx(slideIdx);
              setScreenMode('QUIZ_WRAPPED_SHOWCASE');
              emitStageAudio('podium_fanfare');
              handleTabChange('LIVE_CONDUCTOR');
            }}
          />
        )}

        {activeTab === 'REPORTS' && (
          <CommitteeReportsView
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            questionLibrary={questions}
            language={language}
            useDevanagariNumerals={effectiveDevanagari}
          />
        )}

        {activeTab === 'USER_MANUAL' && (
          <UserManualView
            appLanguage={language}
            appVersion={systemInfo?.appVersion || '1.0.1'}
            onNavigate={(tab) => handleTabChange(tab as AppTab)}
          />
        )}

        {activeTab === 'ABOUT' && (
          <AboutAndLicenseView
            language={language}
            appVersion={systemInfo?.appVersion || '1.0.1'}
            schemaVersion={systemInfo?.schemaVersion || 1}
            storageMode={systemInfo?.storageMode || 'DEV'}
            isPortableMode={Boolean(systemInfo?.isPortableMode)}
            licenseInfo={systemInfo?.license || null}
            onLicenseChanged={(nextLic) =>
              setSystemInfo((prev) =>
                prev
                  ? { ...prev, license: nextLic }
                  : {
                      appVersion: '1.0.1',
                      schemaVersion: 1,
                      storageMode: 'DEV',
                      isPortableMode: false,
                      downgradeWarning: null,
                      license: nextLic,
                    }
              )
            }
          />
        )}
          </Suspense>
          <footer
            aria-label="Application attribution"
            style={{
              marginTop: 'auto',
              paddingTop: '10px',
              paddingBottom: '2px',
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              fontSize: '9.5px',
              color: 'var(--color-muted)',
              opacity: 0.72,
              borderTop: '1px solid var(--color-rule)',
            }}
          >
            <button
              type="button"
              onClick={() => handleTabChange('ABOUT')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: '9.5px',
                color: 'var(--color-muted)',
                cursor: 'pointer',
              }}
            >
              {language === 'mr' ? '© राजन गौळ' : language === 'hi' ? '© राजन गौल' : '© Rajan Gaul'}
            </button>
          </footer>
      </main>
      </div>
      <LiveBracketDrawModal
        isOpen={showLiveDrawModal}
        quiz={activeQuizLiveObject}
        masterTeams={masterTeams}
        onClose={() => setShowLiveDrawModal(false)}
        onSyncDrawStateToProjector={(state, showOnProjector) => {
          setBracketDrawState(state);
          if (showOnProjector && state) {
            setScreenMode('BRACKET_DRAW_LIVE');
          } else if (!state && screenMode === 'BRACKET_DRAW_LIVE') {
            setScreenMode('TOURNAMENT_BRACKET');
          }
        }}
        onApplyDrawPlan={handleApplyBracketDrawPlan}
      />
      <RiskConfirmDialog spec={pendingConfirm} onClose={() => setPendingConfirm(null)} />
    </div>
  );
};

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', maxWidth: '640px', margin: '60px auto', fontFamily: 'sans-serif', background: '#171a21', color: '#f3f4f6', borderRadius: '12px', border: '1px solid #2a303c' }}>
          <h2 style={{ marginTop: 0, color: '#f87171' }}>Something went wrong while rendering the workspace</h2>
          <p style={{ fontSize: '0.9rem', color: '#9ca3af' }}>{this.state.errorMsg}</p>
          <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
            <button
              type="button"
              style={{ padding: '8px 16px', background: '#c88c4b', color: '#111', border: 'none', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
              onClick={() => {
                try {
                  localStorage.removeItem('pm_active_quiz_id');
                  localStorage.setItem('pm_active_tab', 'QUIZZES');
                  window.location.hash = 'QUIZZES';
                } catch {
                  // ignore
                }
                window.location.reload();
              }}
            >
              Recover Workspace &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <StageErrorBoundary>
      <PrashnaManjushaApp />
    </StageErrorBoundary>
  );
}
