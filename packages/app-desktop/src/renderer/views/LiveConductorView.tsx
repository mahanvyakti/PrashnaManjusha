import React, { useState } from 'react';
import type {
  LanguageCode,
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
  ProjectorStageScaler,
  formatNumerals,
  formatScoreHalfPoints,
  getQuestionTypeMeta,
  type AutoEvalResult,
} from '@quiz/ui-kit';

export interface AttemptRecord {
  questionId: string;
  teamId: string;
  outcome: 'CORRECT' | 'WRONG';
  deltaHalfPoints: number;
  isPassed: boolean;
  responseSec: number;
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
}

export const LiveConductorView: React.FC<LiveConductorViewProps> = ({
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
}) => {
  const [showRoundsDeck, setShowRoundsDeck] = useState(true);
  const [showMirrorColumn, setShowMirrorColumn] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const activeQuestion = questions[currentQuestionIdx] || questions[0];
  const activeRound = rounds[activeRoundIdx] || rounds[0];
  const posInRound = Math.max(0, roundQuestionIndices.indexOf(currentQuestionIdx));
  const totalInRound = Math.max(1, roundQuestionIndices.length);
  const isLastInRound = posInRound >= totalInRound - 1;
  const isFinalRound = activeRoundIdx >= rounds.length - 1;
  const roundTimerMs = (activeQuestion?.timerDurationSeconds ?? activeRound?.timerDurationSeconds ?? 30) * 1000;
  const timerPct = Math.max(0, Math.min(100, Math.round((timerRemainingMs / Math.max(1000, roundTimerMs)) * 100)));
  const isCritical = timerRemainingMs <= 5000 && timerStatus === 'RUNNING';

  const stageModes: Array<{ id: ScreenMode; label: string }> = [
    { id: 'QUESTION_STAGE', label: 'Question' },
    { id: 'LEADERBOARD_INTERSTITIAL', label: 'Leaderboard' },
    { id: 'ROUND_INTRO', label: 'Round Intro' },
    { id: 'ROUND_SUMMARY', label: 'Summary' },
    { id: 'ELIMINATION_ANNOUNCEMENT', label: 'Elimination' },
    { id: 'FINAL_PODIUM', label: 'Podium' },
  ];

  const holdModes: Array<{ id: ScreenMode; label: string }> = [
    { id: 'WELCOME', label: 'Welcome' },
    { id: 'TEAM_DRAW', label: 'Team Draw' },
    { id: 'SPOILER_GUARD_HOLD', label: 'Spoiler Guard' },
    { id: 'PAUSED', label: 'Paused' },
  ];

  const isLockedByStatus = Boolean(quizStatus && quizStatus !== 'LIVE');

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
                {onChangeQuizStatus && (
                  <button type="button" className="tool-btn" onClick={() => onChangeQuizStatus('LIVE')}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="num" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              {attemptLog.length} / {questions.length} scored
            </span>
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
                    onClick={() => onSelectRound(rIdx)}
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
                    onClick={() => onJumpToQuestion(globalIdx)}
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

      {/* End-of-Round or Competition Complete Banner */}
      {isLastInRound && revealedPhase === 'REVEALED' && (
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
              {isFinalRound
                ? 'Competition Complete — All Rounds Finished!'
                : `Round ${activeRound?.index ?? 1} Complete — Ready for Round ${(activeRound?.index ?? 1) + 1}`}
            </div>
            <div className="panel-subtext">
              {isFinalRound
                ? 'Present the Final Podium on the projector, generate certificates, or review final analytics.'
                : 'Show the Round Summary or Elimination screen to the audience, then advance to the next round.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {!isFinalRound ? (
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
            ) : (
              <>
                <button type="button" className="tool-btn accent" onClick={onLaunchFinalPodium}>
                  Launch Final Podium
                </button>
                {onMarkQuizCompleted && (
                  <button
                    type="button"
                    className={`tool-btn ${quizStatus === 'COMPLETED' ? 'success' : ''}`}
                    disabled={quizStatus === 'COMPLETED'}
                    onClick={onMarkQuizCompleted}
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
              </>
            )}
          </div>
        </div>
      )}

      {/* Main 2-Column Broadcast Desk (Mirror Column Collapsible) */}
      <div className={`conductor-split ${showMirrorColumn ? '' : 'mirror-collapsed'}`}>
        {/* Left Column: Active Command Desk */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {/* Team Podium Turn Selector */}
          <div className="team-turn-grid">
            {teams.map((t, idx) => {
              const isDirect = activeTeamIdx === idx && passedToTeamIdx === null;
              const isPassed = passedToTeamIdx === idx;
              const isActive = isDirect || isPassed;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`team-turn-card ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectTeam(idx)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-muted)' }}>
                      {t.tableBadge ?? `T${idx + 1}`}
                    </span>
                    <span className="num" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: isActive ? 'var(--color-accent)' : 'var(--color-ink)' }}>
                      {formatScoreHalfPoints(teamScores[t.id] ?? 0, useDevanagariNumerals)} pts
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.teamName}
                    </span>
                    {isDirect && <span className="status-pill ok">Turn</span>}
                    {isPassed && <span className="status-pill warn">Pass</span>}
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
                  onClick={() => onJumpToQuestion(roundQuestionIndices[posInRound - 1])}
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
                <button
                  type="button"
                  className="tool-btn"
                  disabled={posInRound >= totalInRound - 1}
                  onClick={() => onJumpToQuestion(roundQuestionIndices[posInRound + 1])}
                >
                  Next
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                <span className={`timer-readout ${isCritical ? 'critical' : ''}`}>
                  {formatNumerals(Math.ceil(timerRemainingMs / 1000), useDevanagariNumerals)}s
                </span>
                <button
                  type="button"
                  className={`tool-btn ${timerStatus === 'RUNNING' ? 'accent' : ''}`}
                  disabled={isLockedByStatus}
                  onClick={onToggleTimer}
                >
                  {timerStatus === 'RUNNING' ? 'Pause' : 'Start'}
                </button>
                <button type="button" className="tool-btn" disabled={isLockedByStatus} onClick={onResetTimer}>
                  Reset
                </button>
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

          {/* Conductor Control Dispatcher (Strictly Disabled When Quiz Is Not LIVE) */}
          <fieldset
            disabled={isLockedByStatus}
            style={{
              border: 'none',
              padding: 0,
              margin: 0,
              minWidth: 0,
              opacity: isLockedByStatus ? 0.55 : 1,
              pointerEvents: isLockedByStatus ? 'none' : 'auto',
            }}
          >
            <ConductorControlDispatcher
              projection={conductorProjection}
              language={language}
              useDevanagariNumerals={useDevanagariNumerals}
              isAutoEvaluated={isAutoEvaluated}
              autoEvalPreview={autoEvalPreview}
              scoreTransaction={lastScoreTransaction}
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
              onUndoLastAction={onUndo}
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
              sponsorFooterText="Sponsored by Maharashtra State Education Board"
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
                {stageModes.map((m) => (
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
    </div>
  );
};
