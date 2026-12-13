import React, { useState } from 'react';
import type { BuzzerState, TeamRecord } from '@quiz/contracts';

export interface TeamBuzzerViewProps {
  teams: TeamRecord[];
  eventTitle: string;
  buzzerState: BuzzerState;
  onPressBuzzer: (teamId: string, teamName: string) => Promise<{ ok: boolean; error?: string }>;
}

export const TeamBuzzerView: React.FC<TeamBuzzerViewProps> = ({
  teams,
  eventTitle,
  buzzerState,
  onPressBuzzer,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('pm_buzzer_team_id') || teams[0]?.id || '';
    }
    return teams[0]?.id || '';
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || teams[0];
  const isLockedOut = Boolean(selectedTeam && buzzerState.lockedOutTeamIds.includes(selectedTeam.id));
  const isWinner = Boolean(selectedTeam && buzzerState.status === 'CLAIMED' && buzzerState.claimedTeamId === selectedTeam.id);
  const isTakenByOther = Boolean(buzzerState.status === 'CLAIMED' && !isWinner);
  const canBuzz = Boolean(selectedTeam && buzzerState.status === 'OPEN' && !isLockedOut && !submitting);

  const handleBuzz = async () => {
    if (!selectedTeam || !canBuzz) return;
    setSubmitting(true);
    setStatusMsg(null);
    const res = await onPressBuzzer(selectedTeam.id, `${selectedTeam.tableBadge || ''}: ${selectedTeam.teamName}`);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setStatusMsg(res.error);
    }
  };

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 80px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        gap: '18px',
        maxWidth: '520px',
        marginInline: 'auto',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div className="status-pill cool" style={{ marginBottom: '6px' }}>LAN TEAM BUZZER</div>
        <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>{eventTitle}</h2>
      </div>

      <label className="form-field" style={{ width: '100%' }}>
        <span className="form-label">Select Your Team</span>
        <select
          className="form-select"
          style={{ height: '42px', fontSize: 'var(--text-md)', fontWeight: 600 }}
          value={selectedTeam?.id || ''}
          onChange={(e) => {
            setSelectedTeamId(e.target.value);
            if (typeof window !== 'undefined') localStorage.setItem('pm_buzzer_team_id', e.target.value);
          }}
        >
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.tableBadge ? `${t.tableBadge} — ` : ''}{t.teamName}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        data-testid="team-buzzer-button"
        disabled={!canBuzz}
        onClick={handleBuzz}
        style={{
          width: '240px',
          height: '240px',
          borderRadius: '999px',
          border: `6px solid ${
            isWinner
              ? 'var(--color-ok)'
              : isLockedOut || isTakenByOther
              ? 'var(--color-bad)'
              : 'var(--color-accent)'
          }`,
          backgroundColor: isWinner
            ? 'var(--color-ok)'
            : isLockedOut || isTakenByOther
            ? 'var(--color-paper-3)'
            : 'var(--color-accent)',
          color: isWinner ? '#ffffff' : isLockedOut || isTakenByOther ? 'var(--color-muted)' : 'var(--color-accent-ink)',
          fontSize: '2rem',
          fontWeight: 900,
          letterSpacing: '0.05em',
          cursor: canBuzz ? 'pointer' : 'not-allowed',
          userSelect: 'none',
          touchAction: 'manipulation',
        }}
      >
        {isWinner ? 'YOU BUZZED!' : isLockedOut ? 'LOCKED OUT' : isTakenByOther ? 'TAKEN' : buzzerState.status === 'CLOSED' ? 'WAIT' : 'BUZZ!'}
      </button>

      <div className="panel-card" style={{ width: '100%', textAlign: 'center', padding: '12px' }}>
        <div style={{ fontWeight: 700, fontSize: 'var(--text-md)' }}>
          {buzzerState.status === 'OPEN'
            ? isLockedOut
              ? 'Your team is locked out for this question.'
              : 'Buzzer is OPEN — Tap BUZZ! to answer.'
            : buzzerState.status === 'CLAIMED'
            ? `Claimed by: ${buzzerState.claimedTeamName || buzzerState.claimedTeamId}`
            : 'Buzzer closed — Wait for next question.'}
        </div>
        {statusMsg && <div className="panel-subtext" style={{ color: 'var(--color-bad)', marginTop: '4px' }}>{statusMsg}</div>}
      </div>
    </div>
  );
};
