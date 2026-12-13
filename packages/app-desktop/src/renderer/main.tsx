import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import type {
  BuzzerState,
  ConductorLayoutMode,
  LanguageCode,
  PublicAudienceProjection,
  PrivateConductorProjection,
  PublicQuestionStageView,
  QuestionRecord,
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
import { BackendClient } from './api/BackendClient';
import { PreFlightView } from './views/PreFlightView';
import { LiveConductorView, type AttemptRecord } from './views/LiveConductorView';
import { AnalyticsView } from './views/AnalyticsView';
import { AdminStudioView } from './views/AdminStudioView';
import { PrintCenterView } from './views/PrintCenterView';
import { LanSessionModal, type LanLeaseInfo, type UserRole } from './views/LanSessionModal';
import { AudioStudioModal } from './views/AudioStudioModal';
import { QuizzesHubView, type QuizLifecycleStatus, type StoredQuizRecord } from './views/QuizzesHubView';
import { StageTemplateStudioView } from './views/StageTemplateStudioView';
import { TournamentBracketView } from './views/TournamentBracketView';
import { TeamBuzzerView } from './views/TeamBuzzerView';
import { TeacherTutorialModal } from './views/TeacherTutorialModal';
import './app.css';

const sound = new SoundManager();
const backendClient = new BackendClient();

type AppTab =
  | 'QUIZZES'
  | 'LIVE_CONDUCTOR'
  | 'FULL_PROJECTOR'
  | 'BUZZER'
  | 'PRE_FLIGHT'
  | 'QUESTION_BANK'
  | 'QUESTIONS'
  | 'TEAMS'
  | 'ROUNDS'
  | 'STAGE_THEMES'
  | 'TOURNAMENT'
  | 'IMPORT_BACKUP'
  | 'PRINT_CENTER'
  | 'ANALYTICS';

const VALID_TABS: readonly AppTab[] = [
  'QUIZZES',
  'LIVE_CONDUCTOR',
  'FULL_PROJECTOR',
  'BUZZER',
  'PRE_FLIGHT',
  'QUESTION_BANK',
  'QUESTIONS',
  'TEAMS',
  'ROUNDS',
  'STAGE_THEMES',
  'TOURNAMENT',
  'IMPORT_BACKUP',
  'PRINT_CENTER',
  'ANALYTICS',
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
  const [buzzerState, setBuzzerState] = useState<BuzzerState>({ status: 'OPEN', lockedOutTeamIds: [] });
  const [teams, setTeams] = useState<TeamRecord[]>(() => initialSeed.teams);
  const [rounds, setRounds] = useState<RoundConfig[]>(() => initialSeed.rounds);
  const [questions, setQuestions] = useState<QuestionRecord[]>(() => initialSeed.questions);

  // Global Display & Audio Preferences
  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [audioStudioOpen, setAudioStudioOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>('mr');
  const [secondaryLanguage] = useState<LanguageCode>('en');
  const [useDevanagariNumerals, setUseDevanagariNumerals] = useState(true);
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
  const [timerRemainingMs, setTimerRemainingMs] = useState(30_000);
  const [timerStatus, setTimerStatus] = useState<TimerStatus>('IDLE');
  const [isMuted, setIsMuted] = useState(false);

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
    if (raw === 'ADMIN_STUDIO') return 'QUESTIONS';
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

  // Backend Sync State (Loop-safe)
  const [backendConnected, setBackendConnected] = useState(false);
  const [hasHydratedBackend, setHasHydratedBackend] = useState(false);
  const lastSyncedJsonRef = useRef('');
  const isApplyingRemoteRef = useRef(false);
  const lastCatalogJsonRef = useRef('');
  const isApplyingRemoteCatalogRef = useRef(false);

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
  const roundQuestionIndices = useMemo(() => {
    const ids = activeRound?.questionIds ?? [];
    const mapped = ids
      .map((id) => questions.findIndex((q) => q.id === id))
      .filter((idx) => idx >= 0);
    return mapped.length > 0 ? mapped : questions.map((_, idx) => idx);
  }, [activeRound, questions]);
  const safeQuestionIdx = Math.min(currentQuestionIdx, Math.max(0, questions.length - 1));
  const activeQuestion: QuestionRecord = questions[safeQuestionIdx] || questions[0];
  const posInRound = Math.max(0, roundQuestionIndices.indexOf(safeQuestionIdx));
  const safeTeamIdx = Math.min(activeTeamIdx, Math.max(0, teams.length - 1));
  const activeTeamId = teams[safeTeamIdx]?.id;
  const passedToTeamId =
    passedToTeamIdx !== null && passedToTeamIdx < teams.length ? teams[passedToTeamIdx]?.id : undefined;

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

  // Load saved custom stage templates from SQLite on startup
  useEffect(() => {
    fetch('/api/v1/stage-templates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.templates)) {
          setCustomStageTemplates(data.templates);
        }
      })
      .catch(() => {});
  }, []);

  const isReadOnlyReceiverTab = activeTab === 'FULL_PROJECTOR' || activeTab === 'BUZZER';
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
        currentQuestionIdx: typeof remote.currentQuestionIdx === 'number' ? remote.currentQuestionIdx : 0,
        activeTeamIdx: typeof remote.activeTeamIdx === 'number' ? remote.activeTeamIdx : 0,
        passedToTeamIdx: remote.passedToTeamIdx !== undefined ? remote.passedToTeamIdx : null,
        screenMode: (remote.screenMode as ScreenMode) || 'QUESTION_STAGE',
        selectedOptionIds: Array.isArray(remote.selectedOptionIds) ? remote.selectedOptionIds : undefined,
        isSelectionLocked: typeof remote.isSelectionLocked === 'boolean' ? remote.isSelectionLocked : undefined,
        revealedPhase: remote.revealedPhase as 'SHOWN' | 'LOCKED' | 'REVEALED' | undefined,
        timerRemainingMs: typeof remote.timerRemainingMs === 'number' ? remote.timerRemainingMs : undefined,
        timerStatus: remote.timerStatus as TimerStatus | undefined,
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
      setCurrentQuestionIdx(next.currentQuestionIdx);
      setActiveTeamIdx(next.activeTeamIdx);
      setPassedToTeamIdx(next.passedToTeamIdx);
      setScreenMode(next.screenMode);
      if (next.selectedOptionIds !== undefined) setSelectedOptionIds(next.selectedOptionIds);
      if (next.isSelectionLocked !== undefined) setIsSelectionLocked(next.isSelectionLocked);
      if (next.revealedPhase !== undefined) setRevealedPhase(next.revealedPhase);
      if (next.timerRemainingMs !== undefined) setTimerRemainingMs(next.timerRemainingMs);
      if (next.timerStatus !== undefined) setTimerStatus(next.timerStatus);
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

    Promise.all([backendClient.fetchBootstrap(), backendClient.fetchCatalog()]).then(([boot, catRes]) => {
      if (!active) return;
      setBackendConnected(boot.connected || catRes.connected);
      // Only hydrate from legacy global snapshot/catalog if it explicitly matches activeQuizId
      if (boot.state && (!boot.state.quizId || boot.state.quizId === activeQuizIdRef.current) && !hasHydratedQuizzes) {
        // Defer to /api/v1/quizzes as single source of truth when quizzes exist
      }
      setHasHydratedBackend(true);
    });

    const disconnect = backendClient.connectLiveSync(
      (remote) => {
        if (!active) return;
        if (remote?.quizId && remote.quizId !== activeQuizIdRef.current) return;
        applyRemoteState(remote);
      },
      (remoteCat) => {
        if (!active) return;
        if (remoteCat?.quizId && remoteCat.quizId !== activeQuizIdRef.current) return;
        applyRemoteCatalog(remoteCat);
      },
      (remoteBuzzer) => {
        if (!active) return;
        setBuzzerState(remoteBuzzer);
        if (remoteBuzzer.status === 'CLAIMED' && remoteBuzzer.claimedTeamId) {
          sound.playCue('buzzer_hit');
        }
      },
      () => {
        // Another tab (e.g. Audience Projector) just opened and requested immediate full state
        if (latestSnapshotRef.current && !isReadOnlyReceiverTab) {
          backendClient.saveSnapshot(latestSnapshotRef.current);
        }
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
      currentQuestionIdx,
      activeTeamIdx,
      passedToTeamIdx,
      screenMode,
      selectedOptionIds,
      isSelectionLocked,
      revealedPhase,
      timerRemainingMs,
      timerStatus,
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
      currentQuestionIdx,
      activeTeamIdx,
      passedToTeamIdx,
      screenMode,
      selectedOptionIds,
      isSelectionLocked,
      revealedPhase,
      timerStatus,
      teamScores,
      attemptLog,
    });
    const isTimerTickOnly = structuralKey === lastStructuralSnapRef.current;
    lastStructuralSnapRef.current = structuralKey;
    backendClient.saveSnapshot(snap, isTimerTickOnly);
  }, [
    hasHydratedBackend,
    hasHydratedQuizzes,
    isReadOnlyReceiverTab,
    activeQuizId,
    activeRoundIdx,
    currentQuestionIdx,
    activeTeamIdx,
    passedToTeamIdx,
    screenMode,
    selectedOptionIds,
    isSelectionLocked,
    revealedPhase,
    timerRemainingMs,
    timerStatus,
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

  // Persist Authoring Catalog to SQLite WAL on genuine local changes
  useEffect(() => {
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

  // Multi-Quiz Persistence Helpers
  const loadQuizIntoWorkspace = (q: StoredQuizRecord) => {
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
    setBuzzerState({ status: 'OPEN', lockedOutTeamIds: [] });
    setTeams(q.teams);
    setRounds(q.rounds);
    setQuestions(q.questions);
    setTeamScores(q.teamScores || {});
    setAttemptLog(q.attemptLog || []);
    setActiveRoundIdx(0);
    setCurrentQuestionIdx(0);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    setPassedToTeamIdx(null);
    setLastScoreTransaction(null);
    setProjectorScoreBadge(null);
    const st = q.status || 'OPEN';
    setTimerStatus(st === 'PAUSED' ? 'PAUSED' : 'IDLE');
    setScreenMode(st === 'COMPLETED' ? 'FINAL_PODIUM' : st === 'PAUSED' ? 'PAUSED' : st === 'OPEN' ? 'WELCOME' : 'QUESTION_STAGE');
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
    setMasterTeams((prev) => {
      const exists = prev.some((x) => x.id === t.id);
      return exists ? prev.map((x) => (x.id === t.id ? t : x)) : [...prev, t];
    });
    persistMasterTeamToBackend(t);
  };

  const deleteMasterTeam = (teamId: string) => {
    setMasterTeams((prev) => prev.filter((x) => x.id !== teamId));
    fetch(`/api/v1/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE' }).catch(() => {});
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
    updateQuizTeams(quizId, (prev) => {
      if (prev.some((t) => t.id === team.id)) return prev;
      const usedBadges = new Set(prev.map((t) => (t.tableBadge ?? '').toLowerCase()));
      let badge = team.tableBadge || `Table ${prev.length + 1}`;
      if (usedBadges.has(badge.toLowerCase())) {
        let num = prev.length + 1;
        while (usedBadges.has(`table ${num}`)) num += 1;
        badge = `Table ${num}`;
      }
      const cloned: TeamRecord = {
        ...JSON.parse(JSON.stringify(team)),
        tableBadge: badge,
        seatingOrder: prev.length + 1,
      };
      return [...prev, cloned];
    });
  };

  const unenrollTeamFromQuiz = (quizId: string, teamId: string) => {
    updateQuizTeams(quizId, (prev) => prev.filter((t) => t.id !== teamId));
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
      const loadedQuizzes: StoredQuizRecord[] =
        qData?.ok && Array.isArray(qData.quizzes) && qData.quizzes.length > 0 ? qData.quizzes : [];
      if (loadedQuizzes.length > 0) {
        loadedQuizzes.forEach((lq) => {
          lastPersistedQuizJsonRef.current[lq.id] = JSON.stringify({
            id: lq.id,
            title: lq.title,
            organizationName: lq.organizationName,
            year: lq.year,
            quizType: lq.quizType,
            status: lq.status || 'OPEN',
            stageTemplateId: lq.stageTemplateId || 'tpl-school-classic',
            stageBranding: lq.stageBranding || {},
            conductorLayout: lq.conductorLayout || 'STANDARD',
            tournament: lq.tournament || { enabled: false, stages: [] },
            teams: lq.teams,
            rounds: lq.rounds,
            questions: lq.questions,
            teamScores: lq.teamScores || {},
            attemptLog: lq.attemptLog || [],
          });
        });
        setQuizzes(loadedQuizzes);
        // Hydrate workspace directly from authoritative per-quiz SQLite record
        const target = loadedQuizzes.find((q) => q.id === activeQuizIdRef.current) || loadedQuizzes[0];
        if (target) {
          loadQuizIntoWorkspace(target);
        }
      }
      setHasHydratedQuizzes(true);
      const loadedMaster: TeamRecord[] =
        tData?.ok && Array.isArray(tData.teams) && tData.teams.length > 0 ? tData.teams : [];
      const mergedMap = new Map<string, TeamRecord>();
      initialSeed.teams.forEach((t) => mergedMap.set(t.id, t));
      loadedQuizzes.forEach((q) => (q.teams || []).forEach((t) => mergedMap.set(t.id, t)));
      loadedMaster.forEach((t) => mergedMap.set(t.id, t));
      const merged = Array.from(mergedMap.values());
      setMasterTeams(merged);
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

  const handleChangeQuizStatus = (quizId: string, nextStatus: QuizLifecycleStatus) => {
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== quizId) return q;
        const next = { ...q, status: nextStatus };
        persistQuizToBackend(next);
        return next;
      })
    );
    if (quizId === activeQuizId) {
      setActiveQuizStatus(nextStatus);
      if (nextStatus === 'PAUSED') {
        setTimerStatus('PAUSED');
        setScreenMode('PAUSED');
      } else if (nextStatus === 'COMPLETED') {
        setTimerStatus('IDLE');
        setSelectedOptionIds([]);
        setIsSelectionLocked(false);
        setScreenMode('FINAL_PODIUM');
      } else if (nextStatus === 'LIVE') {
        setScreenMode((prev) => (prev === 'PAUSED' || prev === 'WELCOME' || prev === 'FINAL_PODIUM' ? 'QUESTION_STAGE' : prev));
      } else if (nextStatus === 'OPEN') {
        setTimerStatus('IDLE');
      }
    }
  };

  // Keep active quiz record in quizzes[] and SQLite synced whenever active quiz edits occur
  useEffect(() => {
    if (!hasHydratedBackend || !hasHydratedQuizzes) return;
    if (skipNextQuizSyncRef.current) {
      skipNextQuizSyncRef.current = false;
      return;
    }
    const current = quizzes.find((q) => q.id === activeQuizId);
    const updated: StoredQuizRecord = {
      id: activeQuizId,
      title: eventTitle,
      organizationName,
      year: current?.year ?? 2026,
      quizType: activeQuizType,
      status: activeQuizStatus,
      stageTemplateId: activeStageTemplateId,
      stageBranding,
      conductorLayout,
      soundCueToggles,
      tournament,
      teams,
      rounds,
      questions,
      teamScores,
      attemptLog,
    };
    const nextJson = JSON.stringify(updated);
    if (lastPersistedQuizJsonRef.current[activeQuizId] === nextJson) return;
    lastPersistedQuizJsonRef.current[activeQuizId] = nextJson;
    persistQuizToBackend(updated);
    setQuizzes((prev) => {
      const exists = prev.some((q) => q.id === activeQuizId);
      return exists ? prev.map((q) => (q.id === activeQuizId ? updated : q)) : [updated, ...prev];
    });
  }, [hasHydratedBackend, hasHydratedQuizzes, activeQuizId, eventTitle, organizationName, activeQuizType, activeQuizStatus, activeStageTemplateId, stageBranding, conductorLayout, soundCueToggles, tournament, teams, rounds, questions, teamScores, attemptLog]);

  // Auto-fade projector score badge after 4.5s
  useEffect(() => {
    if (!projectorScoreBadge) return;
    const timer = setTimeout(() => setProjectorScoreBadge(null), 4500);
    return () => clearTimeout(timer);
  }, [projectorScoreBadge]);

  // Timer countdown hook (strictly runs ONLY on Conductor tab while quiz is LIVE — prevents multi-tab double-ticking!)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (timerStatus === 'RUNNING' && activeQuizStatus === 'LIVE' && !isReadOnlyReceiverTab) {
      const useLoopClock = sound.hasTimerLoop() && soundCueToggles.timer_tick !== false;
      if (useLoopClock) {
        sound.stopSuspenseBed();
        sound.startTimerLoop();
      }
      interval = setInterval(() => {
        setTimerRemainingMs((prev) => {
          if (prev <= 1000) {
            sound.stopTimerLoop();
            sound.playCue('time_up');
            setTimerStatus('EXPIRED');
            return 0;
          }
          if (!useLoopClock) {
            if (prev <= 5500 && prev > 1000) {
              sound.playCue('last_5_sec');
            } else {
              sound.playCue('timer_tick');
            }
          }
          return prev - 1000;
        });
      }, 1000);
    } else {
      sound.stopTimerLoop();
    }
    return () => {
      clearInterval(interval);
      sound.stopTimerLoop();
    };
  }, [timerStatus, activeQuizStatus, isReadOnlyReceiverTab, activeStageTemplate.timerLoopUrl, soundCueToggles.timer_tick]);

  // Optional KBC / Template Suspense Bed (plays softly on Conductor while question is open & timer is idle)
  useEffect(() => {
    const shouldPlaySuspense =
      activeTab === 'LIVE_CONDUCTOR' &&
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
  }, [activeTab, activeQuizStatus, screenMode, revealedPhase, timerStatus, activeStageTemplate.playSuspenseBed, activeStageTemplate.suspenseBedUrl, soundCueToggles.drumroll]);

  // Live Quiz Handlers (strictly guarded: only mutable while activeQuizStatus === 'LIVE')
  const isLiveMutable = activeQuizStatus === 'LIVE';

  const handleSelectOption = (optId: string) => {
    if (!isLiveMutable || revealedPhase === 'REVEALED') return;
    const isMulti = activeQuestion.typeId === 'MULTI_SELECT' || activeQuestion.typeId === 'MCQ_MULTI';
    if (isMulti) {
      setSelectedOptionIds((prev) => (prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]));
    } else {
      setSelectedOptionIds([optId]);
    }
    // Avoid double-triggering long KBC Lock MP3 on highlight; play Lock cue on actual Lock click
    if (!activeStageTemplate.customCueUrls?.option_lock) {
      sound.playCue('option_lock');
    }
  };

  const handleLockSelection = () => {
    if (!isLiveMutable || revealedPhase === 'REVEALED') return;
    setIsSelectionLocked(true);
    setRevealedPhase('LOCKED');
    sound.stopTimerLoop();
    sound.stopSuspenseBed();
    sound.playCue('option_lock');
  };

  const isAutoEval = isObjectiveOptionQuestion(activeQuestion);
  const directHalfPts = activeRound?.scoringRule?.directCorrectHalfPoints ?? 20;
  const passHalfPts = activeRound?.scoringRule?.passBounceCorrectHalfPoints ?? 10;
  const autoEvalPreview = useMemo(() => {
    if (!isAutoEval || !activeQuestion) return null;
    return evaluateObjectiveSelection({
      question: activeQuestion,
      selectedOptionIds,
      isPassed: passedToTeamIdx !== null,
      directCorrectHalfPoints: directHalfPts,
      passCorrectHalfPoints: passHalfPts,
    });
  }, [isAutoEval, activeQuestion, selectedOptionIds, passedToTeamIdx, directHalfPts, passHalfPts]);

  const commitScoredOutcome = (params: {
    outcome: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'NO_ANSWER';
    deltaHalfPoints: number;
    ruleLabel: string;
  }) => {
    if (!isLiveMutable || revealedPhase === 'REVEALED') return;
    setRevealedPhase('REVEALED');
    setTimerStatus('PAUSED');
    const isPassed = passedToTeamIdx !== null;
    const targetTeamId = passedToTeamId || activeTeamId;
    const targetTeam = teams.find((t) => t.id === targetTeamId);
    const currentTotal = targetTeamId ? (teamScores[targetTeamId] || 0) : 0;
    const newTotal = currentTotal + params.deltaHalfPoints;

    if (params.deltaHalfPoints !== 0 && targetTeamId) {
      setTeamScores((prev) => ({
        ...prev,
        [targetTeamId]: (prev[targetTeamId] || 0) + params.deltaHalfPoints,
      }));
    }

    sound.stopTimerLoop();
    sound.stopSuspenseBed();
    sound.playCue(params.outcome === 'CORRECT' || params.outcome === 'PARTIAL' ? 'correct_answer' : 'wrong_answer');

    // Optional Round-End sound when the final question of the current round is revealed
    const isLastQInCurrentRound = posInRound >= Math.max(0, roundQuestionIndices.length - 1);
    if (isLastQInCurrentRound && (activeStageTemplate.playRoundEndSound || soundCueToggles.round_end) && soundCueToggles.round_end !== false) {
      setTimeout(() => sound.playCue('round_end'), 550);
    }

    // Buzzer round wrong-answer lockout + optional penalty
    const isBuzzer = activeRound?.mode === 'BUZZER' || activeRound?.allocationMode === 'BUZZER';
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
      setAttemptLog((prev) => [
        ...prev.filter((a) => a.questionId !== activeQuestion.id),
        {
          questionId: activeQuestion.id,
          teamId: targetTeamId,
          outcome: params.outcome === 'CORRECT' || params.outcome === 'PARTIAL' ? 'CORRECT' : 'WRONG',
          deltaHalfPoints: params.deltaHalfPoints,
          isPassed,
          responseSec: Math.max(1, Math.round((totalTimerMs - timerRemainingMs) / 1000)),
        },
      ]);
    }
  };

  const handleRevealAndAutoScore = () => {
    if (!isAutoEval || !activeQuestion) return;
    const isWager = activeQuestion.typeId === 'WAGER' || activeQuestion.typeId === 'WAGER_RISK';
    const isBuzzer = activeRound?.mode === 'BUZZER' || activeRound?.allocationMode === 'BUZZER';
    const effectiveDirect = isWager && wageredHalfPoints ? wageredHalfPoints : directHalfPts;
    const effectivePenalty =
      isWager && wageredHalfPoints
        ? wageredHalfPoints
        : isBuzzer
        ? activeRound?.buzzerWrongPenaltyHalfPoints ?? 0
        : 0;
    const res = evaluateObjectiveSelection({
      question: activeQuestion,
      selectedOptionIds,
      isPassed: passedToTeamIdx !== null,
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
    const delta = outcome === 'CORRECT' ? (isPassed ? passHalfPts : directHalfPts) : 0;
    commitScoredOutcome({
      outcome,
      deltaHalfPoints: delta,
      ruleLabel:
        outcome === 'CORRECT'
          ? isPassed
            ? 'Passed Question · Conductor Judged Correct'
            : 'Direct Question · Conductor Judged Correct'
          : 'Conductor Judged Wrong · 0 Deduction',
    });
  };

  const handlePassOrBounce = () => {
    if (!isLiveMutable) return;
    const nextIdx = (passedToTeamIdx !== null ? passedToTeamIdx + 1 : safeTeamIdx + 1) % teams.length;
    setPassedToTeamIdx(nextIdx);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    sound.playCue('pass_bounce');
  };

  const handleUndo = () => {
    if (!isLiveMutable) return;
    if (lastScoreTransaction && lastScoreTransaction.deltaHalfPoints !== 0) {
      setTeamScores((prev) => ({
        ...prev,
        [lastScoreTransaction.teamId]:
          (prev[lastScoreTransaction.teamId] || 0) - lastScoreTransaction.deltaHalfPoints,
      }));
    }
    setLastScoreTransaction(null);
    setProjectorScoreBadge(null);
    setAttemptLog((prev) => prev.filter((a) => a.questionId !== activeQuestion.id));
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
    setActiveTeamIdx(clamped % Math.max(1, teams.length));
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    setPassedToTeamIdx(null);
    setLastScoreTransaction(null);
    setProjectorScoreBadge(null);
    setRevealedCluesCount(1);
    setRevealedTiles([0, 4]);
    setRevealedGraphemes([]);
    setWageredHalfPoints(undefined);
    setTimerRemainingMs((targetQ?.timerDurationSeconds ?? targetRound?.timerDurationSeconds ?? 30) * 1000);
    setTimerStatus(activeQuizStatus === 'LIVE' && targetQ?.autoStartTimer ? 'RUNNING' : 'IDLE');
    setScreenMode(activeQuizStatus === 'COMPLETED' ? 'FINAL_PODIUM' : activeQuizStatus === 'PAUSED' ? 'PAUSED' : 'QUESTION_STAGE');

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
      sound.playCue('question_display');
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
    const idx = teams.findIndex((t) => t.id === teamId);
    if (idx >= 0) setActiveTeamIdx(idx);
    const t = teams[idx];
    const next: BuzzerState = {
      ...buzzerState,
      status: 'CLAIMED',
      claimedTeamId: teamId,
      claimedTeamName: t ? `${t.tableBadge || ''}: ${t.teamName}` : teamId,
      claimedAtMs: Date.now(),
    };
    syncBuzzerToServer(next);
    sound.playCue('buzzer_hit');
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

  const handleSelectRound = (roundIdx: number, showIntro = false) => {
    const clampedR = Math.max(0, Math.min(roundIdx, rounds.length - 1));
    setActiveRoundIdx(clampedR);
    const targetRound = rounds[clampedR];
    const firstQId = targetRound?.questionIds?.[0];
    const firstIdx = firstQId ? questions.findIndex((q) => q.id === firstQId) : 0;
    resetForQuestion(firstIdx >= 0 ? firstIdx : 0, clampedR);
    if (showIntro) {
      setScreenMode('ROUND_INTRO');
      const isFastRound = targetRound?.mode === 'RAPID_FIRE' || targetRound?.mode === 'BUZZER' || targetRound?.allocationMode === 'BUZZER';
      sound.playCue(isFastRound ? 'rapid_fire_start' : 'round_intro');
    }
  };

  // Keyboard shortcuts for Live Conductor (strictly blocked unless quiz is LIVE)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'LIVE_CONDUCTOR' || activeQuizStatus !== 'LIVE') return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setTimerStatus((prev) => (prev === 'RUNNING' ? 'PAUSED' : 'RUNNING'));
      } else if (['1', '2', '3', '4'].includes(e.key)) {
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
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Leaderboard & Projections
  const sortedLeaderboard = useMemo(() => {
    return [...teams]
      .map((t) => ({
        teamId: t.id,
        teamName: t.teamName,
        schoolName: t.schoolName,
        tableBadge: t.tableBadge,
        scoreHalfPoints: teamScores[t.id] ?? 0,
        rank: 1,
        status: 'ACTIVE' as const,
      }))
      .sort((a, b) => b.scoreHalfPoints - a.scoreHalfPoints)
      .map((t, i) => ({ ...t, rank: i + 1 }));
  }, [teams, teamScores]);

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
  };

  const isBuzzerActiveRound = activeRound?.mode === 'BUZZER' || activeRound?.allocationMode === 'BUZZER';
  const audienceProjection: PublicAudienceProjection = {
    quizId: activeQuizId,
    seq: 1,
    screenMode,
    isPracticeMode: activeQuizType === 'PRACTICE',
    stageTemplate: activeStageTemplate,
    stageBranding,
    buzzerState: isBuzzerActiveRound ? buzzerState : undefined,
    currentRoundIndex: activeRound?.index ?? 1,
    currentRoundTitle: activeRound?.title ?? { mr: 'फेरी १', en: 'Round 1' },
    currentQuestionIndex: posInRound + 1,
    totalQuestionsInRound: roundQuestionIndices.length,
    timerStatus,
    timerRemainingMs,
    leaderboard: sortedLeaderboard,
    lastScoreEvent: projectorScoreBadge ?? undefined,
    questionStage,
    eliminationView: {
      advancingTeamIds: sortedLeaderboard.slice(0, activeRound?.keepTopN ?? 4).map((t) => t.teamId),
      eliminatedTeamIds: sortedLeaderboard.slice(activeRound?.keepTopN ?? 4).map((t) => t.teamId),
    },
  };

  const conductorProjection: PrivateConductorProjection = {
    ...audienceProjection,
    privateCorrectAnswerDisplay: activeQuestion.secretPayload.officialAnswerDisplay,
    privateHostNotes: activeQuestion.secretPayload.hostNotes,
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
              <span className="brand-badge">QPMS 2.0</span>
              <span className={`status-pill ${backendConnected ? 'ok' : 'warn'}`}>
                {backendConnected ? 'SQLite' : 'Local'}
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
                if (found) loadQuizIntoWorkspace(found);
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
              { id: 'QUIZZES' as const, short: 'QZ', label: 'All Quizzes', badge: quizzes.length },
              { id: 'LIVE_CONDUCTOR' as const, short: 'LC', label: 'Live Conductor' },
              { id: 'FULL_PROJECTOR' as const, short: 'PR', label: 'Audience Projector' },
              { id: 'BUZZER' as const, short: 'BZ', label: 'Team Buzzer (LAN)' },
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
              { id: 'QUESTIONS' as const, short: 'QE', label: 'Questions Editor', badge: questions.length },
              { id: 'QUESTION_BANK' as const, short: 'QB', label: 'Question Bank' },
              { id: 'TEAMS' as const, short: 'TM', label: 'Teams & Seating', badge: teams.length },
              { id: 'ROUNDS' as const, short: 'RD', label: 'Rounds & Branding', badge: rounds.length },
              { id: 'STAGE_THEMES' as const, short: 'QT', label: 'Question Templates' },
              { id: 'TOURNAMENT' as const, short: 'TR', label: 'Tournament Heats' },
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
          {activeTab === 'QUIZZES' && (
            <QuizzesHubView
              quizzes={quizzes}
              masterTeams={masterTeams}
              activeQuizId={activeQuizId}
              onSelectQuiz={(id) => {
                const found = quizzes.find((q) => q.id === id);
                if (found) loadQuizIntoWorkspace(found);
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
              onManageQuizTeams={(id) => {
                const found = quizzes.find((q) => q.id === id);
                if (found) loadQuizIntoWorkspace(found);
                handleTabChange('TEAMS');
              }}
              onCreateQuiz={({ title, organizationName: org, year, quizType, status, soundCueToggles: initSounds, cloneFromQuizId, initialTeams }) => {
                const source = cloneFromQuizId ? quizzes.find((q) => q.id === cloneFromQuizId) : null;
                const resolvedTeams =
                  initialTeams !== undefined
                    ? initialTeams
                    : source
                    ? JSON.parse(JSON.stringify(source.teams))
                    : initialSeed.teams.slice(0, 2);
                const newQuiz: StoredQuizRecord = {
                  id: `quiz_${Date.now()}`,
                  title,
                  organizationName: org,
                  year,
                  quizType,
                  status,
                  soundCueToggles: initSounds,
                  teams: resolvedTeams,
                  rounds: source ? JSON.parse(JSON.stringify(source.rounds)) : initialSeed.rounds.slice(0, 1),
                  questions: source ? JSON.parse(JSON.stringify(source.questions)) : initialSeed.questions.slice(0, 5),
                  teamScores: {},
                  attemptLog: [],
                };
                setQuizzes((prev) => [newQuiz, ...prev]);
                persistQuizToBackend(newQuiz);
                loadQuizIntoWorkspace(newQuiz);
              }}
              onUpdateQuizMeta={(id, patch) => {
                setQuizzes((prev) =>
                  prev.map((q) => {
                    if (q.id !== id) return q;
                    const next = { ...q, ...patch };
                    persistQuizToBackend(next);
                    return next;
                  })
                );
                if (id === activeQuizId) {
                  setEventTitle(patch.title);
                  setOrganizationName(patch.organizationName);
                  setActiveQuizType(patch.quizType);
                  setActiveQuizStatus(patch.status);
                  if (patch.soundCueToggles) setSoundCueToggles(patch.soundCueToggles);
                }
              }}
              onChangeQuizStatus={handleChangeQuizStatus}
              onDuplicateQuiz={(id) => {
                const source = quizzes.find((q) => q.id === id);
                if (!source) return;
                const copy: StoredQuizRecord = {
                  ...JSON.parse(JSON.stringify(source)),
                  id: `quiz_${Date.now()}`,
                  title: `${source.title} (Copy)`,
                  status: 'OPEN',
                  teamScores: {},
                  attemptLog: [],
                };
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
            />
          )}
        {activeTab === 'LIVE_CONDUCTOR' && (
          <LiveConductorView
            teams={teams}
            rounds={rounds}
            activeRoundIdx={safeRoundIdx}
            questions={questions}
            roundQuestionIndices={roundQuestionIndices}
            currentQuestionIdx={safeQuestionIdx}
            revealedPhase={revealedPhase}
            activeTeamIdx={safeTeamIdx}
            passedToTeamIdx={passedToTeamIdx}
            teamScores={teamScores}
            attemptLog={attemptLog}
            timerRemainingMs={timerRemainingMs}
            timerStatus={timerStatus}
            screenMode={screenMode}
            language={language}
            secondaryLanguage={secondaryLanguage}
            useDevanagariNumerals={useDevanagariNumerals}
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
            onSelectRound={(rIdx) => handleSelectRound(rIdx, false)}
            onAdvanceToNextRound={() => handleSelectRound(safeRoundIdx + 1, true)}
            onLaunchFinalPodium={() => {
              setScreenMode('FINAL_PODIUM');
              sound.playCue('podium_fanfare');
            }}
            onOpenPrintStudio={() => handleTabChange('PRINT_CENTER')}
            onOpenAnalytics={() => handleTabChange('ANALYTICS')}
            onJumpToQuestion={(idx) => resetForQuestion(idx)}
            onToggleTimer={() => {
              if (!isLiveMutable) return;
              setTimerStatus((p) => (p === 'RUNNING' ? 'PAUSED' : 'RUNNING'));
            }}
            onResetTimer={() => {
              if (!isLiveMutable) return;
              setTimerRemainingMs((activeQuestion?.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30) * 1000);
              setTimerStatus('IDLE');
            }}
            onSelectOption={handleSelectOption}
            onLockSelection={handleLockSelection}
            onRevealAndAutoScore={handleRevealAndAutoScore}
            onRevealAndScore={handleRevealAndScore}
            onPassOrBounce={handlePassOrBounce}
            onRevealNextClue={() => {
              if (!isLiveMutable) return;
              setRevealedCluesCount((p) => p + 1);
              sound.playCue('clue_reveal');
            }}
            onRevealTile={(tileIdx) => {
              if (!isLiveMutable) return;
              setRevealedTiles((p) => [...p, tileIdx]);
              sound.playCue('tile_reveal');
            }}
            onRevealGrapheme={(gIdx) => {
              if (!isLiveMutable) return;
              setRevealedGraphemes((p) => [...p, gIdx]);
              sound.playCue('tile_reveal');
            }}
            onRecordWager={(halfPts) => {
              if (!isLiveMutable) return;
              setWageredHalfPoints(halfPts);
              sound.playCue('option_lock');
            }}
            onRapidFireAttempt={handleRapidFireAttempt}
            onUndo={handleUndo}
            onChangeScreenMode={(mode) => {
              setScreenMode(mode);
              if (mode === 'ROUND_INTRO') sound.playCue('round_intro');
              if (mode === 'ELIMINATION_ANNOUNCEMENT') sound.playCue('elimination_alert');
              if (mode === 'FINAL_PODIUM') sound.playCue('podium_fanfare');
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
            onTestSoundCue={(cueId) => {
              if (cueId === '__STOP__') {
                sound.stopActiveOneShot();
                sound.stopTimerLoop();
                sound.stopSuspenseBed();
                return;
              }
              sound.playCue(cueId as any);
            }}
          />
        )}

        {activeTab === 'BUZZER' && (
          <TeamBuzzerView
            teams={teams}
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
                sponsorFooterText="Sponsored by Maharashtra State Education Board"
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

        {activeTab === 'QUESTION_BANK' && (
          <div className="section-container" style={{ maxWidth: '100%' }}>
            <div className="panel-card-header">
              <div>
                <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Question Bank Workbench</h2>
                <div className="panel-subtext">
                  Filter, search, inspect full trilingual stems, or jump straight to Admin Studio to create/edit questions.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
                <button type="button" className="tool-btn accent" onClick={() => handleTabChange('QUESTIONS')}>
                  + New Question
                </button>
                <button type="button" className={`tool-btn ${bankViewMode === 'GRID' ? 'accent' : ''}`} onClick={() => setBankViewMode('GRID')}>
                  Cards
                </button>
                <button type="button" className={`tool-btn ${bankViewMode === 'TABLE' ? 'accent' : ''}`} onClick={() => setBankViewMode('TABLE')}>
                  Table
                </button>
              </div>
            </div>

            <div className="workbench-toolbar">
              <input
                type="text"
                className="search-input"
                placeholder="Search questions in Marathi, Hindi, English, or Subject..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
              />
              <select className="filter-select" value={bankSubjectFilter} onChange={(e) => setBankSubjectFilter(e.target.value)}>
                <option value="ALL">All Subjects</option>
                {uniqueSubjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select className="filter-select" value={bankDifficultyFilter} onChange={(e) => setBankDifficultyFilter(e.target.value)}>
                <option value="ALL">All Difficulties</option>
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
              <select className="filter-select" value={bankSortBy} onChange={(e) => setBankSortBy(e.target.value as any)}>
                <option value="INDEX">Sort: Default</option>
                <option value="DIFFICULTY">Sort: Difficulty</option>
                <option value="SUBJECT">Sort: Subject</option>
              </select>
            </div>

            {bankViewMode === 'GRID' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-sm)' }}>
                {filteredBankQuestions.map((q) => {
                  const idx = questions.findIndex((item) => item.id === q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className="question-card-btn"
                      onClick={() => setSelectedBankQuestion(q)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                        <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-cool)' }}>
                          #{idx + 1} · {q.typeId}
                        </span>
                        <span className="status-pill warn">{q.difficulty ?? 'MEDIUM'}</span>
                      </div>
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 500, lineHeight: 1.5 }}>
                        {resolveLocalizedText(q.prompt, language).primary}
                      </div>
                      <div className="panel-subtext" style={{ color: 'var(--color-ok)' }}>
                        Key: {resolveLocalizedText(q.secretPayload.officialAnswerDisplay, language).primary}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Type</th>
                      <th scope="col">Subject</th>
                      <th scope="col">Difficulty</th>
                      <th scope="col">Prompt</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBankQuestions.map((q) => {
                      const idx = questions.findIndex((item) => item.id === q.id);
                      return (
                        <tr key={q.id} className="table-row-clickable" onClick={() => setSelectedBankQuestion(q)}>
                          <td className="num">{idx + 1}</td>
                          <td className="num">{q.typeId}</td>
                          <td>{q.subjectTag ?? 'General'}</td>
                          <td><span className="status-pill warn">{q.difficulty ?? 'MEDIUM'}</span></td>
                          <td>{resolveLocalizedText(q.prompt, language).primary}</td>
                          <td>
                            <button type="button" className="tool-btn" onClick={(e) => { e.stopPropagation(); setSelectedBankQuestion(q); }}>
                              Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <ModalDialog
              isOpen={Boolean(selectedBankQuestion)}
              onClose={() => setSelectedBankQuestion(null)}
              title={selectedBankQuestion?.subjectTag ?? 'Question Details'}
              headerMeta={
                selectedBankQuestion && (
                  <>
                    <span className="status-pill cool">{selectedBankQuestion.typeId}</span>
                    <span className="status-pill warn">{selectedBankQuestion.difficulty ?? 'MEDIUM'}</span>
                  </>
                )
              }
              footer={
                selectedBankQuestion && (
                  <>
                    <button
                      type="button"
                      className="tool-btn accent"
                      onClick={() => {
                        const idx = questions.findIndex((q) => q.id === selectedBankQuestion.id);
                        if (idx !== -1) {
                          resetForQuestion(idx);
                          handleTabChange('LIVE_CONDUCTOR');
                          setSelectedBankQuestion(null);
                        }
                      }}
                    >
                      Load into Live Stage
                    </button>
                    <button type="button" className="tool-btn" onClick={() => setSelectedBankQuestion(null)}>
                      Close
                    </button>
                  </>
                )
              }
            >
              {selectedBankQuestion && (
                <>
                  <div className="quiet-well">
                    <div><strong style={{ color: 'var(--color-accent)' }}>मराठी:</strong> {selectedBankQuestion.prompt.mr}</div>
                    <div><strong style={{ color: 'var(--color-cool)' }}>हिन्दी:</strong> {selectedBankQuestion.prompt.hi}</div>
                    <div><strong style={{ color: 'var(--color-ink)' }}>English:</strong> {selectedBankQuestion.prompt.en}</div>
                  </div>
                  {selectedBankQuestion.options && selectedBankQuestion.options.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-xs)' }}>
                      {selectedBankQuestion.options.map((opt) => {
                        const isCorrect = (selectedBankQuestion.secretPayload.correctOptionIds ?? []).includes(opt.optionId);
                        return (
                          <div
                            key={opt.optionId}
                            className="quiet-well"
                            style={{
                              border: `1px solid ${isCorrect ? 'var(--color-ok)' : 'var(--color-rule)'}`,
                              backgroundColor: isCorrect ? 'var(--color-ok-soft)' : 'var(--color-paper-3)',
                            }}
                          >
                            <div><strong>{opt.displayKey}:</strong> {resolveLocalizedText(opt.label, language).primary}</div>
                            {isCorrect && <span className="status-pill ok" style={{ alignSelf: 'flex-start' }}>Correct Answer</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="quiet-well">
                    <div style={{ color: 'var(--color-ok)', fontWeight: 600 }}>
                      Key: {resolveLocalizedText(selectedBankQuestion.secretPayload.officialAnswerDisplay, language).primary}
                    </div>
                    {selectedBankQuestion.secretPayload.hostNotes && (
                      <div className="panel-subtext">
                        {resolveLocalizedText(selectedBankQuestion.secretPayload.hostNotes, language).primary}
                      </div>
                    )}
                  </div>
                </>
              )}
            </ModalDialog>
          </div>
        )}

        {(activeTab === 'QUESTIONS' || activeTab === 'TEAMS' || activeTab === 'ROUNDS' || activeTab === 'IMPORT_BACKUP') && (
          <AdminStudioView
            initialSection={
              activeTab === 'TEAMS'
                ? 'TEAMS'
                : activeTab === 'ROUNDS'
                ? 'QUIZ_ROUNDS'
                : activeTab === 'IMPORT_BACKUP'
                ? 'IMPORT_BUNDLE'
                : 'QUESTIONS'
            }
            hideSubTabs={true}
            organizationName={organizationName}
            eventTitle={eventTitle}
            teams={teams}
            masterTeams={masterTeams}
            quizzes={quizzes.map((q) => ({ id: q.id, title: q.title, quizType: q.quizType, status: q.status || 'OPEN', teams: q.teams }))}
            activeQuizId={activeQuizId}
            activeQuizStatus={activeQuizStatus}
            onReopenActiveQuiz={() => handleChangeQuizStatus(activeQuizId, 'OPEN')}
            rounds={rounds}
            questions={questions}
            onUpdateBranding={(org, ev) => {
              setOrganizationName(org);
              setEventTitle(ev);
            }}
            onSaveTeam={(team) => {
              setTeams((prev) => {
                const exists = prev.some((t) => t.id === team.id);
                return exists ? prev.map((t) => (t.id === team.id ? team : t)) : [...prev, team];
              });
              setTeamScores((prev) => (prev[team.id] === undefined ? { ...prev, [team.id]: 0 } : prev));
            }}
            onDeleteTeam={(teamId) => setTeams((prev) => prev.filter((t) => t.id !== teamId))}
            onReorderTeams={(reordered) => setTeams(reordered)}
            onUpsertMasterTeam={upsertMasterTeam}
            onDeleteMasterTeam={deleteMasterTeam}
            onEnrollTeamInQuiz={enrollTeamInQuiz}
            onUnenrollTeamFromQuiz={unenrollTeamFromQuiz}
            onUpdateQuizTeam={updateQuizTeam}
            onReorderQuizTeams={reorderQuizTeams}
            onCopyTeamsBetweenQuizzes={copyTeamsBetweenQuizzes}
            onSaveRound={(round) => setRounds((prev) => [...prev.filter((r) => r.id !== round.id), round])}
            onDeleteRound={(roundId) => setRounds((prev) => prev.filter((r) => r.id !== roundId))}
            onSaveQuestion={(q) =>
              setQuestions((prev) => {
                const exists = prev.some((item) => item.id === q.id);
                return exists ? prev.map((item) => (item.id === q.id ? q : item)) : [...prev, q];
              })
            }
            onDeleteQuestion={(qId) => setQuestions((prev) => prev.filter((q) => q.id !== qId))}
            onBulkImportQuestions={(imported) => setQuestions((prev) => [...prev, ...imported])}
            onReplaceAllQuestions={(allNext) => setQuestions(allNext)}
            teamScores={teamScores}
            onRestoreBundle={(b) => {
              setOrganizationName(b.organizationName);
              setEventTitle(b.eventTitle);
              setTeams(b.teams);
              setRounds(b.rounds);
              setQuestions(b.questions);
            }}
          />
        )}

        {activeTab === 'PRINT_CENTER' && (
          <PrintCenterView
            organizationName={organizationName}
            eventTitle={eventTitle}
            teams={teams}
            questions={questions}
            teamScores={teamScores}
            language={language}
            useDevanagariNumerals={useDevanagariNumerals}
          />
        )}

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

        <AudioStudioModal
          isOpen={audioStudioOpen}
          onClose={() => setAudioStudioOpen(false)}
          sound={sound}
          onMasterMuteChange={(muted) => setIsMuted(muted)}
        />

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

        <TeacherTutorialModal
          isOpen={tutorialOpen}
          onClose={() => setTutorialOpen(false)}
          onNavigate={(tab) => handleTabChange(tab as AppTab)}
        />

        {activeTab === 'ANALYTICS' && (
          <AnalyticsView
            teams={teams}
            rounds={rounds}
            questions={questions}
            teamScores={teamScores}
            attemptLog={attemptLog}
            quizzes={quizzes}
            activeQuizId={activeQuizId}
            useDevanagariNumerals={useDevanagariNumerals}
            onJumpToQuestion={(idx) => {
              resetForQuestion(idx);
              handleTabChange('LIVE_CONDUCTOR');
            }}
          />
        )}
      </main>
      </div>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(<PrashnaManjushaApp />);
}
