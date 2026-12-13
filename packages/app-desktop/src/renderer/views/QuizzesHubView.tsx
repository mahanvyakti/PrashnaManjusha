import React, { useState } from 'react';
import type { ConductorLayoutMode, LocalizedText, QuestionRecord, QuizFixtureSlot, QuizStageBranding, RoundConfig, TeamRecord, TournamentConfig } from '@quiz/contracts';
import type { AttemptRecord } from './LiveConductorView';
import type { QuizAuditEvent } from '../../domain/AuditEventService';

export type QuizLifecycleStatus = 'OPEN' | 'LIVE' | 'PAUSED' | 'COMPLETED';

export interface QuizOfficialRecord {
  id: string;
  name: string;
  role: string;
}

export interface QuizPrizeDetails {
  first?: string;
  second?: string;
  third?: string;
  consolation?: string;
}

export interface StoredQuizRecord {
  id: string;
  title: string;
  organizationName: string;
  year: number;
  eventStartDate?: string;
  eventEndDate?: string;
  venue?: string;
  officials?: QuizOfficialRecord[];
  prizeDetails?: QuizPrizeDetails;
  rules?: LocalizedText; // Quiz-level rules & regulations (mr / hi / en)
  quizType: 'LIVE' | 'PRACTICE';
  status?: QuizLifecycleStatus;
  stageTemplateId?: string;
  stageBranding?: QuizStageBranding;
  conductorLayout?: ConductorLayoutMode;
  soundCueToggles?: Record<string, boolean>;
  fixtureSlots?: QuizFixtureSlot[];
  tournament?: TournamentConfig;
  teams: TeamRecord[];
  rounds: RoundConfig[];
  questions: QuestionRecord[];
  teamScores: Record<string, number>;
  attemptLog: AttemptRecord[];
  auditLog?: QuizAuditEvent[];
  updatedAtIso?: string;
}

export interface QuizzesHubViewProps {
  quizzes: StoredQuizRecord[];
  masterTeams: TeamRecord[];
  activeQuizId: string;
  onSelectQuiz: (quizId: string) => void;
  onCreateQuiz: (params: {
    title: string;
    organizationName: string;
    year: number;
    quizType: 'LIVE' | 'PRACTICE';
    status: QuizLifecycleStatus;
    soundCueToggles?: Record<string, boolean>;
    cloneFromQuizId?: string;
    initialTeams?: TeamRecord[];
  }) => void;
  onUpdateQuizMeta: (
    quizId: string,
    patch: {
      title: string;
      organizationName: string;
      year: number;
      quizType: 'LIVE' | 'PRACTICE';
      status: QuizLifecycleStatus;
      soundCueToggles?: Record<string, boolean>;
    }
  ) => void;
  onChangeQuizStatus: (quizId: string, status: QuizLifecycleStatus) => void;
  onDuplicateQuiz: (quizId: string) => void;
  onDeleteQuiz: (quizId: string) => void;
  onOpenLiveConductor: (quizId: string) => void;
  onManageQuizTeams: (quizId: string) => void;
}

const STATUS_META: Record<QuizLifecycleStatus, { label: string; pillClass: string }> = {
  OPEN: { label: 'Open', pillClass: 'cool' },
  LIVE: { label: 'Live / Active', pillClass: 'ok' },
  PAUSED: { label: 'Paused', pillClass: 'warn' },
  COMPLETED: { label: 'Completed', pillClass: '' },
};

export const QuizzesHubView: React.FC<QuizzesHubViewProps> = ({
  quizzes,
  masterTeams,
  activeQuizId,
  onSelectQuiz,
  onCreateQuiz,
  onUpdateQuizMeta,
  onChangeQuizStatus,
  onDuplicateQuiz,
  onDeleteQuiz,
  onOpenLiveConductor,
  onManageQuizTeams,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LIVE' | 'PRACTICE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | QuizLifecycleStatus>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [org, setOrg] = useState('परभणी जिल्हा विज्ञान व साहित्य मंच');
  const [year, setYear] = useState(2026);
  const [quizType, setQuizType] = useState<'LIVE' | 'PRACTICE'>('LIVE');
  const [quizStatus, setQuizStatus] = useState<QuizLifecycleStatus>('OPEN');
  const [soundToggles, setSoundToggles] = useState<Record<string, boolean>>({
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
  const [cloneFromId, setCloneFromId] = useState<string>(activeQuizId);
  const [teamEnrollMode, setTeamEnrollMode] = useState<'ALL_MASTER' | 'CLONE_SOURCE' | 'CUSTOM' | 'EMPTY'>('ALL_MASTER');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() => masterTeams.map((t) => t.id));
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  const filtered = quizzes.filter((q) => {
    const effectiveStatus: QuizLifecycleStatus = q.status || 'OPEN';
    if (typeFilter !== 'ALL' && q.quizType !== typeFilter) return false;
    if (statusFilter !== 'ALL' && effectiveStatus !== statusFilter) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      return (
        q.title.toLowerCase().includes(s) ||
        q.organizationName.toLowerCase().includes(s) ||
        String(q.year).includes(s)
      );
    }
    return true;
  });

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setYear(2026);
    setQuizType('LIVE');
    setQuizStatus('OPEN');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !org.trim()) {
      setFeedback({ kind: 'bad', text: 'Quiz title and Organization name are required.' });
      return;
    }
    if (editingId) {
      onUpdateQuizMeta(editingId, {
        title: title.trim(),
        organizationName: org.trim(),
        year,
        quizType,
        status: quizStatus,
        soundCueToggles: soundToggles,
      });
      setFeedback({ kind: 'ok', text: `Updated quiz "${title.trim()}".` });
    } else {
      let initialTeams: TeamRecord[] | undefined;
      if (teamEnrollMode === 'ALL_MASTER') {
        initialTeams = masterTeams.map((t, i) => ({ ...JSON.parse(JSON.stringify(t)), tableBadge: t.tableBadge || `Table ${i + 1}` }));
      } else if (teamEnrollMode === 'CUSTOM') {
        initialTeams = masterTeams
          .filter((t) => selectedTeamIds.includes(t.id))
          .map((t, i) => ({ ...JSON.parse(JSON.stringify(t)), tableBadge: `Table ${i + 1}` }));
      } else if (teamEnrollMode === 'EMPTY') {
        initialTeams = [];
      }
      onCreateQuiz({
        title: title.trim(),
        organizationName: org.trim(),
        year,
        quizType,
        status: quizStatus,
        soundCueToggles: soundToggles,
        cloneFromQuizId: cloneFromId || undefined,
        initialTeams,
      });
      setFeedback({ kind: 'ok', text: `Created quiz "${title.trim()}" and set as active.` });
    }
    resetForm();
  };

  return (
    <div className="section-container" style={{ maxWidth: '1240px' }}>
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Quizzes & Competitions</h2>
          <div className="panel-subtext">
            Create, edit, duplicate, switch, or delete multiple competitions. Each quiz stores its own rounds, teams, questions, and live scores in SQLite.
          </div>
        </div>
        <span className="status-pill ok">{quizzes.length} Quiz(zes) Stored</span>
      </div>

      {feedback && (
        <div
          role="status"
          className="quiet-well"
          style={{
            border: `1px solid ${feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)'}`,
            backgroundColor: feedback.kind === 'ok' ? 'var(--color-ok-soft)' : 'var(--color-bad-soft)',
            color: feedback.kind === 'ok' ? 'var(--color-ok)' : 'var(--color-bad)',
            fontWeight: 600,
            fontSize: 'var(--text-sm)',
          }}
        >
          {feedback.text}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 4fr) minmax(0, 8fr)', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left: Create / Edit Quiz Form */}
        <form className="panel-card" onSubmit={handleSubmit} style={{ gap: '12px' }}>
          <div className="panel-card-header">
            <span className="panel-title">{editingId ? 'Edit Quiz Details' : 'Create New Quiz'}</span>
            {editingId && (
              <button type="button" className="tool-btn" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>

          <label className="form-field">
            <span className="form-label">Quiz / Event Title</span>
            <input
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Junior Inter-School Science Quiz 2026"
            />
          </label>

          <label className="form-field">
            <span className="form-label">Organizing Institution</span>
            <input
              className="form-input"
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              placeholder="Organization name"
            />
          </label>

          <div className="form-grid-2">
            <label className="form-field">
              <span className="form-label">Year</span>
              <input
                type="number"
                className="form-input"
                min={2020}
                max={2050}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>
            <label className="form-field">
              <span className="form-label">Event Mode</span>
              <select className="form-select" value={quizType} onChange={(e) => setQuizType(e.target.value as any)}>
                <option value="LIVE">Official Event</option>
                <option value="PRACTICE">Practice / Rehearsal</option>
              </select>
            </label>
          </div>

          <label className="form-field">
            <span className="form-label">Lifecycle Status</span>
            <select className="form-select" value={quizStatus} onChange={(e) => setQuizStatus(e.target.value as QuizLifecycleStatus)}>
              <option value="OPEN">Open (Ready / Draft)</option>
              <option value="LIVE">Live / Active (In Progress)</option>
              <option value="PAUSED">Paused (Intermission / On Hold)</option>
              <option value="COMPLETED">Completed (Finished)</option>
            </select>
          </label>

          {!editingId && (
            <>
              <label className="form-field">
                <span className="form-label">Starting Questions & Rounds</span>
                <select className="form-select" value={cloneFromId} onChange={(e) => setCloneFromId(e.target.value)}>
                  <option value="">Start Fresh (Blank Template)</option>
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      Clone from: {q.title} ({q.questions.length} Qs)
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span className="form-label">Teams to Enroll in This Quiz</span>
                <select
                  className="form-select"
                  value={teamEnrollMode}
                  onChange={(e) => setTeamEnrollMode(e.target.value as any)}
                >
                  <option value="ALL_MASTER">Enroll All Master Directory Teams ({masterTeams.length})</option>
                  <option value="CLONE_SOURCE">Copy Teams from Cloned Quiz</option>
                  <option value="CUSTOM">Select Specific Teams...</option>
                  <option value="EMPTY">Start with 0 Teams (Enroll Later)</option>
                </select>
              </label>

              {teamEnrollMode === 'CUSTOM' && (
                <div className="quiet-well" style={{ padding: '10px', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="form-label">Select Teams ({selectedTeamIds.length} selected)</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button type="button" className="tool-btn" style={{ padding: '2px 6px', fontSize: '0.7rem' }} onClick={() => setSelectedTeamIds(masterTeams.map((t) => t.id))}>
                        All
                      </button>
                      <button type="button" className="tool-btn" style={{ padding: '2px 6px', fontSize: '0.7rem' }} onClick={() => setSelectedTeamIds([])}>
                        None
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                    {masterTeams.map((t) => {
                      const checked = selectedTeamIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`tool-btn ${checked ? 'accent' : ''}`}
                          style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                          onClick={() =>
                            setSelectedTeamIds((prev) =>
                              prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                            )
                          }
                        >
                          {checked ? '✓ ' : '+ '}
                          {t.teamName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="quiet-well" style={{ padding: '8px 10px', gap: '6px' }}>
            <span className="form-label">Quiz Sound Settings (Enable / Disable Per Cue)</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px 10px' }}>
              {[
                { id: 'round_intro', label: 'Round Intro' },
                { id: 'question_display', label: 'Question Show' },
                { id: 'option_lock', label: 'Option Lock' },
                { id: 'timer_tick', label: 'Timer Tick' },
                { id: 'last_5_sec', label: 'Last 5s Alert' },
                { id: 'correct_answer', label: 'Correct Answer' },
                { id: 'wrong_answer', label: 'Wrong Answer' },
                { id: 'round_end', label: 'Round End' },
                { id: 'buzzer_hit', label: 'Buzzer Hit' },
              ].map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={soundToggles[c.id] !== false}
                    onChange={(e) => setSoundToggles((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="tool-btn accent" style={{ alignSelf: 'flex-start' }}>
            {editingId ? 'Save Quiz Changes' : 'Create & Open Quiz'}
          </button>
        </form>

        {/* Right: Quizzes Directory */}
        <div className="panel-card" style={{ gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="form-input"
              style={{ flex: 1, minWidth: '180px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quizzes..."
            />
            <div className="segmented-group">
              {(['ALL', 'OPEN', 'LIVE', 'PAUSED', 'COMPLETED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`segmented-btn ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === 'ALL' ? 'All Status' : STATUS_META[st].label.split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="segmented-group">
              {(['ALL', 'LIVE', 'PRACTICE'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`segmented-btn ${typeFilter === t ? 'active' : ''}`}
                  onClick={() => setTypeFilter(t)}
                >
                  {t === 'ALL' ? 'All' : t === 'LIVE' ? 'Official' : 'Practice'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filtered.map((q) => {
              const isActive = q.id === activeQuizId;
              const currentStatus: QuizLifecycleStatus = q.status || 'OPEN';
              const stMeta = STATUS_META[currentStatus];
              return (
                <div
                  key={q.id}
                  className="quiet-well"
                  style={{
                    border: `1px solid ${isActive ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                    backgroundColor: isActive ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                    padding: '12px 14px',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>{q.title}</span>
                        <span className={`status-pill ${stMeta.pillClass}`}>{stMeta.label}</span>
                        <span className="status-pill">{q.quizType === 'LIVE' ? 'Official' : 'Practice'}</span>
                        <span className="status-pill cool">{q.year}</span>
                        {isActive && <span className="status-pill ok">Selected</span>}
                      </div>
                      <div className="panel-subtext" style={{ marginTop: '2px' }}>
                        {q.organizationName} · {q.rounds.length} Rounds · {q.teams.length} Teams · {q.questions.length} Questions · {q.attemptLog.length} Scored
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <select
                        className="form-select"
                        aria-label={`Change status for ${q.title}`}
                        style={{ height: '30px', width: 'auto', minWidth: '118px', fontSize: 'var(--text-xs)', paddingInline: '8px' }}
                        value={currentStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as QuizLifecycleStatus;
                          onChangeQuizStatus(q.id, nextStatus);
                          setFeedback({ kind: 'ok', text: `Marked "${q.title}" as ${STATUS_META[nextStatus].label}.` });
                        }}
                      >
                        <option value="OPEN">Status: Open</option>
                        <option value="LIVE">Status: Live</option>
                        <option value="PAUSED">Status: Paused</option>
                        <option value="COMPLETED">Status: Completed</option>
                      </select>
                      {!isActive && (
                        <button type="button" className="tool-btn accent" onClick={() => onSelectQuiz(q.id)}>
                          Switch Active
                        </button>
                      )}
                      <button
                        type="button"
                        className={`tool-btn ${currentStatus === 'OPEN' || currentStatus === 'PAUSED' ? 'accent' : ''}`}
                        onClick={() => onOpenLiveConductor(q.id)}
                      >
                        {currentStatus === 'COMPLETED'
                          ? 'View Results'
                          : currentStatus === 'PAUSED'
                          ? 'Resume Live'
                          : currentStatus === 'OPEN'
                          ? 'Start Live'
                          : 'Conduct Live'}
                      </button>
                      <button type="button" className="tool-btn" onClick={() => onManageQuizTeams(q.id)}>
                        Teams ({q.teams.length})
                      </button>
                      <button
                        type="button"
                        className="tool-btn"
                        onClick={() => {
                          setEditingId(q.id);
                          setTitle(q.title);
                          setOrg(q.organizationName);
                          setYear(q.year);
                          setQuizType(q.quizType);
                          setQuizStatus(currentStatus);
                          setSoundToggles({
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
                        }}
                      >
                        Edit
                      </button>
                      <button type="button" className="tool-btn" onClick={() => onDuplicateQuiz(q.id)}>
                        Duplicate
                      </button>
                      <button
                        type="button"
                        className="tool-btn danger"
                        disabled={quizzes.length <= 1}
                        onClick={() => onDeleteQuiz(q.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
