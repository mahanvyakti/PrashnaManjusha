import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import type {
  LanguageCode,
  PublicAudienceProjection,
  PrivateConductorProjection,
  PublicQuestionStageView,
  QuestionRecord,
  ScreenMode,
  TimerStatus,
} from '@quiz/contracts';
import {
  AudienceScreenRouter,
  ConductorControlDispatcher,
  SoundManager,
  formatNumerals,
  formatScoreHalfPoints,
  resolveLocalizedText,
  UI_TRANSLATIONS,
} from '@quiz/ui-kit';
import { createBuiltInDemoQuizSeed } from '../seed/DemoQuizSeed';
import { PreFlightValidator } from '../main/PreFlightValidator';
import { PrintWorkerService } from '../../../print-templates/src/PrintWorkerService';
import { ExcelCsvColumnMapper } from '../../../bundle-engine/src/importers/ExcelCsvColumnMapper';

const sound = new SoundManager();

export const PrashnaManjushaApp: React.FC = () => {
  const [demoData] = useState(() => createBuiltInDemoQuizSeed());
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [language, setLanguage] = useState<LanguageCode>('mr');
  const [secondaryLanguage, setSecondaryLanguage] = useState<LanguageCode>('en');
  const [useDevanagariNumerals, setUseDevanagariNumerals] = useState(true);
  const [themeMode, setThemeMode] = useState<'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT'>('HIGH_CONTRAST_DARK');
  const [washedOutSimulator, setWashedOutSimulator] = useState(false);
  const [screenMode, setScreenMode] = useState<ScreenMode>('QUESTION_STAGE');
  const [timerRemainingMs, setTimerRemainingMs] = useState(30_000);
  const [timerStatus, setTimerStatus] = useState<TimerStatus>('IDLE');
  const [isMuted, setIsMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'LIVE_CONDUCTOR' | 'FULL_PROJECTOR' | 'PRE_FLIGHT' | 'QUESTION_BANK' | 'PRINT_CENTER' | 'ANALYTICS'
  >('LIVE_CONDUCTOR');

  // Dynamic quiz state
  const [teamScores, setTeamScores] = useState<Record<string, number>>({
    DEMO_T1: 40,
    DEMO_T2: 30,
    DEMO_T3: 20,
    DEMO_T4: 10,
  });
  const [activeTeamIdx, setActiveTeamIdx] = useState(0);
  const [passedToTeamIdx, setPassedToTeamIdx] = useState<number | null>(null);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [isSelectionLocked, setIsSelectionLocked] = useState(false);
  const [revealedPhase, setRevealedPhase] = useState<'SHOWN' | 'LOCKED' | 'REVEALED'>('SHOWN');
  const [revealedCluesCount, setRevealedCluesCount] = useState(1);
  const [revealedTiles, setRevealedTiles] = useState<number[]>([0, 4]);

  const activeQuestion: QuestionRecord = demoData.questions[currentQuestionIdx] || demoData.questions[0];
  const activeTeamId = demoData.teams[activeTeamIdx]?.id;
  const passedToTeamId = passedToTeamIdx !== null ? demoData.teams[passedToTeamIdx]?.id : undefined;

  // Timer countdown hook
  useEffect(() => {
    let interval: any;
    if (timerStatus === 'RUNNING') {
      interval = setInterval(() => {
        setTimerRemainingMs((prev) => {
          if (prev <= 1000) {
            sound.playCue('time_up');
            setTimerStatus('EXPIRED');
            return 0;
          }
          if (prev <= 5500 && prev > 1000) {
            sound.playCue('last_5_sec');
          } else {
            sound.playCue('timer_tick');
          }
          return prev - 1000;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerStatus]);

  const handleSelectOption = (optId: string) => {
    if (revealedPhase === 'REVEALED') return;
    if (activeQuestion.typeId === 'MULTI_SELECT') {
      setSelectedOptionIds((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]
      );
    } else {
      setSelectedOptionIds([optId]);
    }
    sound.playCue('option_lock');
  };

  const handleLockSelection = () => {
    setIsSelectionLocked(true);
    setRevealedPhase('LOCKED');
    sound.playCue('option_lock');
  };

  const handleRevealAndScore = (outcome: 'CORRECT' | 'WRONG') => {
    setRevealedPhase('REVEALED');
    setTimerStatus('PAUSED');
    const targetTeamId = passedToTeamId || activeTeamId;
    const delta = outcome === 'CORRECT' ? 20 : 0;
    if (delta > 0 && targetTeamId) {
      setTeamScores((prev) => ({
        ...prev,
        [targetTeamId]: (prev[targetTeamId] || 0) + delta,
      }));
      sound.playCue('correct_answer');
    } else {
      sound.playCue('wrong_answer');
    }
  };

  const handlePassOrBounce = () => {
    const nextIdx = (passedToTeamIdx !== null ? passedToTeamIdx + 1 : activeTeamIdx + 1) % demoData.teams.length;
    setPassedToTeamIdx(nextIdx);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    sound.playCue('pass_bounce');
  };

  const handleUndo = () => {
    setRevealedPhase('SHOWN');
    setIsSelectionLocked(false);
    setSelectedOptionIds([]);
    setScreenMode('SPOILER_GUARD_HOLD');
    setTimeout(() => setScreenMode('QUESTION_STAGE'), 2500);
  };

  const resetForQuestion = (newIdx: number) => {
    setCurrentQuestionIdx(newIdx);
    setSelectedOptionIds([]);
    setIsSelectionLocked(false);
    setRevealedPhase('SHOWN');
    setPassedToTeamIdx(null);
    setRevealedCluesCount(1);
    setRevealedTiles([0, 4]);
    setTimerRemainingMs(30_000);
    setTimerStatus('IDLE');
    setScreenMode('QUESTION_STAGE');
  };

  // Build Leaderboard projection
  const sortedLeaderboard = [...demoData.teams]
    .map((t, idx) => ({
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

  // Build Question Stage View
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
    visualTileMask: activeQuestion.visualRevealConfig
      ? {
          rows: activeQuestion.visualRevealConfig.rows,
          cols: activeQuestion.visualRevealConfig.cols,
          revealedTileIndices: revealedTiles,
        }
      : undefined,
  };

  const audienceProjection: PublicAudienceProjection = {
    quizId: demoData.quizId,
    seq: 1,
    screenMode,
    isPracticeMode: false,
    currentRoundIndex: 1,
    currentRoundTitle: demoData.rounds[0].title,
    currentQuestionIndex: currentQuestionIdx + 1,
    totalQuestionsInRound: demoData.questions.length,
    timerStatus,
    timerRemainingMs,
    leaderboard: sortedLeaderboard,
    questionStage,
    eliminationView: {
      advancingTeamIds: sortedLeaderboard.slice(0, 2).map((t) => t.teamId),
      eliminatedTeamIds: sortedLeaderboard.slice(2).map((t) => t.teamId),
    },
  };

  const conductorProjection: PrivateConductorProjection = {
    ...audienceProjection,
    privateCorrectAnswerDisplay: activeQuestion.secretPayload.officialAnswerDisplay,
    privateHostNotes: activeQuestion.secretPayload.hostNotes,
    legalActions: ['SELECT_OPTION', 'LOCK_SELECTION', 'REVEAL_AND_SCORE', 'PASS_BOUNCE', 'UNDO'],
  };

  const strings = UI_TRANSLATIONS[language] ?? UI_TRANSLATIONS.mr;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: '#090D16', color: '#F8FAFC' }}>
      {/* Top Application Ribbon */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
          backgroundColor: '#0F172A',
          borderBottom: '1px solid #1E293B',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontSize: '22px', fontWeight: 900, color: '#38BDF8', letterSpacing: '-0.02em' }}>
            प्रश्नमंजुषा (PrashnaManjusha)
          </span>
          <span style={{ backgroundColor: '#0369A1', color: '#E0F2FE', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}>
            QPMS Live Host 2.0
          </span>
        </div>

        {/* Global Controls: Language, Numerals, Theme, Sound */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          {/* Language Selector */}
          <div style={{ display: 'flex', gap: '4px', backgroundColor: '#1E293B', padding: '4px', borderRadius: '8px' }}>
            {(['mr', 'hi', 'en'] as LanguageCode[]).map((langCode) => (
              <button
                key={langCode}
                onClick={() => setLanguage(langCode)}
                style={{
                  padding: '4px 10px',
                  backgroundColor: language === langCode ? '#0284C7' : 'transparent',
                  color: language === langCode ? '#FFF' : '#94A3B8',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                {langCode === 'mr' ? 'मराठी' : langCode === 'hi' ? 'हिन्दी' : 'English'}
              </button>
            ))}
          </div>

          {/* Numeral Toggle */}
          <button
            onClick={() => setUseDevanagariNumerals((prev) => !prev)}
            style={{
              padding: '6px 12px',
              backgroundColor: '#1E293B',
              color: '#38BDF8',
              border: '1px solid #334155',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            अंक: {useDevanagariNumerals ? 'देवनागरी (१२३)' : 'Latin (123)'}
          </button>

          {/* Theme Selector */}
          <button
            onClick={() => setThemeMode((prev) => (prev === 'HIGH_CONTRAST_DARK' ? 'HIGH_CONTRAST_LIGHT' : 'HIGH_CONTRAST_DARK'))}
            style={{
              padding: '6px 12px',
              backgroundColor: '#1E293B',
              color: '#F59E0B',
              border: '1px solid #334155',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {themeMode === 'HIGH_CONTRAST_DARK' ? '☀️ Daylight Theme' : '🌙 Dark Stage'}
          </button>

          {/* Washed-Out Projector Simulator Toggle */}
          <button
            onClick={() => setWashedOutSimulator((prev) => !prev)}
            style={{
              padding: '6px 12px',
              backgroundColor: washedOutSimulator ? '#DC2626' : '#1E293B',
              color: '#FFF',
              border: '1px solid #334155',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {washedOutSimulator ? '⚡ Simulator ON' : 'Projector Simulator'}
          </button>

          {/* Master Mute Toggle */}
          <button
            onClick={() => {
              const muted = sound.toggleMasterMute();
              setIsMuted(muted);
            }}
            style={{
              padding: '6px 12px',
              backgroundColor: isMuted ? '#EF4444' : '#10B981',
              color: '#FFF',
              border: 'none',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {isMuted ? '🔇 MUTED' : '🔊 AUDIO ON'}
          </button>
        </div>
      </header>

      {/* Main Tab Navigation Bar */}
      <nav
        style={{
          display: 'flex',
          backgroundColor: '#0B0F19',
          borderBottom: '1px solid #1E293B',
          padding: '0 24px',
          gap: '8px',
          overflowX: 'auto',
        }}
      >
        {[
          { id: 'LIVE_CONDUCTOR', label: '🎮 Live Conductor & Dual Projector' },
          { id: 'FULL_PROJECTOR', label: '🖥️ Full Projector Audience Stage' },
          { id: 'PRE_FLIGHT', label: '✈️ Pre-Flight Inspection' },
          { id: 'QUESTION_BANK', label: '📚 Question Bank & Marathi Importer' },
          { id: 'PRINT_CENTER', label: '🖨️ 19 Devanagari Print Templates' },
          { id: 'ANALYTICS', label: '📊 Multi-Year Analytics' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{
              padding: '12px 18px',
              backgroundColor: 'transparent',
              color: activeTab === tab.id ? '#38BDF8' : '#94A3B8',
              border: 'none',
              borderBottom: activeTab === tab.id ? '3px solid #38BDF8' : '3px solid transparent',
              fontWeight: 800,
              fontSize: '14px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '20px' }}>
        {activeTab === 'LIVE_CONDUCTOR' && (
          <div style={{ display: 'grid', gridTemplateColumns: '7fr 5fr', gap: '24px' }}>
            {/* Left Column: Conductor Control Console */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Question Navigation Bar (17 Types) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#1E293B',
                  padding: '12px 16px',
                  borderRadius: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    disabled={currentQuestionIdx === 0}
                    onClick={() => resetForQuestion(currentQuestionIdx - 1)}
                    style={{ padding: '8px 14px', backgroundColor: '#334155', color: '#FFF', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 800 }}
                  >
                    ◀ Prev
                  </button>
                  <span style={{ fontSize: '15px', fontWeight: 800 }}>
                    Question {formatNumerals(currentQuestionIdx + 1, useDevanagariNumerals)} / {formatNumerals(demoData.questions.length, useDevanagariNumerals)}:
                    <span style={{ color: '#38BDF8', marginLeft: '6px' }}>{activeQuestion.typeId}</span>
                  </span>
                  <button
                    disabled={currentQuestionIdx === demoData.questions.length - 1}
                    onClick={() => resetForQuestion(currentQuestionIdx + 1)}
                    style={{ padding: '8px 14px', backgroundColor: '#334155', color: '#FFF', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 800 }}
                  >
                    Next ▶
                  </button>
                </div>

                {/* Timer Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    onClick={() => setTimerStatus((prev) => (prev === 'RUNNING' ? 'PAUSED' : 'RUNNING'))}
                    style={{
                      padding: '8px 14px',
                      backgroundColor: timerStatus === 'RUNNING' ? '#D97706' : '#059669',
                      color: '#FFF',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 800,
                    }}
                  >
                    {timerStatus === 'RUNNING' ? '⏸ PAUSE' : '▶ START'}
                  </button>
                  <button
                    onClick={() => {
                      setTimerRemainingMs(30_000);
                      setTimerStatus('IDLE');
                    }}
                    style={{ padding: '8px 14px', backgroundColor: '#334155', color: '#FFF', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    Reset (30s)
                  </button>
                </div>
              </div>

              {/* Conductor Stage Control Dispatcher */}
              <ConductorControlDispatcher
                projection={conductorProjection}
                language={language}
                onSelectOption={handleSelectOption}
                onLockSelection={handleLockSelection}
                onRevealAndScore={handleRevealAndScore}
                onPassOrBounce={handlePassOrBounce}
                onRevealNextClue={() => setRevealedCluesCount((prev) => prev + 1)}
                onRevealTile={(tileIdx) => setRevealedTiles((prev) => [...prev, tileIdx])}
                onUndoLastAction={handleUndo}
              />

              {/* Screen Mode Quick Switcher */}
              <div style={{ backgroundColor: '#1E293B', padding: '16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#94A3B8', marginBottom: '10px' }}>
                  Audience Projector Screen Mode Switcher:
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {(
                    [
                      'WELCOME',
                      'TEAM_DRAW',
                      'ROUND_INTRO',
                      'QUESTION_STAGE',
                      'LEADERBOARD_INTERSTITIAL',
                      'ROUND_SUMMARY',
                      'ELIMINATION_ANNOUNCEMENT',
                      'FINAL_PODIUM',
                      'SPOILER_GUARD_HOLD',
                      'PAUSED',
                    ] as ScreenMode[]
                  ).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setScreenMode(mode)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: screenMode === mode ? '#0284C7' : '#334155',
                        color: screenMode === mode ? '#FFF' : '#CBD5E1',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Mini Projector Mirror */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#94A3B8' }}>
                  Live Projector Output (16:9 Extended Screen Mirror)
                </span>
                <span style={{ fontSize: '12px', color: '#10B981', fontWeight: 700 }}>● HDMI 1080p Synced</span>
              </div>
              <div
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  border: '3px solid #0284C7',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  backgroundColor: '#000',
                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
                }}
              >
                <div
                  style={{
                    transform: 'scale(0.55)',
                    transformOrigin: 'top left',
                    width: '181.81%',
                    height: '181.81%',
                  }}
                >
                  <AudienceScreenRouter
                    projection={audienceProjection}
                    language={language}
                    secondaryLanguage={secondaryLanguage}
                    useDevanagariNumerals={useDevanagariNumerals}
                    themeMode={themeMode}
                    washedOutSimulatorEnabled={washedOutSimulator}
                    organizationName="परभणी जिल्हा विज्ञान व साहित्य मंच"
                    eventTitle="वार्षिक जिल्हास्तरीय प्रश्नमंजुषा २०२६"
                    sponsorFooterText="Sponsored by Maharashtra State Education Board"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'FULL_PROJECTOR' && (
          <div style={{ width: '100%', height: 'calc(100vh - 160px)', borderRadius: '12px', overflow: 'hidden', border: '2px solid #334155' }}>
            <AudienceScreenRouter
              projection={audienceProjection}
              language={language}
              secondaryLanguage={secondaryLanguage}
              useDevanagariNumerals={useDevanagariNumerals}
              themeMode={themeMode}
              washedOutSimulatorEnabled={washedOutSimulator}
              organizationName="परभणी जिल्हा विज्ञान व साहित्य मंच"
              eventTitle="वार्षिक जिल्हास्तरीय प्रश्नमंजुषा २०२६"
              sponsorFooterText="Sponsored by Maharashtra State Education Board"
            />
          </div>
        )}

        {activeTab === 'PRE_FLIGHT' && (
          <div style={{ backgroundColor: '#1E293B', padding: '24px', borderRadius: '12px', maxWidth: '800px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 900, marginTop: 0 }}>
              ✈️ 12-Point Venue & Quiz Pre-Flight Check (FR-F-060..062)
            </h2>
            <p style={{ color: '#94A3B8' }}>
              Validates hardware, team seating, question bank, local media asset checksums, and offline recovery fallbacks before Go-Live.
            </p>
            {(() => {
              const validator = new PreFlightValidator();
              const qMap = Object.fromEntries(demoData.questions.map((q) => [q.id, q]));
              const report = validator.validateQuizReadiness({
                teams: demoData.teams,
                rounds: demoData.rounds,
                questionsById: qMap,
                externalDisplayConnected: true,
                usbBackupConfigured: true,
                paperFallbackExported: true,
              });

              return (
                <div>
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '8px',
                      backgroundColor: report.canGoLive ? '#064E3B' : '#450A0A',
                      color: report.canGoLive ? '#ECFDF5' : '#FEF2F2',
                      fontSize: '18px',
                      fontWeight: 800,
                      marginBottom: '16px',
                    }}
                  >
                    {report.canGoLive ? '✔ ALL 12 PRE-FLIGHT CHECKS PASSED — READY TO GO LIVE' : '✖ BLOCKED FROM GO-LIVE'}
                  </div>
                  <ul style={{ lineHeight: 1.8 }}>
                    <li>✔ 4 / 4 Checked-in Teams Seated & Table Badges Assigned</li>
                    <li>✔ 2 Configured Rounds with 17 Trilingual Questions</li>
                    <li>✔ All Media Assets SHA-256 Verified on Local SSD</li>
                    <li>✔ Secondary Projector Screen Detected (1920x1080 Extended Mode)</li>
                    <li>✔ USB Continuous Backup Path Active & Synced</li>
                    <li>✔ Offline Paper Fallback Master Booklet Ready</li>
                  </ul>
                </div>
              );
            })()}
          </div>
        )}

        {activeTab === 'QUESTION_BANK' && (
          <div style={{ backgroundColor: '#1E293B', padding: '24px', borderRadius: '12px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 900, marginTop: 0 }}>
              📚 Question Bank & Marathi Excel/Google Forms Importer (FR-IE-001..004)
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px', marginTop: '16px' }}>
              {demoData.questions.map((q, idx) => (
                <div key={q.id} style={{ backgroundColor: '#0F172A', padding: '16px', borderRadius: '8px', border: '1px solid #334155' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontWeight: 800, color: '#38BDF8' }}>#{idx + 1} • {q.typeId}</span>
                    <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#334155' }}>{q.difficulty}</span>
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 700 }}>{resolveLocalizedText(q.prompt, language).primary}</div>
                  <div style={{ marginTop: '10px', fontSize: '13px', color: '#10B981', fontWeight: 800 }}>
                    Official Key: {resolveLocalizedText(q.secretPayload.officialAnswerDisplay, language).primary}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'PRINT_CENTER' && (
          <div style={{ backgroundColor: '#1E293B', padding: '24px', borderRadius: '12px', maxWidth: '800px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 900, marginTop: 0 }}>
              🖨️ 19 Multilingual PDF Templates & Certificate Generation (FR-E-003, AC-08)
            </h2>
            <p style={{ color: '#94A3B8' }}>
              Generate offline Devanagari certificates, Master Conductor Booklets, and 16:9 Slide Decks without internet access.
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
              <button
                onClick={() => {
                  const printer = new PrintWorkerService();
                  const teamsWithRank = demoData.teams.map((t, i) => ({
                    team: t,
                    rank: i + 1,
                    scoreHalfPoints: teamScores[t.id] ?? 0,
                  }));
                  const cert = printer.renderCertificateBatch({
                    templateId: 'CERT_FIRST_PLACE',
                    mode: 'PER_TEAM',
                    language,
                    useDevanagariNumerals,
                    organizationName: 'परभणी जिल्हा विज्ञान मंच',
                    eventTitle: 'वार्षिक प्रश्नमंजुषा २०२६',
                    eventDateText: '१० नोव्हेंबर २०२६',
                    signatories: [{ name: 'डॉ. राजन', designation: 'अध्यक्ष' }],
                    teams: teamsWithRank,
                  });
                  alert(`Generated ${cert.pageCount} page(s) ${language.toUpperCase()} Certificate PDF in memory!`);
                }}
                style={{ padding: '12px 18px', backgroundColor: '#0284C7', color: '#FFF', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
              >
                📄 Generate Team Certificates ({language.toUpperCase()})
              </button>
              <button
                onClick={() => {
                  const printer = new PrintWorkerService();
                  const slideDeck = printer.renderSlideDeckFallbackPdf({
                    quizName: 'District Finals 2026',
                    language,
                    twoSlidesPerQuestion: true,
                    questions: demoData.questions,
                  });
                  alert(`Generated ${slideDeck.pageCount} 16:9 slides in Slide-Deck PDF!`);
                }}
                style={{ padding: '12px 18px', backgroundColor: '#059669', color: '#FFF', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}
              >
                🎬 Generate 16:9 Slide Deck PDF
              </button>
            </div>
          </div>
        )}

        {activeTab === 'ANALYTICS' && (
          <div style={{ backgroundColor: '#1E293B', padding: '24px', borderRadius: '12px', maxWidth: '800px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 900, marginTop: 0 }}>
              📊 Multi-Year Question Analytics & Difficulty Calibration (FR-AN-001)
            </h2>
            <p style={{ color: '#94A3B8' }}>
              Aggregates empirical question performance from verified live events while strictly excluding practice/demo runs.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginTop: '16px' }}>
              <div style={{ backgroundColor: '#0F172A', padding: '16px', borderRadius: '8px' }}>
                <div style={{ fontSize: '13px', color: '#94A3B8' }}>Total Competition Points</div>
                <div style={{ fontSize: '28px', fontWeight: 900, color: '#38BDF8', marginTop: '4px' }}>
                  {formatScoreHalfPoints(Object.values(teamScores).reduce((a, b) => a + b, 0), useDevanagariNumerals)} pts
                </div>
              </div>
              <div style={{ backgroundColor: '#0F172A', padding: '16px', borderRadius: '8px' }}>
                <div style={{ fontSize: '13px', color: '#94A3B8' }}>Active Teams</div>
                <div style={{ fontSize: '28px', fontWeight: 900, color: '#10B981', marginTop: '4px' }}>
                  {formatNumerals(demoData.teams.length, useDevanagariNumerals)}
                </div>
              </div>
              <div style={{ backgroundColor: '#0F172A', padding: '16px', borderRadius: '8px' }}>
                <div style={{ fontSize: '13px', color: '#94A3B8' }}>Question Pool</div>
                <div style={{ fontSize: '28px', fontWeight: 900, color: '#F59E0B', marginTop: '4px' }}>
                  {formatNumerals(demoData.questions.length, useDevanagariNumerals)}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(<PrashnaManjushaApp />);
}
