import React, { useMemo, useState } from 'react';
import type { QuestionRecord, TeamMember, TeamPocContact, TeamRecord } from '@quiz/contracts';
import { formatScoreHalfPoints, getQuestionTypeMeta } from '@quiz/ui-kit';
import type { StoredQuizRecord } from './QuizzesHubView';
import { RiskConfirmDialog, type RiskConfirmSpec } from '../components/RiskConfirmDialog';

export interface TeamsHubViewProps {
  masterTeams: TeamRecord[];
  quizzes: StoredQuizRecord[];
  activeQuizId: string;
  questionLibrary: QuestionRecord[];
  useDevanagariNumerals?: boolean;
  onUpsertMasterTeam: (team: TeamRecord) => void;
  onDeleteMasterTeam: (teamId: string) => void;
  onEnrollTeamInQuiz: (quizId: string, team: TeamRecord) => void;
  onUnenrollTeamFromQuiz: (quizId: string, teamId: string) => void;
}

interface TeamQuizParticipation {
  quizId: string;
  quizTitle: string;
  year: number;
  status: string;
  scoreHalfPoints: number;
  rank: number;
  totalTeams: number;
  attempts: number;
  correct: number;
  wrong: number;
  directHits: number;
  passSteals: number;
  avgSpeedSec: number | null;
  matchesPlayed: string[];
}

interface TeamAnalyticsProfile {
  quizzesPlayed: number;
  totalHalfPoints: number;
  totalAttempts: number;
  totalCorrect: number;
  totalWrong: number;
  directHits: number;
  passSteals: number;
  accuracyPct: number | null;
  avgSpeedSec: number | null;
  bestStreak: number;
  podiumFinishes: number;
  firstPlaces: number;
  subjectStats: Array<{
    subject: string;
    attempts: number;
    correct: number;
    accuracyPct: number;
    avgSpeedSec: number;
    halfPoints: number;
  }>;
  formatStats: Array<{
    formatLabel: string;
    attempts: number;
    correct: number;
    accuracyPct: number;
    halfPoints: number;
  }>;
  quizHistory: TeamQuizParticipation[];
  recentAttempts: Array<{
    quizTitle: string;
    questionPrompt: string;
    subject: string;
    formatLabel: string;
    outcome: 'CORRECT' | 'WRONG';
    deltaHalfPoints: number;
    isPassed: boolean;
    responseSec: number;
    matchLabel?: string;
  }>;
}

export const TeamsHubView: React.FC<TeamsHubViewProps> = ({
  masterTeams,
  quizzes,
  activeQuizId,
  questionLibrary,
  useDevanagariNumerals = false,
  onUpsertMasterTeam,
  onDeleteMasterTeam,
  onEnrollTeamInQuiz,
  onUnenrollTeamFromQuiz,
}) => {
  // Filter out temporary placeholder slots from Master Teams directory
  const realTeams = useMemo(
    () =>
      masterTeams.filter(
        (t) =>
          !t.id.startsWith('SLOT_') &&
          t.schoolName !== 'Pending Registration' &&
          !(t.teamName || '').includes('(Unassigned)')
      ),
    [masterTeams]
  );

  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => realTeams[0]?.id || '');
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('ALL');
  const [isEditing, setIsEditing] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [showAttemptAudit, setShowAttemptAudit] = useState(false);
  const [enrollTargetQuizId, setEnrollTargetQuizId] = useState<string>(() => {
    const editable = quizzes.filter((q) => q.status !== 'COMPLETED');
    return editable.find((q) => q.id === activeQuizId)?.id || editable[0]?.id || '';
  });
  const [confirmSpec, setConfirmSpec] = useState<RiskConfirmSpec | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit / Create Form State
  const [editName, setEditName] = useState('');
  const [editSchool, setEditSchool] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editMembers, setEditMembers] = useState<TeamMember[]>([]);
  const [editPocs, setEditPocs] = useState<TeamPocContact[]>([]);

  const selectedTeam = useMemo(
    () => realTeams.find((t) => t.id === selectedTeamId) || realTeams[0] || null,
    [realTeams, selectedTeamId]
  );

  // Build global Question lookup across library + all quizzes
  const questionById = useMemo(() => {
    const map = new Map<string, QuestionRecord>();
    for (const q of questionLibrary) map.set(q.id, q);
    for (const qz of quizzes) {
      for (const q of qz.questions || []) {
        if (!map.has(q.id)) map.set(q.id, q);
      }
    }
    return map;
  }, [questionLibrary, quizzes]);

  // Compute rich cross-quiz 360° analytics for every team
  const analyticsByTeamId = useMemo(() => {
    const map = new Map<string, TeamAnalyticsProfile>();

    for (const team of realTeams) {
      let totalHalfPoints = 0;
      let totalAttempts = 0;
      let totalCorrect = 0;
      let totalWrong = 0;
      let directHits = 0;
      let passSteals = 0;
      let speedSum = 0;
      let bestStreak = 0;
      let curStreak = 0;
      let podiumFinishes = 0;
      let firstPlaces = 0;

      const subjMap = new Map<string, { attempts: number; correct: number; speedSum: number; halfPoints: number }>();
      const fmtMap = new Map<string, { attempts: number; correct: number; halfPoints: number }>();
      const quizHistory: TeamQuizParticipation[] = [];
      const recentAttempts: TeamAnalyticsProfile['recentAttempts'] = [];

      for (const qz of quizzes) {
        // Match team by exact ID, fixtureSlot mappedTeamId, or exact teamName+schoolName
        const matchedSlotIds = new Set<string>();
        for (const sl of qz.fixtureSlots || []) {
          if (sl.mappedTeamId === team.id) matchedSlotIds.add(sl.slotId);
        }
        const enrolledTeam = (qz.teams || []).find(
          (qt) =>
            qt.id === team.id ||
            (qt.teamName === team.teamName && qt.schoolName === team.schoolName)
        );
        const matchTeamIds = new Set<string>([team.id]);
        if (enrolledTeam) matchTeamIds.add(enrolledTeam.id);
        matchedSlotIds.forEach((sid) => matchTeamIds.add(sid));

        const qzAttempts = (qz.attemptLog || []).filter(
          (a) =>
            matchTeamIds.has(a.teamId) ||
            (a.slotId && matchedSlotIds.has(a.slotId) && a.teamId.startsWith('SLOT_'))
        );

        if (!enrolledTeam && matchedSlotIds.size === 0 && qzAttempts.length === 0) continue;

        // Score & Rank in this quiz
        const score =
          (enrolledTeam ? qz.teamScores?.[enrolledTeam.id] : undefined) ??
          qz.teamScores?.[team.id] ??
          qzAttempts.reduce((s, a) => s + a.deltaHalfPoints, 0);

        const rankedTeams = [...(qz.teams || [])]
          .map((t) => ({ id: t.id, pts: qz.teamScores?.[t.id] ?? 0 }))
          .sort((a, b) => b.pts - a.pts);
        const rankIdx = rankedTeams.findIndex((x) => matchTeamIds.has(x.id));
        const rank = rankIdx >= 0 ? rankIdx + 1 : 1;
        if (qz.status === 'COMPLETED' || qzAttempts.length > 0) {
          if (rank === 1 && rankedTeams.length >= 2) firstPlaces += 1;
          if (rank <= 3 && rankedTeams.length >= 3) podiumFinishes += 1;
        }

        // Match title lookup for this quiz
        const matchLabelById = new Map<string, string>();
        for (const r of qz.rounds || []) {
          for (const m of r.matches || []) {
            matchLabelById.set(m.id, `R${r.index} · ${m.title}`);
          }
        }

        const matchesPlayedSet = new Set<string>();
        let qzCorrect = 0;
        let qzWrong = 0;
        let qzDirect = 0;
        let qzPass = 0;
        let qzSpeed = 0;

        for (const a of qzAttempts) {
          totalAttempts += 1;
          speedSum += a.responseSec;
          qzSpeed += a.responseSec;
          if (a.outcome === 'CORRECT') {
            totalCorrect += 1;
            qzCorrect += 1;
            curStreak += 1;
            if (curStreak > bestStreak) bestStreak = curStreak;
            if (a.isPassed) {
              passSteals += 1;
              qzPass += 1;
            } else {
              directHits += 1;
              qzDirect += 1;
            }
          } else {
            totalWrong += 1;
            qzWrong += 1;
            curStreak = 0;
          }

          if (a.matchId) {
            matchesPlayedSet.add(matchLabelById.get(a.matchId) || a.matchId);
          }

          const qObj = questionById.get(a.questionId);
          const subj = qObj?.subjectTag || 'General';
          const fmt = qObj ? getQuestionTypeMeta(qObj.typeId).shortLabel : 'Question';

          const sRow = subjMap.get(subj) || { attempts: 0, correct: 0, speedSum: 0, halfPoints: 0 };
          sRow.attempts += 1;
          if (a.outcome === 'CORRECT') sRow.correct += 1;
          sRow.speedSum += a.responseSec;
          sRow.halfPoints += a.deltaHalfPoints;
          subjMap.set(subj, sRow);

          const fRow = fmtMap.get(fmt) || { attempts: 0, correct: 0, halfPoints: 0 };
          fRow.attempts += 1;
          if (a.outcome === 'CORRECT') fRow.correct += 1;
          fRow.halfPoints += a.deltaHalfPoints;
          fmtMap.set(fmt, fRow);

          recentAttempts.push({
            quizTitle: qz.title,
            questionPrompt: qObj?.prompt?.mr || qObj?.prompt?.en || a.questionId,
            subject: subj,
            formatLabel: fmt,
            outcome: a.outcome,
            deltaHalfPoints: a.deltaHalfPoints,
            isPassed: a.isPassed,
            responseSec: a.responseSec,
            matchLabel: a.matchId ? matchLabelById.get(a.matchId) : undefined,
          });
        }

        totalHalfPoints += score;
        quizHistory.push({
          quizId: qz.id,
          quizTitle: qz.title,
          year: qz.year,
          status: qz.status || 'OPEN',
          scoreHalfPoints: score,
          rank,
          totalTeams: Math.max(1, rankedTeams.length),
          attempts: qzAttempts.length,
          correct: qzCorrect,
          wrong: qzWrong,
          directHits: qzDirect,
          passSteals: qzPass,
          avgSpeedSec: qzAttempts.length > 0 ? Number((qzSpeed / qzAttempts.length).toFixed(1)) : null,
          matchesPlayed: Array.from(matchesPlayedSet),
        });
      }

      const subjectStats = Array.from(subjMap.entries())
        .map(([subject, v]) => ({
          subject,
          attempts: v.attempts,
          correct: v.correct,
          accuracyPct: Math.round((v.correct / Math.max(1, v.attempts)) * 100),
          avgSpeedSec: Number((v.speedSum / Math.max(1, v.attempts)).toFixed(1)),
          halfPoints: v.halfPoints,
        }))
        .sort((a, b) => b.accuracyPct - a.accuracyPct || b.attempts - a.attempts);

      const formatStats = Array.from(fmtMap.entries())
        .map(([formatLabel, v]) => ({
          formatLabel,
          attempts: v.attempts,
          correct: v.correct,
          accuracyPct: Math.round((v.correct / Math.max(1, v.attempts)) * 100),
          halfPoints: v.halfPoints,
        }))
        .sort((a, b) => b.attempts - a.attempts);

      map.set(team.id, {
        quizzesPlayed: quizHistory.length,
        totalHalfPoints,
        totalAttempts,
        totalCorrect,
        totalWrong,
        directHits,
        passSteals,
        accuracyPct: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null,
        avgSpeedSec: totalAttempts > 0 ? Number((speedSum / totalAttempts).toFixed(1)) : null,
        bestStreak,
        podiumFinishes,
        firstPlaces,
        subjectStats,
        formatStats,
        quizHistory: quizHistory.sort((a, b) => b.year - a.year),
        recentAttempts: recentAttempts.reverse().slice(0, 40),
      });
    }

    return map;
  }, [realTeams, quizzes, questionById]);

  const uniqueSchools = useMemo(
    () => Array.from(new Set(realTeams.map((t) => t.schoolName).filter(Boolean))).sort(),
    [realTeams]
  );

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return realTeams.filter((t) => {
      if (schoolFilter !== 'ALL' && t.schoolName !== schoolFilter) return false;
      if (!q) return true;
      const membersStr = (t.members || []).map((m) => m.fullName).join(' ');
      const pocStr = (t.pocs || []).map((p) => `${p.name} ${p.mobile}`).join(' ');
      const hay = `${t.teamName} ${t.schoolName} ${membersStr} ${pocStr}`.toLowerCase();
      return hay.includes(q);
    });
  }, [realTeams, search, schoolFilter]);

  const startEditingTeam = (team: TeamRecord) => {
    setIsCreatingNew(false);
    setEditName(team.teamName);
    setEditSchool(team.schoolName);
    setEditNotes(team.notes || '');
    setEditMembers(
      (team.members || []).length > 0
        ? team.members.map((m) => ({ ...m }))
        : [{ id: `M_${Date.now()}`, fullName: '', isCaptain: true }]
    );
    const existingPocs: TeamPocContact[] =
      team.pocs && team.pocs.length > 0
        ? team.pocs.map((p) => ({ ...p }))
        : team.contactTeacher || team.contactPhone
        ? [{ id: `POC_${Date.now()}`, name: team.contactTeacher || '', role: 'Teacher-in-Charge', mobile: team.contactPhone || '' }]
        : [{ id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }];
    setEditPocs(existingPocs);
    setIsEditing(true);
  };

  const startCreatingTeam = () => {
    setIsCreatingNew(true);
    setEditName('');
    setEditSchool('');
    setEditNotes('');
    setEditMembers([
      { id: `M_${Date.now()}_1`, fullName: '', isCaptain: true },
      { id: `M_${Date.now()}_2`, fullName: '', isCaptain: false },
    ]);
    setEditPocs([{ id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }]);
    setIsEditing(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editSchool.trim()) return;
    const cleanMembers = editMembers.filter((m) => m.fullName.trim());
    const cleanPocs = editPocs.filter((p) => p.name.trim() || p.mobile.trim());
    const id = isCreatingNew ? `TEAM_${Date.now().toString(36).toUpperCase()}` : selectedTeam!.id;
    const saved: TeamRecord = {
      ...(isCreatingNew ? {} : selectedTeam!),
      id,
      teamName: editName.trim(),
      schoolName: editSchool.trim(),
      notes: editNotes.trim() || undefined,
      members: cleanMembers,
      pocs: cleanPocs,
      contactTeacher: cleanPocs[0]?.name || undefined,
      contactPhone: cleanPocs[0]?.mobile || undefined,
    };
    onUpsertMasterTeam(saved);
    setSelectedTeamId(saved.id);
    setIsEditing(false);
    setIsCreatingNew(false);
    setFeedback(isCreatingNew ? `Registered "${saved.teamName}" in Master Teams.` : `Updated "${saved.teamName}".`);
  };

  const activeProfile = selectedTeam ? analyticsByTeamId.get(selectedTeam.id) : null;
  const topStrength = activeProfile?.subjectStats[0];
  const focusArea =
    activeProfile && activeProfile.subjectStats.length > 1
      ? activeProfile.subjectStats[activeProfile.subjectStats.length - 1]
      : null;

  return (
    <div className="section-container" style={{ maxWidth: '100%' }}>
      {/* Header */}
      <div className="panel-card-header">
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600 }}>Teams, POCs &amp; 360° Performance Hub</h2>
          <div className="panel-subtext">
            Inspect every team&apos;s roster, POC contacts, cross-quiz performance, subject specializations, and match history — or edit details inline.
          </div>
        </div>
        <button type="button" className="tool-btn accent" onClick={startCreatingTeam}>
          + Register New Team
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="quiet-well"
          style={{ borderColor: 'var(--color-ok)', backgroundColor: 'var(--color-ok-soft)', color: 'var(--color-ok)', fontWeight: 600, fontSize: 'var(--text-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span>{feedback}</span>
          <button type="button" className="tool-btn" style={{ padding: '1px 6px' }} onClick={() => setFeedback(null)}>×</button>
        </div>
      )}

      {/* Main 2-Column Split: Left Directory + Right 360° Profile Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(270px, 340px) minmax(0, 1fr)', gap: 'var(--space-md)', alignItems: 'start' }}>
        {/* Left Directory */}
        <div className="panel-card contained-column" style={{ gap: 'var(--space-sm)', maxHeight: 'calc(100vh - 180px)', overflowY: 'auto' }}>
          <input
            className="form-input"
            placeholder="Search teams, schools, members, POCs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="filter-select"
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
          >
            <option value="ALL">All Schools ({realTeams.length} teams)</option>
            {uniqueSchools.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {filteredTeams.map((t) => {
              const prof = analyticsByTeamId.get(t.id);
              const isSel = selectedTeam?.id === t.id && !isCreatingNew;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(t.id);
                    setIsCreatingNew(false);
                    setIsEditing(false);
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: `1.5px solid ${isSel ? 'var(--color-accent)' : 'var(--color-rule)'}`,
                    backgroundColor: isSel ? 'var(--color-accent-soft)' : 'var(--color-paper-2)',
                    color: 'var(--color-ink)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <strong style={{ fontSize: 'var(--text-sm)', lineHeight: 1.25 }}>{t.teamName}</strong>
                    {prof?.accuracyPct !== null && prof?.accuracyPct !== undefined && (
                      <span className={`status-pill ${prof.accuracyPct >= 70 ? 'ok' : prof.accuracyPct >= 45 ? 'warn' : 'bad'}`} style={{ fontSize: '0.66rem', flexShrink: 0 }}>
                        {prof.accuracyPct}%
                      </span>
                    )}
                  </div>
                  <div className="panel-subtext" style={{ fontSize: '0.72rem' }}>{t.schoolName}</div>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '0.68rem', color: 'var(--color-muted)', marginTop: '2px' }}>
                    <span>{prof?.quizzesPlayed ?? 0} quiz{(prof?.quizzesPlayed ?? 0) === 1 ? '' : 'zes'}</span>
                    <span>·</span>
                    <span>{formatScoreHalfPoints(prof?.totalHalfPoints ?? 0, useDevanagariNumerals)} pts</span>
                    <span>·</span>
                    <span>{(t.members || []).length} members</span>
                  </div>
                </button>
              );
            })}
            {filteredTeams.length === 0 && (
              <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                No matching teams found.
              </div>
            )}
          </div>
        </div>

        {/* Right Workspace: Create/Edit Form OR Team 360° Performance Hub */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {isEditing ? (
            <form onSubmit={handleSaveForm} className="panel-card" style={{ gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, margin: 0 }}>
                  {isCreatingNew ? 'Register New Team & POCs' : `Edit Team: ${selectedTeam?.teamName}`}
                </h3>
                <button type="button" className="tool-btn" onClick={() => { setIsEditing(false); setIsCreatingNew(false); }}>
                  Cancel
                </button>
              </div>

              <div className="form-grid-2">
                <label className="form-field">
                  <span className="form-label">Team Name *</span>
                  <input className="form-input" required value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="e.g. शिवनेरी (Shivneri)" />
                </label>
                <label className="form-field">
                  <span className="form-label">School / Institution *</span>
                  <input className="form-input" required value={editSchool} onChange={(e) => setEditSchool(e.target.value)} placeholder="e.g. Bal Vidyamandir High School, Parbhani" />
                </label>
              </div>

              {/* Members */}
              <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>Team Members / Participants</strong>
                  <button
                    type="button"
                    className="tool-btn"
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={() => setEditMembers((prev) => [...prev, { id: `M_${Date.now()}`, fullName: '', isCaptain: false }])}
                  >
                    + Add Member
                  </button>
                </div>
                {editMembers.map((m, idx) => (
                  <div key={m.id || idx} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr auto auto', gap: '6px', alignItems: 'center' }}>
                    <input
                      className="form-input"
                      placeholder="Student Full Name"
                      value={m.fullName}
                      onChange={(e) => setEditMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, fullName: e.target.value } : x)))}
                    />
                    <input
                      className="form-input"
                      placeholder="Class / Std (e.g. 9th A)"
                      value={m.classStandard || ''}
                      onChange={(e) => setEditMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, classStandard: e.target.value } : x)))}
                    />
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(m.isCaptain)}
                        onChange={(e) => setEditMembers((prev) => prev.map((x, i) => (i === idx ? { ...x, isCaptain: e.target.checked } : x)))}
                      />
                      Captain
                    </label>
                    <button
                      type="button"
                      className="tool-btn danger"
                      style={{ padding: '2px 7px' }}
                      onClick={() => setEditMembers((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              {/* POC Contacts */}
              <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>Points of Contact (POCs &amp; Mobile Numbers)</strong>
                  <button
                    type="button"
                    className="tool-btn"
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={() => setEditPocs((prev) => [...prev, { id: `POC_${Date.now()}`, name: '', role: 'Teacher-in-Charge', mobile: '' }])}
                  >
                    + Add POC
                  </button>
                </div>
                {editPocs.map((p, idx) => (
                  <div key={p.id || idx} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr auto', gap: '6px' }}>
                    <input
                      className="form-input"
                      placeholder="POC Name"
                      value={p.name}
                      onChange={(e) => setEditPocs((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                    />
                    <input
                      className="form-input"
                      placeholder="Role (Teacher / Principal)"
                      value={p.role || ''}
                      onChange={(e) => setEditPocs((prev) => prev.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)))}
                    />
                    <input
                      className="form-input"
                      placeholder="Mobile Number"
                      value={p.mobile}
                      onChange={(e) => setEditPocs((prev) => prev.map((x, i) => (i === idx ? { ...x, mobile: e.target.value } : x)))}
                    />
                    <button
                      type="button"
                      className="tool-btn danger"
                      style={{ padding: '2px 7px' }}
                      onClick={() => setEditPocs((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <label className="form-field">
                <span className="form-label">Notes (Optional)</span>
                <input className="form-input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Special notes, house color, region..." />
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="tool-btn" onClick={() => { setIsEditing(false); setIsCreatingNew(false); }}>Cancel</button>
                <button type="submit" className="tool-btn accent">Save Team</button>
              </div>
            </form>
          ) : selectedTeam && activeProfile ? (
            <>
              {/* Identity & Actions Card */}
              <div className="panel-card" style={{ gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: 'var(--text-xl)', fontWeight: 700, margin: 0 }}>{selectedTeam.teamName}</h3>
                      {activeProfile.firstPlaces > 0 && (
                        <span className="status-pill ok">🏆 {activeProfile.firstPlaces}× Winner</span>
                      )}
                      {topStrength && (
                        <span className="status-pill cool">★ Best in {topStrength.subject} ({topStrength.accuracyPct}%)</span>
                      )}
                    </div>
                    <div className="panel-subtext" style={{ marginTop: '2px', fontSize: 'var(--text-sm)' }}>
                      {selectedTeam.schoolName}
                      {selectedTeam.notes ? ` · ${selectedTeam.notes}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button type="button" className="tool-btn accent" onClick={() => startEditingTeam(selectedTeam)}>
                      ✎ Edit Team &amp; POCs
                    </button>
                    <button
                      type="button"
                      className="tool-btn danger"
                      onClick={() =>
                        setConfirmSpec({
                          severity: 'danger',
                          title: `Delete "${selectedTeam.teamName}" from Master Directory?`,
                          message: `This permanently removes "${selectedTeam.teamName}" (${selectedTeam.schoolName}) from the Master Teams Directory.`,
                          consequences: [
                            activeProfile.quizzesPlayed > 0
                              ? `This team appears in ${activeProfile.quizzesPlayed} quiz(zes). Historical score records remain intact, but the team will no longer appear in new fixture pickers.`
                              : 'This team is not enrolled in any quizzes yet.',
                          ],
                          confirmLabel: 'Delete Team Permanently',
                          onConfirm: () => {
                            onDeleteMasterTeam(selectedTeam.id);
                            setFeedback(`Deleted "${selectedTeam.teamName}" from Master Teams.`);
                          },
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Members & POCs Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span className="form-label">Team Members ({(selectedTeam.members || []).length})</span>
                    {(selectedTeam.members || []).length === 0 ? (
                      <span className="panel-subtext" style={{ fontSize: '0.74rem' }}>No members listed yet. Click Edit to add students.</span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {selectedTeam.members.map((m, idx) => (
                          <span key={m.id || idx} className={`status-pill ${m.isCaptain ? 'ok' : ''}`} style={{ fontSize: '0.72rem' }}>
                            {m.isCaptain ? '★ ' : ''}{m.fullName}{m.classStandard ? ` (${m.classStandard})` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="quiet-well" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span className="form-label">Points of Contact (POCs)</span>
                    {((selectedTeam.pocs && selectedTeam.pocs.length > 0) || selectedTeam.contactTeacher || selectedTeam.contactPhone) ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.76rem' }}>
                        {(selectedTeam.pocs && selectedTeam.pocs.length > 0
                          ? selectedTeam.pocs
                          : [{ id: 'legacy', name: selectedTeam.contactTeacher || 'Teacher', role: 'POC', mobile: selectedTeam.contactPhone || '—' }]
                        ).map((p) => (
                          <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                            <span><strong>{p.name || 'Contact'}</strong> <span className="panel-subtext">({p.role || 'POC'})</span></span>
                            <span className="num" style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{p.mobile || '—'}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="panel-subtext" style={{ fontSize: '0.74rem' }}>No POC mobile numbers saved yet.</span>
                    )}
                  </div>
                </div>

                {/* Quick Quiz Enrollment Bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--color-rule)', paddingTop: '10px', fontSize: 'var(--text-xs)' }}>
                  <span style={{ fontWeight: 600, color: 'var(--color-muted)' }}>Enroll in Quiz:</span>
                  <select
                    className="filter-select"
                    style={{ width: 'auto', minWidth: '220px', height: '30px' }}
                    value={enrollTargetQuizId}
                    onChange={(e) => setEnrollTargetQuizId(e.target.value)}
                  >
                    {quizzes.filter((q) => q.status !== 'COMPLETED').map((q) => (
                      <option key={q.id} value={q.id}>{q.title} ({q.status || 'OPEN'})</option>
                    ))}
                  </select>
                  {(() => {
                    const targetQz = quizzes.find((q) => q.id === enrollTargetQuizId);
                    const isAlreadyEnrolled = targetQz?.teams.some((t) => t.id === selectedTeam.id);
                    return isAlreadyEnrolled ? (
                      <button
                        type="button"
                        className="tool-btn danger"
                        style={{ padding: '3px 10px' }}
                        onClick={() =>
                          setConfirmSpec({
                            severity: 'warn',
                            title: `Unenroll "${selectedTeam.teamName}" from "${targetQz?.title}"?`,
                            message: 'This removes the team from the selected quiz roster.',
                            consequences: ['If the team was mapped to a fixture slot, you may need to re-map that slot in Quizzes & Builder.'],
                            confirmLabel: 'Unenroll Team',
                            onConfirm: () => {
                              onUnenrollTeamFromQuiz(enrollTargetQuizId, selectedTeam.id);
                              setFeedback(`Unenrolled "${selectedTeam.teamName}" from "${targetQz?.title}".`);
                            },
                          })
                        }
                      >
                        Unenroll from Selected Quiz
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tool-btn"
                        disabled={!targetQz}
                        style={{ padding: '3px 10px' }}
                        onClick={() => {
                          if (!targetQz) return;
                          onEnrollTeamInQuiz(targetQz.id, selectedTeam);
                          setFeedback(`Enrolled "${selectedTeam.teamName}" into "${targetQz.title}".`);
                        }}
                      >
                        + Enroll in Quiz
                      </button>
                    );
                  })()}
                </div>
              </div>

              {/* 6-Tile Cross-Quiz KPI Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                {[
                  { label: 'Quizzes Played', val: `${activeProfile.quizzesPlayed}`, sub: `${activeProfile.podiumFinishes} podium(s)` },
                  { label: 'Total Points', val: formatScoreHalfPoints(activeProfile.totalHalfPoints, useDevanagariNumerals), sub: 'Across all quizzes' },
                  { label: 'Overall Accuracy', val: activeProfile.accuracyPct !== null ? `${activeProfile.accuracyPct}%` : '—', sub: `${activeProfile.totalCorrect}/${activeProfile.totalAttempts} correct` },
                  { label: 'Direct vs Steals', val: `${activeProfile.directHits} / ${activeProfile.passSteals}`, sub: 'Direct hits / Pass steals' },
                  { label: 'Avg Response', val: activeProfile.avgSpeedSec !== null ? `${activeProfile.avgSpeedSec}s` : '—', sub: 'Seconds per question' },
                  { label: 'Best Streak', val: `${activeProfile.bestStreak}`, sub: 'Consecutive correct' },
                ].map((kpi) => (
                  <div key={kpi.label} className="panel-card" style={{ padding: '12px', gap: '4px' }}>
                    <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-muted)', fontWeight: 600 }}>
                      {kpi.label}
                    </span>
                    <strong className="num" style={{ fontSize: 'var(--text-xl)', color: 'var(--color-ink)' }}>{kpi.val}</strong>
                    <span className="panel-subtext" style={{ fontSize: '0.68rem' }}>{kpi.sub}</span>
                  </div>
                ))}
              </div>

              {/* Subject Specializations & Question Format Mastery */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '14px' }}>
                <div className="panel-card" style={{ gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div>
                      <span className="panel-title">Subject Specializations</span>
                      <div className="panel-subtext">Accuracy &amp; speed across subjects in all quizzes</div>
                    </div>
                    {focusArea && focusArea.accuracyPct < 60 && (
                      <span className="status-pill warn" style={{ fontSize: '0.68rem' }}>
                        ⚡ Focus: {focusArea.subject} ({focusArea.accuracyPct}%)
                      </span>
                    )}
                  </div>
                  {activeProfile.subjectStats.length === 0 ? (
                    <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                      No scored attempts recorded for this team yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {activeProfile.subjectStats.map((s) => (
                        <div key={s.subject} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                            <strong>{s.subject}</strong>
                            <span className="num" style={{ color: 'var(--color-muted)' }}>
                              {s.correct}/{s.attempts} ({s.accuracyPct}%) · {s.avgSpeedSec}s · +{s.halfPoints / 2} pts
                            </span>
                          </div>
                          <div style={{ height: '7px', borderRadius: '999px', backgroundColor: 'var(--color-paper-3)', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${Math.max(4, s.accuracyPct)}%`,
                                height: '100%',
                                backgroundColor:
                                  s.accuracyPct >= 75 ? 'var(--color-ok)' : s.accuracyPct >= 50 ? 'var(--color-accent)' : 'var(--color-bad)',
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="panel-card" style={{ gap: '10px' }}>
                  <div>
                    <span className="panel-title">Question Format Mastery</span>
                    <div className="panel-subtext">How this team performs by question type</div>
                  </div>
                  {activeProfile.formatStats.length === 0 ? (
                    <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                      No format telemetry yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {activeProfile.formatStats.map((f) => (
                        <div key={f.formatLabel} className="quiet-well" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', fontSize: '0.75rem' }}>
                          <div>
                            <strong>{f.formatLabel}</strong>
                            <div className="panel-subtext" style={{ fontSize: '0.68rem' }}>{f.correct}/{f.attempts} correct</div>
                          </div>
                          <span className={`status-pill ${f.accuracyPct >= 70 ? 'ok' : f.accuracyPct >= 45 ? 'warn' : 'bad'}`}>
                            {f.accuracyPct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Quiz-by-Quiz & Match History */}
              <div className="panel-card" style={{ gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <span className="panel-title">Quiz &amp; Match History ({activeProfile.quizHistory.length})</span>
                    <div className="panel-subtext">Full historical performance across live, open, and completed quizzes</div>
                  </div>
                  {activeProfile.recentAttempts.length > 0 && (
                    <button type="button" className="tool-btn" style={{ fontSize: '0.72rem' }} onClick={() => setShowAttemptAudit((p) => !p)}>
                      {showAttemptAudit ? 'Hide Question Audit' : `View Question Audit (${activeProfile.recentAttempts.length})`}
                    </button>
                  )}
                </div>

                {activeProfile.quizHistory.length === 0 ? (
                  <div className="quiet-well" style={{ textAlign: 'center', fontSize: 'var(--text-xs)' }}>
                    This team has not participated in any quizzes yet. Enroll them above or map them in Quizzes &amp; Builder.
                  </div>
                ) : (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Quiz</th>
                          <th>Year</th>
                          <th>Status</th>
                          <th>Rank</th>
                          <th>Points</th>
                          <th>Accuracy</th>
                          <th>Speed</th>
                          <th>Matches</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProfile.quizHistory.map((h) => (
                          <tr key={h.quizId}>
                            <td style={{ fontWeight: 600 }}>{h.quizTitle}</td>
                            <td className="num">{h.year}</td>
                            <td>
                              <span className={`status-pill ${h.status === 'COMPLETED' ? 'ok' : h.status === 'LIVE' ? 'warn' : ''}`} style={{ fontSize: '0.66rem' }}>
                                {h.status}
                              </span>
                            </td>
                            <td className="num" style={{ fontWeight: 700 }}>#{h.rank} / {h.totalTeams}</td>
                            <td className="num" style={{ fontWeight: 700 }}>{formatScoreHalfPoints(h.scoreHalfPoints, useDevanagariNumerals)}</td>
                            <td className="num">{h.attempts > 0 ? `${Math.round((h.correct / h.attempts) * 100)}% (${h.correct}/${h.attempts})` : '—'}</td>
                            <td className="num">{h.avgSpeedSec !== null ? `${h.avgSpeedSec}s` : '—'}</td>
                            <td style={{ fontSize: '0.72rem', color: 'var(--color-muted)' }}>
                              {h.matchesPlayed.length > 0 ? h.matchesPlayed.join(', ') : 'Main Match'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {showAttemptAudit && activeProfile.recentAttempts.length > 0 && (
                  <div className="data-table-wrap" style={{ marginTop: '6px' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Quiz &amp; Match</th>
                          <th>Subject &amp; Format</th>
                          <th>Question</th>
                          <th>Outcome</th>
                          <th>Speed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProfile.recentAttempts.map((a, idx) => (
                          <tr key={idx}>
                            <td style={{ fontSize: '0.72rem' }}>
                              <strong>{a.quizTitle}</strong>
                              {a.matchLabel ? <div className="panel-subtext">{a.matchLabel}</div> : null}
                            </td>
                            <td style={{ fontSize: '0.72rem' }}>{a.subject} · {a.formatLabel}</td>
                            <td style={{ fontSize: '0.74rem', maxWidth: '280px' }}>{a.questionPrompt}</td>
                            <td>
                              <span className={`status-pill ${a.outcome === 'CORRECT' ? 'ok' : 'bad'}`}>
                                {a.outcome} ({a.deltaHalfPoints >= 0 ? '+' : ''}{a.deltaHalfPoints / 2}){a.isPassed ? ' · Pass' : ''}
                              </span>
                            </td>
                            <td className="num">{a.responseSec}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="panel-card" style={{ textAlign: 'center', padding: '40px' }}>
              Select a team on the left or click <strong>+ Register New Team</strong> to get started.
            </div>
          )}
        </div>
      </div>

      <RiskConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </div>
  );
};
